'use strict';
// Warlock Pact Magic integrated with the normal casting transaction: correct
// slots/level by Warlock level (1-20), all slots share a level, a Warlock spell
// auto-uses that level (upcast), pact slots recover on short + long rests, are
// selectable for multiclass casters, stay separate from standard slots, and
// cantrips consume nothing. GM manual adjustment is preserved.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { pactMagicFor, pactSlotsRemaining, requireAndSpendSlot, canCastSpell, spellSlotsMaxFor, reducer } = A;

const warlock = (level, over = {}) => ({ id: 'w', class: 'Warlock', level, pactSlots: { used: 0 }, stats: { cha: 16 }, ...over });
const spell = (lvl, over = {}) => ({ name: `Spell${lvl}`, level: lvl, ...over });

test('Pact Magic slots and level are correct for Warlock levels 1-20', () => {
  const expected = {
    1: '1@1', 2: '2@1', 3: '2@2', 4: '2@2', 5: '2@3', 6: '2@3', 7: '2@4', 8: '2@4', 9: '2@5', 10: '2@5',
    11: '3@5', 12: '3@5', 13: '3@5', 14: '3@5', 15: '3@5', 16: '3@5', 17: '4@5', 18: '4@5', 19: '4@5', 20: '4@5',
  };
  for (let l = 1; l <= 20; l++) {
    const pm = pactMagicFor(warlock(l));
    assert.equal(`${pm.slots}@${pm.level}`, expected[l], `Warlock level ${l}`);
  }
});

test('all pact slots share one level and a Warlock spell auto-uses it (upcast)', () => {
  const w = warlock(5); // 2 slots @ level 3
  const res = requireAndSpendSlot(w, spell(1)); // a level-1 spell
  assert.equal(res.ok, true);
  assert.equal(res.pact, true);
  assert.equal(res.level, 3, 'auto-upcast to the pact slot level');
  assert.equal(res.patch.pactSlots.used, 1);
});

test('cantrips consume no slot', () => {
  const res = requireAndSpendSlot(warlock(5), spell(0));
  assert.equal(res.ok, true);
  assert.equal(res.patch, null);
});

test('a pact slot cannot cast a spell above its level (insufficient level)', () => {
  const res = requireAndSpendSlot(warlock(5), spell(4)); // pact is level 3
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'pact-level');
});

test('insufficient slots reject the cast', () => {
  const spent = warlock(5, { pactSlots: { used: 2 } }); // both slots gone
  assert.equal(pactSlotsRemaining(spent), 0);
  assert.equal(requireAndSpendSlot(spent, spell(1)).ok, false);
  assert.equal(canCastSpell(spent, spell(1)), false);
});

test('pact slots recover on a short rest and a long rest', () => {
  let sr = reducer({ entities: { w: warlock(5, { pactSlots: { used: 2 } }) } }, { type: 'SHORT_REST', entityIds: ['w'] });
  assert.equal(pactSlotsRemaining(sr.entities.w), 2);
  let lr = reducer({ entities: { w: warlock(5, { hp: { current: 10, max: 10 }, pactSlots: { used: 2 } }) } }, { type: 'LONG_REST', entityIds: ['w'], at: 1 });
  assert.equal(pactSlotsRemaining(lr.entities.w), 2);
});

test('multiclass casters keep pact and standard slots separate and selectable', () => {
  // Wizard 5 (standard slots) with 3 Warlock levels (pact 2 @ level 2)
  const multi = { id: 'm', class: 'Wizard', level: 5, warlockLevel: 3, spellSlotsUsed: {}, pactSlots: { used: 0 }, stats: { int: 16 } };
  assert.equal(pactMagicFor(multi).slots, 2); assert.equal(pactMagicFor(multi).level, 2);
  assert.ok(spellSlotsMaxFor(multi)[3] > 0, 'still has standard slots from Wizard');
  // choose the pact slot
  const usingPact = requireAndSpendSlot(multi, spell(1), null, { usePact: true });
  assert.equal(usingPact.pact, true);
  assert.equal(usingPact.level, 2);
  assert.equal(usingPact.patch.pactSlots.used, 1);
  assert.equal(usingPact.patch.spellSlotsUsed, undefined, 'a pact cast leaves standard slots untouched');
  // choose a standard slot
  const usingStd = requireAndSpendSlot(multi, spell(1), null, { usePact: false });
  assert.ok(!usingStd.pact);
  assert.equal(usingStd.level, 1);
  assert.ok(usingStd.patch.spellSlotsUsed);
  assert.equal(usingStd.patch.pactSlots, undefined, 'a standard cast leaves pact slots untouched');
});

test('upcasting a standard slot spends the actual slot', () => {
  const multi = { id: 'm', class: 'Wizard', level: 5, warlockLevel: 3, spellSlotsUsed: {}, stats: { int: 16 } };
  const up = requireAndSpendSlot(multi, spell(1), 3, { usePact: false });
  assert.equal(up.level, 3, 'the level-3 slot is spent');
  assert.equal(up.patch.spellSlotsUsed[3], 1);
});

test('a pure Warlock defaults to pact magic and can cast without standard slots', () => {
  const w = warlock(3); // no standard slots at all
  assert.equal(Object.keys(spellSlotsMaxFor(w)).length, 0, 'Warlock has no standard slots');
  assert.equal(canCastSpell(w, spell(2)), true, 'can cast via pact');
  const res = requireAndSpendSlot(w, spell(2)); // no explicit usePact -> defaults to pact
  assert.equal(res.pact, true);
});

test('the GM can manually override pact slots and level', () => {
  const w = warlock(5, { pactMagicOverride: { slots: 5, level: 5 } });
  assert.equal(pactMagicFor(w).slots, 5); assert.equal(pactMagicFor(w).level, 5);
  assert.equal(pactSlotsRemaining(w), 5);
});
