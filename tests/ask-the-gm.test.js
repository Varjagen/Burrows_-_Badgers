'use strict';
// ============================================================================
// ASK THE GM (v26.61)
// ----------------------------------------------------------------------------
// The game decides a great deal; the rest is the GM's ruling, and there was no
// way to ask for one except typing in chat and hoping. A player now drafts a
// question (a local draft that survives closing the window), sends it, and the
// GM answers Yes or No on the request card; the answer goes to the chat for
// everyone. The three draft actions - UI_DRAFT_REQUEST, UI_SUBMIT_DRAFT,
// UI_DISCARD_DRAFT - existed with nothing that composed a draft. (CONTRACT 11ld)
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
const world = (over = {}) => ({ ...A.migrateState(A.makeDefaultState()), entities: { pc: PC },
  claims: { p1: { pc: 'pc', familiars: [], playerName: 'Rowan' } }, ...over });
const ruling = (o = {}) => ({ id: 'r1', peerId: 'p1', playerName: 'Rowan', kind: 'ruling',
  payload: { text: 'Can I swing from the chandelier?', entityId: 'pc', entityName: 'Wren' }, ts: Date.now(), status: 'submitted', resolvedTs: null, ...o });

describe('The host accepts a question, and only a question', () => {
  test('a ruling is a kind the host takes', () => {
    assert.equal(A.PLAYER_REQUEST_KINDS.includes('ruling'), true);
  });
  test('text only, trimmed, capped, asked as the player\'s character', () => {
    const d = A.rulingRequestData(world(), 'p1', { text: '  Can   I\n jump?  ', entityId: 'someone-else' });
    assert.deepEqual(plain(d), { text: 'Can I jump?', entityId: 'pc', entityName: 'Wren' });
    assert.equal(A.rulingRequestData(world(), 'p1', { text: 'x'.repeat(500) }).text.length, A.RULING_MAX_CHARS);
    assert.equal(A.rulingRequestData(world(), 'p1', { text: '   ' }), null);
    assert.equal(A.rulingRequestData(world(), 'p1', {}), null);
    assert.deepEqual(plain(A.rulingRequestData(world(), 'spectator', { text: 'Hi?' })), { text: 'Hi?', entityId: null, entityName: null });
  });
  test('a question waits ten minutes; other requests still two', () => {
    const now = Date.now();
    const reqs = { a: ruling({ id: 'a', ts: now - 3 * 60000 }), b: { id: 'b', kind: 'stat_change', ts: now - 3 * 60000, status: 'submitted' } };
    assert.deepEqual(plain(A.expiredRequests(reqs, now).map(e => e.id)), ['b']);
    assert.deepEqual(plain(A.expiredRequests({ a: reqs.a }, now + 8 * 60000).map(e => e.id)), ['a']);
    assert.deepEqual(plain(A.expiredRequests({ a: reqs.a }, now, 1000).map(e => e.id)), ['a'], 'an explicit TTL is still honoured');
  });
});

describe('The GM answers it', () => {
  const overlay = (req) => {
    const sent = [];
    const tree = H.renderTree(get('DMRequestsOverlay'), { state: world({ pendingRequests: { r1: req } }),
      dispatch: (a) => sent.push(a), toast: () => {}, onApproveJoin: () => {}, onRejectJoin: () => {} });
    return { tree, sent };
  };
  test('the card shows the question, the asker, and Yes / No', () => {
    const { tree } = overlay(ruling());
    const t = textOf(tree.root);
    const labels = buttons(tree).map(b => textOf(b).trim());
    tree.unmount();
    assert.match(t, /Ruling asked/);
    assert.match(t, /Wren asks: “Can I swing from the chandelier\?”/);
    assert.match(t, /Expires in 10 min/);
    assert.ok(labels.includes('Yes') && labels.includes('No'), labels.join(','));
  });
  for (const [label, status, says] of [['Yes', 'accepted', 'yes'], ['No', 'rejected', 'no']]) {
    test(`${label}: resolved, and the table is told`, () => {
      const { tree, sent } = overlay(ruling());
      const b = buttons(tree).find(x => textOf(x).trim() === label);
      H.act(() => b.props.onClick());
      tree.unmount();
      assert.deepEqual(plain(sent.filter(a => a.type === 'REQUEST_RESOLVE').map(a => a.status)), [status]);
      const msg = sent.find(a => a.type === 'CHAT_ADD')?.message;
      assert.ok(msg, 'the answer was not posted');
      assert.equal(msg.whisperTo, null);
      assert.match(msg.text, new RegExp(`Wren asked: “Can I swing from the chandelier\\?” - the GM says ${says}\\.`));
      assert.equal(sent.some(a => a.type === 'ENTITY_PATCH' || a.type === 'ENTITY_HP_ADJUST'), false, 'a ruling changed the sheet');
    });
  }
});

