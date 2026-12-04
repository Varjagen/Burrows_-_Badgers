'use strict';
// ============================================================================
// LARGE MESSAGES REACH PLAYERS (v26.85)
// ----------------------------------------------------------------------------
// The admission guard (11lx) wraps each host connection's `send`. PeerJS sends
// a large message (a map image, a layer image, a sound) in pieces, and each
// piece goes back through `this.send(piece, true)`: the second argument says
// "already a piece, do not split it". The wrapper passed on only the first
// argument, so every piece was split again, without end, and from v26.81 no
// map image reached any player. (CONTRACT 11mb)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const get = (n) => H.get(n);

// The part of PeerJS 1.5.4's binary DataConnection that matters here:
//   send(data, chunked = false) -> _send(data, chunked)
//   _send: if (!chunked && size > MTU) _sendChunks(...) else deliver
//   _sendChunks: for each piece, this.send(piece, true)
class FakeDataConnection {
  constructor(peer, mtu = 16) {
    this.peer = peer; this.open = true; this.mtu = mtu; this.delivered = []; this.depth = 0;
  }
  send(data, chunked = false) { return this._send(data, chunked); }
  _send(data, chunked) {
    const size = JSON.stringify(data).length;
    if (!chunked && size > this.mtu) { this._sendChunks(data); return; }
    this.delivered.push(data);
  }
  _sendChunks(data) {
    this.depth += 1;
    if (this.depth > 50) throw new Error('a piece was split again: runaway chunking');
    const text = JSON.stringify(data);
    const total = Math.ceil(text.length / this.mtu);
    for (let n = 0; n < total; n++) {
      // like PeerJS, the piece object is LARGER than the MTU once wrapped
      this.send({ __peerData: 1, n, total, data: text.slice(n * this.mtu, (n + 1) * this.mtu) }, true);
    }
  }
}
const reassemble = (pieces) => JSON.parse(pieces.sort((a, b) => a.n - b.n).map(p => p.data).join(''));

describe('A guarded connection', () => {
  const host = () => new (get('SyncManager'))({ mode: 'dm' });
  test('delivers a map image too large for one piece, whole', () => {
    const s = host();
    const conn = s._guardConnection(new FakeDataConnection('p1'));
    s.admit('p1');
    const msg = { type: 'map_image', mapId: 'm1', dataUrl: 'data:image/png;base64,' + 'A'.repeat(500) };
    conn.send(msg);
    assert.ok(conn.delivered.length > 1, 'it was not split at all');
    assert.equal(conn.delivered.every(p => p.__peerData), true);
    assert.deepEqual(reassemble(conn.delivered), msg);
  });
  test('a small message goes in one piece', () => {
    const s = host();
    const conn = s._guardConnection(new FakeDataConnection('p1', 10000));
    s.admit('p1');
    conn.send({ type: 'state_update', payload: { a: 1 } });
    assert.equal(conn.delivered.length, 1);
  });
  test('every argument reaches the real send', () => {
    const s = host();
    const seen = [];
    const conn = s._guardConnection({ peer: 'p1', send: (...a) => seen.push(a) });
    s.admit('p1');
    conn.send({ type: 'x' }, true, 'third');
    assert.deepEqual(seen[0].slice(1), [true, 'third']);
  });
  test('an unadmitted peer still gets nothing large either', () => {
    const s = host();
    const conn = s._guardConnection(new FakeDataConnection('p1'));
    conn.send({ type: 'map_image', mapId: 'm1', dataUrl: 'data:' + 'A'.repeat(500) });
    assert.equal(conn.delivered.length, 0);
  });
});
