'use strict';
// Structured spellcasting requirements: verbal / somatic / material components,
// focus + component-pouch substitution, costly and consumed materials, ritual
// casting, prepared and known limits, and class/subclass spell-list eligibility,
// each with a clear failure message and a GM override.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { spellComponents, verbalCheck, somaticCheck, materialCheck, ritualCheck,
  preparedLimitOf, preparationCheck, knownCheck, spellListEligible,
  spellRequirementsCheck, reducer } = A;

const caster = (over = {}) => ({ id: 'c', name: 'Mage', class: 'Wizard', level: 5, conditions: [], stats: { int: 16 }, items: [], weapons: [], handsTotal: 2, spellbook: [], ...over });
const spell = (over = {}) => ({ id: 's1', name: 'Spell', level: 1, prepared: true, components: {}, ...over });

test('components normalize into the structured fields', () => {
  const c = spellComponents(spell({ components: { verbal: true, somatic: true, material: true, materialDesc: 'a pearl', goldCost: 100, consumed: true } }));
  assert.equal(c.verbal, true);
  assert.equal(c.somatic, true);
  assert.equal(c.material, true);
  assert.equal(c.materialDesc, 'a pearl');
  assert.equal(c.goldCost, 100);
  assert.equal(c.consumed, true);
});

test('a verbal component requires the caster to be able to speak', () => {
  assert.equal(verbalCheck(caster(), spell({ components: { verbal: true } })).ok, true);
  const silenced = verbalCheck(caster({ conditions: ['Silenced'] }), spell({ components: { verbal: true } }));
  assert.equal(silenced.ok, false);
  assert.equal(silenced.reason, 'verbal');
  assert.match(silenced.explanation, /cannot speak/);
  // an INTENTIONAL absence (explicit false) is unaffected...
  assert.equal(verbalCheck(caster({ conditions: ['Silenced'] }), spell({ components: { verbal: false } })).ok, true);
  // ...but UNKNOWN metadata is treated restrictively, never as "no component"
  assert.equal(verbalCheck(caster({ conditions: ['Silenced'] }), spell({ components: {} })).ok, false,
    'missing metadata must not silently make the spell castable');
});

test('a somatic component needs a free hand, and a spellcasting focus serves', () => {
  const som = spell({ components: { somatic: true } });
  assert.equal(somaticCheck(caster(), som).ok, true, 'a free hand works');
  const handsFull = somaticCheck(caster({ freeHands: 0 }), som);
  assert.equal(handsFull.ok, false);
  assert.equal(handsFull.reason, 'somatic');
  assert.match(handsFull.explanation, /no free hand/);
  const withFocus = somaticCheck(caster({ freeHands: 0, hasSpellFocus: true }), som);
  assert.equal(withFocus.ok, true, 'the focus hand performs the somatic component');
});

test('a component pouch or focus substitutes for materials without a gold cost', () => {
  const mat = spell({ components: { material: true } });
  const none = materialCheck(caster(), mat);
  assert.equal(none.ok, false);
  assert.equal(none.reason, 'material');
  assert.match(none.explanation, /component pouch or spellcasting focus/);
  assert.equal(materialCheck(caster({ hasComponentPouch: true }), mat).ok, true);
  assert.equal(materialCheck(caster({ hasSpellFocus: true }), mat).ok, true);
  // recognised from inventory too
  assert.equal(materialCheck(caster({ items: [{ id: 'i', name: 'Component Pouch', qty: 1 }] }), mat).ok, true);
});

test('costly materials must be carried specifically - a pouch does not cover them', () => {
  const costly = spell({ name: 'Revivify', components: { material: true, materialDesc: 'diamonds', goldCost: 300, consumed: true, materialItem: { key: 'diamond', value: 300, qty: 1 } } });
  const withPouch = materialCheck(caster({ hasComponentPouch: true }), costly);
  assert.equal(withPouch.ok, false);
  assert.equal(withPouch.reason, 'material-cost');
  assert.match(withPouch.explanation, /300 gp/);
  // matched on STRUCTURED item data (key + value + qty), not a name substring
  const decoy = materialCheck(caster({ items: [{ id: 'x', name: 'Diamonds (300gp)', qty: 1 }] }), costly);
  assert.equal(decoy.ok, false, 'a name that merely looks right does not satisfy a costly component');
  const carrying = materialCheck(caster({ items: [{ id: 'i1', name: 'Diamond', materialKey: 'diamond', value: 300, qty: 1 }] }), costly);
  assert.equal(carrying.ok, true);
  assert.equal(carrying.consumesItem, 'i1', 'a consumed material is flagged for removal');
});

test('a costly material that is not consumed is kept', () => {
  const reusable = spell({ components: { material: true, materialDesc: 'pearl', goldCost: 100, consumed: false, materialItem: { key: 'pearl', value: 100, qty: 1 } } });
  const r = materialCheck(caster({ items: [{ id: 'i2', name: 'Pearl', materialKey: 'pearl', value: 100, qty: 1 }] }), reusable);
  assert.equal(r.ok, true);
  assert.equal(r.consumesItem, null, 'not consumed');
});

// v25.3: this drove `SPELL_CONSUME_MATERIAL`, deleted as superseded by
// `commitSpellCast` step 14, which is the same logic line for line and runs at
// the only correct moment - once the cast is committed (CONTRACT 11in).
// Retargeted onto a real cast, so what is asserted is that CASTING consumes the
// material, not that a helper can.
const COSTLY = { name: 'Diamond Ward', level: 1, school: 'abjuration',
  components: { verbal: true, somatic: true, material: true, materialDesc: 'a diamond',
    goldCost: 300, consumed: true, materialItem: { key: 'diamond', value: 300, qty: 1 } },
  range: { type: 'self' }, duration: { type: 'instant' }, concentration: false,
  target: { type: 'self' }, castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' },
  schemaVersion: 2 };
