'use strict';
// ============================================================================
// AURA OF PROTECTION (v26.5)
// ----------------------------------------------------------------------------
// 2014 Paladin 6: "Whenever you or a friendly creature within 10 feet of you
// must make a saving throw, the creature gains a bonus to the saving throw
// equal to your Charisma modifier (with a minimum bonus of +1). You must be
// conscious to grant this bonus. At 18th level, the range of this aura
// increases to 30 feet."
//
// The feature sat in the Paladin's level 6 table with a description and no
// mechanics. RULES-MATRIX listed it as inert. `resolveSaveWithConditions`, the
// one entry point every save goes through, now adds it from where the tokens
// stand at the moment of the save. (CONTRACT 11iz)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const React = H.React;

const being = (id, over = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 40, max: 40 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {},
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], ac: 10, ...over });
const paladin = (over = {}) => being('Aria', { class: 'Paladin', level: 6, stats: { str: 16, dex: 10, con: 14, int: 8, wis: 10, cha: 16 }, ...over });

// Medium tokens: 10 px per foot, and a 5 ft gap between centres and edges,
// so a centre 150 px away is 10 ft edge to edge
const world = (entities, at = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = Object.fromEntries(entities.map(e => [e.id, e]));
  st.tokens = Object.fromEntries(entities.map(e => [`t_${e.id}`,
    { id: `t_${e.id}`, entityId: e.id, mapId: (at[e.id] && at[e.id].map) || 'm', x: (at[e.id] && at[e.id].x) || 0, y: 0, scale: 1 }]));
  st.maps = { m: { id: 'm' }, other: { id: 'other' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], round: 0, turn: 0 };
  return st;
};
// the total of a DEX save with the d20 fixed at 10
const saveTotal = (st, id = 'Bo', extra = {}) =>
  get('resolveSaveWithConditions')(st, id, { ability: 'dex', dc: 10, d20a: 10, d20b: 10, rng: () => 0.45, ...extra });
const bonusFor = (st, id = 'Bo') => saveTotal(st, id).total - 10;

describe('Who gets the bonus', () => {
  test('an ally 10 ft away adds the paladin\'s Charisma modifier', () => {
    assert.equal(bonusFor(world([paladin(), being('Bo')], { Bo: { x: 150 } })), 3);
  });
  test('an ally 15 ft away does not', () => {
    assert.equal(bonusFor(world([paladin(), being('Bo')], { Bo: { x: 200 } })), 0);
  });
  test('the paladin itself does', () => {
    assert.equal(bonusFor(world([paladin()]), 'Aria'), 3);
  });
  test('a paladin below 6th level has no aura', () => {
    assert.equal(bonusFor(world([paladin({ level: 5 }), being('Bo')], { Bo: { x: 150 } })), 0);
  });
  test('a 6th-level fighter has no aura', () => {
    // the negative control: the aura is the class feature, not the level
    assert.equal(bonusFor(world([paladin({ class: 'Fighter' }), being('Bo')], { Bo: { x: 150 } })), 0);
  });
  test('an enemy standing as close gets nothing', () => {
    const orc = being('Bo', { type: 'Monster', faction: 'orcs' });
    assert.equal(bonusFor(world([paladin(), orc], { Bo: { x: 150 } })), 0);
  });
  test('an ally on another map gets nothing', () => {
    assert.equal(bonusFor(world([paladin(), being('Bo')], { Bo: { x: 150, map: 'other' } })), 0);
  });
});

describe('How much', () => {
  test('a Charisma penalty still grants +1', () => {
    const p = paladin({ stats: { ...paladin().stats, cha: 8 } });
    assert.equal(bonusFor(world([p, being('Bo')], { Bo: { x: 150 } })), 1);
  });
  test('two paladins do not add together: the larger applies', () => {
    const a = paladin();                                                   // +3
    const b = paladin({ id: 'Cael', name: 'Cael', stats: { ...paladin().stats, cha: 14 } }); // +2
    assert.equal(bonusFor(world([a, b, being('Bo')], { Bo: { x: 150 }, Cael: { x: 300 } })), 3);
  });
  test('at 18th level it reaches 30 ft', () => {
    assert.equal(bonusFor(world([paladin({ level: 18 }), being('Bo')], { Bo: { x: 350 } })), 3);
    assert.equal(bonusFor(world([paladin({ level: 17 }), being('Bo')], { Bo: { x: 350 } })), 0);
  });
});

