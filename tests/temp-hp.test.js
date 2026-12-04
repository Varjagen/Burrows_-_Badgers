'use strict';
// Full 2014 temporary-HP rules, integrated with the HP transaction pipeline:
// separate pool, damage burns it first, it does NOT stack (keep/replace choice),
// healing never restores it, it can sit on a creature at 0 HP without waking it,
// and it persists until depleted or a long rest.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { grantTempHp, applyHpTransaction, reducer } = loadApp();

test('temporary HP does not stack - the more favorable pool is kept by default', () => {
  assert.equal(grantTempHp({ tempHp: 5 }, 8).entity.tempHp, 8, 'new higher grant wins');
  assert.equal(grantTempHp({ tempHp: 10 }, 8).entity.tempHp, 10, 'existing higher pool kept');
  assert.equal(grantTempHp({ tempHp: 0 }, 7).entity.tempHp, 7, 'first grant');
});

test('the creature can explicitly keep or replace its temporary HP', () => {
  assert.equal(grantTempHp({ tempHp: 10 }, 8, 'replace').entity.tempHp, 8);
  assert.equal(grantTempHp({ tempHp: 5 }, 8, 'keep').entity.tempHp, 5);
  const r = grantTempHp({ tempHp: 5 }, 8);
  assert.equal(r.result.conflict, true, 'a real choice existed (both pools non-zero, different)');
  assert.equal(r.result.previousTempHp, 5);
  assert.equal(r.result.grantedTempHp, 8);
});

test('damage burns through temporary HP before current HP', () => {
  const { result } = applyHpTransaction({ id: 'a', type: 'PC', hp: { current: 20, max: 20 }, tempHp: 6, conditions: [] }, { delta: -10 });
  assert.equal(result.tempAbsorbed, 6);
  assert.equal(result.hpLost, 4);
  assert.equal(result.newHp, 16);
  assert.equal(result.newTempHp, 0);
});

test('damage smaller than the temp pool leaves current HP untouched', () => {
  const { result } = applyHpTransaction({ id: 'a', type: 'PC', hp: { current: 20, max: 20 }, tempHp: 6, conditions: [] }, { delta: -4 });
  assert.equal(result.tempAbsorbed, 4);
  assert.equal(result.hpLost, 0);
  assert.equal(result.newHp, 20);
  assert.equal(result.newTempHp, 2);
});

test('healing does not restore temporary HP', () => {
  const { entity } = applyHpTransaction({ id: 'h', type: 'PC', hp: { current: 5, max: 20 }, tempHp: 3, conditions: [] }, { delta: 10 });
  assert.equal(entity.hp.current, 15, 'HP healed');
  assert.equal(entity.tempHp, 3, 'temp HP unchanged by healing');
});

test('temporary HP can be granted at 0 HP but does not restore consciousness', () => {
  const downed = { id: 'd', type: 'PC', hp: { current: 0, max: 20 }, tempHp: 0, conditions: ['Unconscious'], deathSaves: { successes: 0, failures: 1 } };
  const { entity } = grantTempHp(downed, 10);
  assert.equal(entity.tempHp, 10, 'temp HP granted');
  assert.equal(entity.hp.current, 0, 'still at 0 HP');
  assert.ok(entity.conditions.includes('Unconscious'), 'still unconscious');
  // via the reducer action
  let s = reducer({ entities: { d: downed } }, { type: 'ENTITY_TEMP_HP_GRANT', id: 'd', amount: 10 });
  assert.equal(s.entities.d.tempHp, 10);
  assert.ok(s.entities.d.conditions.includes('Unconscious'));
});

test('temporary HP persists across damage that does not deplete it', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 20, max: 20 }, tempHp: 8, conditions: [], deathSaves: { successes: 0, failures: 0 } } } };
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'pc', delta: -3 });
  assert.equal(s.entities.pc.tempHp, 5, 'partial pool remains');
  assert.equal(s.entities.pc.hp.current, 20, 'HP untouched');
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'pc', delta: -2 });
  assert.equal(s.entities.pc.tempHp, 3, 'pool keeps draining');
});

test('a long rest clears temporary HP', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 20, max: 20 }, tempHp: 8, conditions: [], deathSaves: { successes: 0, failures: 0 } } } };
  s = reducer(s, { type: 'LONG_REST', entityIds: ['pc'] });
  assert.equal(s.entities.pc.tempHp, 0);
});

test('a short rest does NOT clear temporary HP (persists)', () => {
  let s = { entities: { pc: { id: 'pc', type: 'PC', hp: { current: 10, max: 20 }, tempHp: 6, conditions: [], deathSaves: { successes: 0, failures: 0 } } } };
  s = reducer(s, { type: 'SHORT_REST', entityIds: ['pc'] });
  assert.equal(s.entities.pc.tempHp, 6, 'temp HP survives a short rest');
});

test('ENTITY_TEMP_HP_SET sets the pool directly (UI edit)', () => {
  let s = reducer({ entities: { pc: { id: 'pc', type: 'PC', hp: { current: 10, max: 20 }, tempHp: 0, conditions: [] } } }, { type: 'ENTITY_TEMP_HP_SET', id: 'pc', value: 12 });
  assert.equal(s.entities.pc.tempHp, 12);
  // negative clamps to 0
  s = reducer(s, { type: 'ENTITY_TEMP_HP_SET', id: 'pc', value: -5 });
  assert.equal(s.entities.pc.tempHp, 0);
});
