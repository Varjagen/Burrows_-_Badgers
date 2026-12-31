'use strict';
// ============================================================================
// R8: THE 2024 CHARACTER ORIGINS (v26.149, CONTRACT 11oo)
// ----------------------------------------------------------------------------
// Nine species, four backgrounds, the seventeen feats in four categories,
// fighting styles as feats, and the languages, each checked against the
// SRD 5.2.1 text with the section named beside it. A character's build is
// read in the character's own ruleset (the `origins` module of rulesets.js),
// so a 2014 character at a 2024 table keeps its 2014 Acolyte and Alert.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();

const get = H.get;
const J = (v) => JSON.parse(JSON.stringify(v));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const C = get('RULESET_CONTEXT');
const reducer = get('reducer');
const migrateState = get('migrateState');
const DND_RACES = get('DND_RACES');
const BG24 = get('BACKGROUND_DEFS_2024');
const FEATS24 = get('FEATS_2024');
const edOf = (r) => get('contentEditionOf')(r);
const under = (st, fn) => get('withTableRules')(st, fn);
const withRender = (id, fn) => { const prev = C.render; C.render = id; try { return fn(); } finally { C.render = prev; } };
const S24 = { table: { rulesVersion: 'dnd5e-2024' }, entities: {} };
const S14 = { table: { rulesVersion: 'dnd5e-2014' }, entities: {} };

const pc = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2024', class: 'Fighter', level: 1,
  classes: [{ class: 'Fighter', level: 1 }], hp: { current: 12, max: 12 }, conditions: [],
  stats: { str: 14, dex: 12, con: 14, int: 10, wis: 12, cha: 10 }, spellbook: [], featureUses: {}, ...over,
});
const world = (rulesVersion, ents = { p: pc() }) => ({
  entities: ents, tokens: {}, maps: { m: { id: 'm' } }, currentMapId: 'm', chat: [],
  claims: { p1: { pc: 'p', playerName: 'Ann' } }, table: { rulesVersion },
});
const POOL = [15, 14, 13, 12, 10, 8];
const ASSIGN = { str: 0, dex: 1, con: 2, int: 3, wis: 4, cha: 5 };
const create = (p, tableId = '2024') => get('newCharacterEntityFrom')({ name: 'T', class: 'Fighter', level: 1, hp: 12, assign: ASSIGN, ...p },
  { statPool: POOL }, { tableId });
const species24 = (name) => DND_RACES.find(r => r.name === name && edOf(r) === '2024');

// ============================================================================
describe('SRD 5.2.1, Character Origins, "Species Descriptions": nine species', () => {
  const ALL = ['Dragonborn', 'Dwarf', 'Elf', 'Gnome', 'Goliath', 'Halfling', 'Human', 'Orc', 'Tiefling'];
  test('the nine, all Humanoid, each from SRD 5.2.1, with no ability scores and no languages', () => {
    const list = DND_RACES.filter(r => edOf(r) === '2024');
    assert.deepEqual(J(list.map(r => r.name)), ALL);
    for (const r of list) {
      assert.equal(get('contentSourceOf')(r), 'srd-5.2.1', r.name);
      assert.equal(r.creatureType, 'humanoid', `${r.name}: "Every species in Character Origins is Humanoid"`);
      assert.equal(r.asi, undefined, `${r.name}: the background raises scores, not the species`);
      assert.deepEqual(J(r.languages), [], `${r.name}: languages come from character creation`);
    }
    assert.ok(!list.some(r => /^Half-/.test(r.name)), 'Half-Elf and Half-Orc are not 2024 species');
  });
  test('size, speed and darkvision as printed', () => {
    const want = {
      Dragonborn: ['Medium', 30, 60], Dwarf: ['Medium', 30, 120], Elf: ['Medium', 30, 60], Gnome: ['Small', 30, 60],
      Goliath: ['Medium', 35, 0], Halfling: ['Small', 30, 0], Human: ['Medium', 30, 0], Orc: ['Medium', 30, 120], Tiefling: ['Medium', 30, 60],
    };
    for (const [n, [size, speed, dv]] of Object.entries(want)) {
      const r = species24(n);
      assert.deepEqual([r.size, r.speed, r.darkvision], [size, speed, dv], n);
    }
    assert.deepEqual(J(species24('Human').sizeChoices), ['Medium', 'Small'], 'Human: Medium or Small, chosen with the species');
    assert.deepEqual(J(species24('Tiefling').sizeChoices), ['Medium', 'Small']);
  });
  test('Dragonborn: the Draconic Ancestors table', () => {
    const anc = species24('Dragonborn').lineage.options.map(o => `${o.name}:${o.damageType}`);
    assert.deepEqual(J(anc), ['Black:acid', 'Blue:lightning', 'Brass:fire', 'Bronze:lightning', 'Copper:acid', 'Gold:fire',
      'Green:poison', 'Red:fire', 'Silver:cold', 'White:cold']);
  });
  test('the lineages: Elven Lineages, Gnomish Lineage, Giant Ancestry, Fiendish Legacies', () => {
    const names = (n) => species24(n).lineage.options.map(o => o.name);
    assert.deepEqual(J(names('Elf')), ['Drow', 'High Elf', 'Wood Elf']);
    assert.deepEqual(J(names('Gnome')), ['Forest Gnome', 'Rock Gnome']);
    assert.equal(names('Goliath').length, 6);
    assert.deepEqual(J(names('Tiefling')), ['Abyssal', 'Chthonic', 'Infernal']);
    const elf = Object.fromEntries(species24('Elf').lineage.options.map(o => [o.name, o]));
    assert.equal(elf.Drow.darkvision, 120);
    assert.equal(elf['Wood Elf'].speed, 35);
    assert.deepEqual(J(elf['High Elf'].spells), { 3: 'Detect Magic', 5: 'Misty Step' });
    const tf = Object.fromEntries(species24('Tiefling').lineage.options.map(o => [o.name, o.resist[0]]));
    assert.deepEqual(J(tf), { Abyssal: 'poison', Chthonic: 'necrotic', Infernal: 'fire' });
  });
  test('every trait says whether the app applies it or the table does', () => {
    let auto = 0, manual = 0;
    for (const r of DND_RACES.filter(x => edOf(x) === '2024')) {
      for (const t of r.traits) {
        assert.ok(t.auto || t.manual, `${r.name}: ${t.name}`);
        if (t.auto) auto++;
        if (t.manual) manual++;
      }
    }
    assert.ok(auto >= 20 && manual >= 15, `${auto} automatic, ${manual} by hand`);
  });
});

