'use strict';
// ============================================================================
// BACKGROUNDS & STRUCTURED PROFICIENCIES (2014)
// ----------------------------------------------------------------------------
// Asserted through the shared calculators - resolveProficiencies,
// skillProfLevel, skillCheckMod, abilityCheckMod, passiveCheckOf - rather than
// by reading BACKGROUND_DEFS back, so a grant that is described but not wired
// up fails here.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  BACKGROUND_DEFS, BACKGROUND_NAMES, BACKGROUNDS, HALF_PROFICIENCY_FEATURES,
  backgroundDefOf, resolveProficiencies, proficientSkills, toolProficiencies,
  knownLanguages, backgroundEquipment, backgroundFeatures, proficiencyConflicts,
  replacementOptionsFor, halfProficiencyFeatureOf, halfProficiencyApplies,
  serializeProficiencySelection, applyProficiencySelection,
  skillProfLevel, skillCheckMod, abilityCheckMod, passiveCheckOf, passivePerception,
  proficiencyBonusOf, SKILL_NAMES, resolveCheckWithConditions,
} = loadApp();

const PC = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 10, dex: 16, con: 12, int: 10, wis: 14, cha: 12 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 },
  skillProfs: {}, toolProfs: [], items: [], languages: '',
  ...over,
});
const names = (o) => Object.keys(o).sort();
// Arrays built inside the vm sandbox are cross-realm, so `deepEqual` against a
// host-realm literal fails on the constructor even when the contents match.
// Compare contents. (See tests/README.md.)
const isEmpty = (arr, msg) => assert.equal((arr || []).length, 0, msg);
const sameList = (a, b, msg) => assert.equal([...(a || [])].join('|'), [...(b || [])].join('|'), msg);

// ============================================================================
describe('Standard backgrounds', () => {
  test('every named background grants exactly two skills', () => {
    for (const n of BACKGROUND_NAMES) {
      assert.equal((BACKGROUND_DEFS[n].skills || []).length, 2, n);
    }
  });
  test('every named background has a feature and starting equipment', () => {
    for (const n of BACKGROUND_NAMES) {
      assert.ok(BACKGROUND_DEFS[n].feature?.name, `${n} has a feature`);
      assert.ok((BACKGROUND_DEFS[n].equipment || []).length > 0, `${n} has equipment`);
    }
  });
  test('every skill a background grants is a real skill', () => {
    for (const n of BACKGROUND_NAMES) {
      for (const s of BACKGROUND_DEFS[n].skills) assert.ok(SKILL_NAMES.includes(s), `${n}: ${s}`);
    }
  });
  test('Acolyte grants Insight and Religion', () => {
    const e = PC({ background: 'Acolyte' });
    sameList(names(resolveProficiencies(e).skills), ['Insight', 'Religion']);
    assert.equal(skillProfLevel(e, 'Insight'), 'proficient');
    assert.equal(skillProfLevel(e, 'Religion'), 'proficient');
  });
  test('the skill proficiency reaches the check modifier', () => {
    const plain = PC();
    const acolyte = PC({ background: 'Acolyte' });
    assert.equal(skillCheckMod(acolyte, 'Insight') - skillCheckMod(plain, 'Insight'), proficiencyBonusOf(acolyte));
  });
  test('tool proficiencies are granted', () => {
    sameList(toolProficiencies(PC({ background: 'Urchin' })).sort(), ['Disguise kit', 'Thieves\u2019 tools']);
  });
  test('background equipment is listed with its provenance', () => {
    const eq = backgroundEquipment(PC({ background: 'Acolyte' }));
    assert.equal(eq.length, 6);
    assert.equal(eq[0].from, 'Acolyte');
    assert.ok(eq.some(x => /Holy symbol/.test(x.item)));
  });
  test('the background feature is exposed', () => {
    const f = backgroundFeatures(PC({ background: 'Sailor' }));
    assert.equal(f.length, 1);
    assert.equal(f[0].name, 'Ship\u2019s Passage');
    assert.equal(f[0].source, 'background');
  });
  test('free language slots are tracked and consumed by choices', () => {
    assert.equal(resolveProficiencies(PC({ background: 'Sage' })).languageSlotsOwed, 2);
    const chosen = PC({ background: 'Sage', backgroundLanguageChoices: ['Elvish', 'Draconic'] });
    assert.equal(resolveProficiencies(chosen).languageSlotsOwed, 0);
    sameList(knownLanguages(chosen).sort(), ['Draconic', 'Elvish']);
  });
  test('a background with no languages owes none', () => {
    assert.equal(resolveProficiencies(PC({ background: 'Soldier' })).languageSlotsOwed, 0);
  });
  test('this setting’s own backgrounds also grant proficiencies', () => {
    for (const bg of BACKGROUNDS) {
      assert.ok(BACKGROUND_DEFS[bg.name], `${bg.name} has structured grants`);
    }
    sameList(names(resolveProficiencies(PC({ background: 'Forager' })).skills), ['Animal Handling', 'Nature']);
  });
  test('an unrecognised background with no custom data grants nothing', () => {
    const e = PC({ background: 'Nonsense' });
    assert.equal(backgroundDefOf(e), null);
    sameList(names(resolveProficiencies(e).skills), []);
  });
});

