'use strict';
// General spell-effect scheduler: trigger kinds, once-per-turn limits (so moving
// through several cells of one zone fires once), entry via normal movement,
// forced movement and teleportation, start/end-of-turn triggers, repeated saves,
// action-based escapes, average-vs-rolled damage, the central HP pipeline, and
// concentration cleanup.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, rollEffectDamage, effectFiredThisTurn, effectsContaining, baseEconomy } = A;

const target = (over = {}) => ({ id: 't', name: 'Rat', type: 'Monster', hp: { current: 100, max: 100 }, conditions: [], stats: { dex: 10, wis: 10, str: 10 }, economy: baseEconomy(), ...over });
const caster = () => ({ id: 'c', name: 'Mage', type: 'PC', hp: { current: 30, max: 30 }, conditions: [], concentratingOn: 'Spirit Guardians' });
const zone = (over = {}) => ({
  id: 'z1', casterId: 'c', spellName: 'Spirit Guardians', mapId: 'm', trigger: 'enterArea', oncePerTurn: true,
  points: [[0, 0], [100, 0], [100, 100], [0, 100]],
  damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' }, save: { ability: 'wis', dc: 14, half: true }, ...over,
});
const base = () => ({
  entities: { t: target(), c: caster() },
  tokens: { tk: { id: 'tk', entityId: 't', mapId: 'm', x: 50, y: 50 } },
  chat: [], initiative: { active: true, entries: [{ entityId: 't' }, { entityId: 'c' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, table: {}, currentMapId: 'm',
});
const withZone = (z = zone()) => reducer(base(), { type: 'EFFECT_SCHEDULE', effect: z });

test('effects schedule on the supported triggers and reject unknown ones', () => {
  const kinds = ['onCast', 'onAppear', 'enterArea', 'startTurnInArea', 'endTurnInArea', 'casterStartTurn', 'casterEndTurn', 'repeatSave', 'escapeAction'];
  let s = base();
  // no damage here: onCast/onAppear fire immediately, and damaging the caster
  // would end their concentration (correctly clearing their own effects)
  for (const k of kinds) s = reducer(s, { type: 'EFFECT_SCHEDULE', effect: zone({ id: `k_${k}`, trigger: k, damage: null, save: null }) });
  assert.equal(s.scheduledEffects.length, kinds.length, 'every trigger kind schedules');
  const bad = reducer(s, { type: 'EFFECT_SCHEDULE', effect: zone({ id: 'bad', trigger: 'nonsense' }) });
  assert.ok(!bad.scheduledEffects.some(e => e.id === 'bad'), 'an unknown trigger is rejected');
});

test('entering an area fires the effect and damages through the HP pipeline', () => {
  let s = withZone();
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 87, '3d8 average = 13');
  assert.ok(s.entities.t.lastHpTxn, 'damage went through the central HP pipeline');
  assert.ok(s.chat.some(m => /Spirit Guardians/.test(m.text)));
});

test('moving through several cells of one zone triggers only once per turn', () => {
  let s = withZone();
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  const afterFirst = s.entities.t.hp.current;
  // the mover crosses more cells of the same zone in the same turn
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, afterFirst, 'no duplicate damage');
  assert.equal(effectFiredThisTurn(s, zone(), 't', 'enterArea'), true);
});

test('forced movement and teleportation into the area still trigger it (once)', () => {
  // forced movement into the zone
  let s = withZone();
  // v25.1: `TOKEN_FORCE_MOVE` deleted; the live forced path is MOVE_TOKEN with
  // `kind: 'forced'` (CONTRACT 11il).
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tk', toX: 60, toY: 60, isDM: true, kind: 'forced' } });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 87, 'forced entry triggers the effect');
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 87, 'still only once this turn');
  // teleporting in also triggers, once
  // v25.6: `TOKEN_TELEPORT` deleted; the live teleport is MOVE_TOKEN with
  // `kind: 'teleport'`, which a cast of Misty Step now reaches (CONTRACT 11iq).
  let s2 = withZone();
  s2 = reducer(s2, { type: 'MOVE_TOKEN', request: { tokenId: 'tk', toX: 40, toY: 40, isDM: true, kind: 'teleport' } });
  s2 = reducer(s2, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s2.entities.t.hp.current, 87, 'teleport entry triggers the effect');
});

test('a new turn allows the effect to trigger again (repeated entry)', () => {
  let s = withZone();
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 87);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // next turn
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 74, 'fires again on the new turn');
});

