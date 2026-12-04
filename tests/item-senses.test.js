'use strict';
// ============================================================================
// FOUR SENSES, ONE RESOLVER (v12.8)
// ----------------------------------------------------------------------------
// `magicItemVision` handled darkvision only, and only through the magic-item
// layer. `sensesOf` read blindsight, truesight and tremorsense straight off the
// entity, so no item could touch them at all - and ordinary gear could not
// touch darkvision either, only a named MAGIC_ITEM.
//
// Items now declare operations per sense, and resolution is fixed so two items
// never fight over which applied first.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const resolve = get('resolveSense');
const senses = get('effectiveSenses');
const sensesOf = get('sensesOf');
const breakdown = get('senseBreakdown');

const EFFECT = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
  damage: 0, resist: [], immune: [], vulnerable: [], ...o });
const gear = (senseSpec, o = {}) => ({ id: 'i1', name: 'Seer Lens', list: 'equipment',
  equipped: true, effect: EFFECT({ senses: senseSpec }), ...o });
const being = (o = {}) => ({ id: 'e', name: 'Wren', stats: { str: 10, dex: 10, con: 10,
  int: 10, wis: 10, cha: 10 }, items: [], ...o });

// ============================================================================
describe('The four operations', () => {
  test('a minimum grants the range when there is none', () => {
    assert.equal(resolve(0, [{ op: 'min', ft: 60 }]), 60);
  });

  test('but does NOT stack on an equal base', () => {
    assert.equal(resolve(60, [{ op: 'min', ft: 60 }]), 60, 'a minimum was added instead of floored');
  });

  test('nor lower a better base', () => {
    assert.equal(resolve(120, [{ op: 'min', ft: 60 }]), 120);
  });

  test('an increase adds', () => {
    assert.equal(resolve(60, [{ op: 'add', ft: 60 }]), 120);
  });

  test('and a DECREASE subtracts', () => {
    assert.equal(resolve(60, [{ op: 'add', ft: -30 }]), 30);
  });

  test('a set replaces, even downward', () => {
    assert.equal(resolve(60, [{ op: 'set', ft: 30 }]), 30);
  });

  test('a cap limits the result', () => {
    assert.equal(resolve(60, [{ op: 'add', ft: 60 }, { op: 'cap', ft: 90 }]), 90);
  });

  test('and the strictest cap wins', () => {
    assert.equal(resolve(120, [{ op: 'cap', ft: 90 }, { op: 'cap', ft: 60 }]), 60);
  });

  test('the result never goes below zero', () => {
    assert.equal(resolve(30, [{ op: 'add', ft: -90 }]), 0);
  });

  test('the highest of several minimums applies, not their sum', () => {
    assert.equal(resolve(0, [{ op: 'min', ft: 30 }, { op: 'min', ft: 60 }]), 60);
  });

  test('increases DO sum, because each is a separate grant', () => {
    assert.equal(resolve(0, [{ op: 'add', ft: 30 }, { op: 'add', ft: 30 }]), 60);
  });

  test('the order of operations does not matter', () => {
    const a = resolve(0, [{ op: 'cap', ft: 90 }, { op: 'add', ft: 60 }, { op: 'min', ft: 60 }]);
    const b = resolve(0, [{ op: 'min', ft: 60 }, { op: 'add', ft: 60 }, { op: 'cap', ft: 90 }]);
    assert.equal(a, b, 'two items fight over which applied first');
    assert.equal(a, 90);
  });

  test('junk operations are ignored, not applied', () => {
    assert.equal(resolve(60, [{ op: 'nonsense', ft: 99 }, { op: 'add', ft: 'lots' }, null]), 60);
  });
});

// ============================================================================
describe('Items can modify all four senses', () => {
  test('truesight, which no item could touch before', () => {
    const e = being({ items: [gear({ truesight: [{ op: 'min', ft: 30 }] })] });
    assert.equal(senses(e).truesight, 30);
  });

  test('blindsight', () => {
    const e = being({ items: [gear({ blindsight: [{ op: 'min', ft: 10 }] })] });
    assert.equal(senses(e).blindsight, 10);
  });

  test('tremorsense', () => {
    const e = being({ items: [gear({ tremorsense: [{ op: 'min', ft: 20 }] })] });
    assert.equal(senses(e).tremorsense, 20);
  });

  test('and darkvision from ORDINARY gear, not only a named magic item', () => {
    const e = being({ darkvision: 30, items: [gear({ darkvision: [{ op: 'add', ft: 30 }] })] });
    assert.equal(senses(e).darkvision, 60);
  });

  test('a penalty works as well as a bonus', () => {
    const e = being({ darkvision: 60, items: [gear({ darkvision: [{ op: 'add', ft: -30 }] })] });
    assert.equal(senses(e).darkvision, 30);
  });

  test('two items on the same sense resolve together', () => {
    const e = being({ items: [
      gear({ darkvision: [{ op: 'min', ft: 60 }] }, { id: 'a' }),
      gear({ darkvision: [{ op: 'add', ft: 30 }] }, { id: 'b' }),
    ] });
    assert.equal(senses(e).darkvision, 90);
  });

  test('a temporary effect can grant a sense too', () => {
    const e = being({ tempEffects: [{ id: 't', name: 'Potion',
      effect: EFFECT({ senses: { darkvision: [{ op: 'min', ft: 60 }] } }) }] });
    assert.equal(senses(e).darkvision, 60);
  });
});

