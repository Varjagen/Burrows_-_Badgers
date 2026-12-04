'use strict';
// ============================================================================
// A PARALYSED CREATURE FAILS ITS DEXTERITY SAVE (v25.9)
// ----------------------------------------------------------------------------
// 2014: a creature that is Paralyzed, Petrified, Stunned or Unconscious
// automatically fails Strength and Dexterity saving throws.
//
// `resolveSaveWithConditions` applied that. The attack cinematic - where every
// spell save against a creature is actually rolled, Fireball's included - did
// not call it: it rolled a flat d20 at whatever starting mode it was given.
// Measured in v25.8: a Paralyzed creature passed a DC 2 Dexterity save 12 times
// in 12, so it took half damage from a Fireball that should deal full.
//
// Three paths write a save result - the DM's roll, the DM's physical-dice
// entry, and the host's handler for a player's roll - and all three end in
// `ATTACK_UPDATE`. The rule is enforced there, on the host, where no client can
// send a success past it. (CONTRACT 11it)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const React = H.React;

const fireball = () => ({ ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb', prepared: true });
const world = (conds = [], { dc = 15 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = {
    w: { id: 'w', name: 'Wiz', type: 'PC', class: 'Wizard', level: 9, conditions: [],
      hp: { current: 30, max: 30 }, stats: { int: 18, dex: 12, con: 12 },
      economy: A.baseEconomy(), sizeCategory: 'Medium', spellSlotsUsed: {}, spellbook: [fireball()],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] },
    t: { id: 't', name: 'Target', type: 'Monster', conditions: conds,
      hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
      stats: { str: 10, dex: 10, con: 10 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ac: 10 },
  };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0, scale: 1 },
    tt: { id: 'tt', entityId: 't', mapId: 'm', x: 100, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false };
  const atk = get('buildSpellTargetAttack')(fireball(), st.entities.w, st.entities.t, dc).attack;
  return { ...st, activeAttack: { ...atk, id: 'a1' } };
};
// a save result as a client would send it: rolled, and claiming success
const claimed = (ability = 'DEX') => ({ ability, dc: 15, d20a: 20, d20b: 20, advMode: 'normal',
  roll: 20, mod: 0, total: 20, success: true });
const update = (st, saveResult) => A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult } });

// ------------------------------------------------------------ the reducer ----
describe('The host refuses a success the rules do not allow', () => {
  for (const cond of ['Paralyzed', 'Stunned', 'Unconscious', 'Petrified']) {
    test(`${cond}: a claimed natural 20 on a Dexterity save is recorded as a failure`, () => {
      const out = update(world([cond]), claimed());
      const sr = out.activeAttack.saveResult;
      assert.equal(sr.success, false, `${cond} passed a Dexterity save`);
      assert.equal(sr.auto, 'fail');
      assert.match(sr.autoFailReason, new RegExp(cond));
    });
  }

  test('a creature with no condition keeps its success', () => {
    // the negative control: the rule must not fail everyone
    const sr = update(world([]), claimed()).activeAttack.saveResult;
    assert.equal(sr.success, true);
    assert.equal(sr.auto, undefined);
  });

  test('Restrained is disadvantage, not automatic failure', () => {
    const sr = update(world(['Restrained']), claimed()).activeAttack.saveResult;
    assert.equal(sr.success, true, 'Restrained was treated as an automatic failure');
  });

  test('a Paralyzed creature may still pass a CONSTITUTION save', () => {
    // the rule names Strength and Dexterity only
    const st = world(['Paralyzed']);
    st.activeAttack = { ...st.activeAttack, effect: { ...st.activeAttack.effect,
      save: { ...st.activeAttack.effect.save, ability: 'CON' } } };
    const sr = update(st, claimed('CON')).activeAttack.saveResult;
    assert.equal(sr.success, true, 'the rule reached a Constitution save');
  });

  test('a contest is a check, not a save, and is left alone', () => {
    const st = world(['Paralyzed']);
    st.activeAttack = { ...st.activeAttack, effect: { ...st.activeAttack.effect, contest: true } };
    assert.equal(update(st, claimed()).activeAttack.saveResult.success, true);
  });

  // v26.1: this was one test, "a failure is passed through untouched", on a
  // Paralyzed creature. The host now recomputes every save (§ 11iv), so a
  // Paralyzed creature's failure is recorded as what it is - automatic, with
  // no roll that decided it - and "untouched" stopped being the right claim.
  // Its fixture also contradicted itself: it spread `claimed()`, whose dice
  // read 20 and 20, and overrode only `roll` and `total`. Split into the two
  // claims that are each true, with consistent dice. (CONTRACT 11iv)
  const rolledFail = () => ({ ...claimed(), d20a: 3, d20b: 3, roll: 3, total: 3, success: false });
  test('a failure stays a failure', () => {
    const sr = update(world(['Paralyzed']), rolledFail()).activeAttack.saveResult;
    assert.equal(sr.success, false);
    assert.equal(sr.auto, 'fail', 'a Paralyzed creature\'s failure is not recorded as automatic');
  });
  test('and an unaffected creature\'s rolled failure keeps its roll', () => {
    const sr = update(world([]), rolledFail()).activeAttack.saveResult;
    assert.equal(sr.success, false);
    assert.equal(sr.roll, 3, 'a genuine failure was rewritten');
    assert.equal(sr.auto, undefined);
  });

  test('Legendary Resistance still converts the failure', () => {
    // it outranks automatic failure, so a result in the shape
    // `useLegendaryResistance` produces must survive
    const converted = { ...claimed(), auto: 'success', legendaryResistance: true };
    const sr = update(world(['Paralyzed']), converted).activeAttack.saveResult;
    assert.equal(sr.success, true, 'automatic failure overrode Legendary Resistance');
  });
});

