'use strict';
// ============================================================================
// R11: THE 2024 SUBCLASSES (v26.152, CONTRACT 11or)
// ----------------------------------------------------------------------------
// The one subclass each class section of SRD 5.2.1, "Classes", gives, checked
// against its feature text, with the subclass named beside each test. The
// Circle of the Land's spells follow the land chosen after a Long Rest; Land's
// Aid and Natural Recovery are in the action list. A 2014 character keeps the
// 2014 subclasses at any table.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const J = (v) => JSON.parse(JSON.stringify(v));
const C = get('RULESET_CONTEXT');
const CP24 = get('CLASS_PROGRESSION_2024');
const CP14 = get('CLASS_PROGRESSION');
const edOf = (r) => get('contentEditionOf')(r);
const withRender = (id, fn) => { const prev = C.render; C.render = id; try { return fn(); } finally { C.render = prev; } };
const prog = (e) => get('resolveMulticlassProgression')(e);

const SUBS = { Barbarian: 'Path of the Berserker', Bard: 'College of Lore', Cleric: 'Life Domain', Druid: 'Circle of the Land',
  Fighter: 'Champion', Monk: 'Warrior of the Open Hand', Paladin: 'Oath of Devotion', Ranger: 'Hunter', Rogue: 'Thief',
  Sorcerer: 'Draconic Sorcery', Warlock: 'Fiend Patron', Wizard: 'Evoker' };
