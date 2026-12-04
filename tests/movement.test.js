'use strict';
// 2014 movement: all modes draw from ONE shared per-turn budget. usedFt is the
// allowance already consumed and is shared across modes, so switching modes never
// refreshes it. Difficult terrain / crawling raise the cost; Dash adds a full
// speed's worth (and multiple Dashes stack).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { moveBudget, moveModeSpeed, reducer, movementReset } = loadApp();

const flier = (over = {}) => ({ id: 'e', type: 'PC', conditions: [], stats: { str: 14 }, speeds: { walk: 30, fly: 60 }, ...over });

test('remaining distance comes from the shared budget for the active mode', () => {
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, dashCount: 0 }).remainingFt, 30);
  assert.equal(moveBudget(flier(), { mode: 'fly', usedFt: 0, dashCount: 0 }).remainingFt, 60);
});

test('switching modes does NOT refresh movement (usedFt is shared)', () => {
  // walked 20 ft, then switch to fly: only 60 - 20 = 40 ft of flight remain
  const afterWalk = { mode: 'fly', usedFt: 20, dashCount: 0 };
  assert.equal(moveBudget(flier(), afterWalk).remainingFt, 40);
  // and switching back to walk leaves 30 - 20 = 10
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 20, dashCount: 0 }).remainingFt, 10);
});

test('Dash adds a full speed; multiple Dashes stack', () => {
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, dashCount: 1 }).remainingFt, 60);
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, dashCount: 2 }).remainingFt, 90);
  // via the reducer
  let s = { entities: { e: flier() }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0 } };
  s = reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'dash' });
  s = reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'dash' });
  assert.equal(s.movement.dashCount, 2);
  assert.equal(moveBudget(flier(), s.movement).remainingFt, 90);
});

test('difficult terrain doubles the cost of movement', () => {
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, difficultTerrain: true }).remainingFt, 15);
  // crawling (Prone) also doubles; both together triple
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, prone: true }).remainingFt, 15);
  assert.equal(moveBudget(flier(), { mode: 'walk', usedFt: 0, difficultTerrain: true, prone: true }).remainingFt, 10);
});

test('MOVEMENT_USE spends allowance at the current cost multiplier', () => {
  let s = { entities: { e: flier() }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0, difficultTerrain: true } };
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 10 }); // 10 ground ft x2 = 20 allowance
  assert.equal(s.movement.usedFt, 20);
  assert.equal(moveBudget(flier(), s.movement).remainingFt, 5); // (30-20)/2
});

test('climbing/swimming without a matching speed costs double; with one, normal', () => {
  const noSpeed = flier(); // no climb/swim speed
  assert.equal(moveModeSpeed(noSpeed, 'climb').extraCost, 1);
  assert.equal(moveBudget(noSpeed, { mode: 'climb', usedFt: 0 }).remainingFt, 15); // walk 30 at 2x
  const climber = flier({ speeds: { walk: 30, climb: 30 } });
  assert.equal(moveModeSpeed(climber, 'climb').extraCost, 0);
  assert.equal(moveBudget(climber, { mode: 'climb', usedFt: 0 }).remainingFt, 30);
});

test('burrow requires a burrow speed', () => {
  assert.equal(moveModeSpeed(flier(), 'burrow').ok, false);
  const digger = flier({ speeds: { walk: 30, burrow: 20 } });
  assert.equal(moveBudget(digger, { mode: 'burrow', usedFt: 0 }).remainingFt, 20);
  // reducer refuses to switch to burrow without a speed
  let s = { entities: { e: flier() }, movement: { entityId: 'e', mode: 'walk', usedFt: 0 } };
  s = reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'burrow' });
  assert.equal(s.movement.mode, 'walk', 'stayed walking - no burrow speed');
});

test('standing from prone costs half speed and clears the Prone condition', () => {
  let s = { entities: { e: flier({ conditions: ['Prone'] }) }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, prone: true } };
  s = reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'stand' });
  assert.equal(s.movement.usedFt, 15, 'half of 30');
  assert.ok(!s.entities.e.conditions.includes('Prone'));
  assert.equal(s.movement.prone, false);
});

test('movement resets to a fresh full budget at the start of a turn', () => {
  const state = { entities: { e: flier() }, tokens: {}, currentMapId: 'm', initiative: { active: true, entries: [{ entityId: 'e' }], turn: 0 } };
  const mv = movementReset(state, state.initiative);
  assert.equal(mv.entityId, 'e');
  assert.equal(mv.usedFt, 0);
  assert.equal(mv.dashCount, 0);
  assert.equal(mv.difficultTerrain, false);
  assert.equal(moveBudget(flier(), mv).remainingFt, 30);
});
