'use strict';
// ============================================================================
// ARCANE RECOVERY AND NATURAL RECOVERY RECOVER SLOTS (v26.27)
// ----------------------------------------------------------------------------
// Both spent their once-a-day use and recovered nothing: the drawer sent a
// bare feature use, and the log read "recover spell slots totalling half your
// wizard level". The slots are now chosen, checked against the rule (half the
// class level rounded up, nothing of 6th level or higher, only slots actually
// spent, not in combat) and restored. (CONTRACT 11jv)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const caster = (cls, level, o = {}) => A.applyLevelUp({ id: 'w', name: 'Wren', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 20, max: 20 }, stats: { int: 16, wis: 16 }, economy: A.baseEconomy(), items: [], spellbook: [],
  spellSlotsUsed: { 1: 4, 2: 3, 3: 2 }, ...o }, { level });
const world = (w = caster('Wizard', 5), { combat = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'w' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const recover = (st, slots, actionId = 'arcaneRecovery') => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'w', actionId, isDM: true, details: { slots } });
const used = (st) => plain(st.entities.w.spellSlotsUsed);
const usesLeft = (st, id = 'arcaneRecovery') => A.featureUsesLeft(st.entities.w, id);
const last = (st) => st.chat.at(-1).text;

describe('Arcane Recovery', () => {
  test('a 5th-level wizard recovers up to 3 slot levels: a 2nd and a 1st', () => {
    const st = recover(world(), { 1: 1, 2: 1 });
    assert.deepEqual(used(st), { 1: 3, 2: 2, 3: 2 });
    assert.equal(usesLeft(st), 0);
    assert.match(last(st), /Wren uses Arcane Recovery and recovers 1 level 1 slot, 1 level 2 slot/);
  });
  test('or a single 3rd', () => {
    assert.deepEqual(used(recover(world(), { 3: 1 })), { 1: 4, 2: 3, 3: 1 });
  });
  describe('is refused, recovering and spending nothing', () => {
    const refused = (st, slots, why) => {
      const out = recover(st, slots);
      assert.match(last(out), why);
      assert.deepEqual(used(out), used(st));
      assert.equal(usesLeft(out), usesLeft(st));
    };
    test('more than half the level', () => refused(world(), { 2: 2 }, /total 4 levels.*up to 3/));
    test('a slot not spent', () => refused(world(caster('Wizard', 5, { spellSlotsUsed: { 1: 1 } })), { 1: 2 }, /only 1 level 1 slot is spent/));
    test('6th level or higher', () => refused(world(caster('Wizard', 20, { spellSlotsUsed: { 6: 1 } })), { 6: 1 }, /cannot recover a level 6 slot/));
    test('during combat', () => refused(world(caster('Wizard', 5), { combat: true }), { 1: 1 }, /when a short rest ends/));
    test('nothing chosen', () => refused(world(), {}, /Slots to recover/));
    test('a second time in a day', () => {
      const once = recover(world(), { 1: 1 });
      refused(once, { 1: 1 }, /Arcane Recovery is used/);
    });
    test('not a wizard', () => refused(world(caster('Fighter', 5)), { 1: 1 }, /does not have Arcane Recovery/));
  });
});

describe('Natural Recovery', () => {
  test('a Circle of the Land druid recovers by druid level', () => {
    const d = caster('Druid', 6, { subclass: 'Circle of the Land' });
    assert.equal(get('slotRecoveryBudget')(d, 'naturalRecovery'), 3);
    const st = recover(world(d), { 3: 1 }, 'naturalRecovery');
    assert.equal(used(st)[3], 1);
    assert.equal(usesLeft(st, 'naturalRecovery'), 0);
  });
});

describe('Reached from the app, and not wasted', () => {
  test('the drawer option opens the form', () => {
    assert.deepEqual(plain(get('workflowForOption')(world(), { id: 'feature:arcaneRecovery' }, { entityId: 'w' })),
      { flow: 'standard', props: { actionId: 'arcaneRecovery' } });
  });
  test('a bare feature use no longer spends it for nothing', () => {
    const st = A.reducer(world(), { type: 'FEATURE_USE', id: 'w', featureId: 'arcaneRecovery' });
    assert.equal(usesLeft(st), 1);
    assert.match(last(st), /choose the slots to recover/);
  });
  test('the form offers each spent level, and recovers what is entered', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const sent = [];
    const tree = H.renderTree(get('WorkflowHost'), { state: world(), entityId: 'w', peerId: 'x',
      active: { flow: 'standard', props: { actionId: 'arcaneRecovery' } }, onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const inputs = () => tree.root.findAll(n => n.type === 'input', { deep: true });
    assert.deepEqual(plain(inputs().map(i => i.props['aria-label'])), ['Level 1 slots', 'Level 2 slots', 'Level 3 slots']);
    H.act(() => inputs().find(i => i.props['aria-label'] === 'Level 3 slots').props.onChange({ target: { value: '1' } }));
    const confirm = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => !b.props.disabled && /Arcane Recovery|Confirm|Take/.test(label(b)));
    H.act(() => confirm.props.onClick());
    tree.unmount();
    assert.equal(sent.length, 1);
    assert.deepEqual(plain(sent[0].details), { slots: { 3: 1 } });
  });
});
