'use strict';
// ============================================================================
// WITHDRAWING A PENDING ACTION (v26.65)
// ----------------------------------------------------------------------------
// INTENT_CANCEL marked a record cancelled on the player's side only. The host
// never heard of it and could still apply it, so a "Cancel" button would have
// told the player something false. A withdrawal now goes to the host
// (`intent_cancel`), which answers with the truth: the original result if it
// had already acted, CANCELLED if not - recorded in its ledger, so the intent
// arriving later is not applied. INTENT_FORGET is deleted. (CONTRACT 11lh)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const T = (t, ...acts) => acts.reduce((x, a) => A.intentTrackerReducer(x, a), t || { intents: {}, order: [] });
const move = () => A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move', targets: [], options: { tokenId: 't1' }, expectedCosts: {}, preview: { kind: 'move', tokenId: 't1', to: { x: 50, y: 0 } } });

describe('The host answers a withdrawal with the truth', () => {
  test('before it has acted: CANCELLED, and the intent arriving later applies nothing', () => {
    const i = move();
    const c = A.processIntentCancel(null, i.intentId);
    assert.equal(c.result.status, 'cancelled');
    assert.match(c.result.explanation, /nothing was applied/);
    const late = A.processIntent({ entities: {}, tokens: {} }, i, c.ledger, { isDM: false });
    assert.equal(late.duplicate, true);
    assert.equal(late.result.status, 'cancelled');
    assert.deepEqual(plain(late.apply), []);
  });
  test('after it has acted: the original result, replayed', () => {
    const i = move();
    const ledger = { seen: { [i.intentId]: A.acceptIntent(i.intentId, { explanation: 'Moved 10 ft.' }) }, order: [i.intentId] };
    const c = A.processIntentCancel(ledger, i.intentId);
    assert.equal(c.tooLate, true);
    assert.equal(c.result.status, 'accepted');
    assert.equal(c.result.replayed, true);
  });
  test('no id, no answer', () => {
    assert.equal(A.processIntentCancel(null, '').result, null);
  });
});

describe('The player\'s tracker', () => {
  test('a withdrawal the host heard waits for its answer, and the answer settles it', () => {
    const i = move();
    let t = T(null, { type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId, awaitHost: true });
    assert.equal(t.intents[i.intentId].state, 'pending');
    assert.equal(t.intents[i.intentId].cancelRequested, true);
    assert.equal(A.canCancelIntent(t.intents[i.intentId]).ok, false, 'withdrawn twice');
    const lateTruth = T(t, { type: 'INTENT_RESULT', result: A.acceptIntent(i.intentId, { explanation: 'Moved.' }) });
    assert.equal(lateTruth.intents[i.intentId].state, 'accepted', 'the host had acted, and the player is told so');
    const withdrawn = T(t, { type: 'INTENT_RESULT', result: A.processIntentCancel(null, i.intentId).result });
    assert.equal(withdrawn.intents[i.intentId].state, 'cancelled');
    assert.equal(withdrawn.intents[i.intentId].previewApplied, false);
  });
  test('one the host could not hear is settled here, and says it may have happened', () => {
    const i = move();
    const t = T(null, { type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId });
    assert.equal(t.intents[i.intentId].state, 'cancelled');
    assert.match(t.intents[i.intentId].explanation, /may still have happened/);
  });
});

