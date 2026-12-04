'use strict';
// Spell slot upcasting + the to-hit/save model. A spell cast with no slot at its
// own level must roll up to the lowest available higher slot; and a damage spell
// may now roll to hit AND/OR call for a save (or neither = auto-hit).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { spendSpellSlotPatch, spellWantsToHit, lowestAvailableSlot } = loadApp();

test('spendSpellSlotPatch upcasts to the lowest available higher slot', () => {
  // 2x L1 (both used), 2x L2 free
  const ent = { spellSlotsMax: { 1: 2, 2: 2 }, spellSlotsUsed: { 1: 2 } };
  const r = spendSpellSlotPatch(ent, 1, null, null);
  assert.equal(r.level, 2, 'rolls up to L2 when L1 is empty');
  assert.equal(r.patch.spellSlotsUsed[2], 1, 'marks the L2 slot used');
});

test('spendSpellSlotPatch respects an explicit upcast level', () => {
  const ent = { spellSlotsMax: { 1: 2, 3: 1 }, spellSlotsUsed: {} };
  const r = spendSpellSlotPatch(ent, 1, 3, null);
  assert.equal(r.level, 3, 'casts at the chosen higher level');
});

test('spendSpellSlotPatch returns null when no slot exists at or above the level', () => {
  const ent = { spellSlotsMax: { 1: 1 }, spellSlotsUsed: { 1: 1 } };
  assert.equal(spendSpellSlotPatch(ent, 1, null, null), null);
});

test('spendSpellSlotPatch: cantrips cost no slot (no-op patch, optional concentration)', () => {
  const r = spendSpellSlotPatch({}, 0, null, 'Guidance');
  assert.equal(r.level, 0);
  assert.ok(!r.patch.spellSlotsUsed, 'no slot consumed');
  assert.equal(r.patch.concentratingOn, 'Guidance', 'concentration still set');
});

test('spendSpellSlotPatch attaches concentration to a real slot cast', () => {
  const ent = { spellSlotsMax: { 2: 1 }, spellSlotsUsed: {} };
  const r = spendSpellSlotPatch(ent, 2, null, 'Web');
  assert.equal(r.patch.concentratingOn, 'Web');
  assert.equal(r.patch.spellSlotsUsed[2], 1);
});

test('lowestAvailableSlot never returns a slot below the spell level', () => {
  const ent = { spellSlotsMax: { 1: 1, 2: 1, 3: 1 }, spellSlotsUsed: { 2: 1 } };
  assert.equal(lowestAvailableSlot(ent, 2), 3, 'skips the exhausted L2, does not drop to L1');
});

test('spellWantsToHit: independent to-hit and save (legacy + explicit)', () => {
  // legacy: no explicit flag -> to-hit unless it had a save or auto-hit
  assert.equal(spellWantsToHit({ dmg: { on: true, save: { on: false }, autoHit: false } }), true);
  assert.equal(spellWantsToHit({ dmg: { on: true, save: { on: true } } }), false);
  assert.equal(spellWantsToHit({ dmg: { on: true, save: { on: false }, autoHit: true } }), false);
  // explicit: the toHit flag wins, and can pair with a save
  assert.equal(spellWantsToHit({ dmg: { on: true, toHit: true, save: { on: true } } }), true, 'to-hit AND save');
  assert.equal(spellWantsToHit({ dmg: { on: true, toHit: false, save: { on: true } } }), false);
  assert.equal(spellWantsToHit({ dmg: { on: true, toHit: false, save: { on: false } } }), false, 'neither = auto-hit');
  // no damage -> never a to-hit
  assert.equal(spellWantsToHit({ dmg: { on: false } }), false);
});