// ============================================================================
describe('Custom backgrounds', () => {
  const custom = (over = {}) => PC({
    background: 'Custom',
    customBackground: {
      name: 'Marsh Runner', skills: ['Survival', 'Stealth'], tools: ['Vehicles (water)'],
      languages: 1, feature: { name: 'Reed Paths', desc: 'You know the safe ways through the marsh.' },
      equipment: ['Punt pole', 'Oilskin cloak'],
    },
    ...over,
  });

  test('a custom background grants its skills, tools and feature', () => {
    const e = custom();
    sameList(names(resolveProficiencies(e).skills), ['Stealth', 'Survival']);
    sameList(toolProficiencies(e), ['Vehicles (water)']);
    assert.equal(backgroundFeatures(e)[0].name, 'Reed Paths');
    assert.equal(backgroundEquipment(e).length, 2);
  });
  test('it is marked as custom and keeps its own name', () => {
    const def = backgroundDefOf(custom());
    assert.equal(def.custom, true);
    assert.equal(def.name, 'Marsh Runner');
  });
  test('it is capped at two skills', () => {
    const e = custom({ customBackground: { name: 'Greedy', skills: ['Arcana', 'History', 'Nature', 'Religion'] } });
    assert.equal(backgroundDefOf(e).skills.length, 2);
    sameList(names(resolveProficiencies(e).skills), ['Arcana', 'History']);
  });
  test('an empty custom background is harmless', () => {
    const e = PC({ background: 'Custom', customBackground: { name: 'Blank' } });
    isEmpty(names(resolveProficiencies(e).skills));
    isEmpty(backgroundEquipment(e));
  });
  test('custom skills feed the check modifier like any other', () => {
    const e = custom();
    assert.equal(skillCheckMod(e, 'Survival') - skillCheckMod(PC(), 'Survival'), proficiencyBonusOf(e));
  });
  test('a custom background named after a standard one uses the standard data', () => {
    const e = PC({ background: 'Sage', customBackground: { name: 'Sage', skills: ['Athletics'] } });
    assert.equal(backgroundDefOf(e).custom, false);
    sameList(names(resolveProficiencies(e).skills), ['Arcana', 'History']);
  });
});

// ============================================================================
describe('Grant sources and provenance', () => {
  const layered = () => PC({
    race: 'Elf', raceProfs: { skills: ['Perception'], languages: ['Common', 'Elvish'] },
    class: 'Rogue', classSkills: ['Stealth', 'Acrobatics'], classTools: ['Thieves\u2019 tools'],
    background: 'Urchin',
  });

  test('race, class and background all contribute', () => {
    const r = resolveProficiencies(layered());
    assert.equal(r.skills.Perception.sources[0].source, 'race');
    assert.equal(r.skills.Stealth.sources[0].source, 'class');
    assert.equal(r.skills['Sleight of Hand'].sources[0].source, 'background');
  });
  test('the granting entity is named', () => {
    const r = resolveProficiencies(layered());
    assert.equal(r.skills.Perception.sources[0].name, 'Elf');
    assert.equal(r.skills.Stealth.sources[0].name, 'Rogue');
    assert.equal(r.skills['Sleight of Hand'].sources[0].name, 'Urchin');
  });
  test('racial languages are known', () => {
    sameList(knownLanguages(layered()).sort(), ['Common', 'Elvish']);
  });
  test('languages typed on the sheet are merged in', () => {
    const e = PC({ languages: 'Common, Thieves\u2019 Cant' });
    sameList(knownLanguages(e).sort(), ['Common', 'Thieves\u2019 Cant']);
  });
  test('a manual skillProfs entry always wins', () => {
    const e = PC({ background: 'Sage', skillProfs: { Athletics: 'proficient' } });
    assert.equal(skillProfLevel(e, 'Athletics'), 'proficient');
    assert.equal(skillProfLevel(e, 'Arcana'), 'proficient');
  });
  test('a creature with no sources has no proficiencies', () => {
    const r = resolveProficiencies(PC());
    isEmpty(names(r.skills));
    isEmpty(r.conflicts);
  });
});

