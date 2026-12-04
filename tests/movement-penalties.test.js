'use strict';
// 2014 movement penalties: climbing/swimming without a matching speed, difficult
// terrain (non-stacking), standing from prone, crawling, and squeezing (movement
// + combat), plus features that remove these penalties.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { moveBudget, moveModeSpeed, movementTraits, squeezeCombatMods, entityAttackAdvMode, reducer } = loadApp();

const base = (over = {}) => ({ id: 'e', type: 'PC', conditions: [], stats: { str: 12 }, speeds: { walk: 30 }, abilities: '', ...over });

test('climbing without a climb speed costs 1 extra foot per foot; with a climb speed it does not', () => {
  assert.equal(moveModeSpeed(base(), 'climb').extraCost, 1);
  assert.equal(moveBudget(base(), { mode: 'climb', usedFt: 0 }).remainingFt, 15); // walk 30 at x2
  const climber = base({ speeds: { walk: 30, climb: 25 } });
  assert.equal(moveModeSpeed(climber, 'climb').extraCost, 0);
  assert.equal(moveBudget(climber, { mode: 'climb', usedFt: 0 }).remainingFt, 25);
});

test('swimming without a swim speed costs 1 extra foot per foot; with a swim speed it does not', () => {
  assert.equal(moveBudget(base(), { mode: 'swim', usedFt: 0 }).remainingFt, 15);
  const swimmer = base({ speeds: { walk: 30, swim: 20 } });
  assert.equal(moveBudget(swimmer, { mode: 'swim', usedFt: 0 }).remainingFt, 20);
});

test('difficult terrain costs 1 extra foot per foot', () => {
  assert.equal(moveBudget(base(), { mode: 'walk', usedFt: 0, difficultTerrain: true }).remainingFt, 15);
});

test('multiple sources of difficult terrain do NOT stack, unless a rule says so', () => {
  assert.equal(moveBudget(base(), { mode: 'walk', usedFt: 0, difficultSources: 3 }).remainingFt, 15, 'three sources still only +1');
  assert.equal(moveBudget(base(), { mode: 'walk', usedFt: 0, difficultSources: 3, stackDifficult: true }).remainingFt, 7, 'floor(30/4) when a rule stacks them');
});

test('standing from prone costs half the creature\'s speed', () => {
  let s = { entities: { e: base({ conditions: ['Prone'] }) }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, prone: true } };
  s = reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'stand' });
  assert.equal(s.movement.usedFt, 15, 'half of 30');
  assert.ok(!s.entities.e.conditions.includes('Prone'));
});

test('crawling costs 1 extra foot per foot, and stacks with difficult terrain', () => {
  assert.equal(moveBudget(base({ conditions: ['Prone'] }), { mode: 'walk', usedFt: 0 }).remainingFt, 15);
  assert.equal(moveBudget(base({ conditions: ['Prone'] }), { mode: 'walk', usedFt: 0, difficultTerrain: true }).remainingFt, 10, 'floor(30/3)');
});

test('squeezing uses the 2014 movement and combat penalties', () => {
  // movement: +1 ft per foot
  assert.equal(moveBudget(base({ conditions: ['Squeezing'] }), { mode: 'walk', usedFt: 0 }).remainingFt, 15);
  // combat: disadvantage on own attacks & Dex saves, attackers have advantage
  const sc = squeezeCombatMods(base({ conditions: ['Squeezing'] }));
  assert.deepEqual({ a: sc.attackDisadvantage, d: sc.dexSaveDisadvantage, t: sc.attackedWithAdvantage }, { a: true, d: true, t: true });
  assert.equal(entityAttackAdvMode(base({ conditions: ['Squeezing'] })), 'disadvantage');
  // the reducer toggle sets the Squeezing condition (so it reaches combat too)
  let s = reducer({ entities: { e: base() }, movement: { entityId: 'e', mode: 'walk', usedFt: 0 } }, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'squeeze' });
  assert.ok(s.entities.e.conditions.includes('Squeezing'));
});

test('a feature that ignores difficult terrain removes the penalty', () => {
  const sticky = base({ abilities: 'Sticky Feet. This creature ignores difficult terrain.' });
  assert.equal(movementTraits(sticky).ignoreDifficult, true);
  assert.equal(moveBudget(sticky, { mode: 'walk', usedFt: 0, difficultTerrain: true }).remainingFt, 30);
  // structured flag works too
  assert.equal(moveBudget(base({ moveTraits: { ignoreDifficult: true } }), { mode: 'walk', usedFt: 0, difficultTerrain: true }).remainingFt, 30);
});

test('Spider Climb removes the climb penalty; a swim feature removes the swim penalty', () => {
  assert.equal(moveBudget(base({ abilities: 'Spider Climb.' }), { mode: 'climb', usedFt: 0 }).remainingFt, 30);
  assert.equal(moveBudget(base({ abilities: 'Slick Coat. No speed penalty while swimming.' }), { mode: 'swim', usedFt: 0 }).remainingFt, 30);
});

test('a feature to move through tight spaces removes the squeeze penalties', () => {
  const slender = base({ conditions: ['Squeezing'], abilities: 'Slender Build. Can move through spaces as small as 1 ft. wide without squeezing.' });
  assert.equal(movementTraits(slender).ignoreSqueeze, true);
  assert.equal(moveBudget(slender, { mode: 'walk', usedFt: 0 }).remainingFt, 30, 'no movement penalty');
  assert.equal(squeezeCombatMods(slender).squeezing, false, 'no combat penalty');
  assert.equal(entityAttackAdvMode(slender), 'normal');
});