describe('The player drafts, sends or discards', () => {
  const r = A.reducer ? get('playerUiReducer') : null;
  const ui0 = () => get('initialPlayerUiState')();
  test('the draft survives the window closing, and sending clears it', () => {
    let ui = r(ui0(), { type: 'UI_OPEN_MODAL', id: 'request' });
    ui = r(ui, { type: 'UI_DRAFT_REQUEST', request: { kind: 'ruling', payload: { text: 'Can I?' } } });
    ui = r(ui, { type: 'UI_CLOSE_MODAL' });
    assert.equal(ui.draftRequest.payload.text, 'Can I?');
    assert.equal(r(ui, { type: 'UI_SUBMIT_DRAFT' }).draftRequest, null);
    assert.equal(r(ui, { type: 'UI_DISCARD_DRAFT' }).draftRequest, null);
  });
  const modal = (props) => {
    const calls = [];
    const tree = H.renderTree(get('AskGmModal'), { draftText: '', asked: [], onDraft: (t) => calls.push(['draft', t]),
      onSend: (t) => calls.push(['send', t]), onDiscard: () => calls.push(['discard']), onClose: () => calls.push(['close']), ...props });
    const btn = (re) => buttons(tree).find(b => re.test(textOf(b).trim()));
    return { tree, calls, btn };
  };
  test('typing drafts; Send sends the trimmed text; Discard discards', () => {
    const m = modal({ draftText: ' Can I? ' });
    H.act(() => m.tree.root.findAll(n => n.type === 'textarea', { deep: true })[0].props.onChange({ target: { value: 'Can I jump?' } }));
    H.act(() => m.btn(/^Send$/).props.onClick());
    H.act(() => m.btn(/^Discard$/).props.onClick());
    m.tree.unmount();
    assert.deepEqual(plain(m.calls), [['draft', 'Can I jump?'], ['send', 'Can I?'], ['discard']]);
  });
  test('nothing to send when empty, or while the last question waits', () => {
    const empty = modal({});
    const waiting = modal({ draftText: 'Again?', asked: [ruling()] });
    const out = [empty.btn(/^Send$/).props.disabled, waiting.btn(/^Send$/).props.disabled, /still waiting/.test(textOf(waiting.tree.root))];
    empty.tree.unmount(); waiting.tree.unmount();
    assert.deepEqual(out, [true, true, true]);
  });
  test('the answers are listed', () => {
    const m = modal({ asked: [ruling({ status: 'accepted' }), ruling({ id: 'r2', status: 'expired', payload: { text: 'Old one' } })] });
    const t = textOf(m.tree.root);
    m.tree.unmount();
    assert.match(t, /Yes\s*· Can I swing/);
    assert.match(t, /No answer\s*· Old one/);
  });
});

describe('From the player\'s table', () => {
  test('the button opens it, the draft is kept across closing, and Send reaches the host', () => {
    const sent = [];
    const sync = { sendPlayerAction: (a) => { sent.push(a); return true; }, sendIntent: () => true, send: () => true, setIntentReconciler: () => {} };
    const st = world({ currentMapId: 'm', maps: { m: { id: 'm' } }, tokens: {} });
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
      sync, syncStatus: 'connected', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const open = () => buttons(tree).find(b => /Ask the GM/.test(b.props['aria-label'] || ''));
    assert.ok(open(), 'no Ask the GM button');
    H.act(() => open().props.onClick());
    const area = () => tree.root.findAll(n => n.type === 'textarea' && n.props['aria-label'] === 'Your question', { deep: true })[0];
    H.act(() => area().props.onChange({ target: { value: 'Does the guard see me?' } }));
    const askModal = () => tree.root.findAll(n => n.type === get('AskGmModal'), { deep: true })[0];
    assert.ok(open(), 'no Ask the GM button');
    H.act(() => askModal().props.onClose());
    assert.equal(askModal(), undefined, 'the window did not close');
    const flagged = open().props['aria-label'];
    H.act(() => open().props.onClick());
    const kept = area().props.value;
    H.act(() => buttons(tree).find(b => textOf(b).trim() === 'Send').props.onClick());
    const after = area()?.props.value;
    tree.unmount();
    assert.match(flagged, /a question is drafted/);
    assert.equal(kept, 'Does the guard see me?');
    assert.deepEqual(plain(sent.filter(a => a.type === 'submit_request').map(a => a.payload)), [{ kind: 'ruling', data: { text: 'Does the guard see me?' } }]);
    assert.equal(after, '', 'the draft outlived the send');
  });
  test('the check request has a door again', () => {
    const sent = [];
    const sync = { sendPlayerAction: (a) => { sent.push(a); return true; } };
    const st = world({ currentMapId: 'm', maps: { m: { id: 'm' } }, tokens: {} });
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
      sync, syncStatus: 'connected', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const b = buttons(tree).find(x => /Request check/.test(textOf(x)));
    assert.ok(b, 'no Request check button');
    H.act(() => b.props.onClick());
    H.act(() => buttons(tree).find(x => /Send request/.test(textOf(x))).props.onClick());
    tree.unmount();
    assert.deepEqual(plain(sent.map(a => a.type)), ['request_check']);
  });
});
