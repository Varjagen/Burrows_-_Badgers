'use strict';
// Item-effect wiring tests. Every advertised effect (max HP, damage bonus, skill
// bonus, resistance, immunity, vulnerability) must be consumed by a centralized
// derived-stat function - not merely stored. These assert the helpers compute
// correctly AND that gameplay (the reducer's healing cap) honors them.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  effectiveMaxHp, itemHpMaxDelta, itemDamageBonus, itemSkillBonus,
  damageModsOf, autoMitigationForType, normalizeTypeList, reducer,
} = loadApp();

const equip = (effect) => ({ id: 'it_' + Math.random().toString(36).slice(2), equipped: true, list: 'equipment', slot: 'none', effect });
const emptyEffect = () => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0, damage: 0, resist: [], immune: [], vulnerable: [] });

test('effectiveMaxHp adds equipped hpMax modifiers', () => {
  const base = { hp: { current: 20, max: 30 }, items: [] };
  assert.equal(effectiveMaxHp(base), 30, 'no items -> base max');
  const buffed = { hp: { current: 20, max: 30 }, items: [equip({ ...emptyEffect(), hpMax: 15 })] };
  assert.equal(itemHpMaxDelta(buffed), 15, 'hpMax delta summed');
  assert.equal(effectiveMaxHp(buffed), 45, 'effective max includes the bonus');
  const drained = { hp: { current: 5, max: 10 }, items: [equip({ ...emptyEffect(), hpMax: -20 })] };
  assert.equal(effectiveMaxHp(drained), 0, 'never negative');
});

test('healing is capped at effective (item-boosted) max HP, not base', () => {
  const state = {
    entities: { h: { id: 'h', hp: { current: 30, max: 30 }, items: [equip({ ...emptyEffect(), hpMax: 15 })], conditions: [], deathSaves: { successes: 0, failures: 0 } } },
  };
  const healed = reducer(state, { type: 'ENTITY_HP_ADJUST', id: 'h', delta: 20 });
  assert.equal(healed.entities.h.hp.current, 45, 'can heal past base max up to the item-boosted max');
  const overheal = reducer(healed, { type: 'ENTITY_HP_ADJUST', id: 'h', delta: 100 });
  assert.equal(overheal.entities.h.hp.current, 45, 'cannot exceed the effective max');
});

test('itemDamageBonus sums equipped damage riders', () => {
  assert.equal(itemDamageBonus({ items: [] }), 0);
  const e = { items: [equip({ ...emptyEffect(), damage: 2 }), equip({ ...emptyEffect(), damage: 1 })] };
  assert.equal(itemDamageBonus(e), 3, 'stacks across equipped items');
  const unequipped = { items: [{ ...equip({ ...emptyEffect(), damage: 5 }), equipped: false }] };
  assert.equal(itemDamageBonus(unequipped), 0, 'unequipped items do not count');
});

test('itemSkillBonus reads per-skill bonuses (Cloak of Elvenkind -> Stealth)', () => {
  const e = { items: [equip({ ...emptyEffect(), skills: { Stealth: 3 } })] };
  assert.equal(itemSkillBonus(e, 'Stealth'), 3, 'Stealth bonus applied');
  assert.equal(itemSkillBonus(e, 'Perception'), 0, 'unrelated skill unaffected');
  const stacked = { items: [equip({ ...emptyEffect(), skills: { Stealth: 3 } }), equip({ ...emptyEffect(), skills: { Stealth: 2 } })] };
  assert.equal(itemSkillBonus(stacked, 'Stealth'), 5, 'stacks');
});

test('damageModsOf merges item effects AND entity sheet fields', () => {
  const e = {
    items: [equip({ ...emptyEffect(), resist: ['Fire'], immune: ['Poison'] })],
    resist: 'Cold, Lightning', vulnerable: ['Thunder'],
  };
  const m = damageModsOf(e);
  assert.ok(m.resist.has('fire') && m.resist.has('cold') && m.resist.has('lightning'), 'resist from both sources, case-insensitive');
  assert.ok(m.immune.has('poison'), 'immunity from item');
  assert.ok(m.vulnerable.has('thunder'), 'vulnerability from sheet field');
});

test('autoMitigationForType: immunity wins; resistance + vulnerability cancel (5e)', () => {
  const mods = { resist: new Set(['fire', 'slashing']), immune: new Set(['poison', 'necrotic']), vulnerable: new Set(['cold', 'fire', 'necrotic']) };
  assert.equal(autoMitigationForType('Poison', mods), 'immune', 'immunity applies');
  assert.equal(autoMitigationForType('Necrotic', mods), 'immune', 'immunity beats vulnerability');
  assert.equal(autoMitigationForType('Fire', mods), 'normal', 'resistance + vulnerability cancel to normal, not vulnerability');
  assert.equal(autoMitigationForType('Cold', mods), 'weak', 'vulnerability alone');
  assert.equal(autoMitigationForType('Slashing', mods), 'resist', 'resistance alone');
  assert.equal(autoMitigationForType('Radiant', mods), 'normal', 'no mods for this type');
  assert.equal(autoMitigationForType('Fire', null), 'normal', 'no mods -> normal');
});

test('normalizeTypeList handles arrays, comma strings, junk', () => {
  // spread into the test realm: values cross the vm boundary, and deepStrictEqual
  // also checks the (per-realm) Array prototype.
  assert.deepEqual([...normalizeTypeList(['Fire', ' Cold '])], ['fire', 'cold']);
  assert.deepEqual([...normalizeTypeList('Fire, Poison ,, ')], ['fire', 'poison']);
  assert.deepEqual([...normalizeTypeList(null)], []);
  assert.deepEqual([...normalizeTypeList('')], []);
});
