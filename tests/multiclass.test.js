'use strict';
// ============================================================================
// MULTICLASSING (2014)
// ----------------------------------------------------------------------------
// Asserted through the shared calculators (totalCharacterLevel,
// proficiencyBonusOf, attacksPerAction, spellSlotsMaxFor, preparedLimitOf,
// resolveMulticlassProgression) rather than by reading the tables back.
//
// The representative combinations required: martial/martial, full/full caster,
// half-caster, Pact Magic, and third-caster.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  MULTICLASS_PREREQS, MULTICLASS_PROFICIENCIES, CLASS_SPELL_ABILITY,
  classEntriesOf, isMulticlassed, classLevelIn, primaryClassOf,
  meetsPrereq, canMulticlassInto, multiclassOptionsFor,
  resolveMulticlassProgression, hitDicePoolsForClasses,
  spellcastingAbilityForClass, preparedLimitForClass, preparationByClass,
  addClassLevel, migrateMulticlass, serializeClasses,
  totalCharacterLevel, proficiencyBonusOf, attacksPerAction, spellSlotsMaxFor,
  preparedLimitOf, casterClassesOf, hitDieForClass, cantripDiceMultiplier,
  featureUsesLeft, skillProfLevel, migrateState,
} = loadApp();

const sameList = (a, b, m) => assert.equal([...(a || [])].join('|'), [...(b || [])].join('|'), m);
const P = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
  stats: { str: 14, dex: 16, con: 14, int: 14, wis: 14, cha: 14 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
// build a multiclass character directly
const MC = (list, over = {}) => P({
  classes: list.map(([c, l, s]) => ({ class: c, level: l, subclass: s || null })),
  class: list[0][0], subclass: list[0][2] || null,
  level: list.reduce((n, [, l]) => n + l, 0),
  ...over,
});
const slots = (e) => spellSlotsMaxFor(e);

// ============================================================================
describe('Independent class levels and total character level', () => {
  test('a single-class character normalises to one entry', () => {
    const e = P({ class: 'Fighter', level: 5 });
    const entries = classEntriesOf(e);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].class, 'Fighter');
    assert.equal(entries[0].level, 5);
    assert.equal(isMulticlassed(e), false);
  });
  test('classes keep independent levels', () => {
    const e = MC([['Fighter', 3], ['Rogue', 2]]);
    assert.equal(classLevelIn(e, 'Fighter'), 3);
    assert.equal(classLevelIn(e, 'Rogue'), 2);
    assert.equal(classLevelIn(e, 'Wizard'), 0);
    assert.equal(isMulticlassed(e), true);
  });
  test('total character level is the sum', () => {
    assert.equal(totalCharacterLevel(MC([['Fighter', 3], ['Rogue', 2], ['Wizard', 1]])), 6);
  });
  test('the first-taken class is primary', () => {
    assert.equal(primaryClassOf(MC([['Rogue', 2], ['Fighter', 3]])).class, 'Rogue');
  });
  test('the proficiency bonus uses TOTAL level, not a class level', () => {
    // the legacy `level` field is deliberately left at the PRIMARY class level
    // here, so a fallback to it would give the wrong answer
    const mc = P({ classes: [{ class: 'Fighter', level: 3 }, { class: 'Rogue', level: 3 }], class: 'Fighter', level: 3 });
    assert.equal(totalCharacterLevel(mc), 6);
    assert.equal(proficiencyBonusOf(mc), 3, 'a 6th-level character, not a 3rd');
    assert.equal(proficiencyBonusOf(P({ class: 'Fighter', level: 3 })), 2);
  });
  test('it crosses a tier correctly', () => {
    const mc = P({ classes: [{ class: 'Fighter', level: 4 }, { class: 'Rogue', level: 5 }], class: 'Fighter', level: 4 });
    assert.equal(proficiencyBonusOf(mc), 4, 'level 9');
  });
  test('cantrip scaling uses total level', () => {
    const mc = MC([['Wizard', 3], ['Sorcerer', 2]]);
    assert.equal(resolveMulticlassProgression(mc).grants.cantripLevel, 5);
    assert.equal(cantripDiceMultiplier(totalCharacterLevel(mc)), 2, '2 dice at 5th');
  });
  test('total level clamps at 20', () => {
    assert.equal(totalCharacterLevel(MC([['Fighter', 20], ['Rogue', 5]])), 20);
  });
});

