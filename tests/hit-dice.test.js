'use strict';
// 2014 Hit Dice short-rest healing: spend dice one at a time (roll + CON mod,
// minimum 0, capped at max HP), multiclass pools, no automatic short-rest heal,
// short-rest resource/pact restoration, and long-rest Hit Dice recovery.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { spendHitDie, migrateHitDice, remainingHitDice, totalHitDice, recoverHitDicePools, hitDieForClass, parseHitDiceString, reducer } = loadApp();

test('spending a Hit Die heals roll + CON modifier and marks it spent', () => {
  const pc = { type: 'PC', hp: { current: 10, max: 40 }, stats: { con: 14 }, hitDicePools: [{ sides: 8, max: 3, spent: 0 }] };
  const { entity, result } = spendHitDie(pc, 8, 5); // 5 + CON +2 = 7
  assert.equal(result.heal, 7);
  assert.equal(result.newHp, 17);
  assert.equal(entity.hitDicePools[0].spent, 1);
  assert.equal(result.remaining, 2);
});

test('multiclass pools are spent independently', () => {
  const pc = { type: 'PC', hp: { current: 5, max: 60 }, stats: { con: 12 }, hitDicePools: [{ sides: 8, max: 3, spent: 0 }, { sides: 10, max: 2, spent: 0 }] };
  const { entity, result } = spendHitDie(pc, 10, 7); // 7 + CON +1 = 8
  assert.equal(result.heal, 8);
  assert.equal(entity.hitDicePools.find(p => p.sides === 10).spent, 1);
  assert.equal(entity.hitDicePools.find(p => p.sides === 8).spent, 0, 'the d8 pool is untouched');
  assert.equal(remainingHitDice(entity), 4);
});

test('a negative CON modifier still heals at least 0 (never negative)', () => {
  const frail = { type: 'PC', hp: { current: 10, max: 40 }, stats: { con: 6 }, hitDicePools: [{ sides: 6, max: 2, spent: 0 }] }; // CON -2
  const { result } = spendHitDie(frail, 6, 1); // 1 + (-2) = -1 -> min 0
  assert.equal(result.heal, 0);
  assert.equal(result.newHp, 10, 'HP unchanged');
});

test('healing never exceeds maximum HP', () => {
  const nearFull = { type: 'PC', hp: { current: 38, max: 40 }, stats: { con: 14 }, hitDicePools: [{ sides: 8, max: 1, spent: 0 }] };
  const { result } = spendHitDie(nearFull, 8, 8); // 8 + 2 = 10, capped
  assert.equal(result.newHp, 40);
  assert.equal(result.healed, 2, 'only the HP up to max is restored');
});

test('no die is spent when none of that size remain', () => {
  const spent = { type: 'PC', hp: { current: 10, max: 40 }, stats: { con: 14 }, hitDicePools: [{ sides: 8, max: 2, spent: 2 }] };
  const r = spendHitDie(spent, 8, 5);
  assert.equal(r.result.ok, false);
  assert.equal(r.entity.hp.current, 10, 'no healing');
  // wrong size also fails
  assert.equal(spendHitDie({ type: 'PC', hp: { current: 1, max: 9 }, hitDicePools: [{ sides: 8, max: 1, spent: 0 }] }, 12, 5).result.ok, false);
});

test('SPEND_HIT_DIE reducer applies the spend', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 10, max: 40 }, conditions: [], stats: { con: 14 }, hitDicePools: [{ sides: 8, max: 3, spent: 0 }] } } };
  s = reducer(s, { type: 'SPEND_HIT_DIE', id: 'pc', sides: 8, roll: 6 });
  assert.equal(s.entities.pc.hp.current, 18); // 10 + 6 + 2
  assert.equal(s.entities.pc.hitDicePools[0].spent, 1);
});

test('a short rest does NOT auto-heal, but restores short-rest resources and Pact slots', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 10, max: 40 }, conditions: [], hitDicePools: [{ sides: 8, max: 3, spent: 1 }], pactSlots: { max: 2, used: 2 } } } };
  s = reducer(s, { type: 'SHORT_REST', entityIds: ['pc'] });
  assert.equal(s.entities.pc.hp.current, 10, 'no automatic half-max healing');
  assert.equal(s.entities.pc.pactSlots.used, 0, 'Pact Magic slots restored');
  assert.equal(s.entities.pc.hitDicePools[0].spent, 1, 'Hit Dice are not auto-restored by a short rest');
});

test('a long rest recovers up to half the total Hit Dice (min 1)', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 10, max: 40 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, hitDicePools: [{ sides: 8, max: 6, spent: 6 }] } } };
  s = reducer(s, { type: 'LONG_REST', entityIds: ['pc'] });
  assert.equal(6 - s.entities.pc.hitDicePools[0].spent, 3, 'half of 6 recovered');
  const s2 = reducer({ entities: { pc: { id: 'pc', type: 'PC', hp: { current: 5, max: 40 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, hitDicePools: [{ sides: 10, max: 1, spent: 1 }] } } }, { type: 'LONG_REST', entityIds: ['pc'] });
  assert.equal(s2.entities.pc.hitDicePools[0].spent, 0, 'at least 1 recovered');
});

test('migration derives pools from class + level, parses strings, and skips monsters', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(migrateHitDice({ type: 'PC', class: 'Fighter', level: 5 }).hitDicePools)), [{ sides: 10, max: 5, spent: 0 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(migrateHitDice({ type: 'PC', hitDice: '3d8 + 2d10' }).hitDicePools)), [{ sides: 8, max: 3, spent: 0 }, { sides: 10, max: 2, spent: 0 }]);
  assert.equal(migrateHitDice({ type: 'Monster' }).hitDicePools.length, 0);
  assert.equal(hitDieForClass('Barbarian'), 12);
  assert.equal(hitDieForClass('Wizard'), 6);
  assert.equal(parseHitDiceString('3d8').length, 1);
});

test('total and remaining Hit Dice counts are correct', () => {
  const pc = { hitDicePools: [{ sides: 8, max: 3, spent: 1 }, { sides: 10, max: 2, spent: 2 }] };
  assert.equal(totalHitDice(pc), 5);
  assert.equal(remainingHitDice(pc), 2, '3-1 + 2-2');
});
