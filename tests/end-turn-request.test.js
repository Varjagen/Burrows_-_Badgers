'use strict';
// ============================================================================
// "? REQUEST" (v9.90)
// ----------------------------------------------------------------------------
// `END_TURN_MODE` defaults to `'request'`, so asking the GM is how a player
// ends a turn on an out-of-the-box table. The string `'end_turn'` appeared
// EXACTLY ONCE in the whole codebase: the line that creates the request.
//
// Nothing displayed it - `requestSummary` fell through to its `{ icon: '?',
// title: 'Request' }` placeholder - and nothing applied it, so accepting
// resolved the request, toasted "Request accepted", and left the initiative
// order exactly where it was.
//
// This is the same producer-with-no-consumer shape as the `build_change` gap in
// v9.86, in the same switch, found by the same route: a player reported it.
// These tests cover all four outcomes a request can reach, because the decline
// and expiry paths were dead ends of their own.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const reducer = get('reducer');

const PC = (id, name, o = {}) => ({
  id, name, type: 'PC', conditions: [], exhaustion: 0, level: 3,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 3 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  ...o,
});

// Wren is up; Bramble is next. Wren has asked to end their turn.
function world(over = {}, reqOver = {}) {
  return {
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: { wren: PC('wren', 'Wren'), bramble: PC('bramble', 'Bramble') },
    tokens: {}, claims: { p1: { pc: 'wren', familiars: [] } },
    chat: [], correctionLog: [],
    initiative: { round: 1, turn: 0, entries: [{ entityId: 'wren' }, { entityId: 'bramble' }] },
    turnEnd: { entityId: 'wren', round: 1, turn: 0, ts: Date.now() },
    pendingRequests: {
      r1: { id: 'r1', peerId: 'p1', kind: 'end_turn', payload: { entityId: 'wren' },
        ts: Date.now(), status: 'submitted', resolvedTs: null, ...reqOver },
    },
    ...over,
  };
}

// Render the queue, fire every handler, capture the actions.
function fireAll(state) {
  const dispatched = [];
  const toasts = [];
  const tree = H.renderTree(get('DMRequestsOverlay'), {
    state, dispatch: (a) => dispatched.push(a), toast: (t, k) => toasts.push({ t, k }),
    onApproveJoin: () => {}, onRejectJoin: () => {},
  });
  const handlers = [];
  const seen = new Set();
  for (const n of tree.root.findAll((x) => x.props && typeof x.props.onClick === 'function', { deep: true })) {
    if (!seen.has(n.props.onClick)) { seen.add(n.props.onClick); handlers.push(n.props.onClick); }
  }
  const html = JSON.stringify(tree.toJSON() ?? '');
  for (const h of handlers) { try { h(); } catch {} }
  tree.unmount();
  return { dispatched, toasts, html };
}

// ============================================================================
describe('The GM can tell what the request IS', () => {
  const summary = get('requestSummary');

  test('it is not the "?" placeholder', () => {
    const s = summary(world(), world().pendingRequests.r1);
    assert.notEqual(s.icon, '?', 'the card still reads "? Request"');
    assert.notEqual(s.title, 'Request');
  });

  test('it names the creature asking', () => {
    const s = summary(world(), world().pendingRequests.r1);
    assert.match(s.detail, /Wren/);
    assert.match(s.title, /turn/i);
  });

  test('and the card renders that, not a placeholder', () => {
    const { html } = fireAll(world());
    assert.match(html, /End of turn/, 'the queue card is unlabelled');
  });

  test('a STALE request is flagged before the GM acts on it', () => {
    // the turn moved on while the ask sat in the queue
    const w = world({ initiative: { round: 1, turn: 1, entries: [{ entityId: 'wren' }, { entityId: 'bramble' }] } });
    const s = summary(w, w.pendingRequests.r1);
    assert.ok(s.because, 'nothing warns the GM the ask is out of date');
    assert.match(s.because, /moved on/);
  });
});

// ============================================================================
describe('Accepting ends the turn', () => {
  test('it advances the initiative order', () => {
    const { dispatched } = fireAll(world());
    const adv = dispatched.filter(a => a.type === 'INIT_ADVANCE');
    assert.equal(adv.length, 1,
      `expected the turn to advance; got ${dispatched.map(a => a.type).join(',') || 'no actions'}`);
  });

  test('the request also leaves the queue', () => {
    const { dispatched } = fireAll(world());
    const acc = dispatched.filter(a => a.type === 'REQUEST_RESOLVE' && a.status === 'accepted');
    assert.equal(acc.length, 1);
  });

  test('and the table is told, in the log', () => {
    const { dispatched } = fireAll(world());
    const msg = dispatched.find(a => a.type === 'CHAT_ADD');
    assert.ok(msg, 'the turn changes with no record of why');
    assert.match(msg.message.text, /Wren ends their turn/);
  });

  test('END_TURN is NOT re-dispatched - it would refuse itself', () => {
    // the request path already set the turnEnd marker, so END_TURN would hit
    // alreadyEndedTurn and answer "has already ended this turn"
    const { dispatched } = fireAll(world());
    assert.equal(dispatched.some(a => a.type === 'END_TURN'), false);
  });

  test('the advance really does move the turn, through the reducer', () => {
    const after = reducer(world(), { type: 'INIT_ADVANCE' });
    assert.equal(after.initiative.turn, 1);
    assert.equal(after.initiative.entries[after.initiative.turn].entityId, 'bramble');
    assert.equal(after.turnEnd, null, 'the marker outlived the turn it belonged to');
  });
});

