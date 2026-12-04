'use strict';
// 5e damage mitigation math: resistance halves and rounds DOWN, vulnerability
// DOUBLES the whole damage (dice + all modifiers), immunity zeroes it, and a
// creature with both resistance and vulnerability to a type takes normal damage.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { attackCompValue, autoMitigationForType, hazardFinalDamage } = loadApp();

// a component with 7 dice damage, +2 flat, +3 modifier -> 12 total normal
const comp = { diceSum: 7, flat: 2, modifier: 3 };

test('normal damage is dice + flat + modifier', () => {
  assert.equal(attackCompValue(comp, 'normal'), 12);
});

test('immunity zeroes the damage', () => {
  assert.equal(attackCompValue(comp, 'immune'), 0);
});

test('resistance halves and rounds DOWN (5e), not up', () => {
  assert.equal(attackCompValue(comp, 'resist'), 6, '12 -> 6');
  // an odd total rounds down: 11 -> 5, not 6
  assert.equal(attackCompValue({ diceSum: 9, flat: 0, modifier: 2 }, 'resist'), 5);
  assert.equal(attackCompValue({ diceSum: 1, flat: 0, modifier: 0 }, 'resist'), 0, '1 -> 0');
});

test('vulnerability doubles the WHOLE total, including modifiers', () => {
  assert.equal(attackCompValue(comp, 'weak'), 24, '(7+2+3) * 2');
  // regression: it must not double only the dice (7+2)*2 + 3 = 21
  assert.notEqual(attackCompValue(comp, 'weak'), 21);
});

test('resistance + vulnerability to the same type cancel to normal', () => {
  const mods = { resist: new Set(['fire']), vulnerable: new Set(['fire']), immune: new Set() };
  assert.equal(autoMitigationForType('fire', mods), 'normal');
});

test('immunity still wins even alongside vulnerability', () => {
  const mods = { resist: new Set(), vulnerable: new Set(['fire']), immune: new Set(['fire']) };
  assert.equal(autoMitigationForType('fire', mods), 'immune');
});

test('hazard damage uses the same 5e rounding', () => {
  assert.equal(hazardFinalDamage(7, 'resist', null), 3, '7 -> 3 (round down)');
  assert.equal(hazardFinalDamage(7, 'weak', null), 14);
  assert.equal(hazardFinalDamage(7, 'immune', null), 0);
  // save-for-half first (round down), then resistance
  assert.equal(hazardFinalDamage(9, 'resist', { saved: true, half: true }), 2, '9 -> 4 on save -> 2 resisted');
});