describe('The paladin must be conscious', () => {
  test('Unconscious: no aura', () => {
    assert.equal(bonusFor(world([paladin({ conditions: ['Unconscious'] }), being('Bo')], { Bo: { x: 150 } })), 0);
  });
  test('at 0 hit points: no aura', () => {
    assert.equal(bonusFor(world([paladin({ hp: { current: 0, max: 50 } }), being('Bo')], { Bo: { x: 150 } })), 0);
  });
  test('Paralyzed but conscious: the aura holds', () => {
    // the rule says conscious, not able to act
    assert.equal(bonusFor(world([paladin({ conditions: ['Paralyzed'] }), being('Bo')], { Bo: { x: 150 } })), 3);
  });
});

describe('It is reported, not hidden in a lump', () => {
  test('the breakdown names the aura and whose it is', () => {
    const r = saveTotal(world([paladin(), being('Bo')], { Bo: { x: 150 } }), 'Bo', { flatMod: 2, flatLabel: 'cover' });
    const audit = JSON.parse(JSON.stringify(r.audit));
    assert.ok(audit.some(x => x.label === 'Aura of Protection (Aria)' && x.value === 3), JSON.stringify(audit));
    assert.ok(audit.some(x => x.label === 'cover' && x.value === 2), 'the caller\'s own modifier lost its label');
    assert.equal(r.total, 15);
  });
  test('a save with no aura keeps its single modifier line', () => {
    const r = saveTotal(world([being('Bo')]), 'Bo', { flatMod: 2, flatLabel: 'cover' });
    const audit = JSON.parse(JSON.stringify(r.audit));
    assert.deepEqual(audit.filter(x => x.label === 'cover').map(x => x.value), [2]);
  });
});

// ----------------------------------------------- through the real save paths --
describe('Every path that rolls a save sees it', () => {
  // DC 13 with a 10 on the die: fails bare, passes with +3
  const fireball = () => ({ ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' });
  const scene = (withPaladin) => {
    const foe = being('Mage', { type: 'Monster', faction: 'cult', class: 'Wizard', level: 9,
      stats: { str: 10, dex: 10, con: 10, int: 18, wis: 10, cha: 10 } });
    const list = [being('Bo'), foe, ...(withPaladin ? [paladin()] : [])];
    return world(list, { Bo: { x: 150 }, Mage: { x: 900 } });
  };

  test('the attack cinematic: the host\'s recomputed save passes only with the paladin near', () => {
    for (const withPaladin of [true, false]) {
      const st = scene(withPaladin);
      const atk = get('buildSpellTargetAttack')(fireball(), st.entities.Mage, st.entities.Bo, 13).attack;
      st.activeAttack = { ...atk, id: 'a1' };
      const out = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
        ability: 'DEX', dc: 13, d20a: 10, d20b: 10, advMode: 'normal', roll: 10, mod: 0, total: 10, success: false } } });
      assert.equal(out.activeAttack.saveResult.success, withPaladin,
        withPaladin ? 'the aura did not reach the cinematic' : 'the save passed with no paladin');
    }
  });

  test('a zone\'s tick', () => {
    const run = (withPaladin) => {
      let st = scene(withPaladin);
      st.table = { ...(st.table || {}), averageDamage: true };
      st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'Mage', spellName: 'Cloudkill',
        mapId: 'm', trigger: 'enterArea', oncePerTurn: false, points: [[100, -50], [200, -50], [200, 50], [100, 50]],
        damage: { count: 4, sides: 8, flat: 0, type: 'Poison' }, save: { ability: 'CON', dc: 13, half: true } } });
      st = A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 'Bo', d20: 10, rng: () => 0.45, average: true });
      return 40 - st.entities.Bo.hp.current;
    };
    assert.equal(run(true), 9, 'the aura did not reach the zone\'s save');
    assert.equal(run(false), 18);
  });

  test('the cinematic tells the table where the bonus came from', () => {
    const st = scene(true);
    const atk = get('buildSpellTargetAttack')(fireball(), st.entities.Mage, st.entities.Bo, 13).attack;
    const rules = get('cinematicSaveRules')(st, { ...atk, id: 'a1' });
    assert.equal(rules.auraBonus, 3);
    assert.equal(rules.auraFrom, 'Aria');
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    let text = '';
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(() => React.createElement(get('AttackCinematicLayer'),
        { state: { ...st, activeAttack: { ...atk, id: 'a1' } }, dispatch: () => {}, isDM: true, myPeerId: 'dm' }), {});
      for (let i = 0; i < 6; i += 1) tick(1000);
      text = label(tree.toJSON());
      tree.unmount();
    });
    assert.match(text, /\+3\s+from\s+Aria's\s+Aura\s+of\s+Protection/);
  });
});