// ============================================================================
describe('A stale request does not end somebody else\'s turn', () => {
  const stale = () => world({
    initiative: { round: 1, turn: 1, entries: [{ entityId: 'wren' }, { entityId: 'bramble' }] },
  });

  test('accepting it advances nothing', () => {
    const { dispatched } = fireAll(stale());
    assert.equal(dispatched.some(a => a.type === 'INIT_ADVANCE'), false,
      "Bramble's turn was ended by Wren's stale request");
  });

  test('and the GM is told why nothing happened', () => {
    const { toasts } = fireAll(stale());
    assert.ok(toasts.some(t => t.k === 'error'), 'it fails silently');
  });

  test('the marker is released even so, so the player is not stuck', () => {
    const { dispatched } = fireAll(stale());
    assert.ok(dispatched.some(a => a.type === 'TURN_END_CLEAR'));
  });
});

// ============================================================================
describe('Declining is not a dead end', () => {
  // `turnEnd` is otherwise cleared ONLY by INIT_ADVANCE. A declined ask left
  // the marker in place, and alreadyEndedTurn then refused every further
  // attempt for the rest of that turn.
  test('the reducer can clear a pending marker', () => {
    const after = reducer(world(), { type: 'TURN_END_CLEAR' });
    assert.equal(after.turnEnd, null);
  });

  test('and clearing it lets the player ask again', () => {
    const alreadyEnded = get('alreadyEndedTurn');
    const w = world();
    assert.equal(alreadyEnded(w, 'wren'), true, 'the marker is set while the ask is live');
    const after = reducer(w, { type: 'TURN_END_CLEAR' });
    assert.equal(alreadyEnded(after, 'wren'), false,
      'the player is still locked out after a decline');
  });

  test('it also drops a READY flag, so the HUD does not keep claiming to be ready', () => {
    const w = world();
    w.entities.wren = { ...w.entities.wren, readyToEndTurn: true };
    const after = reducer(w, { type: 'TURN_END_CLEAR' });
    assert.equal(!!after.entities.wren.readyToEndTurn, false);
  });

  test('clearing when nothing is pending is a no-op, not a crash', () => {
    const w = world({ turnEnd: null });
    assert.equal(reducer(w, { type: 'TURN_END_CLEAR' }), w);
  });
});

// The expiry sweep runs in an EFFECT, so it must be observed from a render
// alone. Firing the queue's buttons as well would mix in the GM's own decline,
// which dispatches a legitimate 'rejected' and hides what the sweep did.
function sweepOnly(state) {
  const dispatched = [];
  const tree = H.renderTree(get('DMRequestsOverlay'), {
    state, dispatch: (a) => dispatched.push(a), toast: () => {},
    onApproveJoin: () => {}, onRejectJoin: () => {},
  });
  tree.unmount();
  return dispatched;
}

// ============================================================================
describe('An ignored request expires without stranding the player', () => {
  // the literal, because `const` declarations are not visible on the render
  // sandbox global; an age well past any plausible TTL is the stronger test
  const LONG_AGO = 10 * 60 * 1000;

  test('the expiry sweep releases the marker too', () => {
    const old = world({}, { ts: Date.now() - LONG_AGO });
    const dispatched = sweepOnly(old);
    const resolved = dispatched.filter(a => a.type === 'REQUEST_RESOLVE' && a.status === 'expired');
    assert.ok(resolved.length > 0, 'the request never expired');
    assert.ok(dispatched.some(a => a.type === 'TURN_END_CLEAR'),
      'waiting is the same dead end as declining');
  });

  test('an expired ask is recorded as expired, never as rejected', () => {
    const old = world({}, { ts: Date.now() - LONG_AGO });
    const dispatched = sweepOnly(old);
    const wrong = dispatched.filter(a => a.type === 'REQUEST_RESOLVE' && a.status === 'rejected');
    assert.equal(wrong.length, 0, 'the GM is reported as having refused something they never saw');
  });
});