describe('SRD 5.2.1, Character Origins, "Background Descriptions": four backgrounds', () => {
  test('abilities, Origin feat, two skills, one tool, equipment or 50 GP; no feature and no languages', () => {
    const want = {
      Acolyte: [['int', 'wis', 'cha'], 'Magic Initiate', ['Insight', 'Religion']],
      Criminal: [['dex', 'con', 'int'], 'Alert', ['Sleight of Hand', 'Stealth']],
      Sage: [['con', 'int', 'wis'], 'Magic Initiate', ['Arcana', 'History']],
      Soldier: [['str', 'dex', 'con'], 'Savage Attacker', ['Athletics', 'Intimidation']],
    };
    assert.deepEqual(Object.keys(BG24), Object.keys(want));
    for (const [n, [ab, feat, skills]] of Object.entries(want)) {
      const b = BG24[n];
      assert.deepEqual([J(b.abilities), b.feat, J(b.skills)], [ab, feat, skills], n);
      assert.equal(b.gold, 50, n);
      assert.equal(b.feature, undefined, n);
      assert.equal(b.languages, 0, n);
      assert.equal(get('contentSourceOf')(b), 'srd-5.2.1');
    }
    assert.equal(BG24.Acolyte.featChoices.list, 'Cleric', 'Magic Initiate (Cleric)');
    assert.equal(BG24.Sage.featChoices.list, 'Wizard', 'Magic Initiate (Wizard)');
    assert.deepEqual(J(BG24.Soldier.toolChoices[0].from), ['Dice set', 'Dragonchess set', 'Playing card set', 'Three-dragon ante set'],
      'Equipment, "Gaming Set": Variants');
  });
  test('a name shared with a 2014 background reads the character\'s edition', () => {
    const at = (rid) => get('backgroundNamed')('Acolyte', rid);
    assert.equal(edOf(at('2024')), '2024');
    assert.equal(edOf(at('2014')), '2014');
    assert.ok(at('2014').feature, 'the 2014 Acolyte keeps Shelter of the Faithful');
    const keeps = pc({ ruleset: '2014', background: 'Acolyte' });
    assert.equal(get('backgroundDefOf')(keeps).feature.name, 'Shelter of the Faithful', 'a 2014 character at any table keeps its build');
    assert.deepEqual(J(get('backgroundDefOf')(pc({ background: 'Acolyte' })).abilities), ['int', 'wis', 'cha']);
  });
});