// ============================================================================
describe('Multiclass prerequisites', () => {
  test('every class in the table has a requirement', () => {
    for (const [c, r] of Object.entries(MULTICLASS_PREREQS)) {
      assert.ok(r.any || Object.keys(r).length > 0, c);
    }
  });
  test('a single ability requirement is checked', () => {
    assert.equal(meetsPrereq(P({ stats: { int: 13 } }), 'Wizard').ok, true);
    assert.equal(meetsPrereq(P({ stats: { int: 12 } }), 'Wizard').ok, false);
  });
  test('Fighter accepts either Strength or Dexterity', () => {
    assert.equal(meetsPrereq(P({ stats: { str: 13, dex: 8 } }), 'Fighter').ok, true);
    assert.equal(meetsPrereq(P({ stats: { str: 8, dex: 13 } }), 'Fighter').ok, true);
    assert.equal(meetsPrereq(P({ stats: { str: 12, dex: 12 } }), 'Fighter').ok, false);
  });
  test('Monk needs BOTH Dexterity and Wisdom', () => {
    assert.equal(meetsPrereq(P({ stats: { dex: 13, wis: 13 } }), 'Monk').ok, true);
    assert.equal(meetsPrereq(P({ stats: { dex: 13, wis: 12 } }), 'Monk').ok, false);
  });
  test('you must also still qualify for the class you are leaving', () => {
    // a Wizard with INT 13 but STR 8 cannot add Barbarian
    const wiz = P({ class: 'Wizard', level: 3, stats: { int: 16, str: 8, dex: 12, con: 12, wis: 10, cha: 10 } });
    const r = canMulticlassInto(wiz, 'Barbarian');
    assert.equal(r.ok, false);
    assert.match(r.reason, /Barbarian requires STR 13/);
  });
  test('and the reverse: qualifying for the new one is not enough', () => {
    // Barbarian 3 with STR 16 but INT 10 cannot add Wizard
    const barb = MC([['Barbarian', 3]], { stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 } });
    assert.equal(canMulticlassInto(barb, 'Wizard').ok, false);
  });
  test('a legal multiclass is allowed', () => {
    const r = canMulticlassInto(MC([['Fighter', 3]]), 'Rogue');
    assert.equal(r.ok, true);
    assert.ok(r.grants);
  });
  test('a class already held is refused', () => {
    const r = canMulticlassInto(MC([['Fighter', 3]]), 'Fighter');
    assert.equal(r.ok, false);
    assert.equal(r.alreadyHas, true);
  });
  test('character level 20 cannot multiclass further', () => {
    assert.equal(canMulticlassInto(MC([['Fighter', 20]]), 'Rogue').ok, false);
  });
  test('the option list reports each class and why', () => {
    const opts = multiclassOptionsFor(MC([['Fighter', 3]], { stats: { str: 16, dex: 10, con: 12, int: 10, wis: 10, cha: 10 } }));
    assert.equal(opts.find(o => o.class === 'Barbarian').ok, true);
    assert.equal(opts.find(o => o.class === 'Wizard').ok, false);
    assert.match(opts.find(o => o.class === 'Wizard').reason, /INT 13/);
  });
});

