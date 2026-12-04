'use strict';
// ============================================================================
// THE FREE OBJECT INTERACTION AND STANDING UP (v26.8)
// ----------------------------------------------------------------------------
// Two drawer options that did the wrong thing, found by sweeping every option
// after Dash and Disengage turned out never to be taken (CONTRACT 11jb):
//
//   * "Interact with an object - one free interaction per turn" routed to Use
//     an Object, which spends the ACTION. Drawing a sword cost the attack.
//   * "Stand up" routed to the movement flow, which has no way to stand. A
//     prone creature could crawl, and nothing else.
//
// And the token panel's Stand button, the one path that could stand, did not
// check the creature had the movement left: with 5 ft remaining a 30 ft
// creature stood for 15. (CONTRACT 11jc)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = 10;

const being = (over = {}) => ({ id: 'r', name: 'Wren', type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } }],
  ...over });
const world = (hero = being(), { combat = true, usedFt = 0, turnOf = 'r' } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: hero, o: being({ id: 'o', name: 'Other', type: 'Monster', faction: 'x' }) };
  st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 0, y: 0, scale: 1 },
    to: { id: 'to', entityId: 'o', mapId: 'm', x: 600, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = combat
    ? { active: true, entries: [{ entityId: 'r', init: 15 }, { entityId: 'o', init: 5 }], turn: turnOf === 'r' ? 0 : 1, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  st.movement = combat ? { entityId: turnOf, mode: 'walk', usedFt, dashCount: 0 } : null;
  st.claims = { p1: { pc: 'r', familiars: [], playerName: 'P' } };
  return st;
};
const intent = (st, action, options) => {
  const o = get('adjudicateIntent')(st, get('makePlayerIntent')({ actorId: 'r', userId: 'p1', action, options }), { isDM: true });
  let s = st;
  for (const a of o.apply) s = A.reducer(s, a);
  return { s, result: o.result };
};
const take = (st, actionId, details = {}) => intent(st, 'standard', { kind: 'standard', actionId, details });
const route = (st, id, section) => get('workflowForOption')(st, { id, section }, { entityId: 'r' });
const econ = (st) => st.entities.r.economy;
const prone = (over = {}) => being({ conditions: ['Prone'], ...over });

// ------------------------------------------------ the free interaction -----
describe('Interact with an object', () => {
  test('the drawer option routes to the free interaction, not Use an Object', () => {
    assert.equal(route(world(), 'freeInteraction', 'objectInteraction').props.actionId, 'freeInteraction');
  });
  test('it spends the free interaction and leaves the action', () => {
    const { s, result } = take(world(), 'freeInteraction', { object: 'draws a longsword' });
    assert.equal(result.status, 'accepted');
    assert.equal(econ(s).freeInteraction, true);
    assert.equal(econ(s).action, false, 'drawing a sword cost the action');
    assert.equal(get('prepareAction')(s, { entityId: 'r', kind: 'attack', isDM: true }).ok, true,
      'the attack was no longer available');
    assert.match(s.chat.at(-1).text, /draws a longsword - their free object interaction this turn/);
  });
  test('a second one in the same turn is refused, with the reason', () => {
    const { s } = take(world(), 'freeInteraction', { object: 'opens the door' });
    const again = take(s, 'freeInteraction', { object: 'picks up the key' });
    assert.equal(again.result.status, 'rejected');
    assert.match(again.result.explanation, /free object interaction/);
  });
  test('Use an Object still costs the action', () => {
    // the negative control: the two are different things
    const { s } = take(world(), 'useObject', { object: 'the lever' });
    assert.equal(econ(s).action, true);
    assert.equal(econ(s).freeInteraction, false);
  });
  test('it needs to say what is done', () => {
    assert.equal(take(world(), 'freeInteraction', {}).result.status, 'rejected');
  });
});

// ---------------------------------------------------------- standing up ----
describe('Stand up', () => {
  test('the drawer option routes to the form, then to movement', () => {
    const wf = route(world(prone()), 'standUp', 'movement');
    assert.equal(wf.flow, 'standard');
    assert.equal(wf.props.actionId, 'standUp');
    assert.equal(wf.props.then, 'movement');
  });
  test('it stands, spending half the speed and no action', () => {
    const { s, result } = take(world(prone()), 'standUp');
    assert.equal(result.status, 'accepted', result.explanation);
    assert.ok(!s.entities.r.conditions.includes('Prone'), 'still prone');
    assert.equal(s.movement.usedFt, 15);
    assert.equal(econ(s).action, false);
    assert.match(s.chat.at(-1).text, /stands up, spending 15 ft/);
  });
  test('and the rest of the movement is still there to walk', () => {
    const { s } = take(world(prone()), 'standUp');
    const moved = intent(s, 'move', { kind: 'move', tokenId: 'tr', toX: 40 * PX, toY: 0, moveKind: 'walk' }).s;
    assert.equal(moved.tokens.tr.x, 15 * PX, 'standing did not leave exactly 15 ft');
  });
  test('without the movement left, it is refused and the creature stays down', () => {
    const { s, result } = take(world(prone(), { usedFt: 20 }), 'standUp');
    assert.equal(result.status, 'rejected');
    assert.match(result.explanation, /costs 15 ft and Wren has 10 ft left/);
    assert.ok(s.entities.r.conditions.includes('Prone'));
  });
  test('a creature with speed 0 cannot stand', () => {
    assert.match(take(world(prone({ conditions: ['Prone', 'Grappled'] })), 'standUp').result.explanation, /speed is 0/);
  });
  test('a creature that is not prone has nothing to stand from', () => {
    assert.match(take(world(), 'standUp').result.explanation, /not prone/);
  });
  test('in combat, only on its own turn', () => {
    assert.match(take(world(prone(), { turnOf: 'o' }), 'standUp').result.explanation, /own turn/);
  });
  test('outside combat it simply stands', () => {
    const { s, result } = take(world(prone(), { combat: false }), 'standUp');
    assert.equal(result.status, 'accepted');
    assert.ok(!s.entities.r.conditions.includes('Prone'));
  });
});

describe('The token panel\'s Stand button asks the same question', () => {
  test('5 ft left: refused, still prone, movement unchanged', () => {
    const st = world(prone(), { usedFt: 25 });
    const out = A.reducer(st, { type: 'MOVEMENT_MODE', entityId: 'r', mode: 'stand' });
    assert.ok(out.entities.r.conditions.includes('Prone'), 'stood without the movement to pay for it');
    assert.equal(out.movement.usedFt, 25);
    assert.match(out.chat.at(-1).text, /costs 15 ft/);
  });
  test('with enough left, it stands as before', () => {
    const out = A.reducer(world(prone()), { type: 'MOVEMENT_MODE', entityId: 'r', mode: 'stand' });
    assert.ok(!out.entities.r.conditions.includes('Prone'));
    assert.equal(out.movement.usedFt, 15);
  });
});

describe('They are not standard actions', () => {
  test('the eight standard actions are still eight', () => {
    assert.equal(A.STANDARD_ACTION_KEYS.length, 8);
    assert.ok(!A.STANDARD_ACTION_KEYS.includes('freeInteraction'));
    assert.ok(!A.STANDARD_ACTION_KEYS.includes('standUp'));
  });
});
