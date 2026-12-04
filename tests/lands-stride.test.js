'use strict';
// ============================================================================
// LAND'S STRIDE (v9.80)
// ----------------------------------------------------------------------------
// The feature was LISTED and did nothing. `moveBudget` already honours an
// `ignoreDifficult` trait - it halves the budget through difficult terrain and
// stops when the trait is set - but nothing connected the class feature to it,
// so a Circle of the Land druid at level 6 still paid double.
//
// Both Druid (Circle of the Land, 6) and Ranger (8) had the same omission.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const build = (cls, level, subclass = null) => A.applyLevelUp({
  id: 'x', name: 'Subject', type: 'PC', conditions: [], level: 1,
  class: cls, classes: [{ class: cls, level, subclass }], subclass,
  stats: { str: 12, dex: 14, con: 14, int: 10, wis: 18, cha: 12 },
  hp: { current: 40, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {},
}, { level });
// remaining movement when every square is difficult
const throughDifficult = (e) => A.moveBudget(e,
  { entityId: 'x', mode: 'walk', usedFt: 0, dashCount: 0, difficultTerrain: true }).remainingFt;
const normal = (e) => A.moveBudget(e,
  { entityId: 'x', mode: 'walk', usedFt: 0, dashCount: 0 }).remainingFt;
const hasFeature = (e, id) =>
  (A.resolveMulticlassProgression(e).features || []).some(f => f.id === id);

// ============================================================================
describe('The engine already knew how to do this', () => {
  test('difficult terrain halves the budget', () => {
    const e = build('Fighter', 6);
    assert.equal(normal(e), 30);
    assert.equal(throughDifficult(e), 15, 'difficult terrain costs nothing extra');
  });
  test('and `ignoreDifficult` cancels it', () => {
    const e = { ...build('Fighter', 6), moveTraits: { ignoreDifficult: true } };
    assert.equal(throughDifficult(e), 30);
  });
  test('so the feature only had to GRANT the trait', () => {
    const d = build('Druid', 6, 'Circle of the Land');
    assert.equal(A.movementTraits(d).ignoreDifficult, true,
      'the class feature does not reach the movement engine');
  });
});

// ============================================================================
describe('Circle of the Land', () => {
  test('grants Land\u2019s Stride at level 6', () => {
    assert.ok(hasFeature(build('Druid', 6, 'Circle of the Land'), 'land:lands-stride'));
  });
  test('and difficult terrain then costs nothing extra', () => {
    assert.equal(throughDifficult(build('Druid', 6, 'Circle of the Land')), 30,
      'a Circle of the Land druid still pays double');
  });
  test('NOT before level 6', () => {
    const d = build('Druid', 5, 'Circle of the Land');
    assert.equal(hasFeature(d, 'land:lands-stride'), false);
    assert.equal(throughDifficult(d), 15, 'the feature applies before it is gained');
  });
  test('and NOT for another circle', () => {
    const d = build('Druid', 6, 'Circle of the Moon');
    assert.equal(hasFeature(d, 'land:lands-stride'), false);
    assert.equal(throughDifficult(d), 15, 'a Moon druid got a Land feature');
  });
  test('nor for a druid with no circle chosen', () => {
    assert.equal(throughDifficult(build('Druid', 6, null)), 15);
  });
  test('its other feature is still there', () => {
    // Natural Recovery at 2 - the fix must not have displaced it
    assert.ok(hasFeature(build('Druid', 6, 'Circle of the Land'), 'land:natural-recovery'));
  });
});

// ============================================================================
describe('The Ranger has the same feature', () => {
  test('at level 8', () => {
    assert.ok(hasFeature(build('Ranger', 8), 'ranger:lands-stride'));
    assert.equal(throughDifficult(build('Ranger', 8)), 30);
  });
  test('but not at 7', () => {
    assert.equal(throughDifficult(build('Ranger', 7)), 15);
  });
});

// ============================================================================
describe('Nobody else gets it', () => {
  for (const cls of ['Fighter', 'Wizard', 'Cleric', 'Rogue', 'Barbarian', 'Warlock']) {
    test(`${cls} still pays double`, () => {
      // assert the RATIO, not a fixed number: a Barbarian's Fast Movement gives
      // it 40 ft, so half is 20 - hardcoding 15 tested the speed, not the rule
      const e = build(cls, 10);
      assert.equal(throughDifficult(e), normal(e) / 2,
        `${cls} ignores difficult terrain without the feature`);
      assert.equal(A.movementTraits(e).ignoreDifficult, false);
    });
  }
  test('normal movement is unaffected for everyone', () => {
    for (const [cls, lvl, sub] of [['Druid', 6, 'Circle of the Land'], ['Ranger', 8, null], ['Fighter', 6, null]]) {
      assert.equal(normal(build(cls, lvl, sub)), 30, `${cls} lost its ordinary speed`);
    }
  });
});

// ============================================================================
describe('The trait can still come from elsewhere', () => {
  test('a structured `moveTraits` flag works', () => {
    const e = { ...build('Fighter', 6), moveTraits: { ignoreDifficult: true } };
    assert.equal(A.movementTraits(e).ignoreDifficult, true);
  });
  test('and ability prose still works, for imported creatures', () => {
    const e = { ...build('Fighter', 6), abilities: 'It ignores difficult terrain.' };
    assert.equal(A.movementTraits(e).ignoreDifficult, true,
      'the prose fallback was broken by the feature path');
  });
  test('an explicit false still wins', () => {
    const e = { ...build('Fighter', 6), moveTraits: { ignoreDifficult: false },
      abilities: 'It ignores difficult terrain.' };
    assert.equal(A.movementTraits(e).ignoreDifficult, false);
  });
});
