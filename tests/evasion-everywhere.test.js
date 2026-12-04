'use strict';
// ============================================================================
// EVASION IN EVERY SAVE THAT HALVES DAMAGE (v26.6)
// ----------------------------------------------------------------------------
// Rogue 7 / Monk 7: on a Dexterity save that halves damage, take none on a
// success and half on a failure.
//
// `applyEvasion` was called from one place: `rollSpellOutcome`, the quick
// pick-a-target cast. Every area spell's targets go through the attack
// cinematic instead (Fireball included), and lingering zones through
// `EFFECT_FIRE`, and hazards through the hazard screen. None of the three
// asked, so a 7th-level Rogue who passed a Fireball save took half, and one who
// failed took all of it. RULES-MATRIX row 19 recorded this when Aura of
// Protection was checked (CONTRACT 11iz). (CONTRACT 11ja)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const React = H.React;

const being = (id, over = {}) => ({ id, name: id, type: 'PC', class: 'Rogue', level: 7, conditions: [],
  hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {},
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], ac: 10, ...over });
const world = (target) => {
  const st = A.migrateState(A.makeDefaultState());
  const mage = being('Mage', { type: 'Monster', faction: 'cult', class: 'Wizard', level: 9,
    stats: { str: 10, dex: 10, con: 10, int: 18, wis: 10, cha: 10 } });
  st.entities = { t: target, Mage: mage };
  st.tokens = { tt: { id: 'tt', entityId: 't', mapId: 'm', x: 0, y: 0, scale: 1 },
    tm: { id: 'tm', entityId: 'Mage', mapId: 'm', x: 900, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], round: 0, turn: 0 };
  st.table = { ...(st.table || {}), averageDamage: true };
  return st;
};
const rogue = (level = 7) => being('t', { level });

// ------------------------------------------------------------- the rule ------
describe('saveMitigationOf with Evasion', () => {
  const m = (eff, sr, evasion) => get('saveMitigationOf')(eff, sr, { evasion });
  const dexHalf = { save: { ability: 'DEX', dc: 15 } };
  test('a success takes nothing, a failure half', () => {
    assert.equal(m(dexHalf, { success: true }, true), 'none');
    assert.equal(m(dexHalf, { success: false }, true), 'half');
  });
  test('without Evasion: half on a success, full on a failure', () => {
    assert.equal(m(dexHalf, { success: true }, false), 'half');
    assert.equal(m(dexHalf, { success: false }, false), 'full');
  });
  test('not on a Constitution save', () => {
    assert.equal(m({ save: { ability: 'CON', dc: 15 } }, { success: false }, true), 'full');
  });
  test('not when the save negates rather than halves', () => {
    // nothing to halve: Evasion is about effects that "take only half damage"
    assert.equal(m({ save: { ability: 'DEX', dc: 15 }, saveNullifies: true }, { success: false }, true), 'full');
    assert.equal(m({ save: { ability: 'DEX', dc: 15 }, saveForHalf: false }, { success: false }, true), 'full');
  });
  test('not before the save is rolled', () => {
    assert.equal(m(dexHalf, null, true), 'full');
  });
});

// --------------------------------------------------------- the attack cinematic --
describe('A Fireball through the attack cinematic', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  const play = (target, dc) => {
    const initial = world(target);
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    const atk = get('buildSpellTargetAttack')(fb, initial.entities.Mage, initial.entities.t, dc).attack;
    initial.activeAttack = { ...atk, id: 'a1' };
    const rolled = plain(atk.components).reduce((n, c) => n + (c.diceSum || 0) + (Number(c.flat) || 0), 0);
    let latest = initial;
    let seen = '';
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 12; i += 1) {
        tick(1000);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
        if (apply) { seen = label(tree.toJSON()); H.act(() => { apply.props.onClick(); }); break; }
        const roll = buttons.find(b => /Roll .* save/.test(label(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
      }
      tree.unmount();
    });
    return { rolled, lost: 200 - latest.entities.t.hp.current, seen, saved: latest.activeAttack?.saveResult?.success };
  };

  test('a 7th-level Rogue who saves takes nothing, and the card says why', () => {
    const r = play(rogue(7), 1);       // DC 1: every roll passes
    assert.equal(r.lost, 0, `took ${r.lost} of ${r.rolled}`);
    assert.match(r.seen, /Evasion:\s+no\s+damage/);
  });
  test('and one who fails takes half', () => {
    const r = play(rogue(7), 40);      // DC 40: every roll fails
    assert.equal(r.lost, Math.floor(r.rolled / 2), `took ${r.lost} of ${r.rolled}`);
  });
  test('a 6th-level Rogue takes the ordinary half and full', () => {
    // the negative control: the feature, not the class, decides it
    const pass = play(rogue(6), 1);
    assert.equal(pass.lost, Math.floor(pass.rolled / 2));
    const fail = play(rogue(6), 40);
    assert.equal(fail.lost, fail.rolled);
  });
});

// ------------------------------------------------------------ a zone's tick ---
describe('A lingering zone', () => {
  const tick = (target, d20, ability = 'DEX') => {
    let st = world(target);
    st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'Mage', spellName: 'Burning Ground',
      mapId: 'm', trigger: 'enterArea', oncePerTurn: false, points: [[-50, -50], [50, -50], [50, 50], [-50, 50]],
      damage: { count: 4, sides: 8, flat: 0, type: 'Fire' }, save: { ability, dc: 15, half: true } } });
    st = A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20, rng: () => (d20 - 1) / 20, average: true });
    return 200 - st.entities.t.hp.current;    // 4d8 averages 18
  };
  test('Evasion: 0 on a success, 9 on a failure', () => {
    assert.equal(tick(rogue(7), 20), 0);
    assert.equal(tick(rogue(7), 2), 9);
  });
  test('without it: 9 and 18', () => {
    assert.equal(tick(rogue(6), 20), 9);
    assert.equal(tick(rogue(6), 2), 18);
  });
  test('a Constitution zone is untouched by it', () => {
    assert.equal(tick(rogue(7), 2, 'CON'), 18);
  });
});

// ---------------------------------------------------------------- hazards ----
describe('The hazard screen', () => {
  const hazardSave = (target, d20Face, ability = 'dex') => {
    const st = world(target);
    const real = Math.random;
    Math.random = () => (d20Face - 1) / 20;
    try { return get('rollHazardSave')(st.entities.t, { ability, dc: 15, half: true }, st); }
    finally { Math.random = real; }
  };
  test('a Rogue 7\'s queued save carries Evasion, and the screen\'s damage follows it', () => {
    const pass = hazardSave(rogue(7), 20);
    assert.equal(pass.evasion, true);
    assert.equal(A.hazardFinalDamage(20, 'normal', pass), 0);
    const fail = hazardSave(rogue(7), 2);
    assert.equal(A.hazardFinalDamage(20, 'normal', fail), 10);
  });
  test('a Rogue 6 does not', () => {
    const fail = hazardSave(rogue(6), 2);
    assert.equal(fail.evasion, false);
    assert.equal(A.hazardFinalDamage(20, 'normal', fail), 20);
  });
  test('nor a Constitution hazard', () => {
    assert.equal(hazardSave(rogue(7), 2, 'con').evasion, false);
  });
});
