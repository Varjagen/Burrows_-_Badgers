'use strict';
// ============================================================================
// ONE SAVING THROW, THREE PATHS, ONE ANSWER (v26.1)
// ----------------------------------------------------------------------------
// `resolveSaveWithConditions` describes itself as "THE saving-throw entry
// point. Every save in the app resolves through here". Two of the paths that
// roll the most saves in play did not:
//
//   the attack cinematic   - every spell save against a creature. A flat d20
//                            plus a precomputed ability/proficiency modifier.
//   a lingering zone tick  - a hand-built copy of the resolver that listed some
//                            of its clauses and not others.
//
// Measured with the d20 fixed at 10, on one creature, DEX save against a spell:
//
//                       ring of protection   Bless 1d4   Magic Resistance
//   shared resolver     11                   14          advantage
//   cinematic           10                   10          normal
//   zone tick           10                   14          normal
//
// So Bless never helped against a Fireball, and a monster's Magic Resistance
// did nothing against a spell cast through the cinematic. Both paths now go
// through the resolver. This file does not test the resolver: it asks all
// three paths the same question and asserts they give the same answer.
// (CONTRACT 11iv)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp } = require('./load-app.js');

const A = loadApp();
const get = H.get;

const hero = (over = {}) => ({ id: 'h', name: 'Hero', type: 'PC', level: 5, class: 'Fighter', conditions: [],
  hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {},
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], ac: 10, ...over });
const caster = () => hero({ id: 'c', name: 'Caster' });
// Bless is a `die`, Bane a `negDie`, as the library records them
const dieMod = (sourceName, count) => get('makeRollModifier')({ sourceName, targetId: 'h',
  applies: { kind: 'save' }, effect: { type: count < 0 ? 'negDie' : 'die', dice: { count: Math.abs(count), sides: 4 } },
  concentration: true, casterId: 'c' });

const world = (target, rollModifiers = []) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { h: target, c: caster() };
  st.tokens = { th: { id: 'th', entityId: 'h', mapId: 'm', x: 0, y: 0, scale: 1 },
    tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 400, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false };
  st.rollModifiers = rollModifiers;
  st.table = { ...(st.table || {}), averageDamage: true };
  return st;
};

// each case: a creature, its modifiers, a DC, and the two faces. `b` is the
// face the second die shows when a mode calls for one; the zone tick draws it
// from `rng`, so `b` also sets that rng - and Bless's d4, which is why the DCs
// are chosen so any d4 result decides the same way.
const CASES = [
  { label: 'no bonus at all', target: hero(), dc: 11, a: 10, b: 20, expect: false },
  { label: 'a Ring of Protection (+1)', target: hero({ items: [{ id: 'r', name: 'Ring of Protection', equipped: true, attuned: true }] }),
    dc: 11, a: 10, b: 20, expect: true },
  { label: 'Bless (+1d4)', target: hero(), mods: [dieMod('Bless', 1)], dc: 11, a: 10, b: 20, expect: true },
  { label: 'Bane (-1d4)', target: hero(), mods: [dieMod('Bane', -1)], dc: 10, a: 10, b: 20, expect: false },
  { label: 'Magic Resistance (advantage vs spells)', target: hero({ magicResistance: true }), dc: 11, a: 10, b: 20, expect: true },
  { label: 'Restrained (disadvantage on DEX)', target: hero({ conditions: ['Restrained'] }), dc: 5, a: 10, b: 1, expect: false },
  { label: 'Paralyzed (automatic failure)', target: hero({ conditions: ['Paralyzed'] }), dc: 2, a: 20, b: 20, expect: false },
];
const rngFor = (face) => () => (face - 1) / 20;

// --- the three paths ---------------------------------------------------------
const viaResolver = (c) => get('resolveSaveWithConditions')(world(c.target, c.mods || []), 'h', {
  ability: 'dex', dc: c.dc, magical: true, spellName: 'Fireball', d20a: c.a, d20b: c.b,
  againstId: 'c', rng: rngFor(c.b) }).success;

