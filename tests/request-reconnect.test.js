'use strict';
// ============================================================================
// A PLAYER'S REQUESTS FOLLOW THEM ACROSS A RECONNECT (v26.101)
// ----------------------------------------------------------------------------
// Requests are filed under the player's peer id, and a reconnect gives the
// player a new one. CLAIM_MIGRATE moved the claim, bonds, forced view and
// reminders, and not the requests: a waiting request of any kind vanished
// from the player's view, and an approval landed on the dead id (a familiar
// was handed to nobody). The shared mechanism now moves every request.
// (CONTRACT 11ms)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const req = (id, peerId, kind, payload = {}, status = 'submitted') =>
  ({ id, peerId, kind, payload, status, ts: Date.now(), playerName: 'Ann' });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {
      wren: { id: 'wren', type: 'PC', name: 'Wren', hp: { current: 10, max: 10 }, conditions: [] },
      bram: { id: 'bram', type: 'PC', name: 'Bram', hp: { current: 10, max: 10 }, conditions: [] },
      rat: { id: 'rat', type: 'Familiar', name: 'Squeak', hp: { current: 1, max: 1 }, conditions: [] },
    },
    tokens: {
      tw: { id: 'tw', entityId: 'wren', mapId: 'm', x: 0, y: 0, visible: true },
      tr: { id: 'tr', entityId: 'rat', mapId: 'm', x: 50, y: 0, visible: true },
    },
    claims: {
      old: { pc: 'wren', familiars: [], playerName: 'Ann', playerId: 'ann-device' },
      bo: { pc: 'bram', familiars: [], playerName: 'Bo', playerId: 'bo-device' },
    },
    pendingRequests: {
      r1: req('r1', 'old', 'familiar_control', { entityId: 'rat', entityName: 'Squeak' }),
      r2: req('r2', 'old', 'ruling', { text: 'Can I climb the wall?' }),
      r3: req('r3', 'old', 'place_token', { entityId: 'wren', x: 10, y: 10, mapId: 'm' }),
      r4: req('r4', 'old', 'new_character', {}, 'accepted'),
      r5: req('r5', 'old', 'hp_change', { entityId: 'wren', delta: -2 }, 'rejected'),
      r6: req('r6', 'bo', 'ruling', { text: 'Bo asks' }),
    },
  };
};
const reconnect = (s) => A.reducer(s, { type: 'CLAIM_MIGRATE', fromPeerId: 'old', toPeerId: 'new', playerName: 'Ann', playerId: 'ann-device' });
const mineIn = (v) => Object.keys(v.pendingRequests).sort();

describe('Every request of the reconnecting player moves to the new id', () => {
  test('waiting, accepted and rejected, of every kind', () => {
    const s = reconnect(world());
    for (const id of ['r1', 'r2', 'r3', 'r4', 'r5']) assert.equal(s.pendingRequests[id].peerId, 'new', id);
  });
  test('another player’s requests stay theirs', () => {
    assert.equal(reconnect(world()).pendingRequests.r6.peerId, 'bo');
  });
  test('nothing else about a request changes', () => {
    const s = world();
    const before = s.pendingRequests.r1, after = reconnect(s).pendingRequests.r1;
    assert.equal(JSON.stringify({ ...after, peerId: 'old' }), JSON.stringify(before));
  });
  test('a first connection (no old id) leaves requests as they are', () => {
    const s = world();
    const after = A.reducer(s, { type: 'CLAIM_MIGRATE', fromPeerId: null, toPeerId: 'fresh', playerName: 'Cy', playerId: 'cy-device' });
    assert.equal(after.pendingRequests, s.pendingRequests);
  });
});

describe('The player sees them again, and the GM’s answer reaches them', () => {
  test('the reconnected player’s copy carries their requests; the dead id has none', () => {
    const s = reconnect(world());
    assert.deepEqual(mineIn(A.filterStateForPlayer(s, 'new')), ['r1', 'r2', 'r3', 'r4', 'r5']);
    assert.equal(Object.keys(A.filterStateForPlayer(s, 'old').pendingRequests).length, 0);
  });
  test('approving a familiar asked for before the reconnect hands it to the player now', () => {
    const s = reconnect(world());
    const res = A.familiarControlApproveActions(s, 'r1');
    const after = res.actions.reduce((st, a) => A.reducer(st, a), s);
    assert.ok(after.claims.new.familiars.includes('rat'));
    assert.equal(after.claims.old, undefined);
  });
  test('the player can still withdraw a request made before the reconnect', () => {
    const s = reconnect(world());
    const after = A.playerWithdrawActions(s, 'new', { id: 'r2' }).reduce((st, a) => A.reducer(st, a), s);
    assert.equal(after.pendingRequests.r2.status, 'cancelled');
  });
  test('a new-character grant follows too, so the builder still finds it', () => {
    const s = reconnect(world());
    const grant = Object.values(s.pendingRequests).find(r => r.peerId === 'new' && r.kind === 'new_character' && r.status === 'accepted');
    assert.ok(grant);
  });
});
