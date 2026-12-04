'use strict';
// The scheduler is AUTHORITATIVE: real gameplay drives it. These tests never
// dispatch EFFECT_FIRE by hand - they move tokens and advance initiative, and
// assert the effects happen (and do not double-happen) as a result.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy } = A;

// A 100x100 zone at the origin. Damage is deterministic via the GM average setting.
const zone = (over = {}) => ({
  id: 'z1', casterId: 'c', spellName: 'Spirit Guardians', mapId: 'm',
  trigger: 'enterArea', oncePerTurn: true,
  points: [[0, 0], [100, 0], [100, 100], [0, 100]],
  damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' }, ...over,
});
const victim = () => ({ id: 't', name: 'Rat', type: 'Monster', hp: { current: 100, max: 100 }, conditions: [], stats: { wis: 10, dex: 10, str: 10 }, economy: baseEconomy() });
const caster = () => ({ id: 'c', name: 'Mage', type: 'PC', hp: { current: 30, max: 30 }, conditions: [], stats: { con: 14 }, economy: baseEconomy() });
const world = (over = {}) => ({
  entities: { t: victim(), c: caster() },
  tokens: { tk: { id: 'tk', entityId: 't', mapId: 'm', x: 500, y: 500 } }, // starts OUTSIDE
  chat: [], currentMapId: 'm',
  initiative: { active: true, entries: [{ entityId: 't' }, { entityId: 'c' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, movement: {},
  table: { averageDamage: true }, // deterministic: 3d8 -> 13
  ...over,
});
const withZone = (z = zone(), w = world()) => reducer(w, { type: 'EFFECT_SCHEDULE', effect: z });
const hp = (s) => s.entities.t.hp.current;

test('NORMAL MOVEMENT into an area triggers its effect automatically', () => {
  let s = withZone();
  assert.equal(hp(s), 100, 'nothing has happened yet');
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 }); // walk in
  assert.equal(hp(s), 87, 'entering dealt 3d8 (avg 13) with no manual dispatch');
});

test('moving WITHIN the zone does not retrigger, even across several cells', () => {
  let s = withZone();
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 20, y: 20 });
  assert.equal(hp(s), 87);
  // cross several more cells of the SAME zone during the same turn
  for (const [x, y] of [[40, 20], [60, 40], [80, 60], [90, 90]]) {
    s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x, y });
  }
  assert.equal(hp(s), 87, 'still exactly one trigger this turn');
});

test('leaving and re-entering in the SAME turn does not retrigger', () => {
  let s = withZone();
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });
  assert.equal(hp(s), 87);
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 500, y: 500 }); // out
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });   // back in
  assert.equal(hp(s), 87, 'once per turn, regardless of how often it enters');
});

test('a NEW turn allows the area to trigger again on entry', () => {
  let s = withZone();
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });
  assert.equal(hp(s), 87);
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 500, y: 500 }); // step out
  s = reducer(s, { type: 'INIT_ADVANCE' });                          // next turn
  s = reducer(s, { type: 'INIT_ADVANCE' });                          // back round to it
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });    // re-enter
  assert.ok(hp(s) < 87, 'a fresh turn permits a fresh trigger');
});

test('FORCED MOVEMENT into an area triggers it', () => {
  let s = withZone();
  // v25.1: `TOKEN_FORCE_MOVE` deleted; the live forced path is MOVE_TOKEN with
  // `kind: 'forced'` (CONTRACT 11il).
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tk', toX: 50, toY: 50, isDM: true, kind: 'forced' } });
  assert.equal(hp(s), 87, 'being shoved in still triggers the zone');
});

test('TELEPORTING into an area triggers it', () => {
  let s = withZone();
  // v25.6: `TOKEN_TELEPORT` deleted; the live teleport is MOVE_TOKEN with
  // `kind: 'teleport'` (CONTRACT 11iq).
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tk', toX: 50, toY: 50, isDM: true, kind: 'teleport' } });
  assert.equal(hp(s), 87, 'teleporting in still triggers the zone');
});

test('a token already inside is not triggered by a move that stays inside', () => {
  const w = world();
  w.tokens.tk.x = 50; w.tokens.tk.y = 50; // starts INSIDE
  let s = withZone(zone(), w);
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 60, y: 60 });
  assert.equal(hp(s), 100, 'no entry happened - it was already there');
});

test('INIT_ADVANCE fires END-of-turn effects for the creature whose turn ends', () => {
  const w = world();
  w.tokens.tk.x = 50; w.tokens.tk.y = 50; // standing in the zone
  let s = withZone(zone({ trigger: 'endTurnInArea' }), w);
  assert.equal(hp(s), 100);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // t's turn ends
  assert.equal(hp(s), 87, 'end-of-turn damage applied automatically');
});

test('INIT_ADVANCE fires START-of-turn effects for the creature beginning its turn', () => {
  const w = world();
  w.tokens.tk.x = 50; w.tokens.tk.y = 50;
  w.initiative = { active: true, entries: [{ entityId: 'c' }, { entityId: 't' }], turn: 0, round: 1 };
  let s = withZone(zone({ trigger: 'startTurnInArea' }), w);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // now t's turn begins
  assert.equal(hp(s), 87, 'start-of-turn damage applied automatically');
});