const viaCinematic = (c) => {
  const st = world(c.target, c.mods || []);
  const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
  const atk = get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, c.dc).attack;
  st.activeAttack = { ...atk, id: 'a1' };
  // exactly what the cinematic sends: the faces and the situational mode
  const out = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
    ability: 'DEX', dc: c.dc, d20a: c.a, d20b: c.b, advMode: 'normal',
    roll: c.a, mod: 0, total: c.a, success: c.a >= c.dc } } });
  return out.activeAttack.saveResult.success;
};

const viaZone = (c) => {
  let st = world(c.target, c.mods || []);
  st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'c', spellName: 'Cloudkill',
    mapId: 'm', trigger: 'enterArea', oncePerTurn: false,
    points: [[-50, -50], [50, -50], [50, 50], [-50, 50]],
    damage: { count: 4, sides: 8, flat: 0, type: 'Poison' }, save: { ability: 'DEX', dc: c.dc, half: true } } });
  const before = st.entities.h.hp.current;
  st = A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 'h', d20: c.a, rng: rngFor(c.b), average: true });
  const lost = before - st.entities.h.hp.current;
  // 4d8 averages 18: a save takes 9, a failure 18
  assert.ok(lost === 18 || lost === 9, `${c.label}: the zone dealt ${lost}, neither full nor half`);
  return lost === 9;
};

describe('Every path gives the same verdict', () => {
  for (const c of CASES) {
    test(c.label, () => {
      const r = viaResolver(c);
      assert.equal(r, c.expect, `the shared resolver itself says ${r} - the fixture is wrong, not the paths`);
      assert.equal(viaCinematic(c), r, `the cinematic disagrees with the resolver (${r})`);
      assert.equal(viaZone(c), r, `the zone tick disagrees with the resolver (${r})`);
    });
  }
});

// --------------------------------------- every save against a spell is magical --
describe('Magic Resistance reaches every save a spell asks for', () => {
  // the resolver only applies it when the save is marked as against magic, and
  // two spell-driven callers did not mark it: a repeat save to end a spell's
  // lingering effect, and the quick cast's spell save (since v26.105 the
  // quick cast saves in the cinematic, so that is what is asked; v26.107)
  const resisting = () => hero({ magicResistance: true });

  test('a repeat save against a spell\'s lingering effect', () => {
    const go = (spellName) => {
      let st = world(resisting());
      st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'c', spellName,
        mapId: 'm', trigger: 'enterArea', points: [[-50, -50], [50, -50], [50, 50], [-50, 50]],
        condition: 'Paralyzed', save: { ability: 'WIS', dc: 15 } } });
      // a 10 fails DC 15 on its own; with advantage the rng's 20 succeeds
      return A.reducer(st, { type: 'EFFECT_REPEAT_SAVE', effectId: 'z1', entityId: 'h', d20: 10, rng: rngFor(20) });
    };
    const spell = go('Hold Monster');
    assert.doesNotMatch((spell.chat || []).map(m => m.text).join('\n'), /fails to shake off/,
      'Magic Resistance did not help against a spell\'s repeat save');
  });

  test('a spell\'s save in the cinematic', () => {
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    // the dice 1 then 20: a plain creature keeps the first and FAILS - the
    // control that makes this discriminate - and advantage keeps the 20
    const saveOf = (st) => {
      st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
      return A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: { d20a: 1, d20b: 20, advMode: 'normal' } } }).activeAttack.saveResult;
    };
    const plainSave = saveOf(world(hero()));
    assert.equal(plainSave.success, false, `control: a plain creature passed with these dice (${plainSave.roll})`);
    const sr = saveOf(world(resisting()));
    assert.equal(sr.success, true, `Magic Resistance did not apply to a spell save (rolled ${sr.roll})`);
  });
});

