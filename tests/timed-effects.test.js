'use strict';
// ============================================================================
// TIMED EFFECTS & ITEM WIRING (v8.96)
// ----------------------------------------------------------------------------
// Three features recorded an hour-based duration but nothing advanced a clock,
// so each survived until a long rest. `CLOCK_ADVANCE` is the general mechanism;
// this suite asserts it ends all three, plus the two smaller loops that were
// left open: activation spending the action economy, and rests recharging items.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  reducer, expireTimedEffects, dawnsBetween, resolveArmorClass, effectiveStat,
  effectiveMaxHp, itemChargeState, applyHpMaxBonus, aidBonusFor, normalizeEconomy,
  attunementCount, STANDARD_SPELLS, baseEconomy,
} = A;

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 }, items: [], tempEffects: [],
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
const S = (e, over = {}) => ({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: { p: e }, chat: [], clockHours: 0, ...over });

// v25.5: Mage Armor, cast the way a player casts it. These two tests dispatched
// `SPELL_MAGE_ARMOR`, a reducer case nothing reached, which meant the clock was
// expiring a flag no real cast could have set. The case is deleted and
// `SPELL_CAST` routes to the `mage-armor` resolver. (CONTRACT 11ip)
const castMageArmor = () => {
  const spell = STANDARD_SPELLS.find(s => s.name === 'Mage Armor');
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: { ...PC(), class: 'Wizard', spellSlotsUsed: {},
    economy: baseEconomy(), sizeCategory: 'Medium', tempHp: 0,
    spellbook: [{ ...spell, id: 'ma', prepared: true }],
    items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] } };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
  st.initiative = { active: false }; st.clockHours = 0;
  const out = reducer(st, { type: 'SPELL_CAST',
    request: { casterId: 'p', spellId: 'ma', isDM: true, targetIds: ['p'] } });
  assert.ok(out.lastCastResult?.ok, `the cast was refused: ${JSON.stringify(out.lastCastResult)}`);
  assert.ok(out.entities.p.mageArmor, 'precondition: the cast granted Mage Armor');
  return out;
};

// ============================================================================
describe('The clock advances and expires timed effects', () => {
  test('a potion effect ends when its hour is up', () => {
    const e = PC({ tempEffects: [{ id: 't', name: 'Potion of Fire Giant Strength', magicEffects: { setStats: { str: 25 } }, durationHours: 1, startedAtHour: 0 }] });
    assert.equal(effectiveStat(e, 'str'), 25);
    const out = reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 1 });
    isEmpty(out.entities.p.tempEffects, 'the effect is gone');
    assert.equal(effectiveStat(out.entities.p, 'str'), 10);
    assert.equal(out.chat.some(m => /Fire Giant Strength ends/.test(m.text)), true);
  });
  test('it survives until then', () => {
    const e = PC({ tempEffects: [{ id: 't', name: 'Potion', magicEffects: { setStats: { str: 25 } }, durationHours: 1, startedAtHour: 0 }] });
    const out = reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 1 });
    const half = reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.equal(effectiveStat(reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 1 }).entities.p, 'str'), 10);
    // and at the half hour it is still going
    const mid = expireTimedEffects({ p: e }, 0.5);
    assert.equal(mid.entities.p.tempEffects.length, 1);
  });
  test('Mage Armor ends after eight hours', () => {
    let out = castMageArmor();
    assert.equal(resolveArmorClass(out.entities.p).formulaId, 'mageArmor');
    out = reducer(out, { type: 'CLOCK_ADVANCE', hours: 8 });
    assert.equal(out.entities.p.mageArmor ?? null, null);
    assert.equal(resolveArmorClass(out.entities.p).formulaId, 'unarmored');
  });
  test('Mage Armor survives seven hours', () => {
    let out = reducer(castMageArmor(), { type: 'CLOCK_ADVANCE', hours: 7 });
    assert.equal(resolveArmorClass(out.entities.p).formulaId, 'mageArmor');
  });
  test('an Aid hit-point maximum bonus ends safely', () => {
    const e = applyHpMaxBonus(PC(), { sourceKey: 'spell:aid', sourceName: 'Aid', amount: aidBonusFor(2), expiresAtHour: 8 }).entity;
    assert.equal(effectiveMaxHp(e), 35);
    const out = reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 8 });
    assert.equal(effectiveMaxHp(out.entities.p), 30);
    assert.ok(out.entities.p.hp.current <= 30, 'never left above the maximum');
  });
  test('an effect with no hour duration is left to the turn ticker', () => {
    const e = PC({ tempEffects: [{ id: 't', name: 'Short buff', turnsLeft: 3 }] });
    const out = reducer(S(e), { type: 'CLOCK_ADVANCE', hours: 24 });
    assert.equal(out.entities.p.tempEffects.length, 1);
  });
  test('the clock accumulates across advances', () => {
    let out = reducer(S(PC()), { type: 'CLOCK_ADVANCE', hours: 3 });
    out = reducer(out, { type: 'CLOCK_ADVANCE', hours: 4 });
    assert.equal(out.clockHours, 7);
  });
  test('a zero or negative advance is a no-op', () => {
    const s0 = S(PC());
    assert.equal(reducer(s0, { type: 'CLOCK_ADVANCE', hours: 0 }), s0);
    assert.equal(reducer(s0, { type: 'CLOCK_ADVANCE', hours: -3 }), s0);
  });
  test('the pure service reports what it ended without logging', () => {
    const e = PC({ tempEffects: [{ id: 't', name: 'Potion', durationHours: 1, startedAtHour: 0 }] });
    const r = expireTimedEffects({ p: e }, 2);
    assert.equal(r.expired.length, 1);
    assert.equal(r.expired[0].what, 'Potion');
  });
});

