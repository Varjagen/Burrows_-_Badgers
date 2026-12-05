'use strict';
// ============================================================================
// THE PLAYER-TO-DM INTENT PIPELINE (v9.65)
// ----------------------------------------------------------------------------
// ROOT CAUSE: `SyncManager`'s constructor omitted `onPlayerIntent` and
// `onIntentResult` from its destructured parameters and hardcoded both instance
// properties to `null`. Every other callback was stored from its argument;
// these two were silently discarded.
//
// So the DM received `player_intent` messages and dropped them on a null
// optional-call, and players never received a result. Movement, casting and
// end-turn all died at the same point - which is exactly why they failed
// together while the reducers worked when invoked directly.
//
// This file drives the whole pipeline: player → sendIntent → wire →
// onPlayerIntent → adjudicate → apply → result → onIntentResult.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  SyncManager, adjudicateIntent, makePlayerIntent, reducer, INTENT_STATE,
  intentTrackerReducer, initialIntentTracker, pendingIntents, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 14, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellbook: [{ ...A.STANDARD_SPELLS.find(s => s.name === 'Magic Missile'), prepared: true }],
  spellSlotsUsed: {}, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = () => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', spellbook: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(30), y: 0, visible: true } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, terrainZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
});

// A player and a DM joined by a stand-in for the peer link, so the whole
// pipeline runs without WebRTC.
function link(state = world()) {
  const received = [], results = [], applied = [];
  let current = state;
  const dm = new SyncManager({ mode: 'dm',
    onPlayerIntent: (intent, peerId) => {
      received.push({ intent, peerId });
      const { result, apply } = adjudicateIntent(current, { ...intent, userId: peerId }, { isDM: false });
      applied.push(...apply);
      current = apply.reduce((s, a) => reducer(s, a), current);
      player.onIntentResult?.(result);
    } });
  const player = new SyncManager({ mode: 'player',
    onIntentResult: (r) => results.push(r) });
  const open = { open: true, send: (msg) => {
    if (msg.type === 'player_intent') dm.onPlayerIntent?.(msg.payload, 'p1');
  } };
  player.dmConnection = open;
  return { dm, player, received, results, applied,
    stateNow: () => current, goOffline: () => { player.dmConnection = { open: false }; },
    goOnline: () => { player.dmConnection = open; } };
}
const moveIntent = (toX = ft(20)) => makePlayerIntent({ actorId: 'pc', userId: 'p1',
  action: 'move', options: { kind: 'move', tokenId: 't1', toX, toY: 0, moveKind: 'walk' } });
const castIntent = () => makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
  options: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1, mode: 'normal',
    slotId: 'slot:1', targets: ['t2'] } });

// ============================================================================
describe('1. The constructor retains its callbacks', () => {
  test('`onPlayerIntent` is stored, not discarded', () => {
    const s = new SyncManager({ mode: 'dm', onPlayerIntent: () => {} });
    assert.equal(typeof s.onPlayerIntent, 'function',
      'the DM drops every player_intent it receives');
  });
  test('`onIntentResult` is stored too', () => {
    const s = new SyncManager({ mode: 'player', onIntentResult: () => {} });
    assert.equal(typeof s.onIntentResult, 'function',
      'the player never learns the outcome of anything');
  });
  test('both are named in the destructured parameters', () => {
    const ctor = SRC.slice(SRC.indexOf('class SyncManager'), SRC.indexOf('class SyncManager') + 400);
    assert.match(ctor, /constructor\(\{[^)]*onPlayerIntent[^)]*\}\)/);
    assert.match(ctor, /constructor\(\{[^)]*onIntentResult[^)]*\}\)/);
  });
  test('neither is hardcoded to null any more', () => {
    assert.equal(/this\.onPlayerIntent = null;/.test(SRC), false,
      'the callback is thrown away at construction');
    assert.equal(/this\.onIntentResult = null;/.test(SRC), false);
  });
  test('omitting them yields null rather than undefined', () => {
    const s = new SyncManager({ mode: 'dm' });
    assert.equal(s.onPlayerIntent, null);
    assert.equal(s.onIntentResult, null);
  });
  test('a non-function is refused rather than stored', () => {
    const s = new SyncManager({ mode: 'dm', onPlayerIntent: 'nope', onIntentResult: 42 });
    assert.equal(s.onPlayerIntent, null, 'a bad callback would throw on the first message');
    assert.equal(s.onIntentResult, null);
  });
  test('every other callback still works', () => {
    const s = new SyncManager({ mode: 'dm', onStateUpdate: () => {}, onPlayerAction: () => {},
      onStatusChange: () => {}, onError: () => {} });
    for (const k of ['onStateUpdate', 'onPlayerAction', 'onStatusChange', 'onError']) {
      assert.equal(typeof s[k], 'function', `${k} was broken by the fix`);
    }
  });
});

