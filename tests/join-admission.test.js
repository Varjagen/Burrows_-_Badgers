'use strict';
// ============================================================================
// NOTHING BUT THE HANDSHAKE BEFORE ADMISSION (v26.81)
// ----------------------------------------------------------------------------
// State broadcasts skipped a peer held for GM approval, but the host handled
// `player_action`, `player_intent` and `intent_cancel` from ANY connection, and
// the handlers had no admission check of their own: a held peer, or one that
// never said hello, could chat, act and submit intents. Outbound, a peer that
// had not said hello was sent the table's state and token moves, and a held one
// was sent map images and sounds. (CONTRACT 11lx)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const get = (n) => H.get(n);

describe('The transport\'s rules', () => {
  test('before admission only hello is taken; after it, the four player messages', () => {
    const route = get('hostMessageRoute');
    for (const t of ['player_action', 'player_intent', 'intent_cancel', 'state_update', 'anything']) {
      assert.equal(route({ type: t }, false), null, `${t} accepted before admission`);
    }
    assert.equal(route({ type: 'hello' }, false), 'onPlayerHello');
    assert.equal(route({ type: 'player_action' }, true), 'onPlayerAction');
    assert.equal(route({ type: 'player_intent' }, true), 'onPlayerIntent');
    assert.equal(route({ type: 'intent_cancel' }, true), 'onIntentCancel');
    assert.equal(route({ type: 'state_update' }, true), null, 'a player cannot send the host state');
    assert.equal(route(null, true), null);
    assert.equal(route('player_action', true), null);
  });
  test('before admission the host sends only the handshake\'s answers', () => {
    const may = get('hostMaySend');
    assert.equal(may({ type: 'awaiting_approval' }, false), true);
    assert.equal(may({ type: 'kicked' }, false), true);
    for (const t of ['state_update', 'map_image', 'sound_data', 'token_pos', 'intent_result']) assert.equal(may({ type: t }, false), false, t);
    assert.equal(may({ type: 'ping' }, false), true, 'the heartbeat carries nothing (11mc)');
    assert.equal(may({ type: 'state_update' }, true), true);
  });
});

describe('SyncManager', () => {
  const SyncManager = get('SyncManager');
  const conn = (peer) => ({ peer, sent: [], send(m) { this.sent.push(m); return true; } });
  const host = () => {
    const calls = [];
    const changes = [];
    const s = new SyncManager({ mode: 'dm',
      onPlayerAction: (p, id) => calls.push(['action', id]), onPlayerIntent: (p, id) => calls.push(['intent', id]),
      onIntentCancel: (p, id) => calls.push(['cancel', id]), onPlayerHello: (h, id) => calls.push(['hello', id]),
      onAdmissionChange: (list) => changes.push(list) });
    return { s, calls, changes };
  };
  test('an unadmitted peer reaches only the hello handler', () => {
    const { s, calls } = host();
    const c = conn('x');
    for (const type of ['player_action', 'player_intent', 'intent_cancel']) s._onHostData(c, { type, payload: {} });
    assert.equal(calls.length, 0);
    s._onHostData(c, { type: 'hello', playerId: 'p' });
    assert.deepEqual(calls.map(x => x[0]), ['hello']);
  });
  test('admitted, it reaches all four; closed, it is no longer admitted', () => {
    const { s, calls, changes } = host();
    const c = conn('x');
    s.admit('x');
    for (const type of ['player_action', 'player_intent', 'intent_cancel']) s._onHostData(c, { type, payload: {} });
    assert.deepEqual(calls.map(x => x[0]), ['action', 'intent', 'cancel']);
    s.connections.set('x', c);
    s._onHostClose(c);
    assert.equal(s.isAdmitted('x'), false);
    s._onHostData(c, { type: 'player_action', payload: {} });
    assert.equal(calls.length, 3);
    assert.deepEqual(changes.map(l => [...l]), [['x'], []]);
  });
  test('every send to a connection is checked', () => {
    const { s } = host();
    const c = s._guardConnection(conn('x'));
    c.send({ type: 'state_update' });
    c.send({ type: 'map_image' });
    c.send({ type: 'awaiting_approval' });
    assert.deepEqual(c.sent.map(m => m.type), ['awaiting_approval']);
    s.admit('x');
    c.send({ type: 'state_update' });
    assert.deepEqual(c.sent.map(m => m.type), ['awaiting_approval', 'state_update']);
    s._guardConnection(c);   // guarding twice does not stack
    s.revoke('x');
    c.send({ type: 'state_update' });
    assert.equal(c.sent.length, 2);
  });
  test('a kicked peer is no longer admitted', () => {
    const { s } = host();
    const c = s._guardConnection({ peer: 'x', sent: [], send(m) { this.sent.push(m); }, close() {} });
    s.connections.set('x', c);
    s.admit('x');
    s.kickPeer('x', 'bye');
    assert.equal(s.isAdmitted('x'), false);
    assert.deepEqual(c.sent.map(m => m.type), ['kicked']);
  });
});