// ============================================================================
describe('Senses obey the activation gate', () => {
  test('an unequipped item grants nothing', () => {
    const e = being({ items: [gear({ truesight: [{ op: 'min', ft: 30 }] }, { equipped: false })] });
    assert.equal(senses(e).truesight, 0);
  });

  test('nor does an unattuned one that needs attunement', () => {
    const e = being({ items: [gear({ truesight: [{ op: 'min', ft: 30 }] },
      { attunement: true, attuned: false })] });
    assert.equal(senses(e).truesight, 0);
  });

  test('nor one whose ability requirement is unmet', () => {
    const e = being({ stats: { str: 8, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      items: [gear({ truesight: [{ op: 'min', ft: 30 }] },
        { requirements: { abilities: { str: 15 } } })] });
    assert.equal(senses(e).truesight, 0, 'a suppressed item still granted a sense');
  });
});

// ============================================================================
describe('Every consumer sees the effective senses', () => {
  test('sensesOf agrees with the resolver', () => {
    const e = being({ items: [gear({ truesight: [{ op: 'min', ft: 30 }] })] });
    assert.equal(sensesOf(e).truesight, senses(e).truesight);
  });

  test('and item-granted truesight changes REAL visibility', () => {
    // not just the character-sheet readout: a blinded viewer with truesight
    // can see, and this is the rule consumer, not a display
    const lens = gear({ truesight: [{ op: 'min', ft: 30 }] });
    const blind = { id: 'v', name: 'V', conditions: ['Blinded'], stats: {} };
    const target = { id: 't', name: 'T', conditions: ['Invisible'], stats: {} };
    assert.equal(get('conditionCanSee')(blind, target), false);
    assert.equal(get('conditionCanSee')({ ...blind, items: [lens] }, target), true,
      'the sense reached the display but not the rule');
  });

  test('and stops when the item comes off', () => {
    const lens = gear({ truesight: [{ op: 'min', ft: 30 }] }, { equipped: false });
    const blind = { id: 'v', name: 'V', conditions: ['Blinded'], stats: {}, items: [lens] };
    assert.equal(get('conditionCanSee')(blind, { id: 't', conditions: [] }), false);
  });

  test('sensesOf is the one chokepoint the consumers use', () => {
    assert.match(SRC, /function sensesOf\(entity\) \{[\s\S]{0,400}effectiveSenses\(entity\)/);
  });
});

// ============================================================================
describe('Legacy vision data still works', () => {
  const goggles = { id: 'g', name: 'Goggles of Night', magicItem: 'Goggles of Night',
    equipped: true, list: 'equipment', slot: 'eyes', effect: {} };

  test('grantOrExtend grants when the creature has none', () => {
    assert.equal(senses(being({ darkvision: 0, items: [goggles] })).darkvision, 60);
  });

  test('and EXTENDS when it already has some', () => {
    assert.equal(senses(being({ darkvision: 60, items: [goggles] })).darkvision, 120);
  });

  test('the old helper still answers, for callers that use it', () => {
    const v = get('magicItemVision')(being({ darkvision: 60, items: [goggles] }));
    assert.equal(v.darkvisionFt, 120);
  });

  test('a plain creature with a raw darkvision field is unchanged', () => {
    assert.equal(senses(being({ darkvision: 60 })).darkvision, 60);
  });

  test('an entity with no senses at all resolves to zeroes', () => {
    const s = senses(being());
    assert.deepEqual({ ...s }, { darkvision: 0, blindsight: 0, truesight: 0, tremorsense: 0 });
  });

  test('nothing is rewritten on the item', () => {
    // normalization happens at READ time; the save is untouched
    const item = gear({ darkvision: [{ op: 'min', ft: 60 }] });
    const before = JSON.stringify(item);
    senses(being({ items: [item] }));
    assert.equal(JSON.stringify(item), before, 'reading the senses mutated the item');
  });
});

describe('The breakdown names its sources', () => {
  test('it reports where a modification came from', () => {
    const e = being({ darkvision: 30, items: [gear({ darkvision: [{ op: 'add', ft: 30 }] })] });
    const dark = breakdown(e).find(r => r.sense === 'darkvision');
    assert.equal(dark.base, 30);
    assert.equal(dark.total, 60);
    assert.equal(dark.sources[0].from, 'Seer Lens');
  });

  test('and omits senses nobody has', () => {
    assert.equal(breakdown(being()).length, 0);
  });
});