const pc = (cls, level, over = {}) => {
  const sub = over.subclass === undefined ? SUBS[cls] : over.subclass;
  return get('applyLevelUp')({
    id: 'p', name: 'Wren', type: 'PC', ruleset: '2024', class: cls, level: Math.max(1, level - 1), subclass: level >= 3 ? sub : null,
    classes: [{ class: cls, level: Math.max(1, level - 1), subclass: level >= 3 ? sub : null }], hp: { current: 40, max: 40 }, ac: 12, conditions: [],
    stats: { str: 10, dex: 14, con: 14, int: 16, wis: 16, cha: 16 }, speeds: { walk: 30 }, speed: 30, darkvision: 0,
    economy: A.baseEconomy(), items: [], spellbook: [], featureUses: {}, sizeCategory: 'Medium', faction: 'party',
    weaponProfs: { simple: true, martial: true, specific: [] }, ...over, subclass: level >= 3 ? sub : null }, { level, ...(over.choices ? { choices: over.choices } : {}) });
};
const pc14 = (cls, level, sub, over = {}) => pc(cls, level, { ruleset: '2014', subclass: sub, ...over });
const foe = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'foes', cr: '1', conditions: [],
  hp: { current: 40, max: 40 }, ac: 5, stats: { str: 10, dex: 10, con: 1, wis: 10 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const world = (p, { rules = 'dnd5e-2024', combat = false, others = {}, at = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rules };
  st.entities = { p, o: foe(), ...others };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  for (const [id, x] of Object.entries(at)) st.tokens[`t${id}`] = { id: `t${id}`, entityId: id, mapId: 'm', x, y: 0 };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.clockHours = 10;
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'o' }, { entityId: 'p' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const act = (st, actionId, details = {}, o = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId, isDM: true, details, ...o });
const P = (st) => st.entities.p;
const last = (st) => st.chat.at(-1).text;
const left = (e, id) => get('featureUsesLeft')(e, id);
const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const features = (cls) => Object.entries(CP24[cls].subclasses[SUBS[cls]].levels).flatMap(([l, fs]) => fs.map(f => ({ ...f, level: Number(l) })));

describe('SRD 5.2.1, Classes: one subclass for each class', () => {
  test('each 2024 class offers its SRD 5.2.1 subclass, edition 2024, from level 3', () => {
    for (const [cls, sub] of Object.entries(SUBS)) {
      assert.deepEqual(J(Object.keys(CP24[cls].subclasses)), [sub], cls);
      assert.equal(edOf(CP24[cls].subclasses[sub]), '2024', sub);
      assert.equal(get('contentSourceOf')(CP24[cls].subclasses[sub]), 'srd-5.2.1', sub);
      assert.deepEqual(get('resolveProgression')(pc(cls, 3, { subclass: null })).pending.find(x => x.kind === 'subclass').from.join(), sub, cls);
    }
  });
  test('the subclass features come at the levels of each section', () => {
    const at = (cls) => [...new Set(features(cls).map(f => f.level))];
    assert.deepEqual(J({
      Barbarian: at('Barbarian'), Bard: at('Bard'), Cleric: at('Cleric'), Druid: at('Druid'), Fighter: at('Fighter'), Monk: at('Monk'),
      Paladin: at('Paladin'), Ranger: at('Ranger'), Rogue: at('Rogue'), Sorcerer: at('Sorcerer'), Warlock: at('Warlock'), Wizard: at('Wizard'),
    }), {
      Barbarian: [3, 6, 10, 14], Bard: [3, 6, 14], Cleric: [3, 6, 17], Druid: [3, 6, 10, 14], Fighter: [3, 7, 10, 15, 18], Monk: [3, 6, 11, 17],
      Paladin: [3, 7, 15, 20], Ranger: [3, 7, 11, 15], Rogue: [3, 9, 13, 17], Sorcerer: [3, 6, 14, 18], Warlock: [3, 6, 10, 14], Wizard: [3, 6, 10, 14],
    });
  });
  test('every feature says what the app does or what the table does', () => {
    let n = 0, auto = 0, manual = 0, both = 0;
    for (const cls of Object.keys(SUBS)) for (const f of features(cls)) {
      n++; assert.ok(f.auto || f.manual, f.id);
      if (f.auto && f.manual) both++; else if (f.auto) auto++; else manual++;
    }
    assert.deepEqual({ n, auto, both, manual }, { n: 58, auto: 21, both: 11, manual: 26 });
  });
  test('the feature list on the sheet reads the 2024 subclass', () => {
    const html = withRender('2024', () => H.renderToString(get('FeatureListBlock'), { entity: pc('Druid', 3) }));
    assert.match(html, /Circle of the Land Spells/);
    assert.match(html, /Land\u2019s Aid/);
  });
  test('a 2014 character keeps the 2014 subclasses', () => {
    assert.deepEqual(get('resolveProgression')(pc14('Fighter', 3, null)).pending.find(x => x.kind === 'subclass').from.join(), 'Eldritch Knight,Champion');
    const f = prog(pc14('Fighter', 3, 'Champion')).features.map(x => x.id);
    assert.ok(f.includes('champion:improved-critical'));
    assert.ok(!f.includes('champion:remarkable-athlete'), 'Remarkable Athlete is a 2014 level 7 feature');
  });
  test('a 2024 character that took a 2014 subclass before R11 keeps it, read as the 2014 record', () => {
    const e = pc('Barbarian', 6, { subclass: 'Berserker' });
    assert.equal(edOf(get('subclassDefOf')(e, 'Barbarian', 'Berserker')), '2014');
    assert.ok(prog(e).features.some(f => f.id === 'berserker:mindless-rage'));
  });
  test('the host refuses a 2014 subclass from a 2024 character\u2019s player, now that classes no longer fall back', () => {
    const e = pc('Barbarian', 3, { subclass: null });
    const st = A.migrateState({ ...world(e), playerPermissions: { multiclass: 'allow' } });
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: st, entity: st.entities.p };
    const v = get('filterPlayerPatch')({ subclass: 'Berserker' }, ctx);
    assert.ok(v.refused.some(r => r.field === 'subclass' && r.edition), 'refused');
    assert.equal(get('contentFallbackEdition')('subclass', '2024'), null);
    const ok = get('filterPlayerPatch')({ subclass: 'Path of the Berserker' }, ctx);
    assert.ok(!ok.refused.some(r => r.edition), 'the 2024 one fits');
  });
  test('the content counterpart of a 2024 subclass is found', () => {
    assert.equal(edOf(get('contentCounterpart')('subclass', 'Evoker', '2024')), '2024');
    assert.equal(get('contentCounterpart')('subclass', 'Evoker', '2014'), null);
  });
});