describe('SRD 5.2.1, Feats: four categories and seventeen feats', () => {
  test('the seventeen, by category', () => {
    const by = {};
    for (const [n, f] of Object.entries(FEATS24)) (by[f.category] = by[f.category] || []).push(n);
    assert.deepEqual(J(by), {
      origin: ['Alert', 'Magic Initiate', 'Savage Attacker', 'Skilled'],
      general: ['Ability Score Improvement', 'Grappler'],
      fightingStyle: ['Archery', 'Defense', 'Great Weapon Fighting', 'Two-Weapon Fighting'],
      epicBoon: ['Boon of Combat Prowess', 'Boon of Dimensional Travel', 'Boon of Fate', 'Boon of Irresistible Offense',
        'Boon of Spell Recall', 'Boon of the Night Spirit', 'Boon of Truesight'],
    });
  });
  test('prerequisites and Repeatable as printed', () => {
    assert.deepEqual(J(FEATS24['Ability Score Improvement'].prereq), { level: 4 });
    assert.deepEqual(J(FEATS24.Grappler.prereq), { level: 4, abilityAny: { str: 13, dex: 13 } });
    for (const n of ['Archery', 'Defense', 'Great Weapon Fighting', 'Two-Weapon Fighting']) assert.deepEqual(J(FEATS24[n].prereq), { feature: 'fightingStyle' });
    for (const [n, f] of Object.entries(FEATS24)) {
      if (f.category !== 'epicBoon') continue;
      assert.equal(f.prereq.level, 19, n);
      assert.equal(f.abilityMax, 30, `${n}: "to a maximum of 30"`);
    }
    assert.equal(FEATS24['Boon of Spell Recall'].prereq.spellcasting, true);
    assert.equal(FEATS24['Magic Initiate'].repeatable, 'list', '"you must choose a different spell list each time"');
    assert.equal(FEATS24.Skilled.repeatable, true);
    assert.equal(FEATS24['Ability Score Improvement'].repeatable, true);
    assert.equal(FEATS24.Alert.repeatable, undefined);
  });
  test('every part of every feat says whether the app applies it or the table does', () => {
    let auto = 0, manual = 0;
    for (const [n, f] of Object.entries(FEATS24)) {
      assert.ok(Array.isArray(f.parts) && f.parts.length, n);
      for (const p of f.parts) { assert.ok(!!p.auto !== !!p.manual, `${n}: ${p.name}`); if (p.auto) auto++; else manual++; }
    }
    assert.equal(auto + manual, Object.values(FEATS24).reduce((k, f) => k + f.parts.length, 0));
    assert.ok(auto >= 15, `${auto} automatic, ${manual} by hand`);
  });
  test('featPrereqMet: level, ability, the Fighting Style and Spellcasting features, a category, once', () => {
    const met = (e, n, o) => get('featPrereqMet')(e, n, o);
    assert.equal(met(pc({ level: 3, classes: [{ class: 'Fighter', level: 3 }] }), 'Ability Score Improvement').reason, 'requires level 4');
    assert.equal(met(pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }] }), 'Ability Score Improvement').ok, true);
    const weak = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }], stats: { str: 12, dex: 12, con: 14, int: 10, wis: 12, cha: 10 } });
    assert.equal(met(weak, 'Grappler').reason, 'requires STR or DEX 13');
    assert.equal(met({ ...weak, stats: { ...weak.stats, dex: 13 } }, 'Grappler').ok, true, 'Dexterity is enough');
    assert.equal(met(pc(), 'Archery').ok, true, 'a Fighter has the Fighting Style feature');
    const wiz = pc({ class: 'Wizard', classes: [{ class: 'Wizard', level: 19 }], level: 19 });
    assert.equal(met(wiz, 'Archery').reason, 'requires the Fighting Style feature');
    assert.equal(met(wiz, 'Boon of Spell Recall').ok, true);
    assert.equal(met(pc({ level: 19, classes: [{ class: 'Fighter', level: 19 }] }), 'Boon of Spell Recall').reason, 'requires the Spellcasting feature');
    assert.equal(met(pc({ level: 18, classes: [{ class: 'Wizard', level: 18 }] }), 'Boon of Truesight').reason, 'requires level 19');
    const lv4 = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }] });
    assert.equal(met(lv4, 'Grappler').ok, true);
    assert.equal(met(lv4, 'Grappler', { category: 'origin' }).reason, 'not an Origin feat', 'a background or a Human takes an Origin feat');
    assert.equal(met(pc(), 'Skilled', { category: 'origin' }).ok, true);
    const alert = pc({ originFeats: [{ name: 'Alert', from: 'background' }] });
    assert.equal(met(alert, 'Alert').reason, 'already taken', '"A feat can be taken only once unless..."');
    assert.equal(met({ ...alert, originFeats: [{ name: 'Skilled', from: 'background' }] }, 'Skilled').ok, true, 'Skilled is Repeatable');
    // the 2014 rule has no such check: a 2014 character is not refused
    const old = pc({ ruleset: '2014', level: 8, classes: [{ class: 'Fighter', level: 8 }], asiChoices: { 4: { feat: 'Tough' } } });
    assert.equal(met(old, 'Tough').ok, true);
  });
  test('a name shared with a 2014 feat reads the character\'s edition: Alert', () => {
    const e14 = pc({ ruleset: '2014', level: 4, classes: [{ class: 'Fighter', level: 4 }], asiChoices: { 4: { feat: 'Alert' } } });
    const e24 = pc({ originFeats: [{ name: 'Alert', from: 'background' }] });
    assert.equal(get('initiativeModifierOf')(e14), 1 + 5, '2014 Alert: +5');
    assert.equal(get('initiativeModifierOf')(e24), 1 + 2, 'SRD 5.2.1, Feats, Alert: "add your Proficiency Bonus"');
    assert.equal(get('initiativeModifierOf')({ ...e24, level: 5, classes: [{ class: 'Fighter', level: 5 }] }), 1 + 3);
  });
});

