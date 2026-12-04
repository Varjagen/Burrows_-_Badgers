'use strict';
// Structured proficiencies: reusable calculators (ability/skill/save/passive/
// weapon-eligibility), monster flat overrides, migration from legacy actors, and
// round-trip serialization.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  proficiencyBonusOf, skillCheckMod, savingThrowMod, passiveCheckOf, abilityCheckMod,
  weaponProficient, migrateEntityProficiencies, saveModsFor, skillProfLevel, migrateState,
} = loadApp();

// vm-sandbox objects have a different Object prototype than the test realm, so
// re-realm them through JSON before structural comparison.
const plain = (x) => JSON.parse(JSON.stringify(x));

test('proficiency bonus derives from level, or an explicit value wins', () => {
  assert.equal(proficiencyBonusOf({ level: 1 }), 2);
  assert.equal(proficiencyBonusOf({ level: 4 }), 2);
  assert.equal(proficiencyBonusOf({ level: 5 }), 3);
  assert.equal(proficiencyBonusOf({ level: 9 }), 4);
  assert.equal(proficiencyBonusOf({ level: 17 }), 6);
  assert.equal(proficiencyBonusOf({ level: 1, proficiencyBonus: 5 }), 5, 'explicit wins');
});

const rogue = {
  level: 5, proficiencyBonus: 3, stats: { dex: 16, wis: 14, str: 10 },
  skillProfs: { Stealth: 'expertise', Perception: 'proficient', Acrobatics: 'half' },
  saveProfs: { dex: true, int: true },
};

test('skill checks apply training: expertise x2, proficient x1, half x0.5 down, none = 0', () => {
  assert.equal(skillCheckMod(rogue, 'Stealth'), 3 + 6, 'DEX +3 + expertise 6');
  assert.equal(skillCheckMod(rogue, 'Perception'), 2 + 3, 'WIS +2 + prof 3');
  assert.equal(skillCheckMod(rogue, 'Acrobatics'), 3 + 1, 'DEX +3 + half(3)=1');
  assert.equal(skillCheckMod(rogue, 'Athletics'), 0, 'untrained STR 10');
  assert.equal(skillProfLevel(rogue, 'Stealth'), 'expertise');
  assert.equal(skillProfLevel(rogue, 'Athletics'), 'none');
});

test('saving throws add proficiency only when trained', () => {
  assert.equal(savingThrowMod(rogue, 'dex'), 3 + 3, 'proficient');
  assert.equal(savingThrowMod(rogue, 'int'), 0 + 3, 'proficient, INT 10');
  assert.equal(savingThrowMod(rogue, 'con'), 0, 'not proficient, CON 10');
});

test('passive check = 10 + skill modifier', () => {
  assert.equal(passiveCheckOf(rogue, 'Perception'), 15);
  assert.equal(abilityCheckMod(rogue, 'dex'), 3);
});

test('monster flat save/skill bonuses OVERRIDE the calculation', () => {
  const monster = { level: 1, stats: { dex: 10, con: 10 }, saveBonuses: { con: 8, dex: 5 }, skillBonuses: { Perception: 4 } };
  assert.equal(savingThrowMod(monster, 'con'), 8, 'override wins');
  assert.equal(savingThrowMod(monster, 'dex'), 5);
  assert.equal(savingThrowMod(monster, 'str'), 0, 'no override -> calculated');
  assert.equal(skillCheckMod(monster, 'Perception'), 4, 'override wins');
  assert.equal(saveModsFor(monster).con, 8, 'precomputed save mods honor the override');
});

test('weapon eligibility: category + specific, null when nothing is declared', () => {
  const fighter = { weaponProfs: { simple: true, martial: true, specific: [] } };
  const wizard = { weaponProfs: { simple: true, martial: false, specific: ['Longsword'] } };
  assert.equal(weaponProficient(fighter, { category: 'martial' }), true);
  assert.equal(weaponProficient(wizard, { category: 'martial' }), false);
  assert.equal(weaponProficient(wizard, { name: 'Longsword' }), true, 'specific weapon');
  assert.equal(weaponProficient(wizard, { category: 'simple' }), true);
  assert.equal(weaponProficient({ type: 'Monster' }, { category: 'martial' }), null, 'no profs declared -> null, not granted');
});

