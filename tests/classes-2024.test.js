'use strict';
// ============================================================================
// R9: THE 2024 MARTIAL CLASSES (v26.150, CONTRACT 11op)
// ----------------------------------------------------------------------------
// The Barbarian, Fighter, Monk, Paladin, Ranger and Rogue of SRD 5.2.1,
// "Classes", each checked against its Features table and feature text, with
// the section named beside each test. A character reads the class record of
// its own ruleset, so a 2014 Fighter at a 2024 table keeps the 2014 table,
// and a 2024 character's Wizard is the 2014 one, labelled, until R10.
// The spell tables (spells known, cantrips known, prepared) now live on each
// class record, of both editions.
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
const CP24 = get('CLASS_PROGRESSION_2024');
const CP14 = get('CLASS_PROGRESSION');
const edOf = (r) => get('contentEditionOf')(r);
const withRender = (id, fn) => { const prev = C.render; C.render = id; try { return fn(); } finally { C.render = prev; } };
const prog = (e) => get('resolveProgression')(e);
const mprog = (e) => get('resolveMulticlassProgression')(e);

const pc = (cls, level, over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2024', class: cls, level,
  classes: [{ class: cls, level }], hp: { current: 40, max: 40 }, conditions: [],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 14, cha: 14 }, spellbook: [], featureUses: {}, ...over,
});
const pc14 = (cls, level, over = {}) => pc(cls, level, { ruleset: '2014', ...over });
const world = (rulesVersion, ents) => ({
  entities: ents, tokens: {}, maps: { m: { id: 'm' } }, currentMapId: 'm', chat: [],
  claims: { p1: { pc: 'p', playerName: 'Ann' } }, table: { rulesVersion },
});
const MARTIAL = ['Barbarian', 'Fighter', 'Monk', 'Paladin', 'Ranger', 'Rogue'];
const featureNamesAt = (cls, L) => (CP24[cls].levels[L] || []).map(f => f.name);
const resMax = (e, id) => prog(e).resources.find(r => r.id === id)?.max;
const column = (cls, id) => Array.from({ length: 20 }, (_, i) => resMax(pc(cls, i + 1), id) ?? 0);

describe('SRD 5.2.1, Classes: six martial classes, each a 2024 record', () => {
  test('the six, edition 2024 and source SRD 5.2.1 (the casters joined them in R10)', () => {
    assert.ok(MARTIAL.every(c => Object.keys(CP24).includes(c)));
    for (const c of MARTIAL) {
      assert.equal(edOf(CP24[c]), '2024', c);
      assert.equal(CP24[c].source, 'srd-5.2.1', c);
      assert.equal(CP24[c].subclassLevel, 3, `${c}: "Level 3: ${c} Subclass"`);
    }
    // v26.151 (R10): the casters are in tests/casters-2024.test.js (11oq)
  });
  test('every feature says what the app does and what the table does', () => {
    let auto = 0, manual = 0, partly = 0;
    for (const c of MARTIAL) for (const fs2 of Object.values(CP24[c].levels)) for (const f of fs2) {
      assert.ok(f.auto || f.manual, `${c}: ${f.name}`);
      if (f.auto && f.manual) partly++; else if (f.auto) auto++; else manual++;
    }
    assert.ok(auto > 0 && manual > 0 && partly > 0);
  });
  test('Ability Score Improvement levels, and the Epic Boon at 19', () => {
    // "You gain this feature again at Fighter levels 6, 8, 12, 14, and 16."
    assert.deepEqual(J(CP24.Fighter.asiLevels), [4, 6, 8, 12, 14, 16, 19]);
    // "You gain this feature again at Rogue levels 8, 10, 12, and 16."
    assert.deepEqual(J(CP24.Rogue.asiLevels), [4, 8, 10, 12, 16, 19]);
    for (const c of ['Barbarian', 'Monk', 'Paladin', 'Ranger']) assert.deepEqual(J(CP24[c].asiLevels), [4, 8, 12, 16, 19], c);
    for (const c of MARTIAL) assert.deepEqual(J(featureNamesAt(c, 19)), ['Epic Boon'], c);
    const pend = prog(pc('Fighter', 19)).pending.filter(p => p.kind === 'asi');
    assert.equal(pend.find(p => p.level === 19).label, 'Epic Boon or another feat');
    assert.equal(pend.find(p => p.level === 4).label, 'Ability Score Improvement or Feat');
    const old = prog(pc14('Fighter', 19)).pending.filter(p => p.kind === 'asi');
    assert.equal(old.find(p => p.level === 19).label, 'Ability Score Improvement or Feat', '2014 has no Epic Boon');
  });
});

