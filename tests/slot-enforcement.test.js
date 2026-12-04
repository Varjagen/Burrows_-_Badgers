'use strict';
// Host-authoritative spell-slot enforcement. A leveled spell REQUIRES an
// available slot: the host must be able to reject the cast outright, never
// trusting a client to skip the slot. Cantrips always pass. Concentration and
// upcasting are respected. This is the pure core the cast handlers gate on.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { requireAndSpendSlot } = loadApp();

test('a cantrip needs no slot and always passes', () => {
  const noSlots = { spellSlotsMax: {}, spellSlotsUsed: {} };
  const r = requireAndSpendSlot(noSlots, { level: 0, name: 'Fire Bolt' });
  assert.equal(r.ok, true);
});

test('a leveled spell with an available slot is allowed and spends it', () => {
  const caster = { spellSlotsMax: { 1: 2 }, spellSlotsUsed: {} };
  const r = requireAndSpendSlot(caster, { level: 1, name: 'Magic Missile' });
  assert.equal(r.ok, true);
  assert.equal(r.patch.spellSlotsUsed[1], 1, 'a slot is marked used');
});

test('a leveled spell with NO slot is rejected (the critical invariant)', () => {
  const caster = { spellSlotsMax: { 1: 1 }, spellSlotsUsed: { 1: 1 } };
  const r = requireAndSpendSlot(caster, { level: 1, name: 'Magic Missile' });
  assert.equal(r.ok, false, 'no slot -> host rejects the cast');
  assert.ok(!r.patch, 'nothing to dispatch');
});

test('concentration spells are rejected too when no slot exists', () => {
  const caster = { spellSlotsMax: { 2: 1 }, spellSlotsUsed: { 2: 1 } };
  const r = requireAndSpendSlot(caster, { level: 2, name: 'Web', concentration: true });
  assert.equal(r.ok, false);
});

test('a concentration spell that IS castable carries the concentration marker', () => {
  const caster = { spellSlotsMax: { 2: 1 }, spellSlotsUsed: {} };
  const r = requireAndSpendSlot(caster, { level: 2, name: 'Web', concentration: true });
  assert.equal(r.ok, true);
  assert.equal(r.patch.concentratingOn, 'Web');
  assert.equal(r.patch.spellSlotsUsed[2], 1);
});

test('a cantrip that concentrates still carries the marker without a slot', () => {
  const r = requireAndSpendSlot({}, { level: 0, name: 'True Strike', concentration: true });
  assert.equal(r.ok, true);
  assert.equal(r.patch.concentratingOn, 'True Strike');
  assert.ok(!r.patch.spellSlotsUsed, 'no slot spent for a cantrip');
});

test('an empty level-1 slot rolls up to the lowest available higher slot', () => {
  const caster = { spellSlotsMax: { 1: 1, 3: 1 }, spellSlotsUsed: { 1: 1 } };
  const r = requireAndSpendSlot(caster, { level: 1, name: 'Magic Missile' });
  assert.equal(r.ok, true);
  assert.equal(r.patch.spellSlotsUsed[3], 1, 'upcast to the L3 slot');
  assert.equal(r.level, 3);
});

test('a missing spell is rejected', () => {
  assert.equal(requireAndSpendSlot({}, null).ok, false);
});
