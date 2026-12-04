'use strict';
// The one authoritative HP transaction pipeline. Every damage/heal source flows
// through applyHpTransaction, which returns a structured result and the next
// entity. The key regression: ongoing (temp-effect / spell-effect) damage that
// reaches 0 HP produces the SAME state changes as attack damage.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { applyHpTransaction, reducer } = loadApp();
const plain = (x) => JSON.parse(JSON.stringify(x));

const pc = (over = {}) => ({ id: 't', type: 'PC', name: 'Hero', hp: { current: 20, max: 20 }, tempHp: 0, conditions: [], deathSaves: { successes: 0, failures: 0 }, ...over });

test('the result reports every required field', () => {
  const { result } = applyHpTransaction(pc({ hp: { current: 20, max: 20 } }), { delta: -7, type: 'Fire', source: 'Fireball', crit: true });
  for (const k of ['originalHp', 'tempAbsorbed', 'hpLost', 'hpRestored', 'newHp', 'newTempHp', 'reachedZero', 'massive', 'damageType', 'source', 'crit', 'concentrationCheck', 'deathSave', 'conditionsAdded', 'conditionsRemoved']) {
    assert.ok(k in result, `result has ${k}`);
  }
  assert.equal(result.originalHp, 20);
  assert.equal(result.damageType, 'Fire');
  assert.equal(result.source, 'Fireball');
  assert.equal(result.crit, true);
});

test('temporary HP is absorbed before real HP', () => {
  const { entity, result } = applyHpTransaction(pc({ tempHp: 5 }), { delta: -12 });
  assert.equal(result.tempAbsorbed, 5);
  assert.equal(result.hpLost, 7);
  assert.equal(result.newHp, 13);
  assert.equal(result.newTempHp, 0);
  assert.equal(entity.tempHp, 0);
  assert.equal(entity.hp.current, 13);
});

test('healing restores HP and reports the amount', () => {
  const { result } = applyHpTransaction(pc({ hp: { current: 8, max: 20 } }), { delta: 100 });
  assert.equal(result.hpRestored, 12, 'capped at max');
  assert.equal(result.newHp, 20);
});

test('reaching 0 downs a PC (Unconscious); a monster dies; an object breaks', () => {
  assert.deepEqual(plain(applyHpTransaction(pc({ hp: { current: 5, max: 20 } }), { delta: -5 }).entity.conditions), ['Unconscious']);
  assert.deepEqual(plain(applyHpTransaction({ id: 'm', type: 'Monster', hp: { current: 5, max: 10 }, conditions: [] }, { delta: -5 }).entity.conditions), ['Dead']);
  assert.deepEqual(plain(applyHpTransaction({ id: 'o', type: 'Object', hp: { current: 5, max: 10 }, conditions: [] }, { delta: -5 }).entity.conditions), ['Broken']);
});