test('start-of-turn and end-of-turn triggers are tracked independently', () => {
  let s = reducer(base(), { type: 'EFFECT_SCHEDULE', effect: zone({ id: 'start', trigger: 'startTurnInArea' }) });
  s = reducer(s, { type: 'EFFECT_SCHEDULE', effect: zone({ id: 'end', trigger: 'endTurnInArea' }) });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'start', entityId: 't', d20: 1, average: true });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'end', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 74, 'both fired (13 + 13)');
  // each still respects its own once-per-turn limit
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'start', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 74);
});

test('an effect may opt out of the once-per-turn limit', () => {
  let s = withZone(zone({ oncePerTurn: false }));
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1, average: true });
  assert.equal(s.entities.t.hp.current, 74, 'fired twice');
});

test('recurring damage rolls real dice unless the GM selects average', () => {
  // average is deterministic
  assert.equal(rollEffectDamage({ count: 3, sides: 8, flat: 0 }, { average: true }), 13);
  assert.equal(rollEffectDamage({ count: 2, sides: 6, flat: 2 }, { average: true }), 9);
  // rolled damage varies and stays in range
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const d = rollEffectDamage({ count: 3, sides: 8, flat: 0 });
    assert.ok(d >= 3 && d <= 24, 'within 3d8');
    seen.add(d);
  }
  assert.ok(seen.size > 1, 'actual dice are rolled, not a fixed average');
  // the GM table setting drives it
  let s = reducer({ ...base(), table: { averageDamage: true } }, { type: 'EFFECT_SCHEDULE', effect: zone() });
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 1 });
  assert.equal(s.entities.t.hp.current, 87, 'table setting selected average');
});

test('a successful save halves the damage', () => {
  let s = withZone();
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 't', d20: 20, average: true });
  assert.equal(s.entities.t.hp.current, 94, 'half of 13 = 6');
});

test('a repeated saving throw can end the effect', () => {
  const held = zone({ id: 'z2', trigger: 'endTurnInArea', condition: 'Restrained', targetIds: ['t'] });
  let s = withZone(held);
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z2', entityId: 't', d20: 1, average: true });
  assert.ok(s.entities.t.conditions.includes('Restrained'));
  const failed = reducer(s, { type: 'EFFECT_REPEAT_SAVE', effectId: 'z2', entityId: 't', d20: 1 });
  assert.ok(failed.entities.t.conditions.includes('Restrained'), 'a failed save keeps it');
  const passed = reducer(s, { type: 'EFFECT_REPEAT_SAVE', effectId: 'z2', entityId: 't', d20: 20 });
  assert.ok(!passed.entities.t.conditions.includes('Restrained'), 'a successful save ends it');
});

test('an action-based escape costs the action and can free the target', () => {
  const held = zone({ id: 'z3', trigger: 'endTurnInArea', condition: 'Restrained', escapeDc: 10, targetIds: ['t'] });
  let s = withZone(held);
  s = reducer(s, { type: 'EFFECT_FIRE', effectId: 'z3', entityId: 't', d20: 1, average: true });
  const escaped = reducer(s, { type: 'EFFECT_ESCAPE', effectId: 'z3', entityId: 't', skill: 'Athletics', d20: 20 });
  assert.ok(!escaped.entities.t.conditions.includes('Restrained'));
  assert.equal(escaped.entities.t.economy.action, true, 'the escape spent the action');
  // with no action left the attempt is refused
  const noAction = { ...s, entities: { ...s.entities, t: { ...s.entities.t, economy: { ...baseEconomy(), action: true } } } };
  const blocked = reducer(noAction, { type: 'EFFECT_ESCAPE', effectId: 'z3', entityId: 't', d20: 20 });
  assert.ok(blocked.entities.t.conditions.includes('Restrained'), 'no action -> no escape');
});

test('area containment decides which effects apply to a point', () => {
  const s = withZone();
  assert.equal(effectsContaining(s, 'm', 50, 50, 'enterArea').length, 1, 'inside');
  assert.equal(effectsContaining(s, 'm', 500, 500, 'enterArea').length, 0, 'outside');
});

test('ending concentration removes the caster\'s scheduled effects', () => {
  let s = withZone();
  assert.equal(s.scheduledEffects.length, 1);
  // the caster is knocked unconscious -> concentration (and the effect) ends
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Unconscious' });
  assert.equal(s.scheduledEffects.length, 0, 'the zone stops firing');
  assert.equal(s.entities.c.concentratingOn, null);
  // v25.3: "an explicit clear works too" dispatched `EFFECT_CLEAR_CASTER`,
  // deleted as superseded by `endConcentration`, which clears a caster's areas
  // inline. Nothing is lost by dropping it: the live route - a condition ending
  // concentration, which stops the zone - is asserted three lines above.
  // (CONTRACT 11in)
});
