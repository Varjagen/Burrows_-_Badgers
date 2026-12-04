'use strict';
// ============================================================================
// FONT OF MAGIC: FLEXIBLE CASTING (v26.29)
// ----------------------------------------------------------------------------
// A sorcerer's pool of sorcery points existed and nothing filled or spent it
// usefully: the drawer spent a point and printed "convert points into a slot".
// Both directions now work, as a bonus action: a slot becomes points equal to
// its level (to the pool's maximum), and points become a slot of 1st to 5th
// level at 2/3/5/6/7. A created slot vanishes on a long rest. (CONTRACT 11jx)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const sorc = (level = 5, o = {}) => A.applyLevelUp({ id: 's', name: 'Sol', type: 'PC', class: 'Sorcerer', level: level - 1, conditions: [],
  hp: { current: 20, max: 20 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], spellSlotsUsed: {}, ...o }, { level });
const spentPoints = (e, n) => ({ ...e, featureUses: { ...e.featureUses, sorceryPoints: { ...e.featureUses.sorceryPoints, used: n } } });
const world = (s = sorc(), { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { s };
  st.initiative = combat ? { active: true, entries: [{ entityId: 's' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const M = () => get('FLEX_MODES');
const flex = (st, mode, level) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 's', actionId: 'flexibleCasting', isDM: true, details: { mode, level } });
const pts = (st) => A.featureUsesLeft(st.entities.s, 'sorceryPoints');
const left = (st, l) => get('slotsRemainingAt')(st.entities.s, l);
const last = (st) => st.chat.at(-1).text;

describe('Points into a slot', () => {
  test('a 3rd-level slot for 5 points, as a bonus action', () => {
    const st0 = world();
    const st = flex(st0, M().toSlot, 3);
    assert.equal(pts(st), 0);
    assert.equal(left(st, 3), left(st0, 3) + 1);
    assert.equal(st.entities.s.economy.bonus, true);
    assert.match(last(st), /spends 5 sorcery points to create a level 3 spell slot\. \(0 sorcery points left\)/);
  });
  test('the created slot can be cast with, and is gone after a long rest', () => {
    let st = flex(world(), M().toSlot, 1);
    assert.equal(left(st, 1), 5);
    st = A.reducer(st, { type: 'LONG_REST', entityIds: ['s'] });
    assert.equal(left(st, 1), 4, 'the created slot outlived the long rest');
    assert.equal(pts(st), 5);
  });
  test('refused: too few points, above 5th level, no level', () => {
    const refused = (st, level, why) => { const out = flex(st, M().toSlot, level); assert.match(last(out), why); assert.equal(pts(out), pts(st)); };
    refused(world(spentPoints(sorc(), 3)), 3, /costs 5 sorcery points/);
    refused(world(sorc(11)), 6, /up to 5th level/);
    refused(world(), null, /Slot level/);
    refused(world(), 'x', /Slot level/);
  });
});

describe('A slot into points', () => {
  test('a 2nd-level slot regains 2 points', () => {
    const st = flex(world(spentPoints(sorc(), 4)), M().toPoints, 2);
    assert.equal(pts(st), 3);
    assert.equal(st.entities.s.spellSlotsUsed[2], 1);
  });
  test('never past the pool\'s maximum', () => {
    const st = flex(world(spentPoints(sorc(), 1)), M().toPoints, 3);
    assert.equal(pts(st), 5);
  });
  test('refused: a full pool, or no slot of that level', () => {
    assert.match(last(flex(world(), M().toPoints, 1)), /already full/);
    assert.match(last(flex(world(spentPoints(sorc(), 2)), M().toPoints, 4)), /no level 4 slot/);
  });
});

describe('Reached from the app', () => {
  test('the drawer\'s Sorcery Points opens the form', () => {
    assert.deepEqual(plain(get('workflowForOption')(world(), { id: 'feature:sorceryPoints' }, { entityId: 's' })),
      { flow: 'standard', props: { actionId: 'flexibleCasting' } });
  });
  test('it costs the bonus action: refused once that is spent', () => {
    const st = world();
    st.entities.s = { ...st.entities.s, economy: { ...A.baseEconomy(), bonus: true } };
    assert.equal(pts(flex(st, M().toSlot, 1)), 5);
  });
});