// ============================================================================
describe('Proficiencies when adding a class', () => {
  test('a new class grants only its reduced multiclass set', () => {
    const g = MULTICLASS_PROFICIENCIES.Fighter;
    sameList(g.armor, ['light', 'medium', 'shield'], 'no heavy armour on multiclass');
    sameList(g.weapons, ['simple', 'martial']);
  });
  test('Wizard grants no armour or weapons', () => {
    sameList(MULTICLASS_PROFICIENCIES.Wizard.armor, []);
    sameList(MULTICLASS_PROFICIENCIES.Wizard.weapons, []);
  });
  test('adding a class applies them', () => {
    const wiz = MC([['Wizard', 3]], { armorProfs: { light: false, medium: false, heavy: false, shield: false } });
    const { entity } = addClassLevel(wiz, 'Fighter');
    assert.equal(entity.armorProfs.light, true);
    assert.equal(entity.armorProfs.medium, true);
    assert.equal(entity.armorProfs.heavy, false, 'heavy is NOT granted on multiclass');
    assert.equal(entity.weaponProfs.martial, true);
  });
  test('existing proficiencies are not removed', () => {
    const pal = MC([['Paladin', 3]], { armorProfs: { light: true, medium: true, heavy: true, shield: true } });
    const { entity } = addClassLevel(pal, 'Wizard');
    assert.equal(entity.armorProfs.heavy, true);
  });
  test('an illegal multiclass is refused unless forced', () => {
    const barb = MC([['Barbarian', 3]], { stats: { str: 16, dex: 10, con: 12, int: 10, wis: 10, cha: 10 } });
    assert.equal(addClassLevel(barb, 'Wizard').ok, false);
    assert.equal(addClassLevel(barb, 'Wizard', { force: true }).ok, true);
  });
  test('levelling an existing class needs no prerequisite check', () => {
    const barb = MC([['Barbarian', 3]], { stats: { str: 16, dex: 10, con: 12, int: 10, wis: 10, cha: 10 } });
    const { entity, ok } = addClassLevel(barb, 'Barbarian');
    assert.equal(ok, true);
    assert.equal(classLevelIn(entity, 'Barbarian'), 4);
  });
});

// ============================================================================
describe('Hit Dice pools by class', () => {
  test('one pool per die size, summed across classes', () => {
    const pools = hitDicePoolsForClasses(MC([['Fighter', 5], ['Rogue', 3]]));
    assert.equal(pools.find(p => p.sides === 10).max, 5);
    assert.equal(pools.find(p => p.sides === 8).max, 3);
  });
  test('classes sharing a die size merge into one pool', () => {
    // Rogue and Warlock both use d8
    const pools = hitDicePoolsForClasses(MC([['Rogue', 3], ['Warlock', 2]]));
    assert.equal(hitDieForClass('Rogue'), hitDieForClass('Warlock'), 'same die');
    assert.equal(pools.length, 1);
    assert.equal(pools[0].max, 5);
  });
  test('spent dice are preserved when a pool grows', () => {
    const e = MC([['Fighter', 5]], { hitDicePools: [{ sides: 10, max: 5, used: 3 }] });
    const grown = hitDicePoolsForClasses({ ...e, classes: [{ class: 'Fighter', level: 8 }] });
    assert.equal(grown[0].max, 8);
    assert.equal(grown[0].used, 3);
  });
  test('spent dice are clamped when a pool shrinks', () => {
    const e = MC([['Fighter', 5]], { hitDicePools: [{ sides: 10, max: 8, used: 7 }] });
    assert.equal(hitDicePoolsForClasses(e)[0].used, 5);
  });
  test('pools are ordered largest die first', () => {
    const pools = hitDicePoolsForClasses(MC([['Wizard', 2], ['Barbarian', 3]]));
    assert.equal(pools[0].sides > pools[1].sides, true);
  });
});

