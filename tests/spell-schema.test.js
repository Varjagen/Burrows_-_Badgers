'use strict';
// Normalized spell schema (v8.72): validation, legacy migration that preserves
// user edits, the corrected component-hand rules, structured costly materials,
// Artificer ritual casting, and completeness of the standard library.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { validateSpellSchema, validateSpellLibrary, migrateSpell, spellLibraryIndex,
  normalizedSpellDefaults, somaticCheck, verbalCheck, materialCheck,
  hasRitualCasting, ritualCheck, spellComponents, STANDARD_SPELLS,
  CUSTOM_RESOLUTION_KEYS, SPELL_SCHEMA_VERSION } = A;

const complete = (over = {}) => ({
  id: 'sp1', name: 'Test Spell', schemaVersion: SPELL_SCHEMA_VERSION, rulesVersion: '2014',
  level: 1, school: 'Evocation', classes: ['Wizard'], subclasses: [],
  castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' }, reactionTrigger: '',
  range: 60, targetType: 'creature', targets: 1,
  requiresSight: true, requiresLineOfEffect: true,
  components: { verbal: true, somatic: true, material: false, materialDesc: '', materialItem: null, goldCost: 0, consumed: false },
  ritual: false, concentration: false, area: { shape: 'none', size: 0 }, ...over,
});
const caster = (over = {}) => ({ id: 'c', name: 'Mage', class: 'Wizard', level: 5, conditions: [], stats: { int: 16 }, items: [], weapons: [], handsTotal: 2, spellbook: [], ...over });

// ---------- schema validation ----------------------------------------------
test('a complete spell record validates', () => {
  const r = validateSpellSchema(complete());
  assert.equal(r.ok, true, r.errors.join('; '));
});

test('missing important metadata is an ERROR, never a permissive default', () => {
  const r = validateSpellSchema({ id: 'x', name: 'Mystery', level: 1 });
  assert.equal(r.ok, false);
  const joined = r.errors.join(' | ');
  for (const field of ['school', 'classes', 'castingTime', 'range', 'targetType', 'requiresSight', 'ritual']) {
    assert.match(joined, new RegExp(field), `missing ${field} must be reported`);
  }
});

test('unknown (null) is distinguished from an intentional false/none', () => {
  // null components are rejected as unknown...
  const unknown = validateSpellSchema(complete({ components: { verbal: null, somatic: null, material: null } }));
  assert.equal(unknown.ok, false);
  assert.match(unknown.errors.join(' '), /verbal must be true\/false/);
  // ...while explicit false is accepted
  assert.equal(validateSpellSchema(complete({ components: { verbal: false, somatic: false, material: false } })).ok, true);
  // null classes rejected; [] (intentionally none) accepted
  assert.equal(validateSpellSchema(complete({ classes: null })).ok, false);
  assert.equal(validateSpellSchema(complete({ classes: [] })).ok, true);
  // the defaults record leaves unknowns as null so they can be spotted
  const d = normalizedSpellDefaults();
  assert.equal(d.classes, null);
  assert.equal(d.components.verbal, null);
});