// ============================================================================
describe('Duplicate selections require replacement', () => {
  const clash = () => PC({ class: 'Rogue', classSkills: ['Stealth', 'Deception'], background: 'Urchin' });
  // Urchin grants Sleight of Hand + Stealth; the Rogue already took Stealth

  test('a duplicate is detected rather than silently swallowed', () => {
    const c = proficiencyConflicts(clash());
    assert.equal(c.length, 1);
    assert.equal(c[0].kind, 'skill');
    assert.equal(c[0].name, 'Stealth');
  });
  test('the conflict names both the existing grant and the duplicate', () => {
    const c = proficiencyConflicts(clash())[0];
    assert.equal(c.existing.source, 'class');
    assert.equal(c.duplicate.source, 'background');
  });
  test('the duplicate does NOT stack into double proficiency', () => {
    const e = clash();
    assert.equal(skillProfLevel(e, 'Stealth'), 'proficient', 'not expertise');
    assert.equal(skillCheckMod(e, 'Stealth') - skillCheckMod(PC(), 'Stealth'), proficiencyBonusOf(e));
  });
  test('replacement options exclude skills already held', () => {
    const opts = replacementOptionsFor(clash());
    assert.equal(opts.includes('Stealth'), false);
    assert.equal(opts.includes('Deception'), false);
    assert.ok(opts.includes('Arcana'));
  });
  test('choosing a replacement moves the grant to the new skill', () => {
    const e = { ...clash(), proficiencyReplacements: { Stealth: 'Investigation' } };
    assert.equal(skillProfLevel(e, 'Investigation'), 'proficient');
    assert.equal(skillProfLevel(e, 'Stealth'), 'proficient', 'the original class grant remains');
    assert.equal(proficiencyConflicts(e).length, 1, 'the conflict is still recorded for the audit trail');
  });
  test('a replacement onto a skill already held is refused', () => {
    const e = { ...clash(), proficiencyReplacements: { Stealth: 'Deception' } };
    assert.equal(resolveProficiencies(e).skills.Deception.sources[0].source, 'class');
  });
  test('duplicate tools are detected too', () => {
    const e = PC({ class: 'Rogue', classTools: ['Thieves\u2019 tools'], background: 'Urchin' });
    assert.equal(proficiencyConflicts(e).some(c => c.kind === 'tool' && c.name === 'Thieves\u2019 tools'), true);
  });
  test('duplicate languages are detected', () => {
    const e = PC({ raceProfs: { languages: ['Elvish'] }, background: 'Sage', backgroundLanguageChoices: ['Elvish'] });
    assert.equal(proficiencyConflicts(e).some(c => c.kind === 'language'), true);
  });
  test('no duplicates means no conflicts', () => {
    const e = PC({ class: 'Rogue', classSkills: ['Acrobatics', 'Investigation'], background: 'Urchin' });
    isEmpty(proficiencyConflicts(e));
  });
});

// ============================================================================
describe('Expertise', () => {
  const rogue = (over = {}) => PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'], ...over });

  test('expertise doubles the proficiency bonus', () => {
    const e = rogue({ expertise: ['Stealth'] });
    assert.equal(skillProfLevel(e, 'Stealth'), 'expertise');
    assert.equal(skillCheckMod(e, 'Stealth') - skillCheckMod(PC(), 'Stealth'), proficiencyBonusOf(e) * 2);
  });
  test('it cannot create a proficiency you do not have', () => {
    const e = rogue({ expertise: ['Arcana'] });
    assert.equal(skillProfLevel(e, 'Arcana'), 'none');
    const err = resolveProficiencies(e).expertiseErrors;
    assert.equal(err.length, 1);
    assert.equal(err[0].name, 'Arcana');
    assert.match(err[0].reason, /not proficient/);
  });
  test('expertise works on a background-granted skill', () => {
    const e = PC({ background: 'Sage', expertise: ['Arcana'] });
    assert.equal(skillProfLevel(e, 'Arcana'), 'expertise');
  });
  test('two expertise selections both apply', () => {
    const e = rogue({ expertise: ['Stealth', 'Perception'] });
    assert.equal(skillProfLevel(e, 'Stealth'), 'expertise');
    assert.equal(skillProfLevel(e, 'Perception'), 'expertise');
  });
  test('tool expertise is tracked separately', () => {
    const e = PC({ background: 'Urchin', toolExpertise: ['Thieves\u2019 tools'] });
    assert.equal(resolveProficiencies(e).tools['Thieves\u2019 tools'].expertise, true);
  });
  test('expertise reaches passive checks', () => {
    const plain = rogue();
    const exp = rogue({ expertise: ['Perception'] });
    assert.equal(passivePerception(exp) - passivePerception(plain), proficiencyBonusOf(exp));
  });
  test('expertise reaches the live check resolver', () => {
    const e = rogue({ expertise: ['Stealth'] });
    const r = resolveCheckWithConditions({ entities: { p: e }, rollModifiers: [] }, 'p', { skill: 'Stealth', dc: 15, d20a: 10 });
    assert.equal(r.total, 10 + skillCheckMod(e, 'Stealth'));
  });
});