// ============================================================================
describe('Martial / martial: Fighter + Barbarian', () => {
  const f5b5 = () => MC([['Fighter', 5], ['Barbarian', 5]]);

  test('Extra Attack does NOT stack across classes', () => {
    assert.equal(attacksPerAction(f5b5()), 2, 'two attacks, not three');
  });
  test('each class still contributes its own features', () => {
    const p = resolveMulticlassProgression(f5b5());
    assert.equal(p.featureIds.has('fighter:action-surge'), true);
    assert.equal(p.featureIds.has('barbarian:rage'), true);
  });
  test('resources from both classes exist', () => {
    const e = addClassLevel(MC([['Fighter', 5]]), 'Barbarian').entity;
    assert.ok(featureUsesLeft(e, 'actionSurge') > 0);
    assert.ok(featureUsesLeft(e, 'rage') > 0);
  });
  test('Extra Attack from one class alone still applies', () => {
    assert.equal(attacksPerAction(MC([['Fighter', 5], ['Wizard', 3]])), 2);
  });
  test('neither class at 5 means one attack', () => {
    assert.equal(attacksPerAction(MC([['Fighter', 4], ['Barbarian', 4]])), 1);
  });
  test('Fighter 11 still gives three even alongside Barbarian 5', () => {
    assert.equal(attacksPerAction(MC([['Fighter', 11], ['Barbarian', 5]])), 3);
  });
});

// ============================================================================
describe('Full caster + full caster: Wizard + Cleric', () => {
  test('caster levels combine and read the full-caster table', () => {
    const s = slots(MC([['Wizard', 5], ['Cleric', 5]]));
    // combined caster level 10
    assert.equal(s[1], 4); assert.equal(s[2], 3); assert.equal(s[3], 3);
    assert.equal(s[4], 3); assert.equal(s[5], 2);
    assert.equal(s[6] ?? 0, 0);
  });
  test('a single full caster of the same total is identical', () => {
    assert.deepEqual({ ...slots(MC([['Wizard', 10]])) }, { ...slots(MC([['Wizard', 5], ['Cleric', 5]])) });
  });
  test('each class keeps its own spellcasting ability', () => {
    const e = MC([['Wizard', 5], ['Cleric', 5]]);
    assert.equal(spellcastingAbilityForClass(e, 'Wizard'), 'int');
    assert.equal(spellcastingAbilityForClass(e, 'Cleric'), 'wis');
  });
  test('an explicit per-class override wins', () => {
    const e = MC([['Wizard', 5]], { spellcastingAbilities: { Wizard: 'cha' } });
    assert.equal(spellcastingAbilityForClass(e, 'Wizard'), 'cha');
  });
  test('preparation is computed per class on its own level', () => {
    const e = MC([['Wizard', 5], ['Cleric', 5]]);   // INT 14 (+2), WIS 14 (+2)
    assert.equal(preparedLimitForClass(e, 'Wizard'), 7);
    assert.equal(preparedLimitForClass(e, 'Cleric'), 7);
    assert.equal(preparedLimitOf(e), 14, 'the sum');
  });
  test('the per-class breakdown is reported', () => {
    const per = preparationByClass(MC([['Wizard', 5], ['Cleric', 3]]));
    assert.equal(per.length, 2);
    assert.equal(per.find(p => p.class === 'Cleric').level, 3);
  });
  test('a known-caster class contributes no preparation', () => {
    const per = preparationByClass(MC([['Sorcerer', 5], ['Wizard', 3]]));
    assert.equal(per.length, 1);
    assert.equal(per[0].class, 'Wizard');
  });
});

// ============================================================================
describe('Half caster: Paladin + Fighter', () => {
  test('a half caster contributes half its level, rounded down', () => {
    // Paladin 6 -> 3 caster levels
    const s = slots(MC([['Paladin', 6], ['Fighter', 2]]));
    assert.equal(s[1], 4); assert.equal(s[2], 2);
    assert.equal(s[3] ?? 0, 0);
  });
  test('Paladin 1 gives no slots', () => {
    const s = slots(MC([['Paladin', 1], ['Fighter', 5]]));
    assert.equal(Object.keys(s).length, 0);
  });
  test('a half caster alone uses its own table, not the multiclass one', () => {
    const s = slots(MC([['Paladin', 5]]));
    assert.equal(s[1], 4);
    assert.equal(s[2], 2);
  });
  test('half plus full combine correctly', () => {
    // Paladin 4 (2) + Cleric 4 (4) = caster level 6
    const s = slots(MC([['Paladin', 4], ['Cleric', 4]]));
    assert.equal(s[3], 3);
    assert.equal(s[4] ?? 0, 0);
  });
});

