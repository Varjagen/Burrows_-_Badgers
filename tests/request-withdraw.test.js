'use strict';
// ============================================================================
// WITHDRAWING A REQUEST (v26.62)
// ----------------------------------------------------------------------------
// The request lifecycle had a CANCELLED status ("the player withdrew it") and
// no way to reach it: nothing a player could send withdrew anything. And the
// new-character builder's Cancel sent `submit_request` with `withdraw: true`,
// which the host read as a fresh request - the GM was asked again. A player
// now withdraws their own live request, or gives up an unused grant.
// (CONTRACT 11le)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const buttons = (tree) => tree.root.findAll(n => n.type === 'button', { deep: true });
const PC = { id: 'pc', name: 'Wren', type: 'PC', conditions: [], hp: { current: 10, max: 10 }, stats: {}, items: [], spellbook: [] };
const req = (o = {}) => ({ id: 'r1', peerId: 'p1', playerName: 'Rowan', kind: 'ruling', payload: { text: 'Can I?' }, ts: Date.now(), status: 'submitted', resolvedTs: null, ...o });
const world = (reqs = { r1: req() }, over = {}) => ({ ...A.migrateState(A.makeDefaultState()), entities: { pc: PC },
  claims: { p1: { pc: 'pc', familiars: [], playerName: 'Rowan' } }, pendingRequests: reqs, ...over });
const types = (acts) => plain(acts.map(a => a.type));
const run = (st, acts) => acts.reduce((s, a) => A.reducer(s, a), st);

describe('What a player may withdraw', () => {
  test('their own live request: cancelled, and the GM is told privately', () => {
    const acts = A.playerWithdrawActions(world(), 'p1', { id: 'r1' });
    assert.deepEqual(types(acts), ['REQUEST_RESOLVE', 'CHAT_ADD']);
    assert.equal(acts[1].message.whisperTo, 'dm');
    assert.match(acts[1].message.text, /Rowan withdrew their question/);
    const st = run(world(), acts);
    assert.equal(st.pendingRequests.r1.status, 'cancelled');
  });
  test('not someone else\'s, not an answered one, not a missing one', () => {
    assert.deepEqual(plain(A.playerWithdrawActions(world(), 'p2', { id: 'r1' })), []);
    assert.deepEqual(plain(A.playerWithdrawActions(world({ r1: req({ status: 'accepted' }) }), 'p1', { id: 'r1' })), []);
    assert.deepEqual(plain(A.playerWithdrawActions(world(), 'p1', { id: 'nope' })), []);
  });
  test('not a join request, nor a damage, healing or condition request already playing', () => {
    for (const kind of ['join_request', 'apply_damage', 'apply_heal', 'apply_condition']) {
      assert.deepEqual(plain(A.playerWithdrawActions(world({ r1: req({ kind }) }), 'p1', { id: 'r1' })), [], kind);
    }
  });
  test('an end-of-turn ask also releases its marker', () => {
    const w = world({ r1: req({ kind: 'end_turn', payload: { entityId: 'pc' } }) }, { turnEnd: { entityId: 'pc', round: 1, turn: 0 } });
    const acts = A.playerWithdrawActions(w, 'p1', { id: 'r1' });
    assert.deepEqual(types(acts), ['REQUEST_RESOLVE', 'TURN_END_CLEAR', 'CHAT_ADD']);
    assert.equal(run(w, acts).turnEnd, null);
  });
  test('an unused new-character grant is given up, not asked for again', () => {
    const w = world({ r1: req({ kind: 'new_character', status: 'accepted', statPool: [10, 10, 10, 10, 10, 10] }) }, { claims: {} });
    const acts = A.playerWithdrawActions(w, 'p1', { kind: 'new_character' });
    assert.deepEqual(plain(acts), [{ type: 'REQUEST_REMOVE', id: 'r1' }]);
    assert.equal(run(w, acts).pendingRequests.r1, undefined);
  });
});