// The real host session, with a fake PeerJS: connections and messages go
// through the same callbacks a browser's would.
describe('The host session', () => {
  const realPeer = H.sandbox.Peer;
  const session = (settings, body) => {
    let peerH = {};
    H.sandbox.Peer = function FakePeer() { return { on: (ev, fn) => { peerH[ev] = fn; }, destroy() {}, connect() { return { on() {}, send() {} }; } }; };
    const mk = (id) => ({ peer: id, open: true, h: {}, sent: [], on(ev, fn) { this.h[ev] = fn; }, send(m) { this.sent.push(m); }, close() {} });
    try {
      H.withFakeTimers(({ tick }) => {
        const props = { auth: { mode: 'dm', roomCode: 'ROOM' }, onLogout() {}, settings,
          onSettingsChange() {}, onTableTheme() {}, showSettings: false, onOpenSettings() {}, onCloseSettings() {} };
        const tree = H.renderTree(() => H.React.createElement(get('ToastProvider'), null, H.React.createElement(get('Session'), props)), {});
        H.act(() => { peerH.open('host'); });
        const connect = (id) => { const c = mk(id); H.act(() => { peerH.connection(c); c.h.open(); }); return c; };
        const say = (c, msg) => H.act(() => { c.h.data(msg); });
        const wait = () => { for (let i = 0; i < 8; i++) H.act(() => tick(500)); };
        body({ connect, say, wait });
        tree.unmount();
      });
    } finally { H.sandbox.Peer = realPeer; }
  };
  const chat = (text) => ({ type: 'player_action', payload: { type: 'chat_send', payload: { text } } });
  const hello = (id) => ({ type: 'hello', peerId: id, playerId: `pid-${id}`, playerName: id });
  const seen = (c, s) => JSON.stringify(c.sent).includes(s);

  test('a peer that has not said hello is sent nothing and cannot chat', () => {
    session({}, ({ connect, say, wait }) => {
      const good = connect('good'); const quiet = connect('quiet');
      say(good, hello('good'));
      say(quiet, chat('QUIET-CHAT'));
      say(good, chat('GOOD-CHAT'));
      wait();
      // v26.86: the link's heartbeat (`ping`) carries nothing and goes to every link (11mc)
      assert.deepEqual(quiet.sent.filter(m => m.type !== 'ping'), [], 'a peer that never said hello received something');
      assert.equal(seen(good, 'GOOD-CHAT'), true);
      assert.equal(seen(good, 'QUIET-CHAT'), false);
    });
  });
  test('after its hello, the same peer is a player', () => {
    session({}, ({ connect, say, wait }) => {
      const p = connect('late');
      say(p, chat('BEFORE'));
      say(p, hello('late'));
      say(p, chat('AFTER'));
      wait();
      assert.equal(seen(p, 'AFTER'), true);
      assert.equal(seen(p, 'BEFORE'), false);
    });
  });
  test('a peer held for approval is told so, and nothing else; its chat and intents are dropped', () => {
    session({ approveNewPlayers: true }, ({ connect, say, wait }) => {
      const held = connect('held');
      say(held, hello('held'));
      say(held, chat('HELD-CHAT'));
      say(held, { type: 'player_intent', payload: { intentId: 'i1', actorId: 'x', action: 'endTurn', options: {} } });
      wait();
      assert.deepEqual(held.sent.map(m => m.type).filter(t => t !== 'ping'), ['awaiting_approval']);
    });
  });
  test('when the GM accepts the join request, the peer is a player', () => {
    let treeRef = null;
    const realRender = H.renderTree;
    H.renderTree = (...a) => (treeRef = realRender(...a));
    try {
      session({ approveNewPlayers: true }, ({ connect, say, wait }) => {
        const held = connect('held');
        say(held, hello('held'));
        wait();
        const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
        const accept = treeRef.root.findAll(n => n.type === 'button' && /^\s*(Accept|Admit)/.test(label(n)), { deep: true });
        assert.ok(accept.length, 'no Accept button for the join request');
        H.act(() => { accept[0].props.onClick(); });
        say(held, chat('NOW-ADMITTED'));
        wait();
        assert.ok(held.sent.some(m => m.type === 'state_update'), 'no state after admission');
        const last = [...held.sent].reverse().find(m => m.type === 'state_update');
        assert.equal(JSON.stringify(last).includes('NOW-ADMITTED'), true);
        assert.equal(last.payload.claims.held?.playerName, 'held', 'the admitted player has a claim recorded');
      });
    } finally { H.renderTree = realRender; }
  });
  test('a broadcast that walks every connection (sounds) skips an unadmitted one', () => {
    const SyncManager = get('SyncManager');
    const realHost = SyncManager.prototype.hostSession;
    let sync = null;
    SyncManager.prototype.hostSession = function (...a) { sync = this; return realHost.apply(this, a); };
    try {
      session({ approveNewPlayers: true }, ({ connect, say }) => {
        const quiet = connect('quiet');
        const held = connect('held');
        say(held, hello('held'));
        H.act(() => { sync.sendSoundData('snd1', 'Thunder', 'data:audio/wav;base64,AAAA'); });
        assert.equal(quiet.sent.some(m => m.type === 'sound_data'), false);
        assert.equal(held.sent.some(m => m.type === 'sound_data'), false);
        sync.admit('held');
        H.act(() => { sync.sendSoundData('snd2', 'Rain', 'data:audio/wav;base64,AAAA'); });
        assert.equal(held.sent.some(m => m.type === 'sound_data' && m.soundId === 'snd2'), true);
      });
    } finally { SyncManager.prototype.hostSession = realHost; }
  });
  test('with the transport\'s check removed, the host\'s handlers still refuse an unadmitted peer', () => {
    const SyncManager = get('SyncManager');
    const real = SyncManager.prototype._onHostData;
    const realMay = H.sandbox.hostMaySend;
    SyncManager.prototype._onHostData = function (conn, data) {
      const r = get('hostMessageRoute')(data, true);
      if (r === 'onPlayerHello') this.onPlayerHello?.(data, conn.peer); else if (r) this[r]?.(data.payload, conn.peer);
    };
    H.sandbox.hostMaySend = () => true;
    try {
      session({}, ({ connect, say, wait }) => {
        const good = connect('good'); const evil = connect('evil');
        say(good, hello('good'));
        say(evil, chat('EVIL-CHAT'));
        say(evil, { type: 'player_intent', payload: { intentId: 'i1', actorId: 'x', action: 'endTurn', options: {} } });
        say(evil, { type: 'intent_cancel', payload: { intentId: 'i1' } });
        wait();
        assert.equal(seen(good, 'EVIL-CHAT'), false, 'the chat handler took a line from an unadmitted peer');
        assert.equal(evil.sent.some(m => m.type === 'intent_result'), false, 'the intent handler answered an unadmitted peer');
      });
    } finally {
      SyncManager.prototype._onHostData = real;
      H.sandbox.hostMaySend = realMay;
    }
  });
});