// ============================================================================
describe('Pact Magic stays separate: Warlock + Paladin', () => {
  test('Warlock levels do NOT feed the standard slot table', () => {
    const withLock = slots(MC([['Paladin', 6], ['Warlock', 2]]));
    const without = slots(MC([['Paladin', 6]]));
    assert.deepEqual({ ...withLock }, { ...without }, 'the warlock adds nothing to standard slots');
  });
  test('a pure Warlock has no standard slots at all', () => {
    assert.equal(Object.keys(slots(MC([['Warlock', 5]]))).length, 0);
  });
  test('pact slots live in their own field', () => {
    const e = MC([['Warlock', 5]], { pactSlots: { level: 3, max: 2, used: 0 } });
    assert.equal(e.pactSlots.max, 2);
    assert.equal(Object.keys(slots(e)).length, 0, 'still no standard slots');
  });
  test('a warlock is recognised as a caster class', () => {
    const cs = casterClassesOf(MC([['Paladin', 6], ['Warlock', 2]]));
    assert.equal(cs.length, 2);
  });
  test('Warlock + Wizard: only the wizard contributes standard slots', () => {
    assert.deepEqual({ ...slots(MC([['Warlock', 5], ['Wizard', 5]])) }, { ...slots(MC([['Wizard', 5]])) });
  });
});

// ============================================================================
describe('Third caster: Eldritch Knight + Rogue', () => {
  test('a third caster contributes a third of its level, rounded down', () => {
    // Fighter (EK) 6 -> 2 caster levels; needs a second caster to combine
    // Fighter (EK) 6 -> floor(6/3) = 2, plus Wizard 1 = caster level 3
    const s = slots(MC([['Fighter', 6, 'Eldritch Knight'], ['Wizard', 1]]));
    assert.equal(s[1], 4);
    assert.equal(s[2], 2);
    assert.equal(s[3] ?? 0, 0);
    // and dropping the subclass drops the contribution to caster level 1
    const noSub = slots(MC([['Fighter', 6, 'Champion'], ['Wizard', 1]]));
    assert.equal(noSub[1], 2);
  });
  test('a Fighter with no spellcasting subclass contributes nothing', () => {
    assert.deepEqual({ ...slots(MC([['Fighter', 6, 'Champion'], ['Wizard', 3]])) }, { ...slots(MC([['Wizard', 3]])) });
  });
  test('an Eldritch Knight uses Intelligence', () => {
    const e = MC([['Fighter', 6, 'Eldritch Knight']]);
    assert.equal(spellcastingAbilityForClass(e, 'Fighter'), 'int');
  });
  test('third + third combine', () => {
    // Fighter(EK) 3 -> 1, Rogue(AT) 3 -> 1 = caster level 2
    const s = slots(MC([['Fighter', 3, 'Eldritch Knight'], ['Rogue', 3, 'Arcane Trickster']]));
    assert.equal(s[1], 3);
  });
  test('subclass features come from the right class level', () => {
    const p = resolveMulticlassProgression(MC([['Fighter', 7, 'Eldritch Knight'], ['Rogue', 3, 'Arcane Trickster']]));
    assert.equal(p.featureIds.has('ek:war-magic'), true, 'Fighter 7');
    assert.equal(p.featureIds.has('at:spellcasting'), true, 'Rogue 3');
  });
});

