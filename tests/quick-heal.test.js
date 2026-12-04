'use strict';
// ============================================================================
// THE QUICK-CAST PATH HEALS BY THE SAME RULE AS THE FULL ONE (v26.3)
// ----------------------------------------------------------------------------
// The DM's pick-a-target cast (sheet "needs a target", radial cast, cast on
// self) and the host's handler for a player's `cast_spell` both resolve a
// non-damage spell through `rollSpellOutcome` and apply its `heal` as an HP
// adjustment.
//
// `rollSpellOutcome` rolled the bare heal dice plus the record's flat bonus. It
// had no caster, so it never added the spellcasting modifier, and it never
// asked whether the target can be healed. Measured in v26.2, Cure Wounds from a
// WIS 18 cleric: 1..8 (rules 1d8 + 4 = 5..12). On an Undead: up to 8 (rules:
// "This spell has no effect on undead or constructs").
//
// The full cast path has used `healingSpellAmount` and `healingExcluded` since
// v8.85. The quick path now takes the caster and uses the same two.
// (CONTRACT 11ix)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const STD = (name) => ({ ...A.STANDARD_SPELLS.find(s => s.name === name), id: name });

const cleric = (wis = 18, level = 5) => ({ id: 'c', name: 'Cleric', type: 'PC', class: 'Cleric', level,
  stats: { str: 10, dex: 10, con: 12, int: 10, wis, cha: 10 }, spellSlotsUsed: {}, conditions: [] });
const ally = (extra = {}) => ({ id: 't', name: 'Ally', type: 'PC', hp: { current: 1, max: 60 }, conditions: [], ...extra });

// exactly what the DM's quick cast and the host's player handler pass
const quick = (caster, spell, target, rng = Math.random) => A.rollSpellOutcome(spell, target, 13, rng,
  { casterLevel: A.totalCharacterLevel(caster), slotLevel: A.castLevelFor(caster, spell) }, null, caster);

const range = (fn, n = 400) => {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < n; i += 1) { const v = fn(); if (v < min) min = v; if (v > max) max = v; }
  return { min, max };
};

describe('The caster\'s modifier is added', () => {
  test('Cure Wounds from a WIS 18 cleric heals 5..12', () => {
    const r = range(() => quick(cleric(18), STD('Cure Wounds'), ally()).heal);
    assert.equal(r.min, 5, `the lowest heal was ${r.min}: the +4 is missing`);
    assert.equal(r.max, 12);
  });
  test('Healing Word from a WIS 18 cleric heals 5..8', () => {
    const r = range(() => quick(cleric(18), STD('Healing Word'), ally()).heal);
    assert.deepEqual([r.min, r.max], [5, 8]);
  });
  test('the quick path and the full path agree die for die', () => {
    // the same seeded dice through both: the quick path may not differ from
    // `healingSpellAmount`, which the full cast path uses
    for (const wis of [8, 10, 14, 20]) {
      for (let seed = 0; seed < 8; seed += 1) {
        const rng = () => (seed + 0.5) / 8;
        const viaQuick = quick(cleric(wis), STD('Cure Wounds'), ally(), rng).heal;
        const viaFull = A.healingSpellAmount(cleric(wis), STD('Cure Wounds'), { castLevel: 1, rng }).total;
        assert.equal(viaQuick, viaFull, `WIS ${wis}, die ${seed + 1}`);
      }
    }
  });
  test('a negative modifier cannot heal below zero', () => {
    const r = range(() => quick(cleric(1), STD('Healing Word'), ally()).heal);
    assert.ok(r.min >= 0, `healed ${r.min}`);
  });
});

describe('An Undead or Construct is not healed', () => {
  for (const kind of ['Undead', 'Construct']) {
    test(`${kind}: no healing, and the reason is reported`, () => {
      for (let i = 0; i < 50; i += 1) {
        const o = quick(cleric(), STD('Cure Wounds'), ally({ creatureType: kind }));
        assert.equal(o.heal, 0, `healed a ${kind} for ${o.heal}`);
        assert.equal(o.healBlocked, kind.toLowerCase());
      }
    });
  }
  test('the message says it had no effect', () => {
    const o = quick(cleric(), STD('Cure Wounds'), ally({ creatureType: 'Undead' }));
    assert.equal(A.healBlockedNote(o), ' - no effect (undead)');
    assert.equal(A.healBlockedNote(quick(cleric(), STD('Cure Wounds'), ally())), '');
  });
  test('a spell that heals any creature still heals one', () => {
    // the negative control: the exclusion is the spell's rule, not the target's
    const sp = { ...STD('Cure Wounds'), healsAnyType: true };
    const o = quick(cleric(), sp, ally({ creatureType: 'Undead' }));
    assert.ok(o.heal >= 5, `healed ${o.heal}`);
    assert.equal(o.healBlocked, undefined);
  });
});

describe('Upcasting adds its dice once', () => {
  test('Cure Wounds at 3rd level heals 3d8 + 4 (7..28)', () => {
    // a cleric whose 1st and 2nd level slots are spent casts at 3rd
    const c = { ...cleric(18, 5), spellSlotsUsed: { 1: 4, 2: 3 } };
    assert.equal(A.castLevelFor(c, STD('Cure Wounds')), 3, 'fixture: the cast is not at 3rd');
    // v26.57: the extremes from fixed dice. 3000 random casts missed the
    // all-ones (or all-eights) 3d8 about once in 350 runs (1/512 a cast), the
    // suite's long-standing intermittent failure (CONTRACT 11kz)
    const lo = quick(c, STD('Cure Wounds'), ally(), () => 0).heal;
    const hi = quick(c, STD('Cure Wounds'), ally(), () => 0.999).heal;
    assert.equal(lo, 7, 'upcast dice missing or doubled');
    assert.equal(hi, 28, `max ${hi}: the upcast dice were added twice`);
    const r = range(() => quick(c, STD('Cure Wounds'), ally()).heal, 400);
    assert.ok(r.min >= 7 && r.max <= 28, `a cast fell outside 7..28 (${r.min}..${r.max})`);
  });
  test('an already-scaled spell with no scale options is not scaled again', () => {
    // the DM quick-cast section passes the preview's scaled spell and null
    const scaled = A.scaleSpell(STD('Cure Wounds'), { casterLevel: 5, slotLevel: 3 });
    const at = (rng) => A.rollSpellOutcome(scaled, ally(), 13, rng, null, null, cleric(18)).heal;
    assert.deepEqual([at(() => 0), at(() => 0.999)], [7, 28]);
  });
});

describe('A caller with no caster keeps the old arithmetic', () => {
  test('dice plus flat, nothing more', () => {
    const sp = { ...STD('Cure Wounds'), heal: { on: true, count: 1, sides: 8, flat: 2 } };
    const r = range(() => A.rollSpellOutcome(sp, ally(), 13).heal);
    assert.deepEqual([r.min, r.max], [3, 10]);
  });
});
