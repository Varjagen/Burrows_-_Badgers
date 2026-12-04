'use strict';
// Combat rules: a natural 1 to-hit always misses (even over AC); a natural 20
// always hits. Healing wakes a downed creature and resets its death saves. An
// Unconscious creature has 0 speed in every mode.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { resolveHit, isNat1, isNat20, reducer, deriveSpeeds } = loadApp();

test('a natural 1 misses even when the modified total clears the AC', () => {
  assert.equal(resolveHit(false, true, 25, 10), false, 'nat 1 with +mods over AC still misses');
  assert.equal(resolveHit(false, true, 5, 30), false);
});

test('a natural 20 hits even when the total is under the AC', () => {
  assert.equal(resolveHit(true, false, 2, 30), true);
});

test('otherwise, the modified total is compared to the AC', () => {
  assert.equal(resolveHit(false, false, 18, 15), true);
  assert.equal(resolveHit(false, false, 14, 15), false);
  assert.equal(resolveHit(false, false, 15, 15), true, 'ties hit');
});

test('with no attack roll or unknown AC, it hits (handled elsewhere)', () => {
  assert.equal(resolveHit(false, false, null, 15), true);
  assert.equal(resolveHit(false, false, 20, null), true);
});

test('nat-1 / nat-20 are read off the effective die (advantage/disadvantage)', () => {
  assert.equal(isNat1('disadvantage', 15, 1), true, 'disadvantage takes the 1');
  assert.equal(isNat1('advantage', 1, 15), false, 'advantage takes the 15');
  assert.equal(isNat1('normal', 1, 20), true);
  assert.equal(isNat20('advantage', 1, 20), true, 'advantage takes the 20');
  assert.equal(isNat20('disadvantage', 20, 3), false, 'disadvantage takes the 3');
  assert.equal(isNat1(null, null, null), false, 'no roll is not a nat 1');
});

test('healing a downed PC clears Unconscious and resets death saves', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } } } };
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'pc', delta: 8 });
  assert.equal(s.entities.pc.hp.current, 8);
  assert.ok(!s.entities.pc.conditions.includes('Unconscious'), 'wakes up');
  assert.equal(s.entities.pc.deathSaves.successes, 0, 'successes reset');
  assert.equal(s.entities.pc.deathSaves.failures, 0, 'failures reset');
});

test('taking lethal damage still drops a PC Unconscious', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 5, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 } } } };
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'pc', delta: -9 });
  assert.equal(s.entities.pc.hp.current, 0);
  assert.ok(s.entities.pc.conditions.includes('Unconscious'));
});

test('an Unconscious creature has 0 speed in every mode', () => {
  const out = deriveSpeeds({ speed: 30, speeds: { walk: 30, fly: 60, swim: 20 }, conditions: ['Unconscious'], type: 'PC' });
  assert.equal(out.walk, 0);
  assert.equal(out.fly, 0);
  assert.equal(out.swim, 0);
  // conscious keeps its speeds
  const up = deriveSpeeds({ speed: 30, speeds: { walk: 30, fly: 60 }, conditions: [], type: 'PC' });
  assert.equal(up.walk, 30);
  assert.equal(up.fly, 60);
});