// ============================================================================
describe('Features and ASIs follow CLASS level', () => {
  test('an ASI is owed per class at that class’s levels', () => {
    // Fighter 4 gives one, Rogue 4 gives one
    const p = resolveMulticlassProgression(MC([['Fighter', 4], ['Rogue', 4]]));
    assert.equal(p.asiCount, 2);
  });
  test('a character of total level 8 split 4/4 gets two, not the single-class one', () => {
    // a Fighter 8 gets THREE (4, 6, 8); splitting 4/4 gets two (one from each)
    assert.equal(resolveMulticlassProgression(MC([['Fighter', 8]])).asiCount, 3);
    assert.equal(resolveMulticlassProgression(MC([['Fighter', 4], ['Rogue', 4]])).asiCount, 2);
  });
  test('splitting below the first ASI level gives none', () => {
    assert.equal(resolveMulticlassProgression(MC([['Fighter', 3], ['Rogue', 3]])).asiCount, 0);
  });
  test('features are tagged with the class that granted them', () => {
    const p = resolveMulticlassProgression(MC([['Fighter', 2], ['Rogue', 2]]));
    assert.equal(p.features.find(f => f.id === 'fighter:action-surge').class, 'Fighter');
    assert.equal(p.features.find(f => f.id === 'rogue:cunning-action').class, 'Rogue');
  });
  test('pending choices name their class', () => {
    const p = resolveMulticlassProgression(MC([['Rogue', 1], ['Fighter', 1]]));
    const exp = p.pending.find(x => x.id === 'expertise1');
    assert.equal(exp.class, 'Rogue');
  });
  test('resources scale on their own class level', () => {
    const e = MC([['Monk', 5], ['Fighter', 5]]);
    const ki = resolveMulticlassProgression(e).resources.find(r => r.id === 'ki');
    assert.equal(ki.max, 5, 'Monk 5, not character level 10');
  });
});

// ============================================================================
describe('Migration leaves single-class characters unchanged', () => {
  const single = () => P({ class: 'Fighter', level: 5, subclass: 'Champion',
    hitDicePools: [{ sides: 10, max: 5, used: 2 }], extraAttacks: 1 });

  test('the classes array is derived from what is already there', () => {
    const m = migrateMulticlass(single());
    assert.equal(m.classes.length, 1);
    assert.equal(m.classes[0].class, 'Fighter');
    assert.equal(m.classes[0].level, 5);
    assert.equal(m.classes[0].subclass, 'Champion');
  });
  test('no statistic changes', () => {
    const before = single(), after = migrateMulticlass(before);
    assert.equal(totalCharacterLevel(after), totalCharacterLevel(before));
    assert.equal(proficiencyBonusOf(after), proficiencyBonusOf(before));
    assert.equal(attacksPerAction(after), attacksPerAction(before));
    assert.deepEqual({ ...slots(after) }, { ...slots(before) });
  });
  test('spent hit dice are untouched', () => {
    assert.equal(migrateMulticlass(single()).hitDicePools[0].used, 2);
  });
  test('it is idempotent', () => {
    const once = migrateMulticlass(single());
    assert.equal(migrateMulticlass(once), once);
  });
  test('a character already multiclassed is left alone', () => {
    const mc = MC([['Fighter', 3], ['Rogue', 2]]);
    assert.equal(migrateMulticlass(mc), mc);
  });
  test('a monster is left alone', () => {
    const m = { id: 'm', type: 'Monster', class: 'Fighter', level: 5 };
    assert.equal(migrateMulticlass(m), m);
  });
  test('migrateState runs it for every entity', () => {
    const out = migrateState({ entities: { p: { id: 'p', type: 'PC', class: 'Wizard', level: 7, conditions: [], hp: { current: 5, max: 5 } } } });
    assert.equal(out.entities.p.classes[0].class, 'Wizard');
    assert.equal(out.entities.p.classes[0].level, 7);
  });
  test('a caster’s slots are identical before and after', () => {
    const before = P({ class: 'Wizard', level: 7 });
    assert.deepEqual({ ...slots(migrateMulticlass(before)) }, { ...slots(before) });
  });
});

