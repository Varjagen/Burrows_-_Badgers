'use strict';
// Data-driven 2014 weapon attacks: proficiency (only when proficient), ability
// selection (STR melee/thrown, DEX ranged, finesse choice), versatile damage,
// normal/long range with disadvantage and a hard cap, ranged-in-melee
// disadvantage, ammunition, loading, reach, light + two-weapon fighting, and
// improvised weapons.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { weaponAttackAbility, weaponAttackBonus, weaponDamage, weaponRangeCheck, weaponFireCheck,
  canTwoWeaponFight, weaponIsProficient, improvisedWeapon, ammoCountOf, reducer } = A;

const actor = (over = {}) => ({ id: 'a', type: 'PC', stats: { str: 16, dex: 12 }, proficiencyBonus: 3, weaponProfs: { simple: true, martial: false }, ...over });
const sword = { name: 'Longsword', category: 'martial', kind: 'melee', damage: { count: 1, sides: 8, type: 'Slashing' }, properties: { versatile: '1d10' } };
const club = { name: 'Club', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4, type: 'Bludgeoning' }, properties: { light: true } };
const dagger = { name: 'Dagger', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4, type: 'Piercing' }, properties: { finesse: true, light: true, thrown: true }, thrownRange: { normal: 20, long: 60 } };
const bow = { name: 'Longbow', category: 'martial', kind: 'ranged', damage: { count: 1, sides: 8, type: 'Piercing' }, range: { normal: 150, long: 600 }, properties: { ammunition: 'arrow', twoHanded: true } };
const xbow = { name: 'Light Crossbow', category: 'simple', kind: 'ranged', damage: { count: 1, sides: 8 }, range: { normal: 80, long: 320 }, properties: { ammunition: 'bolt', loading: true } };
const pike = { name: 'Pike', category: 'martial', kind: 'melee', damage: { count: 1, sides: 10 }, properties: { reach: 10 } };

test('proficiency bonus is added only when the actor is proficient', () => {
  assert.equal(weaponAttackBonus(actor(), club).bonus, 6, 'STR +3, proficient simple, +3 prof');
  assert.equal(weaponAttackBonus(actor(), sword).bonus, 3, 'martial: not proficient, no prof bonus');
  assert.equal(weaponAttackBonus(actor(), club).proficient, true);
  assert.equal(weaponAttackBonus(actor(), sword).proficient, false);
  // an actor with no declared proficiencies is never assumed proficient
  assert.equal(weaponIsProficient(actor({ weaponProfs: null }), club), false);
  assert.equal(weaponAttackBonus(actor({ weaponProfs: null }), club).bonus, 3, 'STR only');
});

test('ability: STR for melee/thrown, DEX for ranged, finesse picks the better', () => {
  assert.equal(weaponAttackAbility(actor(), sword), 'str');
  assert.equal(weaponAttackAbility(actor(), bow), 'dex');
  assert.equal(weaponAttackAbility(actor(), dagger), 'str', 'finesse: STR16 > DEX12');
  assert.equal(weaponAttackAbility(actor(), dagger, { thrown: true }), 'str', 'thrown defaults to STR');
  assert.equal(weaponAttackAbility(actor({ stats: { str: 10, dex: 18 } }), dagger), 'dex', 'finesse: DEX higher');
});

test('versatile weapons use the larger die when wielded two-handed', () => {
  const oneH = weaponDamage(actor(), sword);
  const twoH = weaponDamage(actor(), sword, { twoHanded: true });
  assert.equal(oneH.sides, 8);
  assert.equal(twoH.sides, 10);
  assert.equal(twoH.modifier, 3, 'STR mod added to damage');
});

test('normal and long range: disadvantage beyond normal, disallowed beyond long', () => {
  assert.deepEqual([weaponRangeCheck(actor(), bow, 100).allowed, weaponRangeCheck(actor(), bow, 100).advMode], [true, 'normal']);
  assert.deepEqual([weaponRangeCheck(actor(), bow, 300).allowed, weaponRangeCheck(actor(), bow, 300).advMode], [true, 'disadvantage']);
  const tooFar = weaponRangeCheck(actor(), bow, 700);
  assert.equal(tooFar.allowed, false);
  assert.ok(tooFar.reasons.includes('beyond long range'));
  // thrown weapons use their thrown range
  assert.equal(weaponRangeCheck(actor(), dagger, 30, { thrown: true }).advMode, 'disadvantage', 'past 20 ft thrown');
  assert.equal(weaponRangeCheck(actor(), dagger, 70, { thrown: true }).allowed, false, 'past 60 ft thrown');
});

test('a visible hostile within 5 ft gives disadvantage on ranged attacks, unless excepted', () => {
  assert.equal(weaponRangeCheck(actor(), bow, 50, { hostileWithin5: true }).advMode, 'disadvantage');
  assert.equal(weaponRangeCheck(actor(), bow, 50, { hostileWithin5: true, rangedInMeleeException: true }).advMode, 'normal');
  // a melee weapon is unaffected by the ranged-in-melee rule
  assert.equal(weaponRangeCheck(actor(), sword, 5, { hostileWithin5: true }).advMode, 'normal');
});

test('reach governs melee range', () => {
  assert.equal(weaponRangeCheck(actor(), sword, 5).allowed, true);
  assert.equal(weaponRangeCheck(actor(), sword, 10).allowed, false, 'default reach 5');
  assert.equal(weaponRangeCheck(actor(), pike, 10).allowed, true, 'reach 10');
});

test('ammunition and loading gate ranged attacks', () => {
  assert.equal(weaponFireCheck(bow, { ammoCount: 0 }).ok, false);
  assert.equal(weaponFireCheck(bow, { ammoCount: 5 }).ok, true);
  assert.equal(weaponFireCheck(xbow, { ammoCount: 5, attacksThisAction: 0 }).ok, true);
  assert.equal(weaponFireCheck(xbow, { ammoCount: 5, attacksThisAction: 1 }).ok, false, 'loading: one shot per action');
});

test('ammunition is tracked in inventory and spent', () => {
  let s = { entities: { a: actor({ items: [{ id: 'i1', name: 'Arrow', qty: 3 }] }) } };
  assert.equal(ammoCountOf(s.entities.a, 'arrow'), 3);
  s = reducer(s, { type: 'WEAPON_SPEND_AMMO', id: 'a', ammo: 'arrow' });
  assert.equal(ammoCountOf(s.entities.a, 'arrow'), 2);
});

test('two-weapon fighting needs two light melee weapons; the off-hand adds no positive mod', () => {
  assert.equal(canTwoWeaponFight(club, dagger), true);
  assert.equal(canTwoWeaponFight(bow, dagger), false, 'bow is not a light melee weapon');
  assert.equal(canTwoWeaponFight(sword, club), false, 'longsword is not light');
  assert.equal(weaponDamage(actor(), club).modifier, 3, 'main hand adds STR');
  assert.equal(weaponDamage(actor(), club, { offhand: true }).modifier, 0, 'off hand adds no positive mod');
  // a negative modifier still applies to the off-hand
  assert.equal(weaponDamage(actor({ stats: { str: 6, dex: 10 } }), club, { offhand: true }).modifier, -2);
});

test('improvised weapons deal 1d4 and are not proficient by default', () => {
  const imp = improvisedWeapon('Chair');
  assert.equal(imp.damage.sides, 4);
  assert.equal(weaponAttackBonus(actor(), imp).proficient, false);
  // with an improvised-weapon feature, proficiency applies
  assert.equal(weaponAttackBonus(actor({ weaponProfs: { improvised: true } }), imp).proficient, true);
});