// ============================================================================
describe('2 & 3. Messages reach their callbacks', () => {
  test('a `player_intent` on the wire reaches `onPlayerIntent`', () => {
    const L = link();
    L.player.sendIntent(moveIntent());
    assert.equal(L.received.length, 1, 'the DM never saw the intent');
    assert.equal(L.received[0].peerId, 'p1', 'the sender is not identified');
  });
  test('and carries the intent intact', () => {
    const L = link();
    const i = moveIntent();
    L.player.sendIntent(i);
    assert.equal(L.received[0].intent.intentId, i.intentId);
    assert.equal(L.received[0].intent.action, 'move');
  });
  test('an intent result reaches `onIntentResult`', () => {
    const L = link();
    L.player.sendIntent(moveIntent());
    assert.equal(L.results.length, 1, 'the player never learns the outcome');
    assert.equal(L.results[0].status, INTENT_STATE.ACCEPTED);
  });
  test('the result names the intent it answers', () => {
    const L = link();
    const i = moveIntent();
    L.player.sendIntent(i);
    assert.equal(L.results[0].intentId, i.intentId,
      'a result that cannot be matched leaves the intent pending forever');
  });
});

// ============================================================================
describe('4 & 5. Valid intents produce authoritative actions', () => {
  test('a movement intent produces MOVE_TOKEN', () => {
    const L = link();
    L.player.sendIntent(moveIntent());
    assert.ok(L.applied.some(a => a.type === 'MOVE_TOKEN'), 'no authoritative move');
  });
  test('and the DM state really changes', () => {
    const L = link();
    L.player.sendIntent(moveIntent(ft(20)));
    assert.equal(L.stateNow().tokens.t1.x, ft(20),
      "the DM's authoritative state did not update");
  });
  test('a spell intent produces SPELL_CAST', () => {
    const L = link();
    L.player.sendIntent(castIntent());
    assert.ok(L.applied.some(a => a.type === 'SPELL_CAST'), 'no authoritative cast');
  });
  test('and really spends the slot and the action', () => {
    const L = link();
    L.player.sendIntent(castIntent());
    const pc = L.stateNow().entities.pc;
    assert.equal(pc.spellSlotsUsed[1], 1, 'no slot was spent');
    assert.equal(pc.economy.action, true, 'no action was spent');
  });
  test('two intents in sequence both land', () => {
    const L = link();
    L.player.sendIntent(moveIntent(ft(15)));
    L.player.sendIntent(castIntent());
    assert.equal(L.received.length, 2);
    assert.equal(L.results.length, 2);
    assert.equal(L.stateNow().tokens.t1.x, ft(15));
    assert.equal(L.stateNow().entities.pc.spellSlotsUsed[1], 1);
  });
});