describe('The HUD', () => {
  const world = () => ({ ...A.migrateState(A.makeDefaultState()),
    entities: { pc: { id: 'pc', name: 'Wren', type: 'PC', conditions: [], hp: { current: 10, max: 10 }, stats: {}, economy: A.baseEconomy(), speeds: { walk: 30 } } },
    tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } }, maps: { m: { id: 'm' } }, currentMapId: 'm',
    claims: { p1: { pc: 'pc', familiars: [] } }, initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } });
  const hud = (intents, onWithdrawIntent) => H.renderTree(get('StickyCombatHUD'), { state: world(), peerId: 'p1', entityId: 'pc', ui: { intents }, isDM: false, onWithdrawIntent });
  test('a pending action offers Withdraw, which names the intent', () => {
    const i = move();
    const calls = [];
    const tree = hud(T(null, { type: 'INTENT_SUBMIT', intent: i }), (id) => calls.push(id));
    const b = tree.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Withdraw this action', { deep: true })[0];
    assert.ok(b, 'no Withdraw');
    H.act(() => b.props.onClick());
    tree.unmount();
    assert.deepEqual(calls, [i.intentId]);
  });
  test('while withdrawing it says so and offers nothing more; an attack offers nothing', () => {
    const i = move();
    const w = hud(T(null, { type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId, awaitHost: true }), () => {});
    const atk = A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'attack', targets: [], options: {}, expectedCosts: {} });
    const a = hud(T(null, { type: 'INTENT_SUBMIT', intent: atk }), () => {});
    const out = [/Withdrawing/.test(textOf(w.root)),
      w.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Withdraw this action', { deep: true }).length,
      a.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Withdraw this action', { deep: true }).length];
    w.unmount(); a.unmount();
    assert.deepEqual(out, [true, 0, 0]);
  });
});

describe('From the player\'s table to the wire', () => {
  test('Withdraw sends intent_cancel and waits; a reconnect re-sends the withdrawal, not the move', () => {
    const wire = [];
    let status = 'connected';
    const sync = { sendIntent: (i) => { wire.push(['intent', i.intentId]); return true; },
      sendIntentCancel: (id) => { wire.push(['cancel', id]); return true; }, sendPlayerAction: () => true };
    const st = { ...A.migrateState(A.makeDefaultState()),
      entities: { pc: { id: 'pc', name: 'Wren', type: 'PC', conditions: [], hp: { current: 10, max: 10 }, stats: {}, economy: A.baseEconomy(), speeds: { walk: 30 }, items: [], spellbook: [] } },
      tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } }, maps: { m: { id: 'm' } }, currentMapId: 'm',
      claims: { p1: { pc: 'pc', familiars: [], playerName: 'Rowan' } }, initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } };
    const props = () => ({ state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan', sync, syncStatus: status,
      onLogout: () => {}, roomCode: 'ABCD', toast: () => {}, settings: { theme: 'dark' }, onSettingsChange: () => {},
      onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const tree = H.renderTree(get('PlayerInterface'), props());
    // a move through the radial's end-turn is the simplest intent to send
    const endTurn = tree.root.findAll(n => n.type === get('StickyCombatHUD'), { deep: true })[0];
    assert.ok(endTurn, 'no HUD');
    H.act(() => endTurn.props.onEndTurn());
    const sentId = wire.find(w => w[0] === 'intent')?.[1];
    assert.ok(sentId, 'nothing was sent');
    const btn = tree.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Withdraw this action', { deep: true })[0];
    assert.ok(btn, 'no Withdraw on the HUD');
    H.act(() => btn.props.onClick());
    assert.deepEqual(wire.at(-1), ['cancel', sentId]);
    assert.match(textOf(tree.root), /Withdrawing/, 'it settled without waiting for the table');
    status = 'live';
    H.act(() => tree.update(H.React.createElement(get('PlayerInterface'), props())));
    tree.unmount();
    assert.deepEqual(wire.at(-1), ['cancel', sentId], 'the reconnect re-sent the action itself');
    assert.equal(wire.filter(w => w[0] === 'intent').length, 1);
  });
});

describe('The sync layer', () => {
  test('a player sends intent_cancel to the GM; the GM does not send one', () => {
    const sent = [];
    const Sync = get('SyncManager');
    const p = new Sync({ mode: 'player' });
    p.dmConnection = { open: true, send: (m) => sent.push(m) };
    assert.equal(p.sendIntentCancel('i1'), true);
    assert.deepEqual(plain(sent), [{ type: 'intent_cancel', payload: { intentId: 'i1' } }]);
    const closed = new Sync({ mode: 'player' });
    closed.dmConnection = { open: false, send: () => { throw new Error('sent'); } };
    assert.equal(closed.sendIntentCancel('i1'), false);
    assert.equal(new Sync({ mode: 'dm' }).sendIntentCancel('i1'), false);
  });
});