test('a reaction spell must declare its trigger, and costly materials need structured data', () => {
  const noTrigger = validateSpellSchema(complete({ castingTime: { type: 'reaction' }, reactionTrigger: '' }));
  assert.match(noTrigger.errors.join(' '), /reactionTrigger/);
  const costlyNoItem = validateSpellSchema(complete({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a diamond', goldCost: 300, consumed: true, materialItem: null } }));
  assert.match(costlyNoItem.errors.join(' '), /materialItem/);
  const costlyOk = validateSpellSchema(complete({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a diamond', goldCost: 300, consumed: true, materialItem: { key: 'diamond', value: 300, qty: 1 } } }));
  assert.equal(costlyOk.ok, true, costlyOk.errors.join('; '));
});

test('a customResolution key must be documented', () => {
  assert.equal(validateSpellSchema(complete({ customResolution: 'magic-missile' })).ok, true);
  const bogus = validateSpellSchema(complete({ customResolution: 'not-a-real-key' }));
  assert.equal(bogus.ok, false);
  assert.match(bogus.errors.join(' '), /unknown customResolution/);
});

// ---------- migration -------------------------------------------------------
test('legacy spells migrate without losing user-edited data', () => {
  const legacy = {
    id: 'user1', name: 'Fireball', level: 3,
    dmg: { on: true, parts: [{ count: 12, sides: 6, flat: 0, type: 'Fire' }] }, // user buffed it
    description: 'my homebrew notes', color: '#ff0000', prepared: true,
  };
  const idx = spellLibraryIndex(STANDARD_SPELLS);
  const m = migrateSpell(legacy, idx);
  assert.equal(m.schemaVersion, SPELL_SCHEMA_VERSION);
  assert.equal(m.id, 'user1', 'id preserved');
  assert.equal(m.dmg.parts[0].count, 12, 'user-edited damage preserved');
  assert.equal(m.description, 'my homebrew notes', 'user notes preserved');
  assert.equal(m.color, '#ff0000', 'user colour preserved');
  assert.equal(m.prepared, true);
  // and unknown metadata is filled from the library entry of the same name
  assert.equal(m.school, 'Evocation');
  assert.ok(m.classes.includes('Wizard'));
  assert.equal(m.components.verbal, true);
  assert.equal(m.ritual, false);
});

test('migration never overwrites metadata the user already set', () => {
  const legacy = { id: 'u2', name: 'Fireball', level: 3, school: 'Necromancy', classes: ['Bard'], components: { verbal: false } };
  const m = migrateSpell(legacy, spellLibraryIndex(STANDARD_SPELLS));
  assert.equal(m.school, 'Necromancy', 'user school kept over the library');
  assert.deepEqual([...m.classes], ['Bard'], 'user class list kept');
  assert.equal(m.components.verbal, false, 'user component kept');
  // an unspecified component still gets filled from the library
  assert.equal(m.components.somatic, true);
});

test('an unrecognised legacy spell still migrates to a valid, explicit record', () => {
  const m = migrateSpell({ id: 'hb', name: 'Homebrew Zap', level: 2 }, spellLibraryIndex(STANDARD_SPELLS));
  assert.equal(m.schemaVersion, SPELL_SCHEMA_VERSION);
  assert.deepEqual([...m.classes], [], 'explicitly none, not null');
  assert.equal(m.ritual, false);
  assert.equal(typeof m.requiresSight, 'boolean');
  assert.equal(m.castingTime.type, 'action');
});

test('migrating an already-normalized spell is a no-op', () => {
  // v26.107: "normalized" is now a v3 record; a v2 record is converted once
  const already = migrateSpell(complete(), {});
  assert.equal(migrateSpell(already, {}), already);
});

// ---------- corrected component rules ---------------------------------------
test('a focus hand satisfies a somatic component ONLY when the spell also has a material component', () => {
  const handsFull = caster({ freeHands: 0, hasSpellFocus: true });
  // somatic + material -> the focus hand does both
  const both = complete({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a bit of fur', materialItem: null, goldCost: 0, consumed: false } });
  assert.equal(somaticCheck(handsFull, both).ok, true);
  // somatic ONLY -> a genuinely free hand is required
  const somaticOnly = complete({ components: { verbal: true, somatic: true, material: false, materialDesc: '', materialItem: null, goldCost: 0, consumed: false } });
  const r = somaticCheck(handsFull, somaticOnly);
  assert.equal(r.ok, false, 'a focus does not cover a somatic-only spell');
  assert.match(r.explanation, /genuinely free hand/);
  // with a free hand it is fine
  assert.equal(somaticCheck(caster(), somaticOnly).ok, true);
  // and a feature (War Caster) permits it regardless
  assert.equal(somaticCheck(caster({ freeHands: 0, warCaster: true }), somaticOnly).ok, true);
});

test('unknown component metadata is treated restrictively', () => {
  const c = spellComponents({ components: {} });
  assert.equal(c.verbal, null, 'unknown stays null, not coerced to false');
  assert.equal(c.unknown, true);
  // a silenced caster cannot cast a spell whose verbal component is unknown
  assert.equal(verbalCheck(caster({ conditions: ['Silenced'] }), { components: {} }).ok, false);
  // but an explicit false is respected
  assert.equal(verbalCheck(caster({ conditions: ['Silenced'] }), { components: { verbal: false } }).ok, true);
});

test('costly materials match structured item data, not name substrings', () => {
  const spell = complete({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a diamond', goldCost: 300, consumed: true, materialItem: { key: 'diamond', value: 300, qty: 1 } } });
  // a convincingly-named item does NOT satisfy it
  const fake = caster({ items: [{ id: 'x', name: 'Diamond (300gp)', qty: 1 }] });
  assert.equal(materialCheck(fake, spell).ok, false, 'name substrings are not enough');
  // the structured item does
  const real = caster({ items: [{ id: 'd', name: 'Diamond', materialKey: 'diamond', value: 300, qty: 1 }] });
  const ok = materialCheck(real, spell);
  assert.equal(ok.ok, true);
  assert.equal(ok.consumesItem, 'd');
  // insufficient value or quantity is refused
  assert.equal(materialCheck(caster({ items: [{ id: 'd', name: 'Diamond', materialKey: 'diamond', value: 50, qty: 1 }] }), spell).ok, false, 'too cheap');
  const twoNeeded = complete({ components: { ...spell.components, materialItem: { key: 'diamond', value: 300, qty: 2 } } });
  assert.equal(materialCheck(real, twoNeeded).ok, false, 'not enough of them');
  // a spell that fails to specify its material item is refused, not waved through
  const unspecified = complete({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a gem', goldCost: 100, consumed: true, materialItem: null } });
  assert.equal(materialCheck(real, unspecified).reason, 'material-unspecified');
});

// ---------- ritual ----------------------------------------------------------
test('Artificers have Ritual Casting', () => {
  assert.equal(hasRitualCasting(caster({ class: 'Artificer' })), true);
  for (const cls of ['Bard', 'Cleric', 'Druid', 'Wizard']) {
    assert.equal(hasRitualCasting(caster({ class: cls })), true, `${cls} rituals`);
  }
  assert.equal(hasRitualCasting(caster({ class: 'Sorcerer' })), false);
  // an Artificer may ritual-cast a ritual-tagged spell
  const rit = complete({ ritual: true });
  assert.equal(ritualCheck(caster({ class: 'Artificer' }), rit, { asRitual: true }).ok, true);
  assert.equal(ritualCheck(caster({ class: 'Sorcerer' }), rit, { asRitual: true }).reason, 'no-ritual-feature');
});

// ---------- library completeness --------------------------------------------
test('every standard-library spell satisfies the schema', () => {
  const res = validateSpellLibrary(STANDARD_SPELLS);
  const bad = res.problems.filter(p => !p.ok);
  assert.equal(bad.length, 0, bad.map(p => `${p.name}: ${p.errors.join('; ')}`).join(' | '));
  assert.ok(STANDARD_SPELLS.length >= 45, 'the library is populated');
});

test('every standard spell declares its non-effect metadata explicitly', () => {
  for (const s of STANDARD_SPELLS) {
    assert.ok(Array.isArray(s.classes), `${s.name}: classes must be an array`);
    assert.ok(s.classes.length > 0, `${s.name}: needs at least one class list entry`);
    assert.equal(typeof s.requiresSight, 'boolean', `${s.name}: requiresSight`);
    assert.equal(typeof s.ritual, 'boolean', `${s.name}: ritual`);
    assert.equal(typeof s.concentration, 'boolean', `${s.name}: concentration`);
    assert.ok(s.castingTime && s.castingTime.type, `${s.name}: castingTime`);
    for (const k of ['verbal', 'somatic', 'material']) {
      assert.equal(typeof s.components[k], 'boolean', `${s.name}: components.${k} must be explicit`);
    }
  }
});

test('spells needing bespoke resolution are marked with a documented key', () => {
  const marked = STANDARD_SPELLS.filter(s => s.customResolution);
  assert.ok(marked.length >= 10, 'the known special cases are marked');
  for (const s of marked) {
    assert.ok(Object.prototype.hasOwnProperty.call(CUSTOM_RESOLUTION_KEYS, s.customResolution),
      `${s.name} uses an undocumented key '${s.customResolution}'`);
    assert.ok(CUSTOM_RESOLUTION_KEYS[s.customResolution].length > 10, 'the key is documented');
  }
  // the ones we know need prompts 25-29
  const names = marked.map(s => s.name);
  // v26.107: Witch Bolt is not SRD 5.1 and left the built-ins (CONTRACT 11my)
  for (const n of ['Magic Missile', 'Scorching Ray', 'Eldritch Blast', 'Chain Lightning']) {
    assert.ok(names.includes(n), `${n} should be marked for custom resolution`);
  }
});
