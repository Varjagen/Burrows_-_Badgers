'use strict';
// ============================================================================
// A PLAYER'S LINK TO THE TABLE COMES BACK BY ITSELF (v26.86)
// ----------------------------------------------------------------------------
// When the GM reloaded the page, or a connection blinked, a player went
// 'offline' and stayed there: the map still showed, a dragged token still
// landed where it was dropped on that player's screen, and nothing reached the
// table until the player reloaded. A GM tab that died without closing its
// channel was worse: the player stayed 'live' and sent into nothing.
// (CONTRACT 11mc)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => H.get(n);

// A PeerJS stand-in: each `new Peer` is recorded, and the test drives its
// events ('open', 'error') and its one connection's ('open', 'data', 'close').
const fakePeers = () => {
  const peers = [];
  const Fake = function FakePeer() {
    const h = {};
    const p = { h, destroyed: false, conns: [],
      on: (ev, fn) => { h[ev] = fn; },
      // like PeerJS: destroying emits 'disconnected', and reconnecting a
      // destroyed peer is an error
      destroy() { p.destroyed = true; h.disconnected?.(); },
      reconnect() { if (p.destroyed) h.error?.({ type: 'disconnected', message: 'Cannot reconnect a destroyed peer' }); },
      connect(to) {
        const c = { to, h: {}, sent: [], open: false, on(ev, fn) { this.h[ev] = fn; }, send(m) { this.sent.push(m); }, close() { this.closed = true; } };
        p.conns.push(c);
        return c;
      } };
    peers.push(p);
    return p;
  };
  return { peers, Fake };
};
const run = (body) => {
  const real = H.sandbox.Peer;
  const fp = fakePeers();
  H.sandbox.Peer = fp.Fake;
  try {
    H.withFakeTimers(({ tick }) => {
      const statuses = [], errors = [];
      const sync = new (get('SyncManager'))({ mode: 'player', onStatusChange: (s) => statuses.push(s), onError: (e) => errors.push(e) });
      const live = (i) => {   // bring peer i's link up
        const p = fp.peers[i];
        p.h.open?.(`peer${i}`);
        const c = p.conns[0];
        c.open = true;
        c.h.open?.();
        return c;
      };
      body({ sync, peers: fp.peers, tick, statuses, errors, live });
      sync.destroy();
    });
  } finally { H.sandbox.Peer = real; }
};

describe('Reconnecting', () => {
  test('a dropped link is retried, says hello again with the same player id, and is live', () => {
    run(({ sync, peers, tick, statuses, live }) => {
      sync.joinSession('room', 'pid_ann', 'Ann');
      const c0 = live(0);
      assert.equal(sync.status, 'live');
      assert.equal(c0.sent[0].type, 'hello');
      c0.h.close();
      assert.equal(sync.status, 'reconnecting');
      assert.equal(peers[0].destroyed, true, 'the dead link is torn down');
      assert.equal(peers.length, 1, 'not before the delay');
      assert.equal(sync._retries, 1, 'the dying link set off one retry, not two');
      tick(1000);
      assert.equal(peers.length, 2, 'a new link is made');
      const c1 = live(1);
      assert.equal(sync.status, 'live');
      assert.deepEqual({ type: c1.sent[0].type, playerId: c1.sent[0].playerId, playerName: c1.sent[0].playerName },
        { type: 'hello', playerId: 'pid_ann', playerName: 'Ann' });
      assert.ok(statuses.includes('reconnecting'));
    });
  });
  test('it backs off: 1, 2, 4, 8, then every 15 seconds', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      live(0).h.close();
      const gaps = [];
      for (let i = 0; i < 6; i++) {
        const before = peers.length;
        let waited = 0;
        while (peers.length === before && waited < 60000) { tick(500); waited += 500; }
        gaps.push(waited);
        peers[peers.length - 1].h.error({ type: 'peer-unavailable', message: 'gone' });   // the table is still away
      }
      assert.deepEqual(gaps, [1000, 2000, 4000, 8000, 15000, 15000]);
      assert.equal(sync.status, 'reconnecting');
    });
  });
  test('the backoff starts over once a link is live again', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      live(0).h.close();
      tick(1000); peers[1].h.error({ message: 'x' });
      tick(2000);
      live(2).h.close();
      const before = peers.length;
      tick(1000);
      assert.equal(peers.length, before + 1, 'back to a 1 second wait');
    });
  });
  test('the old link\'s late events do not tear down the new one', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      const c0 = live(0);
      c0.h.close();
      tick(1000);
      live(1);
      c0.h.close(); c0.h.error?.(); peers[0].h.error({ message: 'late' });
      assert.equal(sync.status, 'live');
      assert.equal(peers[1].destroyed, false);
    });
  });
  test('a link that opens at the signalling server but never at the table times out and is retried', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      live(0).h.close();
      tick(1000);
      peers[1].h.open('peer1');   // the table never answers
      tick(A.TUNING.connectTimeoutMs + 10);
      assert.equal(sync.status, 'reconnecting');
      tick(2000);
      assert.equal(peers.length, 3);
    });
  });
});