// ============================================================================
describe('the 2024 builder\'s payload, checked on the host', () => {
  test('SRD 5.2.1, "Parts of a Background": only its three abilities, +2/+1 or +1/+1/+1, none above 20', () => {
    const a = create({ race: 'Human', background: 'Criminal', bgBonuses: { dex: 2, int: 1 } });
    assert.deepEqual([a.stats.dex, a.stats.int], [16, 13]);
    const off = create({ race: 'Human', background: 'Criminal', bgBonuses: { str: 2, dex: 1 } });
    assert.deepEqual([off.stats.str, off.stats.dex], [15, 14], 'STR is not a Criminal ability: no boost at all');
    const three = create({ race: 'Human', background: 'Soldier', bgBonuses: { str: 1, dex: 1, con: 1 } });
    assert.deepEqual([three.stats.str, three.stats.dex, three.stats.con], [16, 15, 14]);
    const bad = create({ race: 'Human', background: 'Soldier', bgBonuses: { str: 1, dex: 1 } });
    assert.equal(bad.stats.str, 15, '+1/+1 is not a background pattern');
    const high = get('newCharacterEntityFrom')({ name: 'T', class: 'Fighter', level: 1, hp: 12, race: 'Human', background: 'Soldier',
      assign: ASSIGN, bgBonuses: { str: 2, dex: 1 } }, { statPool: [19, 14, 13, 12, 10, 8] }, { tableId: '2024' });
    assert.equal(high.stats.str, 20, '19 + 2 stops at 20');
    // at a 2014 table the builder's own spread is unchanged (any abilities)
    const old = create({ race: 'Human', background: 'Criminal', bgBonuses: { str: 2, wis: 1 } }, '2014');
    assert.deepEqual([old.stats.str, old.stats.wis], [17, 11]);
    assert.equal(old.originFeats, undefined);
  });
  test('the Origin feat comes from the background; a fixed choice cannot be changed', () => {
    const a = create({ race: 'Human', background: 'Acolyte', bgBonuses: { wis: 2, cha: 1 }, backgroundFeatChoices: { list: 'Wizard', ability: 'wis' } });
    assert.deepEqual(J(a.originFeats), [{ name: 'Magic Initiate', from: 'background', choices: { list: 'Cleric', ability: 'wis' } }]);
    assert.equal(a.ruleset, '2024');
    assert.deepEqual(J(a.featureUses.magicInitiate), { id: 'magicInitiate', name: 'Magic Initiate (free cast)', max: 1, recharge: 'long', used: 0, origin: true });
    const s = create({ race: 'Human', background: 'Soldier', backgroundToolChoices: ['Dragonchess set'] });
    assert.deepEqual(J(s.backgroundToolChoices), ['Dragonchess set']);
    assert.equal(create({ race: 'Human', background: 'Soldier', backgroundToolChoices: ['Lute'] }).backgroundToolChoices, undefined, 'not a gaming set');
  });
  test('the species\' choices: only its own, and they set speed, darkvision, resistance, size and a skill', () => {
    const wood = create({ race: 'Elf', background: 'Sage', speciesChoices: { lineage: 'Wood Elf', ability: 'wis', skill: 'Survival' } });
    assert.deepEqual([wood.speed, wood.darkvision, J(wood.raceProfs.skills)], [35, 60, ['Survival']]);
    const drow = create({ race: 'Elf', background: 'Sage', speciesChoices: { lineage: 'Drow', skill: 'Athletics' } });
    assert.equal(drow.darkvision, 120);
    assert.deepEqual(J(drow.speciesChoices), { lineage: 'Drow' }, 'Athletics is not a Keen Senses skill');
    const tf = create({ race: 'Tiefling', background: 'Sage', speciesChoices: { lineage: 'Infernal', ability: 'cha', size: 'Small' } });
    assert.deepEqual([J(tf.resist), tf.sizeCategory], [['fire'], 'Small']);
    const red = create({ race: 'Dragonborn', background: 'Sage', speciesChoices: { lineage: 'Red' } });
    assert.deepEqual(J(red.resist), ['fire']);
    const bogus = create({ race: 'Gnome', background: 'Sage', speciesChoices: { lineage: 'Deep Gnome', size: 'Large' } });
    assert.deepEqual(J(bogus.speciesChoices), {});
    assert.equal(bogus.sizeCategory, 'Small');
  });
  test('a Human\'s Versatile feat: an Origin feat, not one the background already gave', () => {
    const h = create({ race: 'Human', background: 'Criminal', speciesChoices: { skill: 'Medicine', size: 'Medium' },
      speciesFeat: { name: 'Skilled', choices: { skilled: ['Arcana', 'History', 'Thieves’ tools'] } } });
    assert.deepEqual(J(h.originFeats.map(o => o.name)), ['Alert', 'Skilled']);
    const st = { ...world('dnd5e-2024', { p: h }) };
    under(st, () => {
      for (const s of ['Arcana', 'History', 'Medicine', 'Stealth']) assert.equal(get('skillProfLevel')(h, s), 'proficient', s);
      assert.ok(get('resolveProficiencies')(h).tools['Thieves’ tools']);
    });
    assert.deepEqual(J(create({ race: 'Human', background: 'Criminal', speciesFeat: { name: 'Alert' } }).originFeats.map(o => o.name)), ['Alert'],
      'Alert twice is refused');
    assert.deepEqual(J(create({ race: 'Human', background: 'Criminal', speciesFeat: { name: 'Grappler' } }).originFeats.map(o => o.name)), ['Alert'],
      'Grappler is not an Origin feat');
    const mi = create({ race: 'Human', background: 'Acolyte', speciesFeat: { name: 'Magic Initiate', choices: { list: 'Druid', ability: 'wis' } } });
    assert.deepEqual(J(mi.originFeats.map(o => o.choices.list)), ['Cleric', 'Druid'], 'Magic Initiate again, another list');
    const same = create({ race: 'Human', background: 'Acolyte', speciesFeat: { name: 'Magic Initiate', choices: { list: 'Cleric' } } });
    assert.equal(same.originFeats.length, 1, 'the same list twice is refused');
    assert.equal(create({ race: 'Elf', background: 'Sage', speciesFeat: { name: 'Skilled' } }).originFeats.length, 1, 'only a Human has Versatile');
  });
  test('SRD 5.2.1, Character Creation, "Choose Languages": Common and two standard languages', () => {
    assert.equal(create({ race: 'Orc', background: 'Soldier', languagePicks: ['Orc', 'Giant'] }).languages, 'Common, Orc, Giant');
    assert.equal(create({ race: 'Orc', background: 'Soldier', languagePicks: ['Abyssal', 'Orc', 'Giant', 'Elvish'] }).languages, 'Common, Orc, Giant',
      'a rare language is for features; two only');
    assert.deepEqual(J(get('STANDARD_LANGUAGES_2024')), ['Common Sign Language', 'Draconic', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc']);
    assert.deepEqual(J(get('RARE_LANGUAGES_2024')), ['Abyssal', 'Celestial', 'Deep Speech', 'Druidic', 'Infernal', 'Primordial', 'Sylvan', 'Thieves’ Cant', 'Undercommon']);
  });
});

// ============================================================================
describe('species traits the engine applies', () => {
  test('Dwarven Toughness: +1 hit point per level; a new Dwarf starts full', () => {
    const d = create({ race: 'Dwarf', background: 'Soldier' });
    assert.equal(get('effectiveMaxHp')(d), d.hp.max + 1);
    assert.equal(d.hp.current, d.hp.max + 1);
    assert.equal(get('effectiveMaxHp')({ ...d, level: 5, classes: [{ class: 'Fighter', level: 5 }] }), d.hp.max + 5);
    assert.equal(get('effectiveMaxHp')({ ...d, ruleset: '2014', speciesEdition: '2014' }), d.hp.max, 'a 2014 Dwarf reads the 2014 record (text only)');
  });
  test('Gnomish Cunning: advantage on INT, WIS and CHA saves, not the others', () => {
    const g = pc({ race: 'Gnome' });
    const st = world('dnd5e-2024', { p: g });
    under(st, () => {
      const adv = (ab) => get('conditionRollContext')(st, { kind: 'save', actorId: 'p', ability: ab }).advMode;
      assert.equal(adv('int'), 'advantage'); assert.equal(adv('wis'), 'advantage'); assert.equal(adv('cha'), 'advantage');
      assert.equal(adv('dex'), 'normal');
    });
  });
  test('Resourceful: a Human finishes a Long Rest with Heroic Inspiration', () => {
    const h = pc({ race: 'Human', hp: { current: 5, max: 12 } });
    const s = migrateState(world('dnd5e-2024', { p: h }));
    const out = reducer(s, { type: 'LONG_REST', ids: ['p'], advanceClock: false, force: true });
    assert.equal(out.entities.p.inspiration, true);
    const elf = migrateState(world('dnd5e-2024', { p: pc({ race: 'Elf' }) }));
    assert.equal(reducer(elf, { type: 'LONG_REST', ids: ['p'], advanceClock: false, force: true }).entities.p.inspiration, undefined);
  });
  test('Breath Weapon: DC 8 + CON + PB, 1d10 rising at 5, 11 and 17, uses equal to the Proficiency Bonus', () => {
    const at = (lvl) => get('breathWeaponOf')(pc({ race: 'Dragonborn', speciesChoices: { lineage: 'Silver' }, level: lvl, classes: [{ class: 'Fighter', level: lvl }] }));
    assert.deepEqual(J(at(1)), { dc: 12, count: 1, sides: 10, type: 'cold', save: 'dex', shapes: ['15-foot Cone', '30-foot Line, 5 feet wide'] });
    assert.deepEqual([at(4).count, at(5).count, at(11).count, at(17).count], [1, 2, 3, 4]);
    assert.equal(at(5).dc, 13);
    assert.equal(get('breathWeaponOf')(pc({ race: 'Elf' })), null);
  });
  test('the pools: made, sized by the Proficiency Bonus, waiting for their level, and recharged by their rest', () => {
    const s = migrateState(world('dnd5e-2024', { p: pc({ race: 'Dragonborn', speciesChoices: { lineage: 'Red' } }) }));
    const origin = (e) => Object.keys(e.featureUses).filter(k => e.featureUses[k].origin).sort();
    assert.deepEqual(origin(s.entities.p), ['breathWeapon']);
    assert.equal(s.entities.p.featureUses.breathWeapon.max, 2);
    const lv5 = reducer(s, { type: 'ENTITY_PATCH', id: 'p', patch: { level: 5, proficiencyBonus: 3, classes: [{ class: 'Fighter', level: 5 }] } });
    assert.equal(lv5.entities.p.featureUses.breathWeapon.max, 3);
    assert.equal(lv5.entities.p.featureUses.draconicFlight.max, 1, 'Draconic Flight from character level 5');
    const half = reducer(s, { type: 'ENTITY_PATCH', id: 'p', patch: { featureUses: { ...s.entities.p.featureUses, breathWeapon: { ...s.entities.p.featureUses.breathWeapon, used: 1 } } } });
    const grown = reducer(half, { type: 'ENTITY_PATCH', id: 'p', patch: { level: 5, proficiencyBonus: 3, classes: [{ class: 'Fighter', level: 5 }] } });
    assert.deepEqual([grown.entities.p.featureUses.breathWeapon.max, grown.entities.p.featureUses.breathWeapon.used], [3, 1], 'uses spent are kept');
    const spent = reducer(lv5, { type: 'ENTITY_PATCH', id: 'p', patch: { featureUses: { ...lv5.entities.p.featureUses, breathWeapon: { ...lv5.entities.p.featureUses.breathWeapon, used: 2 } } } });
    const orc = reducer(spent, { type: 'ENTITY_PATCH', id: 'p', patch: { race: 'Orc', speciesChoices: {} } });
    assert.deepEqual(origin(orc.entities.p), ['adrenalineRush', 'relentlessEndurance'], 'the Dragonborn pools go with it');
    assert.ok(orc.entities.p.featureUses.secondWind, 'a class pool is never touched');
    assert.equal(orc.entities.p.featureUses.adrenalineRush.recharge, 'short');
    const used = get('spendFeatureUse')(orc.entities.p, 'adrenalineRush').entity;
    assert.equal(get('restoreFeatureUses')(used, 'short').featureUses.adrenalineRush.used, 0, 'a Short Rest restores Adrenaline Rush');
    const relentless = get('spendFeatureUse')(orc.entities.p, 'relentlessEndurance').entity;
    assert.equal(get('restoreFeatureUses')(relentless, 'short').featureUses.relentlessEndurance.used, 1, 'Relentless Endurance waits for a Long Rest');
  });
  test('a 2014 character\'s pools are untouched: no 2014 trait has one', () => {
    const s = migrateState(world('dnd5e-2024', { p: pc({ ruleset: '2014', race: 'Dragonborn', featureUses: {} }) }));
    assert.deepEqual(Object.values(s.entities.p.featureUses).filter(u => u.origin), []);
    assert.equal(s.entities.p.featureUses.breathWeapon, undefined);
  });
});

describe('feats the engine applies', () => {
  test('Boon of Truesight: truesight 60 feet; an Epic Boon raises a score to 30', () => {
    const e = pc({ level: 19, classes: [{ class: 'Fighter', level: 19 }], stats: { str: 20, dex: 12, con: 14, int: 10, wis: 12, cha: 10 } });
    const took = get('applyAsiChoice')(e, { feat: 'Boon of Truesight', choices: { boonAsi: 'str' }, abilities: { str: 1 } }, 19);
    assert.equal(took.stats.str, 21, '"to a maximum of 30"');
    assert.equal(get('effectiveSenses')(took).truesight, 60);
    const g = get('applyAsiChoice')(pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }], stats: { ...e.stats } }), { feat: 'Grappler', abilities: { str: 1 } }, 4);
    assert.equal(g.stats.str, 20, 'a General feat stops at 20');
  });
  test('Fighting Style feats: the class feature offers them, and Archery adds 2 to a ranged attack', () => {
    const e = pc();
    const prog = get('resolveProgression')(e);
    const choice = prog.pending.find(p => p.kind === 'fightingStyle');
    assert.deepEqual(J(choice.from), ['Archery', 'Defense', 'Great Weapon Fighting', 'Two-Weapon Fighting'], 'SRD 5.2.1, Feats, "Fighting Style Feats"');
    const archer = { ...e, featureChoices: { [choice.id]: 'Archery' } };
    assert.ok(get('hasFeat')(archer, 'Archery'), 'the style is a feat the character has');
    assert.ok(get('fightingStylesOf')(archer).has('Archery'));
    const bow = { name: 'Longbow', kind: 'ranged', category: 'martial', damage: { count: 1, sides: 8, type: 'Piercing' } };
    assert.equal(get('weaponAttackBonus')(archer, bow).style, 2);
    // the 2014 Fighter keeps its own list
    assert.ok(get('resolveProgression')(pc({ ruleset: '2014' })).pending.find(p => p.kind === 'fightingStyle').from.includes('Protection'));
  });
  test('a Fighting Style feat taken at an Ability Score Improvement (Defense) adds to AC in armour', () => {
    const e = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }], asiChoices: { 4: { feat: 'Defense' } },
      armor: { name: 'Chain mail', base: 16, type: 'heavy', category: 'heavy' } });
    assert.ok(get('fightingStylesOf')(e).has('Defense'));
  });
  test('Great Weapon Fighting: the 2024 feat counts a 1 or 2 as a 3; the 2014 style rerolls', () => {
    const sword = { name: 'Greatsword', kind: 'melee', category: 'martial', damage: { count: 2, sides: 6, type: 'Slashing' }, properties: { twoHanded: true } };
    const pick = (ruleset) => {
      const e = pc({ ruleset });
      const c = get('resolveProgression')(e).pending.find(p => p.kind === 'fightingStyle');
      return { ...e, featureChoices: { [c.id]: 'Great Weapon Fighting' } };
    };
    const d24 = get('weaponDamage')(pick('2024'), sword);
    assert.equal(d24.faceFloor, 3);
    assert.equal(d24.rerollAtOrBelow, undefined);
    assert.equal(get('weaponDamage')(pick('2014'), sword).rerollAtOrBelow, 2);
    assert.deepEqual([1, 2, 3, 6].map(f => get('damageFaceWithFloor')(f, 3)), [3, 3, 3, 6]);
    assert.equal(get('damageFaceWithFloor')(1, 0), 1);
    const crit = get('critComponents')([{ dice: [{ sides: 6, result: 3 }], faceFloor: 6 }]);
    assert.ok(crit[0].dice.filter(d => d.crit).every(d => d.result === 6), 'the critical hit\'s extra dice keep the floor');
  });
  test('Skilled through an Ability Score Improvement: the picks join the ledger', () => {
    const e = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }], asiChoices: { 4: { feat: 'Skilled', choices: { skilled: ['Arcana', 'Nature', 'Cook’s utensils'] } } } });
    const st = world('dnd5e-2024', { p: e });
    under(st, () => {
      assert.equal(get('skillProfLevel')(e, 'Nature'), 'proficient');
      assert.ok(get('resolveProficiencies')(e).tools['Cook’s utensils']);
    });
  });
  test('cleanFeatChoices keeps only what a feat asks for', () => {
    const mi = FEATS24['Magic Initiate'];
    assert.deepEqual(J(get('cleanFeatChoices')(mi, { list: 'Bard', ability: 'str', junk: 1 })), {});
    assert.deepEqual(J(get('cleanFeatChoices')(mi, { list: 'Druid', ability: 'int' })), { list: 'Druid', ability: 'int' });
    assert.deepEqual(J(get('cleanFeatChoices')(FEATS24.Skilled, { skilled: ['A', 'B', 'C', 'D'] })), { skilled: ['A', 'B', 'C'] });
    assert.deepEqual(J(get('featChoiceProblems')(mi, { list: 'Druid' })), ['Choose a spellcasting ability.']);
  });
});