// ============================================================================
describe('Serialization', () => {
  test('class state round-trips', () => {
    const e = MC([['Fighter', 5, 'Champion'], ['Rogue', 3, 'Thief']]);
    const sel = serializeClasses(e);
    assert.equal(sel.classes.length, 2);
    assert.equal(sel.level, 8);
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify(sel))), JSON.stringify(sel));
  });
  test('it survives a JSON round trip with levels intact', () => {
    const e = MC([['Paladin', 6], ['Warlock', 2]]);
    const sel = JSON.parse(JSON.stringify(serializeClasses(e)));
    const restored = P({ ...sel });
    assert.equal(classLevelIn(restored, 'Paladin'), 6);
    assert.equal(classLevelIn(restored, 'Warlock'), 2);
    assert.deepEqual({ ...slots(restored) }, { ...slots(e) });
  });
  test('it does not mutate the source', () => {
    const e = MC([['Fighter', 5]]);
    const snap = JSON.stringify(e);
    serializeClasses(e);
    assert.equal(JSON.stringify(e), snap);
  });
  test('legacy fields track the primary class', () => {
    const { entity } = addClassLevel(MC([['Rogue', 3]]), 'Fighter');
    assert.equal(entity.class, 'Rogue', 'the primary class');
    assert.equal(entity.level, 4, 'total character level');
  });
});

// ============================================================================
// v9.00: the multiclass UI is a rendering of these helpers, and the eight
// remaining classes now have progression tables.
describe('Every class has a progression table', () => {
  const { CLASS_PROGRESSION, PROGRESSION_CLASSES: PCS, CLASS_INFO } = loadApp();

  test('all twelve classes are covered', () => {
    for (const c of Object.keys(CLASS_INFO || {})) {
      assert.ok(CLASS_PROGRESSION[c], `${c} has a progression table`);
    }
    assert.ok(PCS.length >= 12);
  });
  test('each declares a subclass level and ASI levels', () => {
    for (const c of PCS) {
      const t = CLASS_PROGRESSION[c];
      assert.equal(typeof t.subclassLevel, 'number', `${c} subclass level`);
      assert.ok(t.subclassLevel >= 1 && t.subclassLevel <= 3, `${c} subclass level in range`);
      assert.ok((t.asiLevels || []).length >= 5, `${c} ASI levels`);
    }
  });
  test('each has at least two subclasses', () => {
    for (const c of PCS) {
      assert.ok(Object.keys(CLASS_PROGRESSION[c].subclasses || {}).length >= 2, c);
    }
  });
  test('feature ids remain unique across every class', () => {
    const seen = new Set();
    for (const c of PCS) {
      const walk = (t) => { for (const fs of Object.values(t.levels || {})) for (const f of fs) {
        assert.equal(seen.has(f.id), false, `duplicate ${f.id}`); seen.add(f.id);
      } };
      walk(CLASS_PROGRESSION[c]);
      for (const s of Object.values(CLASS_PROGRESSION[c].subclasses || {})) walk(s);
    }
  });
  test('a Wizard/Cleric now has a feature list', () => {
    const p = resolveMulticlassProgression(MC([['Wizard', 5], ['Cleric', 5]]));
    assert.ok(p.features.length > 0);
    assert.equal(p.featureIds.has('wizard:arcane-recovery'), true);
    assert.equal(p.featureIds.has('cleric:channel-divinity'), true);
  });
  test('their resources come from the right class level', () => {
    const e = MC([['Sorcerer', 7], ['Wizard', 3]]);
    const sp = resolveMulticlassProgression(e).resources.find(r => r.id === 'sorceryPoints');
    assert.equal(sp.max, 7, 'sorcerer level, not character level');
  });
  test('Bard grants Jack of All Trades at 2', () => {
    const p = resolveMulticlassProgression(MC([['Bard', 2]]));
    assert.equal(p.grants.halfProficiency, 'jackOfAllTrades');
  });
  test('Paladin and Ranger Extra Attack does not stack with Fighter’s', () => {
    assert.equal(attacksPerAction(MC([['Paladin', 5], ['Ranger', 5]])), 2);
    assert.equal(attacksPerAction(MC([['Fighter', 5], ['Paladin', 5]])), 2);
  });
  test('a College of Valor bard gets Extra Attack at 6', () => {
    assert.equal(attacksPerAction(MC([['Bard', 6, 'College of Valor']])), 2);
    assert.equal(attacksPerAction(MC([['Bard', 6, 'College of Lore']])), 1);
  });
  test('subclass levels differ by class and are prompted at the right time', () => {
    const cleric = resolveMulticlassProgression(MC([['Cleric', 1]]));
    assert.equal(cleric.pending.some(p => p.kind === 'subclass'), true, 'Cleric chooses at 1');
    const wiz1 = resolveMulticlassProgression(MC([['Wizard', 1]]));
    assert.equal(wiz1.pending.some(p => p.kind === 'subclass'), false, 'Wizard waits until 2');
    const wiz2 = resolveMulticlassProgression(MC([['Wizard', 2]]));
    assert.equal(wiz2.pending.some(p => p.kind === 'subclass'), true);
  });
  test('a pending subclass names the class that owes it', () => {
    const p = resolveMulticlassProgression(MC([['Wizard', 3], ['Cleric', 1]]));
    const subs = p.pending.filter(x => x.kind === 'subclass');
    assert.equal(subs.length, 2);
    sameList(subs.map(s => s.class).sort(), ['Cleric', 'Wizard']);
  });
  test('Druidic and Thieves’ Cant are both granted when multiclassed', () => {
    const { entity } = addClassLevel(MC([['Rogue', 1]]), 'Druid', { force: true });
    const langs = resolveMulticlassProgression(entity).grants.languages || [];
    assert.equal(langs.includes('Druidic'), true);
    assert.equal(langs.includes('Thieves\u2019 Cant'), true);
  });
});