describe('SRD 5.2.1, Barbarian Features table and features', () => {
  test('the Rages column; one use back on a Short Rest, all on a Long Rest', () => {
    assert.deepEqual(column('Barbarian', 'rage'), [2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6]);
    assert.equal(resMax(pc14('Barbarian', 20), 'rage'), 99, '2014: unlimited at 20');
    // "You regain one expended use when you finish a Short Rest, and you regain all expended uses when you finish a Long Rest."
    let e = get('applyLevelUp')(pc('Barbarian', 6), { level: 6 });
    e = { ...e, featureUses: { ...e.featureUses, rage: { ...e.featureUses.rage, used: 3 } } };
    const short = get('restoreFeatureUses')(e, 'short');
    assert.equal(short.featureUses.rage.used, 2);
    assert.equal(get('restoreFeatureUses')(e, 'long').featureUses.rage.used, 0);
  });
  test('the Rage Damage column, and the Weapon Mastery column', () => {
    const dmg = (L) => prog(pc('Barbarian', L)).grants.rageDamage;
    assert.deepEqual([1, 8, 9, 15, 16, 20].map(dmg), [2, 2, 3, 3, 4, 4]);
    const wm = (L) => get('weaponMasterySlots2024')(pc('Barbarian', L));
    assert.deepEqual([1, 3, 4, 9, 10, 20].map(wm), [2, 2, 3, 3, 4, 4]);
  });
  test('Level 7: Feral Instinct, "Advantage on Initiative rolls"; 2014 has none', () => {
    assert.equal(get('initiativeAdvantage')(pc('Barbarian', 7)).mode, 'advantage');
    assert.equal(get('initiativeAdvantage')(pc('Barbarian', 6)).mode, 'normal');
    assert.equal(get('initiativeAdvantage')(pc14('Barbarian', 7)).mode, 'normal');
  });
  test('Level 20: Primal Champion, "increase by 4, to a maximum of 25"', () => {
    const e = pc('Barbarian', 20, { stats: { str: 23, dex: 14, con: 18, int: 10, wis: 10, cha: 10 } });
    assert.equal(get('effectiveStat')(e, 'str'), 25);
    assert.equal(get('effectiveStat')(e, 'con'), 22);
    assert.equal(get('effectiveStat')(pc('Barbarian', 19, { stats: e.stats }), 'str'), 23);
    assert.equal(get('effectiveStat')({ ...e, ruleset: '2014' }, 'str'), 23, 'the 2014 grant is not read (REMAINING-ISSUES)');
  });
});