test('massive damage and death-save consequences are reported', () => {
  const massive = applyHpTransaction(pc({ hp: { current: 20, max: 20 } }), { delta: -45, crit: true });
  assert.equal(massive.result.massive, true, 'overkill >= max HP');
  assert.deepEqual(plain(massive.result.deathSave), { failures: 3, instantDeath: true });
  const critAt0 = applyHpTransaction(pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious'] }), { delta: -3, crit: true });
  assert.deepEqual(plain(critAt0.result.deathSave), { failures: 2, instantDeath: false }, 'crit at 0 = 2 failures');
  const hitAt0 = applyHpTransaction(pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious'] }), { delta: -3 });
  assert.equal(hitAt0.result.deathSave.failures, 1, 'ordinary hit at 0 = 1 failure');
});

test('damage to a concentrating creature requires a concentration check', () => {
  const { result } = applyHpTransaction(pc({ concentratingOn: 'Bless' }), { delta: -12 });
  assert.ok(result.concentrationCheck);
  assert.equal(result.concentrationCheck.dc, 10, 'max(10, floor(12/2))');
  assert.equal(result.concentrationCheck.spell, 'Bless');
  const big = applyHpTransaction(pc({ concentratingOn: 'Web', hp: { current: 40, max: 40 } }), { delta: -30 });
  assert.equal(big.result.concentrationCheck.dc, 15, 'floor(30/2)');
});

test('healing above 0 wakes a downed creature and resets death saves', () => {
  const { entity, result } = applyHpTransaction(pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious', 'Prone'], deathSaves: { successes: 1, failures: 2 } }), { delta: 9 });
  assert.ok(result.conditionsRemoved.includes('Unconscious'));
  assert.ok(!entity.conditions.includes('Unconscious'));
  assert.ok(entity.conditions.includes('Prone'), 'unrelated conditions stay');
  assert.deepEqual(plain(entity.deathSaves), { successes: 0, failures: 0 });
});

test('source label does not change the state result (pipeline is authoritative)', () => {
  const a = applyHpTransaction(pc({ hp: { current: 6, max: 30 } }), { delta: -6, source: 'Sword' });
  const b = applyHpTransaction(pc({ hp: { current: 6, max: 30 } }), { delta: -6, source: 'ongoing effect' });
  assert.equal(a.entity.hp.current, b.entity.hp.current);
  assert.deepEqual(a.entity.conditions, b.entity.conditions);
});

// ---- The required regression: ongoing damage to 0 == attack damage to 0 ----
test('ongoing spell-effect damage reaching 0 HP causes the same state changes as attack damage', () => {
  const mk = () => pc({ hp: { current: 6, max: 30 } });
  // attack: direct ENTITY_HP_ADJUST for lethal damage
  let sA = { entities: { t: mk() } };
  sA = reducer(sA, { type: 'ENTITY_HP_ADJUST', id: 't', delta: -6, dmgType: 'Slashing', source: 'Sword' });
  const attackHp = sA.entities.t.hp.current;
  const attackCond = sA.entities.t.conditions;

  // ongoing: an activeSpellEffect that ticks 6 at end of turn, advanced one turn
  let sO = {
    entities: { t: mk(), other: { id: 'other', type: 'PC', hp: { current: 30, max: 30 }, conditions: [] } },
    activeSpellEffects: [{ id: 'fx', casterId: 'x', tick: { when: 'endTurn', count: 0, sides: 0, flat: 6, type: 'Fire' }, affectedEntityIds: ['t'] }],
    initiative: { entries: [{ entityId: 't' }, { entityId: 'other' }], turn: 0, round: 1 },
    movement: {},
  };
  sO = reducer(sO, { type: 'INIT_ADVANCE' });
  const ongoingHp = sO.entities.t.hp.current;
  const ongoingCond = sO.entities.t.conditions;

  assert.equal(ongoingHp, 0, 'ongoing tick brought it to 0');
  assert.equal(attackHp, ongoingHp, 'same HP as attack');
  assert.deepEqual(plain(attackCond), plain(ongoingCond), 'same conditions as attack');
  assert.ok(ongoingCond.includes('Unconscious'), 'ongoing damage downed the PC, like an attack');
});

test('temp-effect tick damage reaching 0 HP also downs the creature', () => {
  const withTick = pc({ hp: { current: 4, max: 30 }, tempEffects: [{ id: 'te', name: 'Poison', tickDamage: 4, tickType: 'Poison', turnsElapsed: 0, turnsLeft: 3 }] });
  let s = {
    entities: { t: withTick, other: { id: 'other', type: 'PC', hp: { current: 30, max: 30 }, conditions: [] } },
    activeSpellEffects: [],
    initiative: { entries: [{ entityId: 't' }, { entityId: 'other' }], turn: 0, round: 1 },
    movement: {},
  };
  s = reducer(s, { type: 'INIT_ADVANCE' });
  assert.equal(s.entities.t.hp.current, 0);
  assert.ok(s.entities.t.conditions.includes('Unconscious'), 'temp-effect poison downed the PC');
});