test('caster start/end-of-turn effects fire on the caster\'s turn', () => {
  const w = world();
  w.initiative = { active: true, entries: [{ entityId: 'c' }, { entityId: 't' }], turn: 0, round: 1 };
  // an effect that ticks its targets when the CASTER's turn ends
  let s = withZone(zone({ trigger: 'casterEndTurn', points: [], targetIds: ['t'] }), w);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // caster's turn ends
  assert.equal(hp(s), 87, 'the caster-end-of-turn effect hit its target');
});

test('repeated saves run at their configured timing during INIT_ADVANCE', () => {
  const w = world();
  w.entities.t = { ...victim(), conditions: ['Restrained'] };
  let s = withZone(zone({
    trigger: 'endTurnInArea', points: [], condition: 'Restrained',
    targetIds: ['t'], repeatSaveAt: 'end', save: { ability: 'wis', dc: 1 }, damage: null,
  }), w);
  assert.ok(s.entities.t.conditions.includes('Restrained'));
  s = reducer(s, { type: 'INIT_ADVANCE' }); // t's turn ends -> repeated save (DC 1, always passes)
  assert.ok(!s.entities.t.conditions.includes('Restrained'), 'the repeated save freed it automatically');
});

test('onCast fires the moment the effect is created', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: zone({ trigger: 'onCast', points: [], targetIds: ['t'] }) });
  assert.equal(hp(s), 87, 'onCast resolved at creation, with no manual dispatch');
});

test('onAppear fires when the effect lands on a creature', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: zone({ trigger: 'onAppear', points: [], targetIds: ['t'] }) });
  assert.equal(hp(s), 87);
});

test('recurring damage routes through the central HP pipeline', () => {
  let s = withZone();
  s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });
  assert.ok(s.entities.t.lastHpTxn, 'the HP pipeline recorded the transaction');
  assert.equal(s.entities.t.lastHpTxn.hpLost, 13);
});

test('damage is ROLLED by default and averaged only when the GM asks', () => {
  // GM average off -> real dice, so results vary across runs
  const rolled = new Set();
  for (let i = 0; i < 40; i++) {
    const w = world({ table: {} }); // averageDamage NOT set
    let s = withZone(zone(), w);
    s = reducer(s, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });
    rolled.add(100 - hp(s));
  }
  assert.ok(rolled.size > 1, 'dice are actually rolled by default');
  for (const d of rolled) assert.ok(d >= 3 && d <= 24, '3d8 range');
  // GM average on -> deterministic
  let avg = withZone(zone(), world({ table: { averageDamage: true } }));
  avg = reducer(avg, { type: 'TOKEN_MOVE', id: 'tk', x: 50, y: 50 });
  assert.equal(100 - avg.entities.t.hp.current, 13);
});

test('effects are removed when their duration expires', () => {
  const w = world();
  w.tokens.tk.x = 50; w.tokens.tk.y = 50;
  let s = withZone(zone({ trigger: 'endTurnInArea', expiresAtRound: 1 }), w);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // still round 1 -> fires
  assert.equal(hp(s), 87);
  // advance until the round ticks over; the effect should be dropped
  for (let i = 0; i < 4; i++) s = reducer(s, { type: 'INIT_ADVANCE' });
  assert.equal((s.scheduledEffects || []).length, 0, 'the expired effect was removed');
});

test('ending concentration removes the caster\'s scheduled effects, stopping the ticking', () => {
  const w = world();
  w.tokens.tk.x = 50; w.tokens.tk.y = 50;
  w.entities.c = { ...caster(), concentratingOn: 'Spirit Guardians' };
  let s = withZone(zone({ trigger: 'endTurnInArea' }), w);
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Unconscious' });
  assert.equal((s.scheduledEffects || []).length, 0);
  const before = hp(s);
  s = reducer(s, { type: 'INIT_ADVANCE' });
  assert.equal(hp(s), before, 'no further ticks once concentration ended');
});

test('legacy ongoing-effect records migrate into the scheduler and never double-tick', () => {
  const w = world({ table: { averageDamage: true } });
  w.tokens.tk.x = 50; w.tokens.tk.y = 50;
  // a legacy activeSpellEffects record with a recurring tick
  w.activeSpellEffects = [{ id: 'legacy1', name: 'Old Flame', casterId: 'c', affectedEntityIds: ['t'],
    tick: { when: 'end', count: 2, sides: 6, flat: 0, type: 'Fire' } }];
  let s = reducer(w, { type: 'INIT_ADVANCE' }); // t's turn ends
  // migrated exactly once...
  const migrated = (s.scheduledEffects || []).filter(e => e.migratedFromLegacy);
  assert.equal(migrated.length, 1, 'the legacy record became one scheduled effect');
  assert.equal(s.activeSpellEffects[0].schedulerId, migrated[0].id, 'the legacy record points at it');
  // ...and the damage was applied once, not twice (2d6 avg = 7)
  assert.equal(100 - hp(s), 7, 'exactly one tick, through the scheduler');
});
