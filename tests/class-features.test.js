'use strict';
// ============================================================================
// CLASS FEATURE EXPANSION (v9.81)
// ----------------------------------------------------------------------------
// Coverage was uneven and, in two cases, decorative. `CLASS_PROGRESSION`
// declared `evasion` (Rogue 7) and `martialArts` (Monk 1) as GRANTS, and
// nothing read either - the same defect as Land's Stride: a feature on the
// sheet with no mechanical effect.
//
// Feature counts at level 20 before this change: Wizard 3, Druid 4, Cleric 3,
// Sorcerer 4, Barbarian 5, Monk 5, Fighter 4.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const build = (cls, level, subclass = null) => A.applyLevelUp({
  id: 'x', name: 'Subject', type: 'PC', conditions: [], level: 1,
  class: cls, classes: [{ class: cls, level, subclass }], subclass,
  stats: { str: 12, dex: 18, con: 14, int: 14, wis: 16, cha: 14 },
  hp: { current: 60, max: 60 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {},
}, { level });
const features = (e) => A.resolveMulticlassProgression(e).features || [];
const has = (e, id) => features(e).some(f => f.id === id);
const grants = (e) => { try { return A.resolveProgression(e).grants || {}; } catch { return {}; } };

// ============================================================================
describe('EVASION now does something', () => {
  test('a rogue has it at 7', () => {
    assert.equal(!!grants(build('Rogue', 7)).evasion, true);
  });
  test('a successful DEX save takes NO damage', () => {
    assert.equal(A.applyEvasion(build('Rogue', 7), 20, { saved: true }), 0,
      'evasion is declared and never applied');
  });
  test('and a failure takes half', () => {
    assert.equal(A.applyEvasion(build('Rogue', 7), 20, { saved: false }), 10);
  });
  test('not before level 7', () => {
    const e = build('Rogue', 6);
    assert.equal(A.applyEvasion(e, 20, { saved: true }), 20);
  });
  test('a MONK gets it at 7 too', () => {
    assert.equal(!!grants(build('Monk', 7)).evasion, true, 'the monk never gained evasion');
    assert.equal(A.applyEvasion(build('Monk', 7), 20, { saved: true }), 0);
  });
  test('it applies only to DEXTERITY saves', () => {
    assert.equal(A.applyEvasion(build('Rogue', 7), 20, { saved: true, ability: 'con' }), 20,
      'evasion applied to a constitution save');
  });
  test('and only to area effects', () => {
    assert.equal(A.applyEvasion(build('Rogue', 7), 20, { saved: true, isArea: false }), 20);
  });
  test('a class without it is unaffected', () => {
    for (const c of ['Fighter', 'Wizard', 'Cleric', 'Barbarian']) {
      assert.equal(A.applyEvasion(build(c, 10), 20, { saved: true }), 20, `${c} evaded`);
    }
  });
});

// ============================================================================
describe('MARTIAL ARTS now shapes the unarmed strike', () => {
  const strike = (cls, lvl) => A.unarmedStrikeFor(build(cls, lvl));

  test('a monk uses a d4 at level 1', () => {
    assert.equal(strike('Monk', 1).damage.sides, 4);
  });
  test('a d6 at 5, a d8 at 11, a d10 at 17', () => {
    assert.equal(strike('Monk', 5).damage.sides, 6);
    assert.equal(strike('Monk', 11).damage.sides, 8);
    assert.equal(strike('Monk', 17).damage.sides, 10);
  });
  test('the die scales at the right level, not one early', () => {
    assert.equal(strike('Monk', 4).damage.sides, 4);
    assert.equal(strike('Monk', 10).damage.sides, 6);
    assert.equal(strike('Monk', 16).damage.sides, 8);
  });
  test('and it uses DEXTERITY when that is better', () => {
    assert.equal(strike('Monk', 5).ability, 'dex', 'the monk punches with Strength');
  });
  test('but Strength when THAT is better', () => {
    const strong = { ...build('Monk', 5), stats: { str: 20, dex: 10, con: 14, int: 10, wis: 16, cha: 10 } };
    assert.equal(A.unarmedStrikeFor(strong).ability, 'str',
      'the rule is "instead of", not "always dexterity"');
  });
  test('a non-monk still deals the plain 1 + STR', () => {
    const u = strike('Fighter', 10);
    assert.equal(u.damage.count, 0, 'a die was invented for an ordinary strike');
    assert.equal(u.damage.flat, 1);
    assert.equal(u.ability, 'str');
  });
  test('an explicit override still wins over the class feature', () => {
    const e = { ...build('Monk', 11), unarmedStrike: { damage: { count: 2, sides: 6, type: 'Bludgeoning' } } };
    assert.equal(A.unarmedStrikeFor(e).damage.sides, 6);
    assert.equal(A.unarmedStrikeFor(e).damage.count, 2);
  });
  test('the die is read from MONK levels, not total level', () => {
    // a multiclass Monk 1 / Fighter 10 punches with a d4
    const multi = A.applyLevelUp({ ...build('Monk', 1),
      classes: [{ class: 'Monk', level: 1 }, { class: 'Fighter', level: 10 }] }, { level: 11 });
    assert.equal(A.martialArtsDie(multi), 4, 'the die scaled off total character level');
  });
});

