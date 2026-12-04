'use strict';
// ============================================================================
// DRACONIC RESILIENCE (v26.73)
// ----------------------------------------------------------------------------
// The progression granted `acFormula: 'draconic'` and the AC registry had no
// such formula, so a draconic sorcerer stood at 10 + DEX; and the hit point
// maximum's +1 per sorcerer level was applied nowhere. (CONTRACT 11lp)
// ============================================================================
const { test } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const sorc = (level = 3, o = {}) => A.applyLevelUp({ id: 's', name: 'Sol', type: 'PC', class: 'Sorcerer', subclass: 'Draconic Bloodline',
  level: level - 1, conditions: [], hp: { current: 20, max: 20 }, stats: { dex: 14 }, economy: A.baseEconomy(), ...o }, { level });

test('13 + DEX with no armour', () => {
  const r = A.resolveArmorClass(sorc());
  assert.equal(r.ac, 15);
  assert.equal(r.formulaId, 'draconic');
});
test('a shield still adds; armour replaces it', () => {
  assert.equal(A.resolveArmorClass(sorc(3, { shield: { name: 'Shield', acBonus: 2 } })).ac, 17);
  assert.notEqual(A.resolveArmorClass(sorc(3, { armor: { name: 'Leather', base: 11, type: 'light' } })).formulaId, 'draconic');
});
test('Mage Armor is no better, so the sorcerer keeps 15', () => {
  assert.equal(A.resolveArmorClass(sorc(3, { mageArmor: { expiresAtHour: 99 } })).ac, 15);
});
test('a Wild Magic sorcerer has no such formula', () => {
  assert.equal(A.resolveArmorClass(sorc(3, { subclass: 'Wild Magic' })).ac, 12);
});
test('+1 hit point maximum per sorcerer level', () => {
  assert.equal(A.effectiveMaxHp(sorc(3)), 23);
  assert.equal(A.effectiveMaxHp(sorc(6)), 26);
  assert.equal(A.effectiveMaxHp(sorc(3, { subclass: 'Wild Magic' })), 20);
});
