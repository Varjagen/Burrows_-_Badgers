'use strict';
// Rest + Hit Dice integration: the 2014 one-per-24h default, a logged GM
// override, multiclass Hit Dice pools, the die-by-die short-rest workflow,
// resource recovery by rest type, honest reporting, and party-rest failures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, migrateHitDice, longRestLimitEnabled, remainingHitDice, totalHitDice,
  applyHitDiceRecovery, hitDieForClass } = A;

const pc = (over = {}) => ({
  id: 'p', name: 'Pip', type: 'PC', hp: { current: 10, max: 30 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, stats: { con: 14 },
  hitDicePools: [{ sides: 8, max: 4, spent: 4 }], spellSlotsUsed: { 1: 2 },
  pactSlots: { used: 2 }, longRestHours: 8, tempEffects: [], lastLongRestAt: null, ...over,
});
const world = (ents, table = {}) => ({ entities: ents, chat: [], table, tokens: {}, currentMapId: 'm' });
const texts = (s) => s.chat.map(m => m.text).join('\n');

// ---- 24h limit ---------------------------------------------------------------
test('the one-per-24h long rest limit is ON by default under dnd5e-2014', () => {
  assert.equal(longRestLimitEnabled({ table: {} }), true, 'default 2014 table');
  assert.equal(longRestLimitEnabled({ table: { rulesVersion: '2014' } }), true);
  assert.equal(longRestLimitEnabled({ table: { enforceLongRestLimit: false } }), false, 'GM may disable it');
  assert.equal(longRestLimitEnabled({ table: { enforceLongRestLimit: true } }), true);
});

test('a second long rest within 24 hours is refused, and the reason is logged', () => {
  const s = reducer(world({ p: pc({ lastLongRestAt: 1000 }) }),
    { type: 'LONG_REST', entityIds: ['p'], at: 1000 + 3600 * 1000, enforceLimit: true });
  assert.equal(s.entities.p.hp.current, 10, 'no benefit');
  assert.match(texts(s), /did NOT rest: already rested in the last 24 hours \(23h remaining\)/);
});

test('a creature that has NEVER rested is not treated as having rested at time 0', () => {
  // regression: Number(null) === 0 is finite, which wrongly blocked first rests
  const s = reducer(world({ p: pc({ lastLongRestAt: null }) }),
    { type: 'LONG_REST', entityIds: ['p'], at: 5000, enforceLimit: true });
  assert.equal(s.entities.p.hp.current, 30, 'the first rest works');
  assert.match(texts(s), /completed a long rest/);
});

test('the GM override bypasses the limit and says so in the log', () => {
  const s = reducer(world({ p: pc({ lastLongRestAt: 1000 }) }),
    { type: 'LONG_REST', entityIds: ['p'], at: 1000 + 3600 * 1000, enforceLimit: true, force: true });
  assert.equal(s.entities.p.hp.current, 30, 'forced through');
  assert.match(texts(s), /GM override: the 24-hour long-rest limit was bypassed/);
});

test('a long rest requires at least 1 HP, and the failure is reported', () => {
  const s = reducer(world({ p: pc({ hp: { current: 0, max: 30 } }) }),
    { type: 'LONG_REST', entityIds: ['p'], at: 1 });
  assert.equal(s.entities.p.hp.current, 0);
  assert.match(texts(s), /did NOT rest: at 0 HP/);
});

// ---- multiclass Hit Dice ------------------------------------------------------
test('Hit Dice pools derive from the full multiclass classes array', () => {
  const multi = migrateHitDice({ id: 'm', type: 'PC', classes: [{ class: 'Fighter', level: 3 }, { class: 'Wizard', level: 2 }] });
  const pools = multi.hitDicePools;
  assert.equal(pools.length, 2, 'one pool per die size');
  const d10 = pools.find(p => p.sides === 10), d6 = pools.find(p => p.sides === 6);
  assert.equal(d10.max, 3, 'Fighter 3 -> 3d10');
  assert.equal(d6.max, 2, 'Wizard 2 -> 2d6');
  assert.equal(totalHitDice(multi), 5);
  // two classes sharing a die size merge into one pool
  const merged = migrateHitDice({ id: 'm2', type: 'PC', classes: [{ class: 'Cleric', level: 2 }, { class: 'Druid', level: 3 }] });
  assert.equal(merged.hitDicePools.length, 1);
  assert.equal(merged.hitDicePools[0].sides, hitDieForClass('Cleric'));
  assert.equal(merged.hitDicePools[0].max, 5);
});

test('single-class and legacy textual Hit Dice still migrate', () => {
  const single = migrateHitDice({ id: 's', type: 'PC', class: 'Barbarian', level: 4 });
  assert.equal(single.hitDicePools[0].sides, 12);
  assert.equal(single.hitDicePools[0].max, 4);
  const legacy = migrateHitDice({ id: 'l', type: 'PC', hitDice: '3d8 + 2d10' });
  assert.equal(legacy.hitDicePools.length, 2);
  assert.equal(totalHitDice(legacy), 5);
});

test('a long rest recovers up to half the total Hit Dice, minimum one', () => {
  const s = reducer(world({ p: pc() }), { type: 'LONG_REST', entityIds: ['p'], at: 1 });
  assert.equal(4 - s.entities.p.hitDicePools[0].spent, 2, 'half of 4');
  // a single Hit Die still recovers one
  const one = reducer(world({ p: pc({ hitDicePools: [{ sides: 8, max: 1, spent: 1 }] }) }), { type: 'LONG_REST', entityIds: ['p'], at: 1 });
  assert.equal(one.entities.p.hitDicePools[0].spent, 0);
});

test('the user chooses which multiclass pools recover, within the budget', () => {
  const multi = pc({ hitDicePools: [{ sides: 10, max: 3, spent: 3 }, { sides: 6, max: 3, spent: 3 }] });
  const s = reducer(world({ p: multi }), { type: 'LONG_REST', entityIds: ['p'], at: 1, hitDiceRecovery: { p: { 10: 3 } } });
  assert.equal(s.entities.p.hitDicePools.find(x => x.sides === 10).spent, 0, 'all three d10 back');
  assert.equal(s.entities.p.hitDicePools.find(x => x.sides === 6).spent, 3, 'the d6 pool untouched');
  // the choice is clamped to half the total (3 of 6)
  const greedy = applyHitDiceRecovery({ hitDicePools: [{ sides: 10, max: 3, spent: 3 }, { sides: 6, max: 3, spent: 3 }] }, { 10: 3, 6: 3 });
  const recovered = greedy.reduce((n, p) => n + (3 - p.spent), 0);
  assert.equal(recovered, 3, 'never more than half the total');
});

// ---- short-rest workflow ------------------------------------------------------
test('Hit Dice are spent ONE AT A TIME and each result is reported', () => {
  const e = pc({ hp: { current: 5, max: 30 }, hitDicePools: [{ sides: 8, max: 3, spent: 0 }, { sides: 10, max: 2, spent: 0 }] });
  let s = world({ p: e });
  s = reducer(s, { type: 'SPEND_HIT_DIE', id: 'p', sides: 8, roll: 5 });
  assert.equal(s.entities.p.hp.current, 12, '5 + 2 CON');
  assert.match(texts(s), /spends a d8: rolled 5 \+ 2 CON = 7 HP \(now 12\/30\)/);
  assert.match(texts(s), /4 Hit Dice left/, 'the remaining count is shown before the next choice');
  // the player sees that result, then chooses a different pool
  s = reducer(s, { type: 'SPEND_HIT_DIE', id: 'p', sides: 10, roll: 7 });
  assert.equal(s.entities.p.hp.current, 21);
  assert.match(texts(s), /spends a d10: rolled 7 \+ 2 CON = 9 HP \(now 21\/30\)/);
  assert.equal(remainingHitDice(s.entities.p), 3);
});

test('spending a Hit Die from an empty pool is refused and explained', () => {
  const s = reducer(world({ p: pc({ hitDicePools: [{ sides: 8, max: 2, spent: 2 }] }) }), { type: 'SPEND_HIT_DIE', id: 'p', sides: 8, roll: 5 });
  assert.match(texts(s), /has no d8 Hit Dice left/);
  assert.equal(s.entities.p.hp.current, 10, 'no healing happened');
});

// ---- resource recovery by rest type -------------------------------------------
test('a SHORT rest restores Pact Magic and short-rest resources only, and heals nothing', () => {
  const e = pc({ hp: { current: 5, max: 30 }, pactSlots: { used: 2 }, spellSlotsUsed: { 1: 2 },
    spellbook: [{ id: 's1', name: 'Short', uses: { max: 2, current: 0, per: 'short' } },
                { id: 's2', name: 'Long', uses: { max: 2, current: 0, per: 'long' } }] });
  const s = reducer(world({ p: e }), { type: 'SHORT_REST', entityIds: ['p'] });
  assert.equal(s.entities.p.hp.current, 5, 'a short rest heals nobody by itself');
  assert.equal(s.entities.p.pactSlots.used, 0, 'Pact Magic refreshed');
  assert.equal(s.entities.p.spellbook.find(x => x.id === 's1').uses.current, 2, 'short-rest feature refreshed');
  assert.equal(s.entities.p.spellbook.find(x => x.id === 's2').uses.current, 0, 'long-rest feature untouched');
  assert.deepEqual(Object.keys(s.entities.p.spellSlotsUsed), ['1'], 'spell slots are not a short-rest resource');
});

test('a LONG rest restores explicitly marked long-rest resources', () => {
  const e = pc({ spellbook: [{ id: 's1', name: 'Short', uses: { max: 2, current: 0, per: 'short' } },
                             { id: 's2', name: 'Long', uses: { max: 2, current: 0, per: 'long' } }] });
  const s = reducer(world({ p: e }), { type: 'LONG_REST', entityIds: ['p'], at: 1 });
  assert.equal(s.entities.p.hp.current, 30, 'full HP');
  assert.equal(Object.keys(s.entities.p.spellSlotsUsed).length, 0, 'spell slots restored');
  assert.equal(s.entities.p.pactSlots.used, 0);
  assert.equal(s.entities.p.spellbook.find(x => x.id === 's2').uses.current, 2, 'long-rest feature refreshed');
});

test('a long rest does not remove arbitrary conditions or effects', () => {
  const e = pc({ conditions: ['Poisoned', 'Prone'], tempEffects: [{ id: 't', name: 'Curse', durationHours: 100 }] });
  const s = reducer(world({ p: e }), { type: 'LONG_REST', entityIds: ['p'], at: 1 });
  assert.deepEqual([...s.entities.p.conditions], ['Poisoned', 'Prone'], 'conditions survive');
  assert.equal(s.entities.p.tempEffects.length, 1, 'a long-duration effect survives');
});

// ---- party reporting -----------------------------------------------------------
test('a party rest reports each individual failure', () => {
  const s = reducer(world({
    a: pc({ id: 'a', name: 'Able' }),
    b: pc({ id: 'b', name: 'Bo', hp: { current: 0, max: 30 } }),
    c: pc({ id: 'c', name: 'Cass', lastLongRestAt: 1000 }),
  }), { type: 'LONG_REST', entityIds: ['a', 'b', 'c'], at: 1000 + 3600 * 1000, enforceLimit: true });
  const log = texts(s);
  assert.match(log, /Able completed a long rest/);
  assert.match(log, /Bo did NOT rest: at 0 HP/);
  assert.match(log, /Cass did NOT rest: already rested/);
  // and the structured result is available to the UI
  assert.equal(s.lastRestResult.rested.length, 1);
  assert.equal(s.lastRestResult.skipped.length, 2);
});
