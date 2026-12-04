'use strict';
// ============================================================================
// RETURNING THE DEAD AND MENDING THE BROKEN (v26.54)
// ----------------------------------------------------------------------------
// Healing never revives a dead creature or mends a broken object (v8.79), and
// the two explicit transactions that do, ENTITY_RESURRECT and ENTITY_REPAIR,
// had no control: the DM's token menu offered "+ Heal", which on a dead
// creature did nothing and said nothing. The menu offers the right action
// for the creature's state, and refused healing is logged. (CONTRACT 11kw)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (o = {}) => ({ id: 'e', name: 'Pell', type: 'PC', conditions: [], hp: { current: 10, max: 20 }, stats: {}, economy: A.baseEconomy(),
  deathSaves: { successes: 0, failures: 0 }, ...o });
const world = (e) => { const st = A.migrateState(A.makeDefaultState()); st.entities = { e }; return st; };
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const menu = (entity) => {
  const sent = [];
  const tree = H.renderTree(get('TokenContextMenu'), { token: { id: 't', entityId: entity.id, mapId: 'm', x: 0, y: 0 }, entity,
    x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {}, onOpenDetails: () => {}, onEditEntity: () => {}, onOpenSheet: () => {} });
  const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b)));
  const input = () => tree.root.findAll(n => n.type === 'input' && n.props.type === 'number', { deep: true })[0];
  return { tree, sent, btn, input };
};

describe('Healing a dead or broken creature says why nothing happens', () => {
  test('dead', () => {
    const st = A.reducer(world(E({ conditions: ['Dead'], hp: { current: 0, max: 20 } })), { type: 'ENTITY_HP_ADJUST', id: 'e', delta: 5 });
    assert.equal(st.entities.e.hp.current, 0);
    assert.match(st.chat.at(-1).text, /Pell is dead; healing has no effect/);
  });
  test('broken', () => {
    const st = A.reducer(world(E({ type: 'Object', name: 'Door', conditions: ['Broken'], hp: { current: 0, max: 20 } })), { type: 'ENTITY_HP_ADJUST', id: 'e', delta: 5 });
    assert.match(st.chat.at(-1).text, /Door is broken; healing has no effect/);
  });
  test('ordinary healing is unchanged and silent', () => {
    const st = A.reducer(world(E()), { type: 'ENTITY_HP_ADJUST', id: 'e', delta: 5 });
    assert.equal(st.entities.e.hp.current, 15);
    assert.equal((st.chat || []).length, 0);
  });
});

describe('The DM\'s token menu', () => {
  test('a dead creature: Return to life, with the hit points typed', () => {
    const m = menu(E({ conditions: ['Dead'], hp: { current: 0, max: 20 } }));
    assert.equal(!!m.btn(/\+ Heal/), false, 'Heal still offered');
    H.act(() => m.input().props.onChange({ target: { value: '7' } }));
    H.act(() => m.btn(/Return to life/).props.onClick());
    m.tree.unmount();
    assert.equal(m.sent.at(-1).type, 'ENTITY_RESURRECT');
    assert.equal(m.sent.at(-1).hp, 7);
    const st = A.reducer(world(E({ conditions: ['Dead'], hp: { current: 0, max: 20 } })), m.sent.at(-1));
    assert.equal(st.entities.e.hp.current, 7);
    assert.equal(st.entities.e.conditions.includes('Dead'), false);
  });
  test('with nothing typed, one hit point', () => {
    const m = menu(E({ conditions: ['Dead'], hp: { current: 0, max: 20 } }));
    H.act(() => m.btn(/Return to life/).props.onClick());
    m.tree.unmount();
    assert.equal(m.sent.at(-1).hp, 1);
  });
  test('a broken object: Repair', () => {
    const m = menu(E({ type: 'Object', name: 'Door', conditions: ['Broken'], hp: { current: 0, max: 20 } }));
    H.act(() => m.btn(/Repair/).props.onClick());
    m.tree.unmount();
    assert.equal(m.sent.at(-1).type, 'ENTITY_REPAIR');
  });
  test('a living creature keeps + Heal', () => {
    const m = menu(E());
    const hasHeal = !!m.btn(/\+ Heal/);
    const hasRaise = !!m.btn(/Return to life/);
    m.tree.unmount();
    assert.deepEqual([hasHeal, hasRaise], [true, false]);
  });
});

describe('Temporary hit points from the token menu (v26.55)', () => {
  // The non-stacking grant existed and nothing offered it. (CONTRACT 11kx)
  test('+ Temp grants the typed amount, and the larger pool is kept', () => {
    const m = menu(E({ tempHp: 3 }));
    H.act(() => m.input().props.onChange({ target: { value: '8' } }));
    H.act(() => m.btn(/\+ Temp/).props.onClick());
    m.tree.unmount();
    assert.deepEqual({ type: m.sent.at(-1).type, amount: m.sent.at(-1).amount }, { type: 'ENTITY_TEMP_HP_GRANT', amount: 8 });
    let st = A.reducer(world(E({ tempHp: 3 })), m.sent.at(-1));
    assert.equal(st.entities.e.tempHp, 8);
    assert.match(st.chat.at(-1).text, /Pell has 8 temporary hit points \(replacing 3\)/);
    st = A.reducer(st, { type: 'ENTITY_TEMP_HP_GRANT', id: 'e', amount: 5 });
    assert.equal(st.entities.e.tempHp, 8);
    assert.match(st.chat.at(-1).text, /keeps 8 temporary hit points; 5 more do not stack/);
  });
  test('nothing typed, nothing granted; not offered on the dead', () => {
    const m = menu(E());
    H.act(() => m.btn(/\+ Temp/).props.onClick());
    const dead = menu(E({ conditions: ['Dead'], hp: { current: 0, max: 20 } }));
    const offered = !!dead.btn(/\+ Temp/);
    m.tree.unmount(); dead.tree.unmount();
    assert.equal(m.sent.length, 0);
    assert.equal(offered, false);
  });
  test('the header shows the pool', () => {
    const m = menu(E({ tempHp: 4 }));
    const text = textOf(m.tree.root);
    m.tree.unmount();
    assert.match(text, /10\s*\/\s*20\s*\+4/);
  });
});

describe('Clearing the log (v26.55)', () => {
  // CHAT_CLEAR existed and nothing offered it. The DM's chat has a Clear log
  // button; players' do not. (CONTRACT 11kx)
  const chat = (isDM, onClear) => H.renderTree(get('ChatPanel'), { messages: [{ id: 'm1', ts: 1, senderId: 'system', senderName: 'x', text: 'hello' }],
    isDM, myPeerId: 'p', defaultName: 'P', onSend: () => {}, embedded: true, onClear });
  test('the DM\'s chat offers it and calls it', () => {
    let cleared = 0;
    const t = chat(true, () => { cleared += 1; });
    const b = t.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Clear the log for everyone', { deep: true })[0];
    H.act(() => b.props.onClick());
    t.unmount();
    assert.equal(cleared, 1);
    assert.equal(A.reducer({ chat: [{ id: 'm1' }] }, { type: 'CHAT_CLEAR' }).chat.length, 0);
  });
  test('a player\'s chat does not', () => {
    const t = chat(false, () => {});
    const found = t.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Clear the log for everyone', { deep: true }).length;
    t.unmount();
    assert.equal(found, 0);
  });
});