describe('SRD 5.2.1, Fighter Features table and features', () => {
  test('the Second Wind column, one back on a Short Rest', () => {
    assert.deepEqual(column('Fighter', 'secondWind'), [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]);
    assert.equal(resMax(pc14('Fighter', 10), 'secondWind'), 1, '2014: one use');
  });
  test('Action Surge one, then two at 17; Indomitable one, two at 13, three at 17', () => {
    assert.deepEqual([2, 16, 17].map(L => resMax(pc('Fighter', L), 'actionSurge')), [1, 1, 2]);
    assert.deepEqual([9, 12, 13, 16, 17].map(L => resMax(pc('Fighter', L), 'indomitable')), [1, 1, 2, 2, 3]);
    assert.deepEqual([5, 11, 20].map(L => prog(pc('Fighter', L)).grants.extraAttacks), [1, 2, 3]);
  });
  test('Level 9: Indomitable, "reroll it with a bonus equal to your Fighter level"', () => {
    const run = (ruleset) => {
      const st = migrateState(world(`dnd5e-${ruleset}`, {}));
      st.entities = { f: get('applyLevelUp')(pc('Fighter', 9, { id: 'f', ruleset, economy: get('baseEconomy')() }), { level: 9 }),
        o: { id: 'o', name: 'Mage', type: 'Monster', conditions: [], hp: { current: 30, max: 30 }, stats: {}, economy: get('baseEconomy')() } };
      st.activeAttack = { id: 'a1', attackerId: 'o', targetId: 'f', attackerName: 'Mage', targetName: 'Wren', hit: true,
        effect: { save: { ability: 'WIS', dc: 15 }, condition: 'Frightened' }, components: [],
        saveResult: { ability: 'WIS', dc: 15, roll: 6, mod: 0, total: 6, success: false } };
      return reducer(st, { type: 'ATTACK_FEATURE', attackId: 'a1', feature: 'indomitable', rng: () => 0.2 }).activeAttack.saveResult;
    };
    assert.equal(run('2024').total, 5 + 9, 'a 5 plus the Fighter level');
    assert.equal(run('2024').success, false);
    assert.equal(run('2014').total, 5, '2014: no bonus');
  });
});

describe('SRD 5.2.1, Monk Features table and features', () => {
  test('the Martial Arts column: 1d6, 1d8 at 5, 1d10 at 11, 1d12 at 17', () => {
    const die = (e) => get('martialArtsDie')(e);
    assert.deepEqual([1, 4, 5, 10, 11, 16, 17, 20].map(L => die(pc('Monk', L))), [6, 6, 8, 8, 10, 10, 12, 12]);
    assert.deepEqual([1, 5, 11, 17].map(L => die(pc14('Monk', L))), [4, 6, 8, 10], '2014 unchanged');
  });
  test('the Focus Points column and the Unarmored Movement column', () => {
    assert.deepEqual(column('Monk', 'ki'), [0, ...Array.from({ length: 19 }, (_, i) => i + 2)]);
    assert.equal(prog(pc('Monk', 2)).resources.find(r => r.id === 'ki').name, 'Focus Points');
    const bonus = (L) => prog(pc('Monk', L)).effects.map(x => x.rule?.movement?.speedBonusFt || 0).reduce((a, b) => a + b, 0);
    assert.deepEqual([1, 2, 5, 6, 9, 10, 13, 14, 17, 18, 20].map(bonus), [0, 10, 10, 15, 15, 20, 20, 25, 25, 30, 30]);
  });
  test('Level 14: Disciplined Survivor, "proficiency in all saving throws"; Level 20: Body and Mind', () => {
    const e = pc('Monk', 14, { saveProfs: { str: true, dex: true } });
    for (const ab of ['str', 'dex', 'con', 'int', 'wis', 'cha']) assert.equal(get('saveProficient')(e, ab), true, ab);
    assert.equal(get('saveProficient')(pc('Monk', 13, { saveProfs: {} }), 'wis'), false);
    const m = pc('Monk', 20, { stats: { str: 10, dex: 20, con: 12, int: 10, wis: 23, cha: 10 } });
    assert.deepEqual([get('effectiveStat')(m, 'dex'), get('effectiveStat')(m, 'wis')], [24, 25]);
  });
});