// ============================================================================
describe('Half proficiency (Jack of All Trades and friends)', () => {
  const bard = (over = {}) => PC({ class: 'Bard', features: 'Jack of All Trades', background: 'Sage', ...over });

  test('the feature is detected from the features text', () => {
    assert.equal(halfProficiencyFeatureOf(bard()).id, 'jackOfAllTrades');
    assert.equal(halfProficiencyFeatureOf(PC()), null);
  });
  test('it can be declared structurally', () => {
    assert.equal(halfProficiencyFeatureOf(PC({ halfProficiency: 'jackOfAllTrades' })).id, 'jackOfAllTrades');
  });
  test('it can be switched off explicitly', () => {
    assert.equal(halfProficiencyFeatureOf(PC({ features: 'Jack of All Trades', halfProficiency: false })), null);
  });
  test('half the bonus, rounded down, on an untrained skill', () => {
    const e = bard();
    const half = Math.floor(proficiencyBonusOf(e) / 2);
    assert.equal(skillCheckMod(e, 'Stealth') - skillCheckMod(PC(), 'Stealth'), half);
  });
  test('it does NOT apply to a skill that already includes proficiency', () => {
    const e = bard();
    assert.equal(halfProficiencyApplies(e, { skill: 'Arcana' }), null);
    assert.equal(skillCheckMod(e, 'Arcana') - skillCheckMod(PC(), 'Arcana'), proficiencyBonusOf(e));
  });
  test('nor to a skill with expertise', () => {
    const e = bard({ expertise: ['Arcana'] });
    assert.equal(halfProficiencyApplies(e, { skill: 'Arcana' }), null);
  });
  test('it applies to a raw ability check, not only skills', () => {
    const e = bard();
    assert.equal(abilityCheckMod(e, 'str') - abilityCheckMod(PC(), 'str'), Math.floor(proficiencyBonusOf(e) / 2));
  });
  test('it rounds down at every proficiency tier', () => {
    for (const [level, prof] of [[1, 2], [5, 3], [9, 4], [13, 5], [17, 6]]) {
      const e = bard({ level });
      assert.equal(proficiencyBonusOf(e), prof, `level ${level}`);
      assert.equal(skillCheckMod(e, 'Stealth') - skillCheckMod(PC({ level }), 'Stealth'), Math.floor(prof / 2), `level ${level}`);
    }
  });
  test('Remarkable Athlete applies only to STR, DEX and CON checks', () => {
    const champ = PC({ features: 'Remarkable Athlete' });
    assert.equal(halfProficiencyFeatureOf(champ).id, 'remarkableAthlete');
    assert.ok(halfProficiencyApplies(champ, { ability: 'str' }));
    assert.equal(halfProficiencyApplies(champ, { ability: 'int' }), null);
    // Athletics is Strength, Arcana is Intelligence
    assert.ok(halfProficiencyApplies(champ, { skill: 'Athletics' }));
    assert.equal(halfProficiencyApplies(champ, { skill: 'Arcana' }), null);
  });
  test('half proficiency reaches passive checks', () => {
    const e = bard();
    assert.equal(passivePerception(e) - passivePerception(PC()), Math.floor(proficiencyBonusOf(e) / 2));
  });
  test('a manual "half" level is honoured', () => {
    const e = PC({ skillProfs: { Arcana: 'half' } });
    assert.equal(skillProfLevel(e, 'Arcana'), 'half');
    assert.equal(skillCheckMod(e, 'Arcana') - skillCheckMod(PC(), 'Arcana'), Math.floor(proficiencyBonusOf(e) / 2));
  });
});