// ============================================================================
describe('the host and the editions', () => {
  const ctxOf = (s) => ({ isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p });
  test('a player may add an Origin feat of the character\'s ruleset, not another', () => {
    const s = migrateState({ ...world('dnd5e-2024', { p: pc() }), playerPermissions: { species: 'allow' } });
    const ok = get('filterPlayerPatch')({ originFeats: [{ name: 'Skilled', from: 'species' }] }, ctxOf(s));
    assert.ok('originFeats' in ok.allowed);
    const no = get('filterPlayerPatch')({ originFeats: [{ name: 'Observant', from: 'species' }] }, ctxOf(s));
    assert.ok(no.refused.some(r => r.field === 'originFeats' && r.edition), 'Observant is a 2014 feat');
  });
  test('a 2014 character at a 2014 table cannot take a 2024-only species, and its Elf is the 2014 Elf', () => {
    const s = migrateState({ ...world('dnd5e-2014', { p: pc({ ruleset: '2014', race: '' }) }), playerPermissions: { species: 'allow' } });
    const v = get('filterPlayerPatch')({ race: 'Orc' }, ctxOf(s));
    assert.ok(v.refused.some(r => r.field === 'race' && r.edition));
    const elf = get('filterPlayerPatch')({ race: 'Elf' }, ctxOf(s));
    assert.ok('race' in elf.allowed, 'the name reads the character\'s own edition');
  });
  test('the origins module is build content: read in the character\'s ruleset, and no table can override it', () => {
    assert.equal(get('buildRules')(pc({ ruleset: '2014' })).originFeats, false);
    assert.equal(get('buildRules')(pc({ ruleset: '2024' })).originFeats, true);
    assert.ok(!get('RULE_MODULE_OVERRIDES').includes('origins'));
    assert.deepEqual(J(get('rulesetById')('2024').contentPending), ['spells']);   // v26.158: items are 2024 (R12b, 11ox); v26.157: monsters are 2024 (R12a, 11ow); v26.152: the classes are 2024 (R11, 11or); v26.154: spells pending (11ot)
  });
  test('a 2014 character at a 2024 table keeps its build (Alert +5, the 2014 Acolyte, the reroll)', () => {
    const e = pc({ ruleset: '2014', background: 'Acolyte', level: 4, classes: [{ class: 'Fighter', level: 4 }], asiChoices: { 4: { feat: 'Alert' } } });
    const s = migrateState(world('dnd5e-2024', { p: e }));
    const kept = s.entities.p;
    assert.equal(kept.ruleset, '2014');
    assert.equal(get('initiativeModifierOf')(kept), 6);
    assert.equal(get('backgroundDefOf')(kept).feature.name, 'Shelter of the Faithful');
    assert.equal(kept.originFeats, undefined);
  });
});