describe('SRD 5.2.1, Paladin Features table and features', () => {
  test('spell slots from level 1, and the Prepared Spells column', () => {
    const slots = (e) => J(get('spellSlotsMaxFor')(e));
    assert.deepEqual(slots(pc('Paladin', 1)), { 1: 2 });
    assert.deepEqual(slots(pc('Paladin', 5)), { 1: 4, 2: 2 });
    assert.deepEqual(slots(pc('Paladin', 17)), { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 });
    assert.deepEqual(slots(pc14('Paladin', 1)), {}, '2014: none at level 1');
    const prep = Array.from({ length: 20 }, (_, i) => get('preparedLimitOf')(pc('Paladin', i + 1)));
    assert.deepEqual(prep, [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15]);
    assert.equal(get('preparedLimitOf')(pc14('Paladin', 5)), 2 + 2, '2014: half the level + CHA');
  });
  test('the Channel Divinity column (2, 3 at 11), one back on a Short Rest; Lay On Hands is five times the level', () => {
    assert.deepEqual([2, 3, 10, 11, 20].map(L => resMax(pc('Paladin', L), 'channelDivinity') ?? 0), [0, 2, 2, 3, 3]);
    assert.equal(resMax(pc('Paladin', 7), 'layOnHands'), 35);
    assert.equal(prog(pc('Paladin', 3)).resources.find(r => r.id === 'channelDivinity').shortRegain, 1);
  });
  test('Level 2: Fighting Style is a Fighting Style feat', () => {
    const ch = prog(pc('Paladin', 2)).choices.find(c => c.id === 'paladinFightingStyle');
    assert.deepEqual(J(ch.from), J(get('fightingStyleFeatNames')()));
  });
});

describe('SRD 5.2.1, Ranger Features table and features', () => {
  test('spell slots, the Prepared Spells column, and no fixed number of spells known', () => {
    assert.deepEqual(J(get('spellSlotsMaxFor')(pc('Ranger', 1))), { 1: 2 });
    assert.equal(get('preparedLimitOf')(pc('Ranger', 9)), 9);
    assert.equal(get('knownLimitOf')(pc('Ranger', 9)), null, 'a 2024 Ranger prepares');
    assert.equal(get('knownLimitOf')(pc14('Ranger', 9)), 6, '2014: the Spells Known column');
    assert.equal(get('preparedLimitOf')(pc14('Ranger', 9)), null);
  });
  test('the Favored Enemy column, and Tireless and Nature\'s Veil sized by Wisdom', () => {
    assert.deepEqual(column('Ranger', 'favoredEnemy'), [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6]);
    const wise = pc('Ranger', 14, { stats: { str: 10, dex: 16, con: 12, int: 10, wis: 18, cha: 10 } });
    assert.equal(resMax(wise, 'tireless'), 4);
    assert.equal(resMax(wise, 'naturesVeil'), 4);
  });
  test('Level 18: Feral Senses, "Blindsight with a range of 30 feet"', () => {
    const ops = get('senseOpsOf')(pc('Ranger', 18)).blindsight;
    assert.ok(ops.some(o => o.ft === 30));
    assert.equal(get('senseOpsOf')(pc14('Ranger', 18)).blindsight.length, 0);
  });
});

describe('SRD 5.2.1, Rogue Features table and features', () => {
  test('the Sneak Attack column; Reliable Talent at 7', () => {
    const dice = (L) => prog(pc('Rogue', L)).grants.sneakAttackDice;
    assert.deepEqual([1, 3, 5, 19].map(dice), [1, 2, 3, 10]);
    assert.equal(prog(pc('Rogue', 7)).grants.reliableTalentFloor, 10);
    assert.equal(prog(pc14('Rogue', 7)).grants.reliableTalentFloor, undefined, '2014: at 11');
  });
  test('Level 15: Slippery Mind, "proficiency in Wisdom and Charisma saving throws"', () => {
    const r = pc('Rogue', 15, { saveProfs: { dex: true, int: true } });
    assert.deepEqual(['wis', 'cha', 'con'].map(ab => get('saveProficient')(r, ab)), [true, true, false]);
  });
});

