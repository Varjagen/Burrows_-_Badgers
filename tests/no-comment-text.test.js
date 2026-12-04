'use strict';
// ============================================================================
// NO SOURCE COMMENT IS DRAWN ON SCREEN (v26.88)
// ----------------------------------------------------------------------------
// A `/* ... */` comment written bare between JSX children is not a comment: it
// is text. One sat above the player's interface, so every player saw
// "/* v17.0: each interface has its own boundary ... */" across the top of the
// screen. (CONTRACT 11me)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();

const texts = (node, out = []) => {
  if (node == null) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { for (const n of node) texts(n, out); return out; }
  texts(node.children, out);
  return out;
};
const session = (auth) => {
  const realPeer = H.sandbox.Peer;
  H.sandbox.Peer = function () { return { on() {}, destroy() {}, connect() { return { on() {}, send() {} }; } }; };
  let all = [];
  try {
    H.withFakeTimers(({ tick }) => {
      const props = { auth, onLogout() {}, settings: {}, onSettingsChange() {}, onTableTheme() {}, showSettings: false, onOpenSettings() {}, onCloseSettings() {} };
      const tree = H.renderTree(() => H.React.createElement(H.get('ToastProvider'), null, H.React.createElement(H.get('Session'), props)), {});
      H.act(() => tick(100));
      all = texts(tree.toJSON());
      tree.unmount();
    });
  } finally { H.sandbox.Peer = realPeer; }
  return all;
};
const commentLike = (t) => /\/\*|\*\/|\bv\d+\.\d+:/.test(t);

describe('What a session draws', () => {
  test('a player\'s screen has no source comment in it', () => {
    const all = session({ mode: 'player', roomCode: 'ROOM', playerId: 'pid', playerName: 'Ann' });
    assert.ok(all.length > 0, 'nothing rendered');
    assert.deepEqual(all.filter(commentLike), []);
  });
  test('nor the GM\'s', () => {
    const all = session({ mode: 'dm', roomCode: 'ROOM' });
    assert.ok(all.length > 0, 'nothing rendered');
    assert.deepEqual(all.filter(commentLike), []);
  });
});