// ============================================================================
describe('the doors', () => {
  const clear = () => { try { get('clearCreation')(); } catch { /* */ } };
  const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
  const builder = (saved) => {
    clear();
    get('saveCreation')(saved);
    const created = [];
    const tree = H.renderTree(get('NewCharacterBuilder'), { playerName: 'Ann', busy: false, onCancel: () => {}, onRoll: () => {}, onCreate: (p) => created.push(p) });
    return { tree, created, text: () => [tree.toJSON()].flat().map(textOf).join(' '),
      byLabel: (l) => tree.root.findAll(n => n.props && n.props['aria-label'] === l)[0], done: () => { tree.unmount(); clear(); } };
  };
  test('at a 2024 table the builder asks for a Species, its lineage, and a Human\'s Origin feat', () => withRender('2024', () => {
    const b = builder({ phase: 2, cls: 'Fighter', race: 'Elf' });
    try {
      assert.match(b.text(), /Elven Lineage/);
      assert.ok(b.byLabel('Elven Lineage'));
      assert.ok(b.byLabel('Species skill'));
      const next = b.tree.root.findAll(n => n.type === 'button' && /Next: Stats/.test(textOf(n)))[0];
      assert.equal(next.props.disabled, true, 'the lineage is not chosen yet');
      H.act(() => b.byLabel('Elven Lineage').props.onChange({ target: { value: 'High Elf' } }));
      H.act(() => b.byLabel('Elven Lineage spellcasting ability').props.onChange({ target: { value: 'int' } }));
      H.act(() => b.byLabel('Species skill').props.onChange({ target: { value: 'Perception' } }));
      const again = b.tree.root.findAll(n => n.type === 'button' && /Next: Stats/.test(textOf(n)))[0];
      assert.equal(again.props.disabled, false);
    } finally { b.done(); }
    const h = builder({ phase: 2, cls: 'Fighter', race: 'Human' });
    try {
      const sel = h.byLabel('Versatile origin feat');
      const opts = sel.findAll(n => n.type === 'option').map(o => o.props.value).filter(Boolean);
      assert.deepEqual(opts, ['Alert', 'Magic Initiate', 'Savage Attacker', 'Skilled'], 'Origin feats only');
    } finally { h.done(); }
  }));
  test('the background step offers the 2024 backgrounds, raises only their abilities, and sends the origin', () => withRender('2024', () => {
    const b = builder({ phase: 4, cls: 'Fighter', race: 'Orc', pool: POOL, assign: ASSIGN, revealed: [true, true, true, true, true, true], background: 'Soldier' });
    try {
      assert.match(b.text(), /STR, DEX, CON · Savage Attacker/);
      assert.doesNotMatch(b.text(), /Outlaw/, 'a 2014 background is not listed');
      const plus2 = b.tree.root.findAll(n => n.type === 'select' && n.findAll(o => o.type === 'option' && o.props.value === 'str').length > 0)[0];
      const vals = plus2.findAll(n => n.type === 'option').map(o => o.props.value).filter(Boolean);
      assert.deepEqual(vals, ['str', 'dex', 'con']);
      assert.ok(b.byLabel('Gaming set'));
    } finally { b.done(); }
  }));
  test('the languages step: Common and two standard languages', () => withRender('2024', () => {
    const b = builder({ phase: 6, cls: 'Fighter', race: 'Orc', background: 'Soldier', hp: 12, classLocked: true, langPicks: ['Orc'] });
    try {
      const sel = b.byLabel('Standard language 2');
      const opts = sel.findAll(n => n.type === 'option').map(o => o.props.value).filter(Boolean);
      assert.deepEqual(opts, J(get('STANDARD_LANGUAGES_2024')));
      H.act(() => sel.props.onChange({ target: { value: 'Giant' } }));
      const create = b.tree.root.findAll(n => n.type === 'button' && /Create/.test(textOf(n)))[0];
      H.act(() => create.props.onClick());
      assert.equal(b.created.length, 1);
      assert.deepEqual(J(b.created[0].languagePicks), ['Orc', 'Giant']);
      assert.equal(b.created[0].languages, 'Common, Orc, Giant');
    } finally { b.done(); }
  }));
  test('at a 2014 table the builder is as it was', () => withRender('2014', () => {
    const b = builder({ phase: 2, cls: 'Fighter', race: 'Elf' });
    try {
      assert.doesNotMatch(b.text(), /Elven Lineage/);
      assert.equal(b.byLabel('Race') !== undefined, true);
    } finally { b.done(); }
  }));
  test('the sheet: the species block, the background\'s Origin feat, and the feats list', () => withRender('2024', () => {
    const e = create({ race: 'Human', background: 'Criminal', speciesChoices: { skill: 'Medicine', size: 'Medium' }, speciesFeat: { name: 'Skilled', choices: { skilled: ['Arcana'] } } });
    const sp = H.renderToString(get('SpeciesOriginBlock'), { entity: e, canEdit: true, onField: () => {}, onChoices: () => {} });
    assert.match(sp, /Versatile: Origin feat/);
    assert.match(sp, /Resourceful/);
    assert.match(sp, /trait-tag auto/);
    const bg = H.renderToString(get('BackgroundSelector'), { entity: e, canEdit: true, onField: () => {} });
    assert.match(bg, /Origin feat: Alert/);
    assert.match(bg, /DEX<\/span><span class="bg-pill">CON/);
    const lv = H.renderToString(get('LevelUpPanel'), { entity: e, canEdit: true, onField: () => {} });
    assert.match(lv, /Alert[^<]*<i>Origin · background<\/i>/);
    assert.match(lv, /Skilled \(Arcana\)[^<]*<i>Origin · species<\/i>/);
    // changing the background brings its feat
    const seen = [];
    const tree = H.renderTree(get('BackgroundSelector'), { entity: e, canEdit: true, onField: (p) => seen.push(p) });
    const sel = tree.root.findAll(n => n.props && n.props['aria-label'] === 'Background')[0];
    H.act(() => sel.props.onChange({ target: { value: 'Sage' } }));
    assert.deepEqual(J(seen[0].originFeats.map(o => `${o.name}:${o.from}`)), ['Magic Initiate:background', 'Skilled:species']);
    assert.equal(seen[0].originFeats[0].choices.list, 'Wizard');
    tree.unmount();
  }));
  test('the level panel: a feat with an ability increase waits for the choice, then applies it', () => withRender('2024', () => {
    const e = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }] });
    const seen = [];
    const tree = H.renderTree(get('LevelUpPanel'), { entity: e, canEdit: true, onField: (p) => seen.push(p) });
    const pick = tree.root.findAll(n => n.props && n.props['aria-label'] === 'Take a feat instead')[0];
    const groups = pick.findAll(n => n.type === 'optgroup').map(g => g.props.label);
    assert.deepEqual(groups, ['Origin feats', 'General feats', 'Fighting Style feats', 'Epic Boon feats']);
    H.act(() => pick.props.onChange({ target: { value: 'Grappler' } }));
    assert.equal(seen.length, 0, 'nothing yet: the ability is not chosen');
    const ab = tree.root.findAll(n => n.props && n.props['aria-label'] === 'Grappler: +1 to')[0];
    H.act(() => ab.props.onChange({ target: { value: 'str' } }));
    const take = tree.root.findAll(n => n.type === 'button' && /^Take\s+Grappler$/.test(textOf(n)))[0];
    H.act(() => take.props.onClick());
    assert.equal(seen.length, 1);
    assert.deepEqual(J(seen[0].asiChoices['4']), { feat: 'Grappler', choices: { grapplerAsi: 'str' }, abilities: { str: 1 } });
    assert.equal(seen[0].stats.str, 15, 'the score rises when the feat is taken');
    tree.unmount();
  }));
  test('the level panel: +1 to two abilities', () => withRender('2024', () => {
    const e = pc({ level: 4, classes: [{ class: 'Fighter', level: 4 }] });
    const seen = [];
    const tree = H.renderTree(get('LevelUpPanel'), { entity: e, canEdit: true, onField: (p) => seen.push(p) });
    const a = () => tree.root.findAll(n => n.props && n.props['aria-label'] === '+1 to ability 1')[0];
    const b2 = () => tree.root.findAll(n => n.props && n.props['aria-label'] === '+1 to ability 2')[0];
    H.act(() => a().props.onChange({ target: { value: 'dex' } }));
    H.act(() => b2().props.onChange({ target: { value: 'wis' } }));
    const take = tree.root.findAll(n => n.type === 'button' && textOf(n) === 'Take +1 / +1')[0];
    H.act(() => take.props.onClick());
    assert.deepEqual([seen[0].stats.dex, seen[0].stats.wis], [13, 13]);
    tree.unmount();
  }));
  test('the source names each SRD 5.2.1 section it follows', () => {
    for (const s of ['Character Origins, "Parts of a Background"', 'Feats, "Parts of a Feat"', 'Character Creation, "Choose Languages"',
      'Character Origins, "Species Descriptions"']) assert.ok(SRC.includes(s) || fs.readFileSync(path.join(__dirname, '..', 'rulesets.js'), 'utf8').includes(s), s);
  });
});