describe('the multiclass spell slots, SRD 5.2.1 "Multiclassing"', () => {
  test('"Half your levels (round up) in the Paladin and Ranger classes"', () => {
    const mc = (ruleset) => ({ ...pc('Paladin', 4, { ruleset }), classes: [{ class: 'Paladin', level: 3 }, { class: 'Wizard', level: 1 }] });
    assert.deepEqual(J(get('spellSlotsMaxFor')(mc('2024'))), { 1: 4, 2: 2 }, 'caster level 2 + 1 = 3');
    assert.deepEqual(J(get('spellSlotsMaxFor')(mc('2014'))), { 1: 3 }, '2014: 1 + 1 = 2');
  });
});

describe('the spell tables live on the class records, of both editions', () => {
  test('2014: spells known, cantrips known and the prepare divisor read as before', () => {
    assert.equal(get('spellsKnownForClass')(pc14('Bard', 1), 'Bard'), 4);
    assert.equal(get('cantripsKnownForClass')(pc14('Bard', 4), 'Bard'), 3);
    assert.equal(get('cantripsKnownForClass')(pc14('Wizard', 10), 'Wizard'), 5);
    assert.equal(CP14.Cleric.preparedDivisor, 1);
    assert.equal(CP14.Paladin.preparedDivisor, 2);
    assert.equal(CP14.Sorcerer.spellsKnownByLevel.length, 20);
  });
  test('a 2024 martial class without spells has none; the 2024 Paladin a column', () => {
    assert.equal(get('preparedLimitForClass')(pc('Fighter', 5), 'Fighter'), null);
    assert.equal(get('preparedLimitForClass')(pc('Paladin', 5), 'Paladin'), 6);
    assert.equal(get('cantripsKnownForClass')(pc('Ranger', 5), 'Ranger'), null);
  });
});

describe('a character reads the class record of its own ruleset', () => {
  test('a 2014 Fighter at a 2024 table keeps the 2014 table; a 2024 one gets the 2024', () => {
    const s = migrateState(world('dnd5e-2024', { p: pc14('Fighter', 10) }));
    assert.equal(edOf(get('classDefOf')(s.entities.p, 'Fighter')), '2014');
    assert.equal(resMax(s.entities.p, 'secondWind'), 1);
    assert.equal(edOf(get('classDefOf')(pc('Fighter', 10), 'Fighter')), '2024');
  });
  test('a 2024 character\'s Wizard is the 2024 record since R10; its Fighter offers the 2024 Champion since R11', () => {
    assert.equal(edOf(get('classDefOf')(pc('Wizard', 1), 'Wizard')), '2024');
    // v26.152 (R11): the 2024 subclass only (11or)
    assert.deepEqual(J(Object.keys(get('subclassesOf')(pc('Fighter', 3), 'Fighter'))), ['Champion']);
    const pend = prog(pc('Fighter', 3)).pending.find(p => p.kind === 'subclass');
    assert.ok(pend.from.includes('Champion'));
    const champ = prog({ ...pc('Fighter', 3), subclass: 'Champion', classes: [{ class: 'Fighter', level: 3, subclass: 'Champion' }] });
    assert.equal(champ.grants.critMin, 19, 'the 2024 Champion applies');
    // one taken before R11 is still read, as the 2014 record
    const ek = prog({ ...pc('Fighter', 3), subclass: 'Eldritch Knight', classes: [{ class: 'Fighter', level: 3, subclass: 'Eldritch Knight' }] });
    assert.equal(ek.grants.casterProgression, 'third', 'the 2014 Eldritch Knight applies');
  });
  test('the host: a 2024 character takes a 2024 class, or a 2014 caster while there is none', () => {
    const ent = pc('Fighter', 1, { class: '', classes: [] });
    const s = migrateState({ ...world('dnd5e-2024', { p: ent }), playerPermissions: { multiclass: 'allow' } });
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p };
    for (const cls of ['Fighter', 'Wizard']) {
      const v = get('filterPlayerPatch')({ class: cls }, ctx);
      assert.ok('class' in v.allowed, cls);
    }
    assert.equal(get('contentFallbackEdition')('class', '2024'), null, 'v26.152 (R11): no class falls back (11or)');
    // a 2014 character at a 2014 table takes the 2014 Fighter: the name is read in its own ruleset
    const s14 = migrateState({ ...world('dnd5e-2014', { p: pc14('Fighter', 1, { class: '', classes: [] }) }), playerPermissions: { multiclass: 'allow' } });
    const v14 = get('filterPlayerPatch')({ class: 'Fighter' }, { isDM: false, owns: true, sheetMode: 'edit', state: s14, entity: s14.entities.p });
    assert.ok('class' in v14.allowed);
    assert.equal(get('contentFallbackEdition')('class', '2014'), null);
  });
  test('every class resource has a use, in both rulesets', () => {
    const cov = get('featureEffectCoverage')();
    assert.deepEqual(J(cov.missing), []);
    const FE = get('FEATURE_EFFECTS');
    const keep = FE.strokeOfLuck;
    delete FE.strokeOfLuck;
    try { assert.deepEqual(J(get('featureEffectCoverage')().missing), ['strokeOfLuck'], 'the 2024 classes are probed'); }
    finally { FE.strokeOfLuck = keep; }
  });
});