describe('Always-prepared spells (Life Domain, Oath of Devotion, Draconic and Fiend spells)', () => {
  test('Life Domain Spells: "When you reach a Cleric level specified ... you thereafter always have the listed spells prepared"', () => {
    const names = (e) => J(get('alwaysPreparedOf')(e).map(x => x.name));
    assert.deepEqual(names(pc('Cleric', 3)), ['Aid', 'Bless', 'Cure Wounds', 'Lesser Restoration']);
    assert.deepEqual(names(pc('Cleric', 5)).slice(4), ['Mass Healing Word', 'Revivify']);
    assert.equal(names(pc('Cleric', 9)).length, 10);
    assert.deepEqual(names(pc('Paladin', 5)), ['Protection from Evil and Good', 'Shield of Faith', 'Aid', 'Zone of Truth']);
    assert.deepEqual(names(pc('Warlock', 3)), ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion']);
    assert.deepEqual(names(pc('Sorcerer', 3)), ['Alter Self', 'Chromatic Orb', 'Command', 'Dragon\u2019s Breath']);
    assert.deepEqual(names(pc14('Cleric', 9, 'Life Domain')), [], 'a 2014 Life cleric has none');
  });
  test('they count against no column, and need no preparing to cast', () => {
    const sp = (name, prepared) => ({ id: name, name, level: 1, prepared, classes: ['Cleric'] });
    const book = [sp('Bless', false), sp('Guiding Bolt', true), sp('Cure Wounds', true)];
    const e = { ...pc('Cleric', 3), spellbook: book };
    assert.equal(get('preparedCountOf')(e), 1, 'only Guiding Bolt counts');
    assert.equal(get('preparationCheck')(e, book[0]).ok, true, 'Bless is prepared by the domain');
    assert.equal(get('preparationCheck')({ ...e, subclass: null, classes: [{ ...e.classes[0], subclass: null }] }, book[0]).ok, false, 'without the domain it is not');
  });
  test('a known caster knows them without counting them (Fiend Spells)', () => {
    const e = { ...pc('Warlock', 3), spellbook: [{ id: 'a', name: 'Burning Hands', level: 1 }, { id: 'b', name: 'Hex', level: 1 }] };
    assert.equal(get('knownCountOf')(e), 1);
  });
  test('they are on the character\u2019s spell list: Burning Hands for a Fiend warlock', () => {
    const bh = get('librarySpellNamed')('Burning Hands', '2024');
    assert.ok(!(bh.classes || []).includes('Warlock'));
    assert.equal(get('spellListEligible')(pc('Warlock', 3), bh).ok, true);
    assert.equal(get('spellListEligible')(pc('Warlock', 3, { subclass: null }), bh).ok, false);
  });
  test('the Spells tab lists them, with Add for a spell in the library', () => {
    const e = { ...pc('Cleric', 3), spellbook: [{ ...get('librarySpellNamed')('Bless', '2024'), id: 'b' }] };
    const added = [];
    const html = H.renderToString(get('AlwaysPreparedBlock'), { entity: e, spells: e.spellbook, canAdd: true, onAdd: (l) => added.push(l.name) });
    assert.match(html, /Always prepared/);
    assert.match(html, /Bless<\/span>|Bless.*in the spellbook/);
    assert.match(html, /aria-label="Add Cure Wounds to the spellbook"/);
    // v26.155: Lesser Restoration has its records now (Spell plan PR 10b);
    // a 3rd level spell, at Cleric 5, is the one not in the library yet (11ou).
    // v26.156: and Revivify has them too (10c); Aura of Life, at Cleric 7 (11ov)
    assert.match(html, /aria-label="Add Lesser Restoration to the spellbook"/);
    const at7 = H.renderToString(get('AlwaysPreparedBlock'), { entity: pc('Cleric', 7), spells: [], canAdd: true, onAdd: () => {} });
    assert.match(at7, /aria-label="Add Revivify to the spellbook"/);
    assert.match(at7, /Aura of Life.*not in the spell library yet/);
    assert.equal(H.renderToString(get('AlwaysPreparedBlock'), { entity: pc('Fighter', 3), spells: [], canAdd: true, onAdd: () => {} }), '');
  });
});

describe('Circle of the Land: circle spells by land, Nature\u2019s Ward', () => {
  test('"choose one type of land: arid, polar, temperate, or tropical ... you have the spells listed for your Druid level and lower prepared"', () => {
    const names = (e) => J(get('alwaysPreparedOf')(e).map(x => x.name));
    assert.deepEqual(names(pc('Druid', 5)), [], 'no land chosen yet');
    assert.deepEqual(names({ ...pc('Druid', 5), restChoices: { circleLand: 'Arid' } }), ['Blur', 'Burning Hands', 'Fire Bolt', 'Fireball']);
    assert.deepEqual(names({ ...pc('Druid', 3), restChoices: { circleLand: 'Polar' } }), ['Fog Cloud', 'Hold Person', 'Ray of Frost']);
    assert.deepEqual(names({ ...pc('Druid', 9), restChoices: { circleLand: 'Tropical' } }), ['Acid Splash', 'Ray of Sickness', 'Web', 'Stinking Cloud', 'Polymorph', 'Insect Plague']);
    assert.deepEqual(names({ ...pc('Druid', 7), restChoices: { circleLand: 'Temperate' } }), ['Misty Step', 'Shocking Grasp', 'Sleep', 'Lightning Bolt', 'Freedom of Movement']);
    assert.deepEqual(names({ ...pc('Druid', 5), restChoices: { circleLand: 'Swamp' } }), [], 'not a land of the table');
  });
  test('Nature\u2019s Ward (10): "immune to the Poisoned condition, and you have Resistance to a damage type associated with your current land"', () => {
    const e = { ...pc('Druid', 10), restChoices: { circleLand: 'Polar' }, conditions: ['Poisoned'] };
    assert.equal(get('entityHasCondition')(e, 'Poisoned'), false);
    assert.ok(get('damageModsOf')(e).resist.has('cold'));
    assert.ok(get('damageModsOf')({ ...e, restChoices: { circleLand: 'Arid' } }).resist.has('fire'));
    const nine = { ...pc('Druid', 9), restChoices: { circleLand: 'Polar' }, conditions: ['Poisoned'] };
    assert.equal(get('entityHasCondition')(nine, 'Poisoned'), true, 'not before Druid 10');
    assert.ok(!get('damageModsOf')(nine).resist.has('cold'));
  });
  test('the Features tab chooses the land; a player sets it in edit mode, like preparing spells', () => {
    const e = pc('Druid', 3);
    const html = H.renderToString(get('RestChoicesBlock'), { entity: e, canEdit: true, onField: () => {} });
    assert.match(html, /aria-label="Circle of the Land"/);
    assert.match(html, /<option value="Tropical">Tropical<\/option>/);
    assert.equal(H.renderToString(get('RestChoicesBlock'), { entity: pc('Druid', 3, { subclass: null }), canEdit: true, onField: () => {} }), '');
    const r = get('filterPlayerPatch')({ restChoices: { circleLand: 'Arid' } }, { owns: true, sheetMode: 'edit', entity: e });
    assert.deepEqual(J(r.refused), []);
  });
});

describe('Circle of the Land: Land\u2019s Aid', () => {
  const druid = (lvl = 3) => pc('Druid', lvl);
  const allies = { a: foe({ id: 'a', name: 'Ally', faction: 'party', hp: { current: 10, max: 40 } }) };
  test('"expend a use of your Wild Shape ... Constitution saving throw against your spell save DC, taking 2d6 Necrotic damage on a failed save or half as much damage on a successful one. One creature of your choice in that area regains 2d6 Hit Points."', () => {
    let st = world(druid(), { others: allies, at: { a: 60 } });
    st = act(st, 'landsAid', { targets: ['o'], healId: 'a' }, { rng: seq(0.99, 0.99, 0.0, 0.5, 0.5) });
    assert.equal(left(P(st), 'wildShape'), 1, 'one of two uses spent');
    assert.equal(st.entities.o.hp.current, 40 - 12, 'the orc (CON 1) fails and takes 6 + 6');
    assert.equal(st.entities.a.hp.current, 10 + 8, 'the ally regains 4 + 4');
    assert.match(last(st), /Necrotic 12, CON save DC \d+: Orc fails/);
  });
  test('a success halves the damage', () => {
    let st = world(druid(), { others: { o: foe({ stats: { con: 30 } }) } });
    st = act(st, 'landsAid', { targets: ['o'] }, { rng: seq(0.99, 0.99, 0.99) });
    assert.equal(st.entities.o.hp.current, 40 - 6);
  });
  test('"The damage and healing increase by 1d6 when you reach Druid levels 10 (3d6) and 14 (4d6)."', () => {
    assert.deepEqual([3, 9, 10, 13, 14, 20].map(l => get('landsAidDice')(druid(l))), [2, 2, 3, 3, 4, 4]);
  });
  test('refused: no Wild Shape left, a creature beyond the Sphere\u2019s reach, two that do not fit one Sphere, nobody chosen', () => {
    const v = (st, d) => get('validateStandardAction')(st, { entityId: 'p', actionId: 'landsAid', details: d, isDM: true });
    assert.equal(v(world({ ...druid(), featureUses: { wildShape: { used: 2, max: 2 } } }), { targets: ['o'] }).reason, 'no Wild Shape left');
    assert.match(v(world(druid(), { others: allies, at: { a: 800 } }), { targets: ['a'] }).reason, /out of reach/);
    assert.match(v(world(druid(), { others: allies, at: { a: 400 } }), { targets: ['o', 'a'] }).reason, /do not fit one 10-foot-radius Sphere/);
    assert.equal(v(world(druid()), {}).detail, 'choose the creatures in the Sphere');
    assert.equal(v(world(pc('Druid', 3, { subclass: null })), { targets: ['o'] }).ok, false, 'without the circle');
    assert.equal(v(world(druid()), { targets: ['o'] }).ok, true);
  });
  test('the action list offers it, and the drawer form lists the creatures to pick', () => {
    const st = world(druid());
    const opt = get('drawerFeatureOptions')(st, P(st)).find(o => o.id === 'druid:landsAid');
    assert.equal(opt.kind, 'featureUseAction');
    assert.equal(get('workflowForOption')(st, { id: 'druid:landsAid' }, { entityId: 'p' })?.props?.actionId, 'landsAid');
    const html = H.renderToString(get('StandardActionForm'), { state: st, entityId: 'p', actionId: 'landsAid', onSubmit: () => {}, onCancel: () => {} });
    assert.match(html, /type="checkbox"[^>]*aria-label="Orc"/);
    assert.match(html, /aria-label="Wren \(yourself\)"/);
    assert.equal(get('drawerFeatureOptions')(world(pc14('Druid', 3, 'Circle of the Land')), pc14('Druid', 3, 'Circle of the Land')).some(o => o.id === 'druid:landsAid'), false, 'not for 2014');
  });
});

describe('Circle of the Land: Natural Recovery', () => {
  test('at Druid 6, not 2; the slot recovery is the action-list one, half the Druid level rounded up', () => {
    const r = (e) => prog(e).resources.find(x => x.id === 'naturalRecovery');
    assert.equal(r(pc('Druid', 5)), undefined);
    assert.equal(r(pc('Druid', 6)).max, 1);
    assert.equal(get('slotRecoveryBudget')(pc('Druid', 7), 'naturalRecovery'), 4);
    assert.ok(CP14.Druid.subclasses['Circle of the Land'].levels[2].some(f => f.id === 'land:natural-recovery'), '2014 keeps it at 2');
  });
  test('the recovery restores the slots chosen', () => {
    let st = world({ ...pc('Druid', 6), spellSlotsUsed: { 1: 2, 2: 1 } });
    st = act(st, 'naturalRecovery', { slots: { 1: 1, 2: 1 } });
    assert.deepEqual(J(P(st).spellSlotsUsed), { 1: 1, 2: 0 });
    assert.equal(left(P(st), 'naturalRecovery'), 0);
  });
});

describe('Champion', () => {
  const sword = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
  const swing = (e, nat) => get('prepareWeaponAttack')(world({ ...e, weapons: [sword] }, { others: { o: foe({ ac: 30 }) } }), { attackerId: 'p', targetId: 'o', weaponId: 'w1', isDM: true, d20a: nat, d20b: nat });
  test('Improved Critical (3): "a Critical Hit on a roll of 19 or 20"; Superior Critical (15): 18-20', () => {
    assert.equal(swing(pc('Fighter', 3), 19).plan.attack.nat20, true);
    assert.equal(swing(pc('Fighter', 3), 19).plan.attack.success, true, 'a critical hit hits AC 30');
    assert.equal(swing(pc('Fighter', 3), 18).plan.attack.nat20, false);
    assert.equal(swing(pc('Fighter', 15), 18).plan.attack.nat20, true);
    assert.equal(swing(pc('Fighter', 15), 17).plan.attack.nat20, false);
    assert.equal(swing(pc('Fighter', 3, { subclass: null }), 19).plan.attack.nat20, false);
  });
  test('a 2014 Champion is unchanged: a 19 is not a critical hit', () => {
    assert.equal(swing(pc14('Fighter', 3, 'Champion'), 19).plan.attack.nat20, false);
  });
  test('Remarkable Athlete (3): "Advantage on Initiative rolls"', () => {
    const r = get('initiativeAdvantage')(pc('Fighter', 3));
    assert.equal(r.mode, 'advantage');
    assert.match(r.reasons.join(), /Remarkable Athlete/);
    assert.equal(get('initiativeAdvantage')(pc('Fighter', 3, { subclass: null })).mode, 'normal');
  });
  test('Additional Fighting Style (7): a second Fighting Style feat choice', () => {
    const c = get('resolveProgression')(pc('Fighter', 7)).pending.find(x => x.id === 'championFightingStyle');
    assert.ok(c && c.from.includes('Archery'));
  });
  test('Heroic Warrior (10): Heroic Inspiration at the start of the turn, in combat', () => {
    let st = world(pc('Fighter', 10), { combat: true });
    st = A.reducer(st, { type: 'INIT_ADVANCE', rng: () => 0.5 });
    assert.equal(P(st).inspiration, true);
    assert.ok(st.chat.some(m => /Heroic Inspiration \(Heroic Warrior\)/.test(m.text)));
    let st9 = A.reducer(world(pc('Fighter', 9), { combat: true }), { type: 'INIT_ADVANCE', rng: () => 0.5 });
    assert.notEqual(P(st9).inspiration, true, 'not before 10');
  });
  test('Survivor (18), Heroic Rally: "regain Hit Points equal to 5 plus your Constitution modifier if you are Bloodied and have at least 1 Hit Point"', () => {
    const at = (cur) => P(A.reducer(world({ ...pc('Fighter', 18), hp: { current: cur, max: 40 } }, { combat: true }), { type: 'INIT_ADVANCE', rng: () => 0.5 })).hp.current;
    assert.equal(at(20), 27, 'Bloodied at half: 5 + 2');
    assert.equal(at(21), 21, 'not Bloodied');
    assert.equal(at(0), 0, 'not at 0 Hit Points');
  });
  test('Survivor, Defy Death: "when you roll 18-20 on a Death Saving Throw, you gain the benefit of rolling a 20 on it"', () => {
    const down = { ...pc('Fighter', 18), hp: { current: 0, max: 40 }, conditions: ['Unconscious'] };
    const r = get('applyDeathSave')(down, 18);
    assert.equal(r.result.revived, true);
    assert.equal(r.entity.hp.current, 1);
    assert.equal(get('applyDeathSave')({ ...down, ...pc('Fighter', 17), hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }, 18).result.revived, false, 'not before 18');
  });
});

describe('Path of the Berserker, Oath of Devotion: condition immunities', () => {
  test('Mindless Rage (6): "Immunity to the Charmed and Frightened conditions while your Rage is active"', () => {
    const e = { ...pc('Barbarian', 6), conditions: ['Charmed'] };
    assert.equal(get('entityHasCondition')(e, 'Charmed'), true, 'not raging');
    assert.equal(get('entityHasCondition')({ ...e, conditions: ['Charmed', 'Raging'] }, 'Charmed'), false);
    assert.equal(get('entityHasCondition')({ ...pc('Barbarian', 5), conditions: ['Charmed', 'Raging'] }, 'Charmed'), true, 'not before 6');
  });
  test('"If you\u2019re Charmed or Frightened when you enter your Rage, the condition ends on you."', () => {
    let st = world({ ...pc('Barbarian', 6), conditions: ['Frightened'] }, { combat: true });
    st.initiative.turn = 1;
    st = A.reducer(st, { type: 'FEATURE_USE', id: 'p', featureId: 'rage' });
    assert.deepEqual(J(P(st).conditions), ['Raging']);
    assert.match(last(st), /Frightened ends \(Mindless Rage\)/);
  });
  test('Aura of Devotion (7): "You and your allies have Immunity to the Charmed condition"', () => {
    assert.equal(get('entityHasCondition')({ ...pc('Paladin', 7), conditions: ['Charmed'] }, 'Charmed'), false);
    assert.equal(get('entityHasCondition')({ ...pc('Paladin', 6), conditions: ['Charmed'] }, 'Charmed'), true);
  });
  test('Sacred Weapon: taken with the Attack action (no action), for 10 minutes', () => {
    let st = world(pc('Paladin', 3));
    const opt = get('drawerFeatureOptions')(st, P(st)).find(o => o.id === 'channel:sacredWeapon');
    assert.equal(opt.kind, 'freeFeature');
    st = act(st, 'sacredWeapon');
    const m = st.rollModifiers.find(x => x.sourceId === 'sacredWeapon:p');
    assert.equal(m.effect.value, 3);
    assert.equal(P(st).economy.action, false, 'the action is not spent');
    const opt14 = get('drawerFeatureOptions')(world(pc14('Paladin', 3, 'Oath of Devotion')), pc14('Paladin', 3, 'Oath of Devotion')).find(o => o.id === 'channel:sacredWeapon');
    assert.equal(opt14.kind, 'featureUseAction', '2014 keeps the action');
    assert.equal(get('sacredWeaponMinutes')(pc('Paladin', 3)), 10);
    assert.equal(get('sacredWeaponMinutes')(pc14('Paladin', 3, 'Oath of Devotion')), 1);
  });
});

describe('Warrior of the Open Hand: Wholeness of Body', () => {
  test('"roll your Martial Arts die. You regain ... the number rolled plus your Wisdom modifier"; uses equal the Wisdom modifier; a Bonus Action', () => {
    const e = { ...pc('Monk', 6), hp: { current: 10, max: 40 } };
    assert.equal(prog(e).resources.find(r => r.id === 'wholenessOfBody').max, 3);
    assert.equal(get('featureCostKind')('wholenessOfBody', e), 'featureUseBonus');
    let st = world(e);
    st = A.reducer(st, { type: 'FEATURE_USE', id: 'p', featureId: 'wholenessOfBody', rng: () => 0.99 });
    assert.equal(P(st).hp.current, 10 + 8 + 3, 'a d8 at Monk 6, plus 3');
    assert.equal(get('featureCostKind')('wholenessOfBody', pc14('Monk', 6, 'Way of the Open Hand')), 'featureUseAction', '2014 keeps the action');
  });
});

describe('Draconic Sorcery', () => {
  test('Draconic Resilience (3): "Your Hit Point maximum increases by 3, and it increases by 1 whenever you gain another Sorcerer level ... base Armor Class equals 10 plus your Dexterity and Charisma modifiers"', () => {
    assert.equal(get('featureHpMaxBonus')(pc('Sorcerer', 3)), 3);
    assert.equal(get('featureHpMaxBonus')(pc('Sorcerer', 7)), 7);
    assert.equal(get('featureHpMaxBonus')(pc('Sorcerer', 2)), 0);
    const ac = get('resolveArmorClass')(pc('Sorcerer', 3));
    assert.equal(ac.formulaId, 'draconicSorcery');
    assert.equal(ac.ac, 10 + 2 + 3);
    assert.equal(get('resolveArmorClass')(pc14('Sorcerer', 3, 'Draconic Bloodline')).ac, 13 + 2, '2014: 13 + DEX');
  });
  test('Elemental Affinity (6): Resistance to the type, and the Charisma modifier on one damage roll of a spell of that type', () => {
    const e = { ...pc('Sorcerer', 6), featureChoices: { elementalAffinity: 'Fire' } };
    assert.ok(get('damageModsOf')(e).resist.has('fire'));
    const fb = get('applyCasterSpellFeatures')(get('librarySpellNamed')('Fireball', '2024'), e);
    assert.equal(fb.elementalAffinity, 3);
    assert.equal(fb.dmg.parts[0].flat, 3);
    assert.equal(get('applyCasterSpellFeatures')(get('librarySpellNamed')('Ray of Frost', '2024'), e).elementalAffinity, undefined);
  });
});

describe('Fiend Patron, Thief, Evoker, College of Lore', () => {
  test('Fiendish Resilience (10): "Choose one damage type, other than Force ... You have Resistance to that damage type"', () => {
    const e = { ...pc('Warlock', 10), restChoices: { fiendishResilience: 'psychic' } };
    assert.ok(get('damageModsOf')(e).resist.has('psychic'));
    assert.ok(!get('damageModsOf')({ ...e, restChoices: { fiendishResilience: 'force' } }).resist.has('force'));
    assert.match(H.renderToString(get('RestChoicesBlock'), { entity: e, canEdit: true, onField: () => {} }), /aria-label="Fiendish Resilience"/);
  });
  test('Second-Story Work (3): "a Climb Speed equal to your Speed"; the jump uses Dexterity', () => {
    const e = { ...pc('Rogue', 3), stats: { str: 8, dex: 18, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.equal(get('climbSpeedOf')(e), 30);
    assert.equal(get('jumpDistances')(e).longJump, 18);
    assert.equal(get('climbSpeedOf')(pc14('Rogue', 3, 'Thief')), 0, '2014 Thief unchanged');
  });
  test('Use Magic Device (13): "You can attune to up to four magic items at once."', () => {
    assert.equal(get('attunementLimitOf')(pc('Rogue', 13)), 4);
    assert.equal(get('attunementLimitOf')(pc('Rogue', 12)), 3);
  });
  test('Empowered Evocation (10): the Intelligence modifier on a Wizard Evocation spell\u2019s damage', () => {
    const fb = get('librarySpellNamed')('Fireball', '2024');
    assert.equal(get('applyCasterSpellFeatures')(fb, pc('Wizard', 10)).empoweredEvocation, 3);
    assert.equal(get('applyCasterSpellFeatures')(fb, pc('Wizard', 9)).empoweredEvocation, undefined);
  });
  test('Magical Discoveries (6): two spells from the Cleric, Druid or Wizard lists, and two more known', () => {
    const lib = (n) => ({ ...get('librarySpellNamed')(n, '2024'), id: n });
    const offList = ['Shield', 'Magic Missile', 'Burning Hands'].map(lib);
    for (const s of offList) assert.ok(!(s.classes || []).includes('Bard'), s.name);
    const e = { ...pc('Bard', 6), spellbook: offList };
    assert.deepEqual(offList.map(s => get('spellListEligible')(e, s).ok), [true, true, false]);
    assert.equal(get('spellListEligible')({ ...pc('Bard', 5), spellbook: offList }, offList[0]).ok, false, 'not before 6');
    assert.equal(get('knownLimitOf')(pc('Bard', 6)) - get('knownLimitOf')(pc('Bard', 6, { subclass: null })), 2);
  });
});

describe('2014 unchanged', () => {
  test('no 2014 subclass gains an always-prepared spell, an immunity or a resistance', () => {
    for (const [cls, rec] of Object.entries(CP14)) for (const sub of Object.keys(rec.subclasses || {})) {
      const e = { ...pc14(cls, 20, sub), conditions: ['Charmed', 'Poisoned', 'Raging'], restChoices: { circleLand: 'Arid', fiendishResilience: 'fire' } };
      assert.deepEqual(J(get('alwaysPreparedOf')(e)), [], sub);
      assert.deepEqual(J(get('featureConditionImmunities')(e)), [], sub);
      assert.deepEqual(J(get('featureDamageResistances')(e)), [], sub);
    }
  });
});
