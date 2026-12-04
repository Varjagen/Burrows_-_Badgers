'use strict';
// ============================================================================
// GROUP CHECKS CAN FINISH; A SPECTATOR CONTROLS NOTHING (v26.36)
// ----------------------------------------------------------------------------
// From the "no test dispatches" list:
//   * a group check including a monster or NPC never finished: only a
//     player could roll (through the host), and the DM's panel had no Roll
//     button, so the row waited for ever. The host also rolled against a
//     stale snapshot and recorded the advantage the DM asked for rather than
//     what the conditions gave, and nothing said whether the GROUP succeeded
//     (2014: at least half must).
//   * becoming a spectator kept any PC the DM had lent, and a familiar bonded
//     to that peer: `ownedByPeer` still returned them, so a watcher could
//     act for a creature. (CONTRACT 11ke)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', conditions: [], hp: { current: 20, max: 20 }, stats: { dex: 14 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: E('p', { name: 'Pell' }), q: E('q', { name: 'Quill' }), o: E('o', { name: 'Ogre', type: 'Monster' }) };
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  return A.reducer(st, { type: 'GROUP_CHECK_START', id: 'g', skill: 'Stealth', ability: 'dex', dc: 12, targetIds: ['p', 'q', 'o'] });
};
const roll = (st, entityId, r) => A.reducer(st, { type: 'GROUP_CHECK_ROLL', entityId, rng: () => r });

describe('Group checks', () => {
  test('the DM can roll for a creature no player controls', () => {
    const st = roll(world(), 'o', 0.5);
    const r = st.groupCheck.results.o;
    assert.equal(r.rolled, true);
    assert.equal(r.roll, 11);
    assert.equal(r.total, 13);   // DEX 14
    assert.equal(r.passed, true);
  });
  test('a creature already rolled is not rolled again', () => {
    const once = roll(world(), 'o', 0.5);
    assert.equal(roll(once, 'o', 0).groupCheck.results.o.roll, 11);
  });
  test('the advantage recorded is the one the conditions gave', () => {
    let st = world();
    st.entities.q = { ...st.entities.q, conditions: ['Poisoned'] };
    st = roll(st, 'q', 0.5);
    assert.equal(st.groupCheck.results.q.adv, 'dis');
    assert.notEqual(st.groupCheck.results.q.roll2, null);
  });
  test('the group succeeds when at least half succeed', () => {
    const out = get('groupCheckOutcome');
    let st = world();
    assert.equal(out(st.groupCheck), null, 'an outcome before everyone rolled');
    st = roll(roll(roll(st, 'p', 0.9), 'q', 0), 'o', 0);       // one of three
    assert.deepEqual(plain(out(st.groupCheck)), { success: false, passed: 1, total: 3 });
    st = roll(roll(roll(world(), 'p', 0.9), 'q', 0.9), 'o', 0); // two of three
    assert.equal(out(st.groupCheck).success, true);
    // exactly half is enough
    let two = A.reducer(world(), { type: 'GROUP_CHECK_START', id: 'g2', skill: 'Stealth', ability: 'dex', dc: 12, targetIds: ['p', 'o'] });
    two = roll(roll(two, 'p', 0.9), 'o', 0);
    assert.equal(out(two.groupCheck).success, true, 'one of two did not carry the group');
  });
  test('the DM\'s panel offers Roll for the monster, not the player\'s PC', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const sent = [];
    const ReactDOM = H.ReactDOM;
    const tree = H.renderTree(get('GroupCheckLayer'), { state: world(), dispatch: (a) => sent.push(a), isDM: true, ownedIds: new Set(), toast: () => {} });
    const btns = tree.root.findAll(n => n.type === 'button', { deep: true });
    assert.ok(btns.some(b => b.props['aria-label'] === 'Roll for Ogre'), 'no Roll for the Ogre');
    assert.equal(btns.some(b => b.props['aria-label'] === 'Roll for Pell'), false, 'the DM rolled for a player');
    btns.find(b => b.props['aria-label'] === 'Roll for Ogre').props.onClick();
    tree.unmount();
    assert.deepEqual(plain(sent.at(-1)), { type: 'GROUP_CHECK_ROLL', entityId: 'o' });
  });
});

describe('A spectator', () => {
  test('gives up a PC the DM lent, and owns nothing', () => {
    let st = world();
    st.claims = { s: { pc: null, familiars: [], controlledPcs: ['q'], playerName: 'S' } };
    st.entities.f = E('f', { type: 'Familiar', bondedPeerId: 's' });
    assert.equal(A.ownedByPeer(st, 's').has('q'), true, 'fixture');
    st = A.reducer(st, { type: 'CLAIM_SPECTATOR', peerId: 's', playerName: 'S' });
    assert.deepEqual(plain(st.claims.s.controlledPcs), []);
    assert.equal(A.ownedByPeer(st, 's').size, 0, 'a spectator still controls a creature');
  });
});
