'use strict';
// Data-driven spell scaling: cantrips scale on TOTAL CHARACTER LEVEL at 5/11/17,
// leveled spells scale on the ACTUAL SLOT LEVEL spent (including a Warlock's
// pact slot level), with extra damage/healing dice, targets, duration and effect
// size per slot, plus spell-specific scaling functions.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { scaleSpell, cantripDiceMultiplier, totalCharacterLevel, castLevelFor,
  spellDamageLabel, scaledSpellLabel } = A;

const firebolt = () => ({ name: 'Fire Bolt', level: 0, dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }] } });
const fireball = () => ({ name: 'Fireball', level: 3, dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }] }, scaling: { damagePerSlot: { count: 1, sides: 6 } } });
const cureWounds = () => ({ name: 'Cure Wounds', level: 1, heal: { on: true, count: 1, sides: 8, flat: 0 }, scaling: { healPerSlot: { count: 1, sides: 8 } } });
const dmgOf = (sp, opts) => spellDamageLabel(scaleSpell(sp, opts).dmg);

test('cantrip dice scale at levels 5, 11 and 17', () => {
  assert.equal(cantripDiceMultiplier(1), 1);
  assert.equal(cantripDiceMultiplier(4), 1);
  assert.equal(cantripDiceMultiplier(5), 2);
  assert.equal(cantripDiceMultiplier(10), 2);
  assert.equal(cantripDiceMultiplier(11), 3);
  assert.equal(cantripDiceMultiplier(16), 3);
  assert.equal(cantripDiceMultiplier(17), 4);
  assert.equal(cantripDiceMultiplier(20), 4);
  assert.equal(dmgOf(firebolt(), { casterLevel: 4 }), '1d10 Fire');
  assert.equal(dmgOf(firebolt(), { casterLevel: 5 }), '2d10 Fire');
  assert.equal(dmgOf(firebolt(), { casterLevel: 11 }), '3d10 Fire');
  assert.equal(dmgOf(firebolt(), { casterLevel: 17 }), '4d10 Fire');
});

test('cantrips use TOTAL character level for a multiclass caster', () => {
  const multi = { classes: [{ class: 'Wizard', level: 3 }, { class: 'Sorcerer', level: 2 }] };
  assert.equal(totalCharacterLevel(multi), 5, '3 + 2 = 5, not 3');
  assert.equal(dmgOf(firebolt(), { casterLevel: totalCharacterLevel(multi) }), '2d10 Fire', 'reaches the level-5 step');
  const single = { class: 'Wizard', level: 4 };
  assert.equal(totalCharacterLevel(single), 4);
  assert.equal(dmgOf(firebolt(), { casterLevel: totalCharacterLevel(single) }), '1d10 Fire');
});

test('a leveled spell gains damage dice per slot level above its base', () => {
  assert.equal(dmgOf(fireball(), { slotLevel: 3 }), '8d6 Fire', 'at its own level');
  assert.equal(dmgOf(fireball(), { slotLevel: 5 }), '10d6 Fire', '+2 slots = +2d6');
  assert.equal(dmgOf(fireball(), { slotLevel: 9 }), '14d6 Fire');
  // a cantrip is never affected by slot level
  assert.equal(dmgOf(firebolt(), { casterLevel: 1, slotLevel: 9 }), '1d10 Fire');
});

test('healing dice scale per slot level', () => {
  assert.equal(scaleSpell(cureWounds(), { slotLevel: 1 }).heal.count, 1);
  assert.equal(scaleSpell(cureWounds(), { slotLevel: 3 }).heal.count, 3, '+2 slots = +2d8');
  assert.equal(scaleSpell(cureWounds(), { slotLevel: 3 }).heal.sides, 8);
});

