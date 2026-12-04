'use strict';
// The single d20 resolution service that every check/save/attack/contest/death
// save goes through. Proves proficient saves, explicit monster save bonuses,
// advantage, disadvantage, and dice modifiers (Bless/Bane) all resolve correctly,
// plus natural-roll info, auto success/failure, and the audit breakdown.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { resolveD20, rollHazardSave } = loadApp();

const wizard = { level: 5, proficiencyBonus: 3, stats: { wis: 14 }, saveProfs: { wis: true } };
const monster = { level: 1, stats: { con: 10 }, saveBonuses: { con: 8 } };

test('a proficient saving throw adds ability + proficiency', () => {
  const r = resolveD20(wizard, { kind: 'save', ability: 'wis', dc: 15, d20a: 10 });
  assert.equal(r.mod, 5, 'WIS +2 + prof +3');
  assert.equal(r.nat, 10);
  assert.equal(r.total, 15);
  assert.equal(r.success, true);
  assert.deepEqual(JSON.parse(JSON.stringify(r.audit.map(a => [a.label, a.value]))), [['WIS save', 5]]);
});

test('an explicit monster save bonus overrides the calculation', () => {
  const r = resolveD20(monster, { kind: 'save', ability: 'con', dc: 14, d20a: 7 });
  assert.equal(r.mod, 8, 'flat stat-block bonus wins');
  assert.equal(r.total, 15);
  assert.equal(r.success, true);
  // an ability WITHOUT an override falls back to the calculation
  assert.equal(resolveD20(monster, { kind: 'save', ability: 'str', d20a: 10 }).mod, 0);
});

test('advantage uses the higher of two dice; disadvantage the lower', () => {
  const adv = resolveD20(wizard, { kind: 'save', ability: 'wis', advMode: 'advantage', d20a: 5, d20b: 18, dc: 20 });
  assert.equal(adv.nat, 18);
  assert.equal(adv.total, 23);
  const dis = resolveD20(wizard, { kind: 'save', ability: 'wis', advMode: 'disadvantage', d20a: 5, d20b: 18 });
  assert.equal(dis.nat, 5);
  assert.equal(dis.d20b, 18, 'both dice are reported');
});

test('dice modifiers (Bless +1d4, Bane -1d4) adjust the total and log', () => {
  const d4is3 = () => (3 - 1) / 4 + 0.0001; // deterministic d4 -> 3
  const bless = resolveD20(wizard, { kind: 'save', ability: 'wis', dc: 15, d20a: 8, diceMods: [{ count: 1, sides: 4, sign: '+', label: 'Bless' }], rng: d4is3 });
  assert.equal(bless.mod, 5 + 3, 'save +5 and Bless +3');
  assert.equal(bless.total, 8 + 8);
  assert.equal(bless.diceRolls[0].result, 3);
  assert.ok(bless.audit.some(a => a.label === 'Bless' && a.value === 3));
  const bane = resolveD20(monster, { kind: 'save', ability: 'con', dc: 14, d20a: 10, diceMods: [{ count: 1, sides: 4, sign: '-', label: 'Bane' }], rng: d4is3 });
  assert.equal(bane.mod, 8 - 3, 'override 8, Bane -3');
});

test('flat modifiers stack and appear in the audit', () => {
  const r = resolveD20(null, { kind: 'flat', mod: 4, flatMod: 2, flatLabel: 'cover', d20a: 9, dc: 14 });
  assert.equal(r.mod, 6);
  assert.equal(r.total, 15);
  assert.deepEqual(JSON.parse(JSON.stringify(r.audit.map(a => a.label))), ['check', 'cover']);
});

test('natural-roll info and auto success/failure', () => {
  // ordinary saves do NOT auto-succeed on a 20 (5e)
  const s20 = resolveD20(wizard, { kind: 'save', ability: 'wis', dc: 30, d20a: 20 });
  assert.equal(s20.nat20, true);
  assert.equal(s20.auto, null);
  assert.equal(s20.success, false, 'nat 20 does not beat a DC 30 save');
  // death saves DO crit/fumble
  assert.equal(resolveD20(null, { kind: 'death', d20a: 20 }).auto, 'success');
  assert.equal(resolveD20(null, { kind: 'death', d20a: 1 }).auto, 'failure');
  // attacks crit/fumble on the die
  assert.equal(resolveD20(null, { kind: 'attack', mod: 2, d20a: 1, dc: 5 }).success, false, 'nat 1 attack misses');
  assert.equal(resolveD20(null, { kind: 'attack', mod: 2, d20a: 20, dc: 99 }).success, true, 'nat 20 attack hits');
  // explicit force
  assert.equal(resolveD20(wizard, { kind: 'save', ability: 'wis', dc: 5, d20a: 20, forceFailure: true }).success, false);
});

test('skill / ability / contest kinds pull the right structured modifier', () => {
  const rogue = { level: 5, proficiencyBonus: 3, stats: { dex: 16 }, skillProfs: { Stealth: 'expertise' } };
  assert.equal(resolveD20(rogue, { kind: 'skill', skill: 'Stealth', d20a: 10 }).mod, 3 + 6);
  assert.equal(resolveD20(rogue, { kind: 'ability', ability: 'dex', d20a: 10 }).mod, 3);
  assert.equal(resolveD20(rogue, { kind: 'contest', skill: 'Stealth', d20a: 10 }).mod, 3 + 6);
});

test('rollHazardSave routes through the service and includes proficiency', () => {
  const hz = rollHazardSave(wizard, { ability: 'wis', dc: 15, half: true });
  assert.equal(hz.mod, 5, 'ability + proficiency, not just ability');
  assert.equal(typeof hz.total, 'number');
  assert.equal(typeof hz.saved, 'boolean');
});