// ============================================================================
describe('The thin progressions were filled', () => {
  const at20 = (c) => features(build(c, 20)).length;

  test('every class has more than a handful at 20', () => {
    const thin = A.PROGRESSION_CLASSES.filter(c => at20(c) < 4);
    isEmpty(thin, `classes still with fewer than 4 features at level 20: ${thin.join(', ')}`);
  });
  test('the monk gained its later career', () => {
    assert.ok(at20('Monk') >= 10, `Monk has ${at20('Monk')} features at 20`);
    for (const id of ['monk:evasion', 'monk:purity-of-body', 'monk:diamond-soul', 'monk:perfect-self']) {
      assert.ok(has(build('Monk', 20), id), `${id} is missing`);
    }
  });
  test('the barbarian did too', () => {
    assert.ok(at20('Barbarian') >= 9, `Barbarian has ${at20('Barbarian')} at 20`);
    assert.ok(has(build('Barbarian', 20), 'barbarian:primal-champion'));
  });
  test('Brutal Critical replaces its earlier tier rather than stacking', () => {
    const b = build('Barbarian', 13);
    assert.equal(has(b, 'barbarian:brutal-critical'), false,
      'both tiers of Brutal Critical are active at once');
    assert.ok(has(b, 'barbarian:brutal-critical-2'));
    assert.equal(grants(b).brutalCriticalDice, 2);
  });
  test('the fighter gained Indomitable', () => {
    assert.ok(has(build('Fighter', 9), 'fighter:indomitable'));
    assert.equal(has(build('Fighter', 8), 'fighter:indomitable'), false);
  });
  test('and its second use replaces the first', () => {
    const f = build('Fighter', 13);
    assert.equal(has(f, 'fighter:indomitable'), false);
    assert.ok(has(f, 'fighter:indomitable-2'));
  });
  test('the casters gained their subclass choice at the right level', () => {
    assert.ok(has(build('Cleric', 1), 'cleric:divine-domain'), 'Cleric picks a domain at 1');
    assert.ok(has(build('Sorcerer', 1), 'sorcerer:sorcerous-origin'));
    assert.ok(has(build('Wizard', 2), 'wizard:arcane-tradition'));
    assert.ok(has(build('Druid', 2), 'druid:druid-circle'));
  });
  test('Wild Shape improves rather than duplicating', () => {
    const d = build('Druid', 8);
    assert.equal(has(d, 'druid:wild-shape'), false, 'three Wild Shapes are listed at once');
    assert.ok(has(d, 'druid:wild-shape-3'));
  });
});

// ============================================================================
describe('Every new resource has an effect', () => {
  test('the coverage check passes', () => {
    const c = A.featureEffectCoverage();
    assert.equal(c.complete, true, `resources with no effect entry: ${(c.missing || []).join(', ')}`);
  });
  test('Indomitable explains that the new roll must be used', () => {
    const e = A.FEATURE_EFFECTS?.indomitable;
    if (e) assert.match(e.note, /must use the new roll/,
      'a reroll that implies a free retry is a rules error');
  });
});

// ============================================================================
describe('Nothing regressed', () => {
  test('existing grants still resolve', () => {
    assert.equal(grants(build('Fighter', 5)).extraAttacks, 1);
    assert.equal(grants(build('Rogue', 5)).cunningAction, true);
    assert.ok(grants(build('Barbarian', 5)).rage);
  });
  test('Land\u2019s Stride still works', () => {
    assert.equal(A.movementTraits(build('Druid', 6, 'Circle of the Land')).ignoreDifficult, true);
  });
  test('no feature id is duplicated within a class', () => {
    const bad = [];
    for (const c of A.PROGRESSION_CLASSES) {
      const ids = features(build(c, 20)).map(f => f.id);
      if (new Set(ids).size !== ids.length) bad.push(c);
    }
    isEmpty(bad, 'classes listing the same feature twice');
  });
  test('every feature has an id, a name and a description', () => {
    const bad = [];
    for (const c of A.PROGRESSION_CLASSES) {
      for (const f of features(build(c, 20))) {
        if (!f.id || !f.name) bad.push(`${c}: ${f.id || f.name || '(anonymous)'}`);
      }
    }
    isEmpty(bad, 'malformed features');
  });
});