test('migration: a PC infers save/weapon/armor/skill profs from class + legacy text', () => {
  const pc = migrateEntityProficiencies({ type: 'PC', class: 'Fighter', level: 8, proficiencies: "Perception, Athletics, Thieves' Tools" });
  assert.deepEqual(plain(pc.saveProfs), { str: true, con: true });
  assert.deepEqual(plain(pc.weaponProfs), { simple: true, martial: true, specific: [] });
  assert.deepEqual(plain(pc.armorProfs), { light: true, medium: true, heavy: true, shield: true });
  assert.equal(pc.skillProfs.Perception, 'proficient', 'skill inferred from legacy text');
  assert.equal(pc.skillProfs.Athletics, 'proficient');
  assert.deepEqual(plain(pc.toolProfs), ["Thieves' Tools"]);
  assert.equal(pc.proficiencyBonus, 3, 'level 8 -> +3');
});

test('migration does NOT silently grant weapon/armor proficiency to monsters', () => {
  const mon = migrateEntityProficiencies({ type: 'Monster', cr: '5', proficiencies: 'Stealth' });
  assert.equal(mon.weaponProfs, null, 'no weapon proficiency handed out');
  assert.equal(mon.armorProfs, undefined, 'no armor proficiency handed out');
  assert.deepEqual(plain(mon.saveProfs), {}, 'no class -> no save training');
  assert.equal(mon.skillProfs.Stealth, 'proficient', 'legacy skill text still honored');
});

test('migration is idempotent and preserves real structured data', () => {
  const first = migrateEntityProficiencies({ type: 'PC', class: 'Wizard', level: 5, skillProfs: { Arcana: 'expertise' } });
  const second = migrateEntityProficiencies(first);
  assert.deepEqual(plain(second.skillProfs), plain(first.skillProfs), 'existing skillProfs untouched');
  assert.equal(second.skillProfs.Arcana, 'expertise', 'real data not clobbered');
  assert.deepEqual(plain(second.saveProfs), plain(first.saveProfs));
  assert.deepEqual(plain(second.weaponProfs), plain(first.weaponProfs));
});

test('migrateState fills structured proficiencies on every entity', () => {
  const raw = { entities: { pc: { id: 'pc', type: 'PC', class: 'Cleric', level: 5, stats: {} }, orc: { id: 'orc', type: 'Monster', stats: {} } }, maps: {} };
  const migrated = migrateState(raw);
  assert.ok(migrated.entities.pc.saveProfs, 'PC has saveProfs');
  assert.deepEqual(plain(migrated.entities.pc.saveProfs), { wis: true, cha: true }, 'Cleric saves');
  assert.equal(migrated.entities.orc.weaponProfs, null, 'monster not granted weapon prof');
  assert.equal(typeof migrated.entities.pc.skillProfs, 'object');
});

test('serialization round-trips the structured proficiency data', () => {
  const pc = migrateEntityProficiencies({ type: 'PC', class: 'Rogue', level: 7, skillProfs: { Stealth: 'expertise' }, saveBonuses: { dex: 9 } });
  const clone = JSON.parse(JSON.stringify(pc));
  assert.deepEqual(clone.saveProfs, plain(pc.saveProfs));
  assert.deepEqual(clone.skillProfs, plain(pc.skillProfs));
  assert.deepEqual(clone.weaponProfs, plain(pc.weaponProfs));
  assert.deepEqual(clone.saveBonuses, plain(pc.saveBonuses));
  // calculators give identical results on the deserialized copy
  assert.equal(skillCheckMod(clone, 'Stealth'), skillCheckMod(pc, 'Stealth'));
  assert.equal(savingThrowMod(clone, 'dex'), savingThrowMod(pc, 'dex'));
});