const costlyWorld = (qty) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { c: { id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 9,
    conditions: [], hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 },
    tempHp: 0, stats: { int: 18, dex: 10, con: 12, wis: 10, cha: 10, str: 10 },
    economy: A.baseEconomy(), sizeCategory: 'Medium', spellSlotsUsed: {},
    spellbook: [{ ...COSTLY, id: 'x', prepared: true }],
    items: [{ id: 'i1', name: 'Diamond (300gp)', materialKey: 'diamond', value: 300, qty }] } };
  st.initiative = { active: false };
  return st;
};
const castCostly = (qty) => reducer(costlyWorld(qty),
  { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'x', isDM: true } });

test('consumed materials are removed from inventory by a real cast', () => {
  const s = castCostly(1);
  assert.equal(s.lastCastResult.ok, true, 'the cast itself was refused');
  assert.equal(s.entities.c.items.length, 0, 'the last one is used up');
});

test('and a stack decrements rather than vanishing', () => {
  const s = castCostly(3);
  assert.equal(s.entities.c.items[0].qty, 2);
});

test('a cast with no diamond at all is refused before anything is spent', () => {
  const st = costlyWorld(1);
  st.entities.c = { ...st.entities.c, items: [] };
  const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'x', isDM: true } });
  assert.equal(out.lastCastResult.ok, false, 'it cast without the material');
  assert.deepEqual(JSON.parse(JSON.stringify(out.entities.c.spellSlotsUsed)), {},
    'the slot was spent on a refused cast');
});

test('ritual casting needs the ritual tag and the Ritual Casting feature', () => {
  assert.equal(ritualCheck(caster(), spell({ ritual: true }), { asRitual: true }).ok, true, 'Wizard has ritual casting');
  const notTagged = ritualCheck(caster(), spell({ ritual: false }), { asRitual: true });
  assert.equal(notTagged.reason, 'not-ritual');
  const noFeature = ritualCheck(caster({ class: 'Sorcerer' }), spell({ ritual: true }), { asRitual: true });
  assert.equal(noFeature.reason, 'no-ritual-feature');
  // a feature can grant it explicitly (e.g. Book of Ancient Secrets)
  assert.equal(ritualCheck(caster({ class: 'Warlock', ritualCasting: true }), spell({ ritual: true }), { asRitual: true }).ok, true);
  // casting normally (not as a ritual) is unaffected
  assert.equal(ritualCheck(caster({ class: 'Sorcerer' }), spell({ ritual: true }), {}).ok, true);
});

test('prepared-spell limits are derived per class and enforced', () => {
  assert.equal(preparedLimitOf(caster()), 8, 'Wizard 5 with INT 16 = 5 + 3');
  assert.equal(preparedLimitOf(caster({ class: 'Paladin', level: 6, stats: { cha: 16 } })), 6, 'Paladin uses half level');
  assert.equal(preparedLimitOf(caster({ class: 'Sorcerer' })), null, 'known casters do not prepare');
  const notPrepared = preparationCheck(caster(), spell({ prepared: false }));
  assert.equal(notPrepared.reason, 'not-prepared');
  assert.equal(preparationCheck(caster(), spell({ level: 0, prepared: false })).ok, true, 'cantrips are never prepared');
  const over = preparationCheck(caster({ preparedLimit: 1, spellbook: [spell({ id: 'a' }), spell({ id: 'b' })] }), spell());
  assert.equal(over.reason, 'prepared-limit');
  assert.match(over.explanation, /2 of 1/);
});

test('known-spell limits are enforced when configured', () => {
  const over = knownCheck(caster({ knownLimit: 1, spellbook: [spell({ id: 'a' }), spell({ id: 'b' })] }));
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'known-limit');
  assert.equal(knownCheck(caster({ knownLimit: 5, spellbook: [spell({ id: 'a' })] })).ok, true);
  assert.equal(knownCheck(caster()).ok, true, 'no limit configured -> unrestricted');
});

test('class and subclass spell-list eligibility', () => {
  assert.equal(spellListEligible(caster(), spell({ classes: ['Wizard', 'Sorcerer'] })).ok, true);
  const wrong = spellListEligible(caster({ class: 'Cleric' }), spell({ classes: ['Wizard'] }));
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, 'class-list');
  assert.match(wrong.explanation, /not on/);
  // a subclass can add the spell
  assert.equal(spellListEligible(caster({ class: 'Fighter', subclass: 'Eldritch Knight' }), spell({ classes: ['Wizard'], subclasses: ['Eldritch Knight'] })).ok, true);
  // an unrestricted spell is always eligible
  assert.equal(spellListEligible(caster({ class: 'Cleric' }), spell()).ok, true);
});

test('the aggregate check reports every failure, and the GM override clears them', () => {
  const bad = spellRequirementsCheck(
    caster({ conditions: ['Silenced'], freeHands: 0, class: 'Cleric' }),
    spell({ components: { verbal: true, somatic: true, material: true }, classes: ['Wizard'] }));
  assert.equal(bad.ok, false);
  assert.equal(bad.failures.length, 4);
  assert.equal(bad.failures.map(f => f.reason).sort().join(','), 'class-list,material,somatic,verbal');
  for (const f of bad.failures) assert.ok(f.explanation.length > 0, 'every failure explains itself');
  const forced = spellRequirementsCheck(
    caster({ conditions: ['Silenced'], freeHands: 0, class: 'Cleric' }),
    spell({ components: { verbal: true, somatic: true, material: true }, classes: ['Wizard'] }), { override: true });
  assert.equal(forced.ok, true);
  assert.equal(forced.failures.length, 0);
});