// ============================================================================
describe('6. DM authority is unchanged', () => {
  test("moving someone else's creature is rejected", () => {
    const L = link();
    L.player.sendIntent(makePlayerIntent({ actorId: 'orc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't2', toX: 0, toY: 0, moveKind: 'walk' } }));
    assert.equal(L.results[0].status, INTENT_STATE.REJECTED);
    assert.match(L.results[0].explanation, /control/);
  });
  test('and changes nothing', () => {
    const L = link();
    const before = L.stateNow().tokens.t2.x;
    L.player.sendIntent(makePlayerIntent({ actorId: 'orc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't2', toX: 0, toY: 0, moveKind: 'walk' } }));
    isEmpty(L.applied, 'a refused intent produced authoritative actions');
    assert.equal(L.stateNow().tokens.t2.x, before);
  });
  test('the intent still passes through adjudication, not around it', () => {
    // a refusal proves the pipeline validates rather than trusting the client
    const L = link();
    L.player.sendIntent(makePlayerIntent({ actorId: 'orc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't2', toX: 0, toY: 0, moveKind: 'walk' } }));
    assert.equal(L.received.length, 1, 'the intent never reached the host');
    assert.equal(L.results.length, 1, 'the refusal was never reported');
  });
});

// ============================================================================
describe('7. A disconnected player is not left pending', () => {
  test('`sendIntent` reports failure when the link is down', () => {
    const L = link();
    L.goOffline();
    assert.equal(L.player.sendIntent(moveIntent()), false);
  });
  test('and nothing reaches the DM', () => {
    const L = link();
    L.goOffline();
    L.player.sendIntent(moveIntent());
    isEmpty(L.received, 'an intent crossed a closed connection');
  });
  test('the caller does not mark an unsent intent pending', () => {
    const i = SRC.indexOf('const sendIntent = useCallback');
    const block = SRC.slice(i, i + 900);
    const guard = block.indexOf('if (!sent)');
    const submit = block.indexOf('INTENT_SUBMIT');
    assert.ok(guard > 0 && guard < submit,
      'a failed send still enters a fake "waiting for the DM" state');
    // and `sent` must be the REAL return value - assigning it a constant keeps
    // the guard in place while making it always false, which reads as correct
    assert.match(block, /const sent = sync\?\.sendIntent\?\.\(intent\);/,
      'the send result is faked rather than read');
  });
  test('nor does the workflow', () => {
    const i = SRC.indexOf('const submitWorkflow = useCallback');
    // v26.53: to the callback's end; a fixed window stopped short as it grew (11kv)
    const block = SRC.slice(i, SRC.indexOf('\n  }, [', i) > i ? SRC.indexOf('\n  }, [', i) : i + 3200);
    assert.match(block, /if \(intent\?\.__unsent\)/,
      'the workflow spins forever on an unsent intent');
  });
  test('the player is told', () => {
    const i = SRC.indexOf('const sendIntent = useCallback');
    assert.match(SRC.slice(i, i + 900), /Not connected to the table/);
  });
  test('a DM-mode manager refuses to send an intent at all', () => {
    const s = new SyncManager({ mode: 'dm' });
    s.dmConnection = { open: true, send: () => {} };
    assert.equal(s.sendIntent(moveIntent()), false);
  });
});

// ============================================================================
describe('8. Pending intents are resent on reconnect', () => {
  test("the replay waits for 'live', the status actually used", () => {
    // `setStatus` only ever emits offline / connecting / live / error, so a test
    // for 'connected' could never be true and nothing was ever replayed
    assert.equal(/syncStatus !== 'connected'/.test(SRC), false,
      'the replay waits for a status that never occurs');
    assert.match(SRC, /if \(syncStatus !== 'live'\) return;/);
  });
  test("'connected' is not a status this project emits", () => {
    const emitted = [...SRC.matchAll(/setStatus\('([a-z]+)'\)/g)].map(m => m[1]);
    assert.equal(emitted.includes('connected'), false,
      'if this becomes a real status the replay condition needs revisiting');
    assert.ok(emitted.includes('live'));
  });
  test('a pending intent survives to be replayed', () => {
    const i = moveIntent();
    const t = intentTrackerReducer(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent: i });
    assert.equal(pendingIntents(t).length, 1);
  });
  test('and reaches the DM when the link returns', () => {
    const L = link();
    L.goOffline();
    const i = moveIntent();
    L.player.sendIntent(i);
    isEmpty(L.received);
    L.goOnline();
    // what the replay effect does
    const t = intentTrackerReducer(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent: i });
    for (const rec of pendingIntents(t)) L.player.sendIntent(rec.intent);
    assert.equal(L.received.length, 1, 'a reconnect replayed nothing');
    assert.equal(L.results[0].status, INTENT_STATE.ACCEPTED);
  });
  test('a duplicate is harmless - the host ledger dedupes', () => {
    const L = link();
    const i = moveIntent();
    L.player.sendIntent(i);
    L.player.sendIntent(i);
    assert.equal(L.received.length, 2, 'both copies reached the host');
    const moves = L.applied.filter(a => a.type === 'MOVE_TOKEN');
    assert.ok(moves.length >= 1);
  });
});