// ============================================================================
describe('Dawn crossings recharge items', () => {
  const wand = (over = {}) => ({ id: 'w', name: 'Wand', equipped: true, attuned: true, charges: { max: 7, recharge: 'dawn' }, ...over });

  test('dawnsBetween counts 06:00 crossings', () => {
    assert.equal(dawnsBetween(0, 5), 0);
    assert.equal(dawnsBetween(0, 6), 1);
    assert.equal(dawnsBetween(7, 29), 0);
    assert.equal(dawnsBetween(7, 30), 1);
    assert.equal(dawnsBetween(0, 48), 2);
    assert.equal(dawnsBetween(10, 10), 0);
  });
  test('crossing dawn restores charges', () => {
    const out = reducer(S(PC({ items: [wand({ chargesUsed: 7 })] })), { type: 'CLOCK_ADVANCE', hours: 8 });
    assert.equal(itemChargeState(out.entities.p.items[0]).current, 7);
    assert.equal(out.chat.some(m => /Dawn breaks/.test(m.text)), true);
  });
  test('not reaching dawn leaves them spent', () => {
    const out = reducer(S(PC({ items: [wand({ chargesUsed: 7 })] })), { type: 'CLOCK_ADVANCE', hours: 4 });
    assert.equal(itemChargeState(out.entities.p.items[0]).current, 0);
  });
  test('a long rest recharges items too', () => {
    const out = reducer(S(PC({ items: [wand({ chargesUsed: 5 })] })), { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(itemChargeState(out.entities.p.items[0]).current, 7);
  });
  test('a dusk item is not restored by a long rest', () => {
    const dusk = wand({ chargesUsed: 3, charges: { max: 3, recharge: 'dusk' } });
    const out = reducer(S(PC({ items: [dusk] })), { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(itemChargeState(out.entities.p.items[0]).current, 0);
  });
});

// ============================================================================
describe('Activating an item spends the action economy', () => {
  const potion = (over = {}) => ({ id: 'pot', name: 'Potion of Hill Giant Strength', equipped: false, ...over });

  test('drinking a potion spends the action', () => {
    const out = reducer(S(PC()), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    // no such item - assert on the real case below
    const withItem = reducer(S(PC({ items: [potion()] })), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    assert.equal(normalizeEconomy(withItem.entities.p.economy).action, true);
    assert.equal(effectiveStat(withItem.entities.p, 'str'), 21);
  });
  test('a second activation in the same turn is refused', () => {
    let out = reducer(S(PC({ items: [potion(), potion({ id: 'pot2' })] })), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    const before = out.entities.p.items.length;
    out = reducer(out, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot2', isDM: true });
    assert.equal(out.entities.p.items.length, before, 'the second potion is not consumed');
    assert.equal(out.chat.some(m => /cannot use/.test(m.text)), true);
  });
  test('the GM may force past the economy', () => {
    let out = reducer(S(PC({ items: [potion(), potion({ id: 'pot2' })] })), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    out = reducer(out, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot2', isDM: true, force: true });
    assert.equal(out.entities.p.items.length, 0);
  });
  test('the potion still works end to end', () => {
    const out = reducer(S(PC({ items: [potion({ name: 'Potion of Storm Giant Strength' })] })), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    assert.equal(effectiveStat(out.entities.p, 'str'), 29);
    assert.equal(out.entities.p.tempEffects[0].durationHours, 1);
  });
  test('and then wears off on the clock', () => {
    let out = reducer(S(PC({ items: [potion()] })), { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'pot', isDM: true });
    out = reducer(out, { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.equal(effectiveStat(out.entities.p, 'str'), 10);
  });
});

// ============================================================================
describe('Attunement is reachable end to end', () => {
  test('attune, benefit, release', () => {
    const ring = { id: 'r', name: 'Ring of Protection', equipped: true };
    let out = reducer(S(PC({ items: [ring] })), { type: 'ITEM_ATTUNE', id: 'p', itemId: 'r' });
    assert.equal(attunementCount(out.entities.p), 1);
    assert.equal(resolveArmorClass(out.entities.p).ac, 13);
    out = reducer(out, { type: 'ITEM_UNATTUNE', id: 'p', itemId: 'r' });
    assert.equal(attunementCount(out.entities.p), 0);
    assert.equal(resolveArmorClass(out.entities.p).ac, 12);
  });
});
