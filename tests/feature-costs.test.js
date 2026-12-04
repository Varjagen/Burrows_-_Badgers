'use strict';
// ============================================================================
// A FEATURE COSTS ITS ACTION OR BONUS ACTION (v26.26)
// ----------------------------------------------------------------------------
// `FEATURE_USE` spent the feature's use and nothing else. A barbarian could
// Rage, a fighter Second Wind and a druid Wild Shape on top of a full turn,
// and a creature whose bonus action was gone could still Rage. The drawer read
// every feature as available whatever had been spent. (CONTRACT 11ju)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const pc = (cls, level, o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 20, max: 40 }, stats: { str: 16, dex: 12, con: 14, int: 10, wis: 14, cha: 10 }, economy: A.baseEconomy(),
  items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const world = (p, { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p };
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const spent = (st, slot) => ({ ...st, entities: { ...st.entities, p: { ...st.entities.p, economy: { ...A.baseEconomy(), [slot]: true } } } });
const use = (st, featureId) => A.reducer(st, { type: 'FEATURE_USE', id: 'p', featureId });
const shapeInto = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId: 'wildShape', isDM: true, details: { form: 'bnb:bank_vole' } });
const left = (st, id) => A.featureUsesLeft(st.entities.p, id);
const econ = (st) => st.entities.p.economy;
const last = (st) => st.chat.at(-1).text;
const opt = (st, label) => A.selectActionDrawer(st, { entityId: 'p' }).sections.flatMap(s => s.options).find(o => o.label === label);

describe('The cost is paid', () => {
  test('Second Wind and Rage take the bonus action', () => {
    assert.equal(econ(use(world(pc('Fighter', 2)), 'secondWind')).bonus, true);
    const raged = use(world(pc('Barbarian', 2)), 'rage');
    assert.equal(econ(raged).bonus, true);
    assert.equal(econ(raged).action, false);
  });
  // v26.43: Wild Shape names its beast, so it is taken through its own
  // action rather than the bare feature use (CONTRACT 11kl)
  test('Wild Shape takes the action', () => {
    assert.equal(econ(shapeInto(world(pc('Druid', 2)))).action, true);
  });
  test('Action Surge takes neither', () => {
    const st = use(world(pc('Fighter', 2)), 'actionSurge');
    assert.equal(econ(st).action, false);
    assert.equal(econ(st).bonus, false);
  });
  test('outside combat the use is spent and no turn is recorded', () => {
    const st = use(world(pc('Fighter', 2), { combat: false }), 'secondWind');
    assert.equal(left(st, 'secondWind'), 0);
    assert.equal(econ(st).bonus, false);
  });
});

describe('Refused when it is already spent, and nothing is used', () => {
  test('Rage after the bonus action', () => {
    const st = use(spent(world(pc('Barbarian', 2)), 'bonus'), 'rage');
    assert.equal(left(st, 'rage'), 2);
    assert.equal((st.entities.p.conditions || []).includes('Raging'), false);
    assert.match(last(st), /cannot use that now: .*bonus action/);
  });
  test('Wild Shape after the action', () => {
    const st = shapeInto(spent(world(pc('Druid', 2)), 'action'));
    assert.equal(left(st, 'wildShape'), 2);
    assert.equal(st.entities.p.wildShape || null, null);
  });
  test('the player\'s intent is refused with the reason', () => {
    const st = spent(world(pc('Fighter', 2)), 'bonus');
    const r = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'featureUse', options: { featureId: 'secondWind' } }), { isDM: false });
    assert.equal(r.apply.length, 0);
    assert.match(r.result.explanation || r.result.reason || '', /bonus action/);
  });
});

describe('The drawer says so', () => {
  test('Second Wind is unavailable once the bonus action is spent; Action Surge is not', () => {
    const st = spent(world(pc('Fighter', 2)), 'bonus');
    assert.equal(opt(st, 'Second Wind').available, false);
    assert.equal(opt(st, 'Action Surge').available, true);
    assert.equal(opt(world(pc('Fighter', 2)), 'Second Wind').available, true);
  });
  test('it names the slot', () => {
    assert.equal(opt(world(pc('Fighter', 2)), 'Second Wind').slot, 'bonus');
    assert.equal(opt(world(pc('Druid', 2)), 'Wild Shape').slot, 'action');
  });
  test('a creature that cannot act cannot use Action Surge either', () => {
    assert.equal(opt(world(pc('Fighter', 2, { conditions: ['Stunned'] })), 'Action Surge').available, false);
  });
});

describe('Wild Shape exists', () => {
  test('a druid has the pool from 2nd level and keeps it through the later tiers', () => {
    for (const L of [2, 4, 8, 19]) assert.equal(left(world(pc('Druid', L)), 'wildShape'), 2, `level ${L}`);
    assert.equal(left(world(pc('Druid', 20)), 'wildShape'), 99);
    assert.ok(A.resolveProgression(pc('Druid', 2)).features.some(f => f.id === 'druid:druid-circle'), 'the circle choice was lost instead');
  });
  test('a druid saved without it gains it on load, keeping what else was spent', () => {
    const d = pc('Druid', 5);
    const old = { ...d, progressionVersion: 2, featureUses: {} };
    const out = A.migrateProgression(old);
    assert.equal(A.featureUsesLeft(out, 'wildShape'), 2);
    assert.equal(out.progressionVersion, 3);
  });
});