// ============================================================================
describe('Integration with the d20 resolver and passive checks', () => {
  test('passive check = 10 + the same modifier a rolled check uses', () => {
    const e = PC({ background: 'Sailor' });                        // Perception
    assert.equal(passiveCheckOf(e, 'Perception'), 10 + skillCheckMod(e, 'Perception'));
  });
  test('a background proficiency raises passive Perception', () => {
    assert.equal(passivePerception(PC({ background: 'Sailor' })) - passivePerception(PC()), proficiencyBonusOf(PC()));
  });
  test('the live resolver uses the resolved level', () => {
    const e = PC({ background: 'Acolyte' });
    const r = resolveCheckWithConditions({ entities: { p: e }, rollModifiers: [] }, 'p', { skill: 'Religion', dc: 12, d20a: 9 });
    assert.equal(r.total, 9 + skillCheckMod(e, 'Religion'));
  });
  test('condition penalties still compose with proficiency', () => {
    const e = PC({ background: 'Acolyte', conditions: ['Poisoned'] });
    const r = resolveCheckWithConditions({ entities: { p: e }, rollModifiers: [] }, 'p', { skill: 'Religion', dc: 12, d20a: 18, d20b: 5 });
    assert.equal(r.advMode, 'disadvantage');
    assert.equal(r.total, 5 + skillCheckMod(e, 'Religion'));
  });
});

// ============================================================================
describe('Serialization', () => {
  const full = () => PC({
    background: 'Urchin',
    customBackground: null,
    race: 'Elf', raceProfs: { skills: ['Perception'], languages: ['Elvish'] },
    class: 'Rogue', classSkills: ['Stealth', 'Acrobatics'], classTools: ['Thieves\u2019 tools'],
    backgroundLanguageChoices: [], proficiencyReplacements: { Stealth: 'Investigation' },
    expertise: ['Acrobatics'], toolExpertise: ['Thieves\u2019 tools'],
    skillProfs: { Athletics: 'proficient' }, toolProfs: ['Herbalism kit'],
    languages: 'Common', halfProficiency: false,
  });

  test('a selection round-trips exactly', () => {
    const sel = serializeProficiencySelection(full());
    const restored = applyProficiencySelection(PC(), sel);
    assert.deepEqual(serializeProficiencySelection(restored), sel);
  });
  test('the restored entity resolves to the same proficiencies', () => {
    const before = resolveProficiencies(full());
    const after = resolveProficiencies(applyProficiencySelection(PC(), serializeProficiencySelection(full())));
    sameList(names(after.skills), names(before.skills));
    sameList(names(after.tools), names(before.tools));
    sameList(names(after.languages), names(before.languages));
    assert.equal(after.conflicts.length, before.conflicts.length);
  });
  test('it survives a JSON round trip', () => {
    const sel = JSON.parse(JSON.stringify(serializeProficiencySelection(full())));
    const restored = applyProficiencySelection(PC(), sel);
    assert.equal(skillProfLevel(restored, 'Acrobatics'), 'expertise');
    assert.equal(skillProfLevel(restored, 'Investigation'), 'proficient');
  });
  test('serializing a blank character produces empty, not undefined, collections', () => {
    const sel = serializeProficiencySelection(PC());
    isEmpty(sel.classSkills);
    isEmpty(sel.expertise);
    assert.equal(Object.keys(sel.proficiencyReplacements).length, 0);
    assert.equal(sel.background, '');
  });
  test('it does not mutate the source entity', () => {
    const e = full();
    const snapshot = JSON.stringify(e);
    serializeProficiencySelection(e);
    applyProficiencySelection(e, serializeProficiencySelection(e));
    assert.equal(JSON.stringify(e), snapshot);
  });
  test('arrays are copied, not shared', () => {
    const e = full();
    const sel = serializeProficiencySelection(e);
    sel.expertise.push('Stealth');
    assert.equal(e.expertise.length, 1, 'the original is untouched');
  });
  test('applying a partial selection leaves other fields alone', () => {
    const e = PC({ background: 'Sage', expertise: ['Arcana'] });
    const out = applyProficiencySelection(e, { background: 'Sailor' });
    assert.equal(out.background, 'Sailor');
    sameList(out.expertise, ['Arcana']);
  });
});