// --------------------------------------------------- a player's own roll ----
describe('A player rolling for a Paralyzed creature cannot pass either', () => {
  test('the host records the failure whatever the client sent', () => {
    // `hostSaveResultFor` is what the host's `attack_save_roll` handler records
    const st = world(['Paralyzed']);
    const rec = get('hostSaveResultFor')(st, st.activeAttack, { roll: 20, mod: 5, success: true });
    assert.equal(rec.success, false);
    assert.equal(rec.auto, 'fail');
    assert.equal(rec.roll, null, 'a roll that decided nothing is recorded as if it had');
  });

  test('and an unaffected creature\'s roll is recorded as rolled', () => {
    const st = world([]);
    const rec = get('hostSaveResultFor')(st, st.activeAttack, { roll: 18, mod: 0 });
    assert.equal(rec.roll, 18);
    assert.equal(rec.success, true);
  });
});

// ------------------------------------------------------------ the shared rule --
describe('The cinematic and the rest of the engine read one table', () => {
  test('saveAutoFailFor agrees with conditionRollContext for every condition', () => {
    for (const cond of ['Paralyzed', 'Stunned', 'Unconscious', 'Petrified', 'Restrained', 'Prone', 'Poisoned']) {
      const st = world([cond]);
      const engine = get('conditionRollContext')(st, { kind: 'save', actorId: 't', ability: 'dex' }).autoFail;
      const cine = !!get('saveAutoFailFor')(st, st.activeAttack);
      assert.equal(cine, !!engine, `${cond}: the cinematic says ${cine}, the engine says ${engine}`);
    }
  });
});

// ------------------------------------------------- the damage, end to end ----
describe('A Fireball against a Paralyzed creature deals FULL damage', () => {
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  const play = (conds) => {
    // v26.13: DC 1, not 2. With a +0 Dexterity a natural 1 totals 1, which
    // fails DC 2, so the negative control below failed one run in twenty.
    // At DC 1 every roll passes, which is what the control means to show.
    const initial = world(conds, { dc: 1 });
    const rolled = plain(initial.activeAttack.components)
      .reduce((n, c) => n + (c.diceSum || 0) + (Number(c.flat) || 0), 0);
    let latest = initial;
    let sawAutoButton = false;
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
        if (apply) { H.act(() => { apply.props.onClick(); }); break; }
        const auto = buttons.find(b => /Record the failure/.test(label(b)));
        if (auto) { sawAutoButton = true; H.act(() => { auto.props.onClick(); }); continue; }
        const roll = buttons.find(b => /Roll .* save/.test(label(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
      }
      tree.unmount();
    });
    return { rolled, lost: 200 - latest.entities.t.hp.current, sawAutoButton };
  };

  test('the cinematic offers no dice, and the full damage lands', () => {
    const { rolled, lost, sawAutoButton } = play(['Paralyzed']);
    assert.equal(sawAutoButton, true, 'the cinematic asked a Paralyzed creature to roll');
    assert.equal(lost, rolled, `took ${lost} of ${rolled}: the save was allowed to halve it`);
  });

  test('while a creature in the open, at DC 1, saves and takes half', () => {
    // the negative control: the same Fireball, the same DC, no condition
    const { rolled, lost, sawAutoButton } = play([]);
    assert.equal(sawAutoButton, false, 'an unaffected creature was told it fails automatically');
    assert.equal(lost, Math.floor(rolled / 2), `took ${lost} of ${rolled}`);
  });
});