describe('The multiclass panel’s helpers', () => {
  test('options exclude classes already held and explain refusals', () => {
    const e = MC([['Fighter', 3]], { stats: { str: 16, dex: 10, con: 12, int: 10, wis: 10, cha: 10 } });
    const opts = multiclassOptionsFor(e);
    assert.equal(opts.find(o => o.class === 'Fighter').alreadyHas, true);
    assert.equal(opts.find(o => o.class === 'Barbarian').ok, true);
    assert.match(opts.find(o => o.class === 'Bard').reason, /CHA 13/);
  });
  test('levelling one class leaves the others alone', () => {
    const { entity } = addClassLevel(MC([['Fighter', 3], ['Rogue', 2]]), 'Rogue');
    assert.equal(classLevelIn(entity, 'Fighter'), 3);
    assert.equal(classLevelIn(entity, 'Rogue'), 3);
    assert.equal(totalCharacterLevel(entity), 6);
  });
  test('adding a class appends it at level 1', () => {
    const { entity } = addClassLevel(MC([['Fighter', 3]]), 'Rogue');
    assert.equal(classLevelIn(entity, 'Rogue'), 1);
    assert.equal(primaryClassOf(entity).class, 'Fighter', 'primary is unchanged');
  });
  test('a subclass can be set per class', () => {
    const e = MC([['Fighter', 3], ['Cleric', 1]]);
    const updated = { ...e, classes: classEntriesOf(e).map(({ primary, ...c }) =>
      (c.class === 'Cleric' ? { ...c, subclass: 'Life Domain' } : c)) };
    const p = resolveMulticlassProgression(updated);
    assert.equal(p.featureIds.has('life:disciple-of-life'), true);
    assert.equal(p.pending.some(x => x.kind === 'subclass' && x.class === 'Cleric'), false);
    assert.equal(p.pending.some(x => x.kind === 'subclass' && x.class === 'Fighter'), true);
  });
});
