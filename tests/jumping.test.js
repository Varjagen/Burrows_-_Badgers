'use strict';
// 2014 jumping. Long jump: STR score with a 10-ft running start, halved without.
// High jump: 3 + STR mod (min 0) with a running start, halved without. Jumping is
// NOT free movement - the distance is spent from the shared budget; and it is
// limited by the mover's remaining movement. Dash raises the budget. Includes an
// optional ledge-reach value, a grid conversion, and a GM override.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { jumpDistances, feetToSquares, moveBudget, reducer } = loadApp();

const mover = (str, over = {}) => ({ id: 'e', type: 'PC', conditions: [], stats: { str }, speeds: { walk: 30 }, ...over });

test('a running long jump equals the Strength score; standing is halved', () => {
  assert.equal(jumpDistances(mover(16), { running: true }).longJump, 16);
  assert.equal(jumpDistances(mover(16), { running: false }).longJump, 8);
  assert.equal(jumpDistances(mover(15), { running: false }).longJump, 7, 'floor(15/2)');
});

test('a running high jump is 3 + STR mod (min 0); standing is halved', () => {
  const j = jumpDistances(mover(16), { running: true }); // mod +3 -> 6
  assert.equal(j.highJump, 6);
  assert.equal(jumpDistances(mover(16), { running: false }).highJump, 3, 'half of 6');
  assert.equal(j.reach, 9, 'high jump + 3 ft ledge reach');
});

test('low Strength floors the high jump at 0', () => {
  // STR 6 -> mod -2 -> 3 + (-2) = 1 running, floor(1/2) = 0 standing
  assert.equal(jumpDistances(mover(6), { running: true }).highJump, 1);
  assert.equal(jumpDistances(mover(6), { running: false }).highJump, 0);
  assert.equal(jumpDistances(mover(6), { running: true }).longJump, 6);
});

test('jumping is not free: the distance is spent from movement', () => {
  let s = { entities: { e: mover(16) }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0, jumpPending: true, jumpRunning: true } };
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 16 });
  assert.equal(s.movement.usedFt, 16, 'the whole leap counts against movement');
  assert.equal(s.movement.jumpPending, false, 'the armed jump is consumed');
});

test('a jump is clamped to the maximum jump distance', () => {
  let s = { entities: { e: mover(16) }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0, jumpPending: true, jumpRunning: true } };
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 30 }); // long jump max is 16
  assert.equal(s.movement.usedFt, 16);
});

test('a jump cannot exceed the remaining movement (insufficient budget)', () => {
  // STR 16 (long jump 16) but only 5 ft of walk left
  let s = { entities: { e: mover(16) }, movement: { entityId: 'e', mode: 'walk', usedFt: 25, dashCount: 0, jumpPending: true, jumpRunning: true } };
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 16 });
  assert.equal(s.movement.usedFt, 30, 'only the remaining 5 ft could be used');
});

test('Dash increases the budget, allowing a longer total move including a jump', () => {
  // walked 30 (full walk), then Dash gives another 30. A STR 16 running long jump
  // (16) now fits within the remaining 30.
  let s = { entities: { e: mover(16) }, movement: { entityId: 'e', mode: 'walk', usedFt: 30, dashCount: 1, jumpPending: true, jumpRunning: true } };
  assert.equal(moveBudget(mover(16), s.movement).remainingFt, 30, 'a dash refilled the budget');
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 16 });
  assert.equal(s.movement.usedFt, 46, 'the jump was spent from the dashed budget');
});

test('grid conversion turns feet into whole 5-ft squares', () => {
  assert.equal(feetToSquares(15), 3);
  assert.equal(feetToSquares(12), 2, 'rounds down');
  assert.equal(feetToSquares(16), 3);
  assert.equal(feetToSquares(10, 10), 1, 'custom square size');
});

test('the GM may override normal jump limits', () => {
  const j = jumpDistances(mover(10), { running: false, override: { long: 40, high: 20 } });
  assert.equal(j.longJump, 40);
  assert.equal(j.highJump, 20);
  // and the override raises the reducer clamp too
  let s = { entities: { e: mover(10) }, movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 2, jumpPending: true, jumpRunning: false, jumpOverride: { long: 40 } } };
  s = reducer(s, { type: 'MOVEMENT_USE', addFt: 40 });
  assert.equal(s.movement.usedFt, 40, 'override lets the leap exceed the normal STR limit');
});