test('additional targets, extended duration and increased size scale per slot', () => {
  const bless = { name: 'Bless', level: 1, targets: 3, durationHours: 1, scaling: { targetsPerSlot: 1, durationHoursPerSlot: 1 } };
  assert.equal(scaleSpell(bless, { slotLevel: 1 }).targets, 3);
  assert.equal(scaleSpell(bless, { slotLevel: 3 }).targets, 5, '+2 slots = +2 targets');
  assert.equal(scaleSpell(bless, { slotLevel: 3 }).durationHours, 3);
  const web = { name: 'Web', level: 2, area: { shape: 'cube', size: 20 }, scaling: { sizePerSlot: 5 } };
  assert.equal(scaleSpell(web, { slotLevel: 2 }).area.size, 20);
  assert.equal(scaleSpell(web, { slotLevel: 5 }).area.size, 35, '+3 slots = +15 ft');
});

test('spell-specific scaling functions handle what generic rules cannot', () => {
  const mm = { name: 'Magic Missile', level: 1, targets: 3, dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 1, type: 'Force' }] }, scaling: { fn: 'magicMissile' } };
  assert.equal(scaleSpell(mm, { slotLevel: 1 }).targets, 3, 'three darts at 1st');
  assert.equal(scaleSpell(mm, { slotLevel: 4 }).targets, 6, 'one extra dart per slot level');
  assert.equal(dmgOf(mm, { slotLevel: 4 }), '1d4+1 Force', 'each dart keeps its own die');
  // a cantrip-style function keyed off the cantrip multiplier
  const eb = { name: 'Eldritch Blast', level: 0, targets: 1, dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Force' }] }, scaling: { fn: 'eldritchBlast' } };
  assert.equal(scaleSpell(eb, { casterLevel: 4 }).targets, 1);
  assert.equal(scaleSpell(eb, { casterLevel: 5 }).targets, 2);
  assert.equal(scaleSpell(eb, { casterLevel: 17 }).targets, 4);
});

test('spells with no upcast benefit are unchanged at any slot level', () => {
  const shield = { name: 'Shield', level: 1, dmg: { on: false }, targets: 1 };
  const at1 = scaleSpell(shield, { slotLevel: 1 });
  const at5 = scaleSpell(shield, { slotLevel: 5 });
  assert.equal(at5.targets, at1.targets);
  assert.equal(JSON.stringify(at5.dmg), JSON.stringify(at1.dmg));
  // a damaging spell without a scaling block also stays put
  const staticSpell = { name: 'Static', level: 2, dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Cold' }] } };
  assert.equal(dmgOf(staticSpell, { slotLevel: 6 }), '2d6 Cold');
});

test('Pact Magic casts at the pact slot level, and scaling follows it', () => {
  const wl5 = { class: 'Warlock', level: 5, pactSlots: { used: 0 } };   // pact slots are level 3
  assert.equal(castLevelFor(wl5, fireball()), 3);
  const wl9 = { class: 'Warlock', level: 9, pactSlots: { used: 0 } };   // pact slots are level 5
  assert.equal(castLevelFor(wl9, fireball()), 5);
  assert.equal(dmgOf(fireball(), { slotLevel: castLevelFor(wl9, fireball()) }), '10d6 Fire', 'upcast by the pact level');
  // an exhausted pact pool falls back to standard slots (a pure Warlock has none)
  const spent = { class: 'Warlock', level: 9, pactSlots: { used: 2 } };
  assert.equal(castLevelFor(spent, fireball()), 3, 'no pact slot left -> the spell\'s own level');
});

test('the cast level for a standard caster is the lowest available slot, or an explicit choice', () => {
  const wiz = { class: 'Wizard', level: 9, spellSlotsUsed: { 3: 3 } }; // 3rd-level slots exhausted
  assert.equal(castLevelFor(wiz, fireball()), 4, 'rolls up to the next available slot');
  assert.equal(castLevelFor(wiz, fireball(), 5), 5, 'an explicit upcast choice wins');
  assert.equal(castLevelFor(wiz, firebolt()), 0, 'cantrips stay at 0');
});

test('previews report the dice and targets for the level actually cast', () => {
  assert.match(scaledSpellLabel(firebolt(), { casterLevel: 11 }), /3d10 Fire/);
  assert.match(scaledSpellLabel(fireball(), { slotLevel: 6 }), /11d6 Fire/);
  const bless = { name: 'Bless', level: 1, targets: 3, scaling: { targetsPerSlot: 1 } };
  assert.match(scaledSpellLabel(bless, { slotLevel: 3 }), /5 targets/);
});
