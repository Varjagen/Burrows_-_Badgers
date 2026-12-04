'use strict';
// The complete 2014 death-and-dying state machine: turn-start death saves at
// DC 10, nat-1 = two failures, nat-20 = 1 HP, three successes stabilizes, three
// failures kills, damage at 0 causes failures (two on a crit), massive damage is
// instant death, healing resets, stable state, 1d4-hour recovery, and per-
// creature eligibility.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { applyDeathSave, entityUsesDeathSaves, stabilizedRecovery, applyHpTransaction, reducer } = loadApp();

const dying = (over = {}) => ({ id: 'd', type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 0, failures: 0 }, ...over });

test('a roll of 10+ is a success, under 10 a failure (DC 10)', () => {
  assert.equal(applyDeathSave(dying(), 10).result.successes, 1, '10 succeeds');
  assert.equal(applyDeathSave(dying(), 9).result.failures, 1, '9 fails');
  assert.equal(applyDeathSave(dying(), 15).result.outcome, 'success');
});

test('a natural 1 causes two failures', () => {
  const r = applyDeathSave(dying(), 1).result;
  assert.equal(r.failures, 2);
  assert.equal(r.nat1, true);
  assert.equal(r.outcome, 'critical failure');
});

test('a natural 20 restores 1 HP and wakes the creature', () => {
  const { entity, result } = applyDeathSave(dying({ deathSaves: { successes: 1, failures: 2 } }), 20);
  assert.equal(entity.hp.current, 1);
  assert.ok(!entity.conditions.includes('Unconscious'));
  assert.deepEqual(JSON.parse(JSON.stringify(entity.deathSaves)), { successes: 0, failures: 0 }, 'death saves reset');
  assert.equal(result.revived, true);
});

test('three successes stabilizes the creature', () => {
  const { entity, result } = applyDeathSave(dying({ deathSaves: { successes: 2, failures: 0 } }), 15);
  assert.ok(entity.conditions.includes('Stable'));
  assert.ok(entity.conditions.includes('Unconscious'), 'still unconscious at 0 HP');
  assert.equal(entity.hp.current, 0);
  assert.equal(result.stabilized, true);
});

test('three failures kills the creature', () => {
  const { entity, result } = applyDeathSave(dying({ deathSaves: { successes: 0, failures: 2 } }), 7);
  assert.ok(entity.conditions.includes('Dead'));
  assert.ok(!entity.conditions.includes('Unconscious'));
  assert.equal(result.died, true);
});

test('damage at 0 HP causes one failed death save; a crit causes two', () => {
  assert.equal(applyHpTransaction(dying(), { delta: -3 }).entity.deathSaves.failures, 1);
  assert.equal(applyHpTransaction(dying(), { delta: -3, crit: true }).entity.deathSaves.failures, 2);
  // a third failure from damage kills
  const dead = applyHpTransaction(dying({ deathSaves: { successes: 0, failures: 2 } }), { delta: -3 });
  assert.ok(dead.entity.conditions.includes('Dead'));
});

test('excess damage >= max HP is instant death', () => {
  const { entity, result } = applyHpTransaction({ id: 'p', type: 'PC', hp: { current: 20, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 } }, { delta: -45 });
  assert.equal(result.massive, true);
  assert.ok(entity.conditions.includes('Dead'));
  assert.equal(entity.deathSaves.failures, 3);
});

test('healing above 0 HP resets successes and failures and wakes the creature', () => {
  const { entity } = applyHpTransaction(dying({ deathSaves: { successes: 1, failures: 2 } }), { delta: 5 });
  assert.equal(entity.hp.current, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(entity.deathSaves)), { successes: 0, failures: 0 });
  assert.ok(!entity.conditions.includes('Unconscious'));
});

test('taking damage while stable restarts the dying process', () => {
  const stable = dying({ conditions: ['Unconscious', 'Stable'], deathSaves: { successes: 3, failures: 0 } });
  const { entity } = applyHpTransaction(stable, { delta: -4 });
  assert.ok(!entity.conditions.includes('Stable'), 'no longer stable');
  assert.ok(entity.conditions.includes('Unconscious'));
  assert.equal(entity.deathSaves.failures, 1, 'a hit while down is a failure');
});

test('a stable creature regains 1 HP after 1d4 hours', () => {
  const { entity, result } = stabilizedRecovery(dying({ conditions: ['Unconscious', 'Stable'], deathSaves: { successes: 3, failures: 0 } }), 3);
  assert.equal(entity.hp.current, 1);
  assert.ok(!entity.conditions.includes('Stable'));
  assert.ok(!entity.conditions.includes('Unconscious'));
  assert.equal(result.hours, 3);
});

test('eligibility: PCs by default, monsters not, GM can override either way', () => {
  assert.equal(entityUsesDeathSaves({ type: 'PC' }), true);
  assert.equal(entityUsesDeathSaves({ type: 'Monster' }), false);
  assert.equal(entityUsesDeathSaves({ type: 'Monster', usesDeathSaves: true }), true, 'GM opts a monster in');
  assert.equal(entityUsesDeathSaves({ type: 'PC', usesDeathSaves: false }), false, 'GM opts a PC out');
  assert.equal(entityUsesDeathSaves({ type: 'Object' }), false);
});

test('an ineligible creature dies outright at 0 HP; an opted-in NPC goes dying', () => {
  assert.ok(applyHpTransaction({ id: 'm', type: 'Monster', hp: { current: 5, max: 20 }, conditions: [] }, { delta: -5 }).entity.conditions.includes('Dead'));
  assert.ok(applyHpTransaction({ id: 'n', type: 'Monster', usesDeathSaves: true, hp: { current: 5, max: 20 }, conditions: [] }, { delta: -5 }).entity.conditions.includes('Unconscious'));
});

test('a dying creature makes a death save at the start of its turn (INIT_ADVANCE)', () => {
  let s = {
    entities: { d: dying(), o: { id: 'o', type: 'PC', hp: { current: 20, max: 20 }, conditions: [] } },
    initiative: { entries: [{ entityId: 'o' }, { entityId: 'd' }], turn: 0, round: 1 },
    movement: {}, chat: [],
  };
  s = reducer(s, { type: 'INIT_ADVANCE' }); // -> d's turn
  const ds = s.entities.d.deathSaves;
  const roll = s.entities.d.lastDeathSave;
  assert.ok(roll, 'the roll result is recorded');
  if (roll.nat20) {
    // a natural 20 restores 1 HP and clears the death saves entirely
    assert.equal(s.entities.d.hp.current, 1, 'nat 20 wakes the creature at 1 HP');
    assert.equal(ds.successes + ds.failures, 0, 'death saves reset on a nat 20');
  } else {
    assert.equal((ds.successes + ds.failures) >= 1, true, 'a death save was recorded');
  }
  assert.ok(s.chat.length >= 1, 'the death save is logged to the event feed');
});

test('DEATH_SAVE_ROLL and DEATH_STABILIZE_RECOVER reducers work', () => {
  let s = reducer({ entities: { d: dying({ deathSaves: { successes: 2, failures: 0 } }) } }, { type: 'DEATH_SAVE_ROLL', id: 'd', d20: 15 });
  assert.ok(s.entities.d.conditions.includes('Stable'), '3rd success -> stable');
  s = reducer(s, { type: 'DEATH_STABILIZE_RECOVER', id: 'd', hours: 2 });
  assert.equal(s.entities.d.hp.current, 1, 'recovered to 1 HP');
});