// ------------------------------------------------- what the record says ----
describe('The cinematic\'s record explains its total', () => {
  test('roll + modifier = total, with the ring\'s +1 inside the modifier', () => {
    const c = CASES[1];
    const st = world(c.target);
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 11).attack, id: 'a1' };
    const sr = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
      d20a: 10, d20b: 10, advMode: 'normal' } } }).activeAttack.saveResult;
    assert.equal(sr.roll, 10);
    assert.equal(sr.total, 11);
    assert.equal(sr.roll + sr.mod, sr.total, 'the shown numbers do not add up');
    assert.equal(sr.itemSaveBonus, 1);
  });

  test('a client\'s claimed total, modifier and verdict are ignored', () => {
    // only the faces and the situational mode are the client's to say
    const st = world(hero());
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    const sr = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
      d20a: 4, d20b: 4, advMode: 'normal', roll: 20, mod: 30, total: 50, success: true } } }).activeAttack.saveResult;
    assert.equal(sr.total, 4);
    assert.equal(sr.success, false, 'a forged success survived');
  });

  test('a PLAYER\'s claimed modifier is not believed either', () => {
    // v26.0's host handler took the client's `mod`, clamped it to +/-20 and
    // used it: a player could send `mod: 20` and pass nearly any save. The
    // handler's record still carries it; the reducer it lands in recomputes the
    // modifier from the creature. Driven through the real pair, in order.
    const st = world(hero());
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    const sent = get('hostSaveResultFor')(st, st.activeAttack, { roll: 2, d20a: 2, d20b: 2, mod: 20 });
    const sr = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: sent } }).activeAttack.saveResult;
    assert.equal(sr.total, 2, 'a client-claimed +20 reached the total');
    assert.equal(sr.success, false);
  });

  test('a situational mode the GM chose combines with the rules', () => {
    // Restrained imposes disadvantage; the GM grants situational advantage.
    // They cancel, so the first face stands.
    const st = world(hero({ conditions: ['Restrained'] }));
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    const sr = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
      d20a: 17, d20b: 2, advMode: 'advantage' } } }).activeAttack.saveResult;
    assert.equal(sr.advMode, 'normal', 'advantage and disadvantage did not cancel');
    assert.equal(sr.roll, 17);
  });

  test('a once-only die is spent by the save that used it', () => {
    const once = get('makeRollModifier')({ sourceName: 'Guidance-like', targetId: 'h', consume: 'once',
      applies: { kind: 'save' }, effect: { type: 'die', dice: { count: 1, sides: 4 } } });
    const st = world(hero(), [once]);
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    st.activeAttack = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    const out = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: { d20a: 10, d20b: 10 } } });
    assert.ok(out.activeAttack.saveResult.total > 10, 'the die was not added');
    assert.equal((out.rollModifiers || []).length, 0, 'a once-only die survived the save that used it');
  });
});

// ------------------------------------------------------ what the GM sees ----
describe('The cinematic shows the rules beside the situational buttons', () => {
  test('Magic Resistance and a ring are named before the roll', () => {
    const st = world(hero({ magicResistance: true,
      items: [{ id: 'r', name: 'Ring of Protection', equipped: true, attuned: true }] }), [dieMod('Bless', 1)]);
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    const atk = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    const rules = get('cinematicSaveRules')(st, atk);
    assert.equal(rules.advMode, 'advantage');
    assert.ok(rules.reasons.some(x => /Magic Resistance/.test(x)), rules.reasons.join('; '));
    assert.equal(rules.itemBonus, 1);
    assert.deepEqual([...rules.modifiers], ['Bless']);
  });

  test('and the dry run spends nothing', () => {
    const once = get('makeRollModifier')({ sourceName: 'Guidance-like', targetId: 'h', consume: 'once',
      applies: { kind: 'save' }, effect: { type: 'die', dice: { count: 1, sides: 4 } } });
    const st = world(hero(), [once]);
    const fb = { ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb' };
    const atk = { ...get('buildSpellTargetAttack')(fb, st.entities.c, st.entities.h, 15).attack, id: 'a1' };
    get('cinematicSaveRules')(st, atk);
    assert.equal(st.rollModifiers.length, 1);
  });
});