describe('When it does not reconnect', () => {
  test('a first join that fails reports the error, as before', () => {
    run(({ sync, peers, tick, errors }) => {
      sync.joinSession('room', 'pid', 'Ann');
      peers[0].h.error({ message: 'Could not connect to peer' });
      assert.equal(sync.status, 'error');
      assert.equal(errors.length, 1);
      tick(60000);
      assert.equal(peers.length, 1, 'no retry for a table never reached');
    });
  });
  test('a kick is final', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      const c = live(0);
      c.h.data({ type: 'kicked', reason: 'bye' });
      c.h.close();
      tick(60000);
      assert.equal(peers.length, 1);
      assert.equal(sync.status, 'offline');
    });
  });
  test('leaving the table stops it', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      live(0).h.close();
      sync.destroy();
      tick(60000);
      assert.equal(peers.length, 1);
    });
  });
});

describe('A link that died silently', () => {
  test('nothing heard for 15 seconds: given up and reconnected', () => {
    run(({ sync, peers, tick, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      const c = live(0);
      const t0 = sync._lastSeen;
      assert.equal(sync.checkLink(t0 + 14000), false);
      assert.equal(sync.checkLink(t0 + 16000), true);
      assert.equal(c.closed, true);
      assert.equal(sync.status, 'reconnecting');
      tick(1000);
      assert.equal(peers.length, 2);
    });
  });
  test('any message from the table, the heartbeat included, keeps it alive', () => {
    run(({ sync, live }) => {
      sync.joinSession('room', 'pid', 'Ann');
      const c = live(0);
      sync._lastSeen = 0;
      c.h.data({ type: 'ping', t: 1 });
      assert.ok(sync._lastSeen > 0);
      assert.equal(sync.checkLink(sync._lastSeen + 5000), false);
    });
  });
  test('the host beats to every open connection, admitted or not', () => {
    const s = new (get('SyncManager'))({ mode: 'dm' });
    const a = s._guardConnection({ peer: 'a', open: true, sent: [], send(m) { this.sent.push(m); } });
    const b = s._guardConnection({ peer: 'b', open: true, sent: [], send(m) { this.sent.push(m); } });
    s.connections.set('a', a); s.connections.set('b', b);
    s.admit('a');
    s.beat();
    assert.deepEqual([a.sent.map(m => m.type), b.sent.map(m => m.type)], [['ping'], ['ping']]);
  });
});

describe('A player\'s drag that goes nowhere', () => {
  const PC = { id: 'pc', type: 'PC', name: 'Wren', conditions: [], hp: { current: 10, max: 10 }, level: 1, class: 'Fighter',
    classes: [{ class: 'Fighter', level: 1 }], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    speeds: { walk: 30 }, items: [], weapons: [], spellbook: [], economy: A.baseEconomy() };
  const host = { ...A.migrateState(A.makeDefaultState()), entities: { pc: PC, orc: { ...PC, id: 'orc', type: 'Monster', name: 'Orc' } },
    currentMapId: 'm', maps: { m: { id: 'm' } },
    tokens: { t: { id: 't', entityId: 'pc', mapId: 'm', x: 100, y: 100, visible: true }, o: { id: 'o', entityId: 'orc', mapId: 'm', x: 400, y: 400, visible: true } },
    claims: { p1: { pc: 'pc', familiars: [], playerName: 'Ann' } } };
  const drop = (connected, tokenId = 't') => {
    const st = A.reducer(A.makeDefaultState(), { type: 'REPLACE', payload: A.filterStateForPlayer(host, 'p1') });
    const sync = { sendPlayerAction: () => connected, sendIntent: () => connected, sendIntentCancel: () => connected, send: () => connected, setIntentReconciler: () => {} };
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Ann',
      sync, syncStatus: connected ? 'live' : 'reconnecting', onLogout: () => {}, roomCode: 'r', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const map = tree.root.findAll(n => n.type === get('MapCanvas'), { deep: true })[0];
    let r;
    H.act(() => { r = map.props.onTokenMove(tokenId, 150, 100); });
    tree.unmount();
    return r;
  };
  test('tells the map, so the token goes back: no link to the table', () => {
    assert.equal(drop(false), false);
  });
  test('and for a token that is not yours', () => {
    assert.equal(drop(true, 'o'), false);
  });
  test('a move that was sent says so', () => {
    assert.equal(drop(true), true);
  });
});