describe('From the player', () => {
  test('the Ask the GM window offers to withdraw the waiting question', () => {
    const calls = [];
    const tree = H.renderTree(get('AskGmModal'), { draftText: '', asked: [req()], onDraft: () => {}, onSend: () => {},
      onDiscard: () => {}, onClose: () => {}, onWithdraw: (id) => calls.push(id) });
    H.act(() => buttons(tree).find(b => /^Withdraw: /.test(b.props['aria-label'] || '')).props.onClick());
    tree.unmount();
    assert.deepEqual(calls, ['r1']);
  });
  test('and nothing to withdraw once answered', () => {
    const tree = H.renderTree(get('AskGmModal'), { draftText: '', asked: [req({ status: 'rejected' })], onDraft: () => {}, onSend: () => {},
      onDiscard: () => {}, onClose: () => {}, onWithdraw: () => {} });
    const has = buttons(tree).some(b => /Withdraw/.test(textOf(b)));
    tree.unmount();
    assert.equal(has, false);
  });
  test('the player\'s table sends it to the host', () => {
    const sent = [];
    const sync = { sendPlayerAction: (a) => { sent.push(a); return true; } };
    const st = world({ r1: req() }, { currentMapId: 'm', maps: { m: { id: 'm' } }, tokens: {} });
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
      sync, syncStatus: 'connected', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    H.act(() => buttons(tree).find(b => /Ask the GM/.test(b.props['aria-label'] || '')).props.onClick());
    H.act(() => buttons(tree).find(b => /^Withdraw: /.test(b.props['aria-label'] || '')).props.onClick());
    tree.unmount();
    assert.deepEqual(plain(sent.filter(a => a.type === 'withdraw_request').map(a => a.payload)), [{ id: 'r1' }]);
  });
  test('the character builder\'s Cancel withdraws the grant rather than asking again', () => {
    const sent = [];
    const sync = { sendPlayerAction: (a) => { sent.push(a); return true; } };
    const st = world({ r1: req({ kind: 'new_character', status: 'accepted', statPool: [10, 10, 10, 10, 10, 10] }) },
      { claims: {}, currentMapId: 'm', maps: { m: { id: 'm' } }, tokens: {} });
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
      sync, syncStatus: 'live', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const builder = tree.root.findAll(n => n.type === get('NewCharacterBuilder'), { deep: true })[0];
    assert.ok(builder, 'the builder is not shown for a granted request');
    H.act(() => builder.props.onCancel());
    tree.unmount();
    assert.deepEqual(plain(sent.map(a => [a.type, a.payload])), [['withdraw_request', { kind: 'new_character' }]]);
  });
});

describe('Every request of the player\'s is listed (v26.63)', () => {
  // A count on the HUD was all a player saw of an HP change or a level-up
  // waiting on the GM. (CONTRACT 11lf)
  const rows = (reqs) => plain(Object.values(reqs).map(r => A.playerRequestRow(world(reqs), r)));
  test('what each asks, how it stands, and whether it can be withdrawn', () => {
    const out = rows({
      a: req({ id: 'a', kind: 'hp_change', payload: { entityId: 'pc', entityName: 'Wren', delta: 5 } }),
      b: req({ id: 'b', kind: 'new_character', status: 'rejected', payload: {} }),
      c: req({ id: 'c', status: 'accepted' }),
      d: req({ id: 'd', kind: 'apply_damage', payload: { targetEntityId: 'pc' } }),
      e: req({ id: 'e', kind: 'level_change', status: 'corrected', payload: { from: 1, to: 2 } }),
    });
    assert.deepEqual(out.map(r => [r.id, r.answer, r.withdrawable]),
      [['a', 'Waiting', true], ['b', 'Declined', false], ['c', 'Yes', false], ['d', 'Waiting', false], ['e', 'Approved with changes', false]]);
    assert.equal(out[0].label, 'HP change: Wren: +5 HP');
    assert.equal(out[1].label, 'New character: create a new PC');
    assert.equal(out[2].label, 'Can I?');
  });
  const playerTable = (reqs, sent = []) => H.renderTree(get('PlayerInterface'), { state: world(reqs, { currentMapId: 'm', maps: { m: { id: 'm' } }, tokens: {} }),
    dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan', sync: { sendPlayerAction: (a) => { sent.push(a); return true; } },
    syncStatus: 'connected', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
    settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
  test('the top bar counts what waits; the window lists it, and withdraws an HP change', () => {
    const sent = [];
    const reqs = { a: req({ id: 'a', kind: 'hp_change', payload: { entityId: 'pc', entityName: 'Wren', delta: -3 } }), b: req({ id: 'b' }),
      x: req({ id: 'x', peerId: 'p2' }) };
    const tree = playerTable(reqs, sent);
    const open = buttons(tree).find(b => /Ask the GM/.test(b.props['aria-label'] || ''));
    const label = [textOf(open), open.props['aria-label']];
    H.act(() => open.props.onClick());
    const list = tree.root.findAll(n => n.type === 'ul' && n.props['aria-label'] === 'Your requests', { deep: true })[0];
    const listed = textOf(list);
    H.act(() => buttons(tree).find(b => /^Withdraw: HP change/.test(b.props['aria-label'] || '')).props.onClick());
    tree.unmount();
    assert.match(label[0], /Ask the GM \(2\)/);
    assert.match(label[1], /2 waiting/);
    assert.match(listed, /HP change: Wren: -3 HP/);
    assert.match(listed, /Can I\?/);
    assert.deepEqual(plain(sent.filter(a => a.type === 'withdraw_request').map(a => a.payload)), [{ id: 'a' }]);
  });
  test('nothing waiting, no count', () => {
    const tree = playerTable({});
    const open = buttons(tree).find(b => /Ask the GM/.test(b.props['aria-label'] || ''));
    const t = textOf(open);
    tree.unmount();
    assert.equal(/\(\d+\)/.test(t), false);
  });
  test('a waiting HP change does not stop the player asking a question', () => {
    const tree = H.renderTree(get('AskGmModal'), { state: world({}), draftText: 'Can I?', asked: [req({ kind: 'hp_change', payload: { delta: 2 } })],
      onDraft: () => {}, onSend: () => {}, onDiscard: () => {}, onClose: () => {} });
    const send = buttons(tree).find(b => textOf(b).trim() === 'Send');
    const out = send.props.disabled;
    tree.unmount();
    assert.equal(out, false);
  });
});