describe('the doors', () => {
  test('the class picker at a 2024 table: the martial classes unlabelled, a class with no 2024 record labelled', () => withRender('2024', () => {
    const html = H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} });
    assert.match(html, /<option value="Monk">Monk<\/option>/);
    // v26.151 (R10): every class has a 2024 record; one is taken away to show the label (11oq)
    // v26.152 (R11): classes no longer fall back, so one without a 2024 record is not offered (11or)
    const keep = CP24.Bard;
    delete CP24.Bard;
    try {
      assert.doesNotMatch(H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} }), /<option value="Bard">/);
    } finally { CP24.Bard = keep; }
    const own14 = H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {}, entity: pc14('Fighter', 1) });
    assert.match(own14, /<option value="Fighter">Fighter \(2014 rules\)<\/option>/, 'a 2014 character reads the 2014 Fighter');
  }));
  test('the sheet\'s class features: what the app does for each, and a class read from the other edition', () => withRender('2024', () => {
    const html = H.renderToString(get('FeatureListBlock'), { entity: get('applyLevelUp')(pc('Barbarian', 7), { level: 7 }) });
    assert.match(html, /Feral Instinct/);
    assert.match(html, /trait-tag auto[^>]*>automatic/);
    assert.match(html, /trait-tag manual[^>]*>by hand/);
    assert.match(html, /partly automatic/);
    // v26.151 (R10): the 2024 Wizard exists; without it the 2014 one is read, and says so (11oq)
    const keep = CP24.Wizard;
    delete CP24.Wizard;
    try {
      const wiz = H.renderToString(get('FeatureListBlock'), { entity: get('applyLevelUp')(pc('Wizard', 2), { level: 2 }) });
      assert.match(wiz, /Read as: Wizard \(2014 rules/);
    } finally { CP24.Wizard = keep; }
  }));
  test('the level panel lists each feature with its tag', () => withRender('2024', () => {
    const e = get('applyLevelUp')(pc('Rogue', 3), { level: 3 });
    const html = H.renderToString(get('LevelUpPanel'), { entity: e, canEdit: true, onField: () => {} });
    assert.match(html, /Steady Aim <i>Rogue 3<\/i> <span class="trait-tag manual"/);
  }));
  test('the source names each SRD 5.2.1 section it follows', () => {
    assert.match(SRC, /SRD 5\.2\.1, "Classes": the Barbarian, Fighter, Monk, Paladin, Ranger and Rogue/);
    assert.match(SRC, /Half your levels \(round up\)|half their levels\s*\n?\/\/ rounded up/);
  });
});
