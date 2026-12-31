'use strict';
// ============================================================================
// R10: THE 2024 CASTER CLASSES (v26.151, CONTRACT 11oq)
// ----------------------------------------------------------------------------
// The Bard, Cleric, Druid, Sorcerer, Warlock and Wizard of SRD 5.2.1,
// "Classes", each checked against its Features table and feature text, with
// the section named beside each test. Wild Shape keeps the druid's own hit
// points and gives temporary ones, from a list of known forms; Wild Companion
// and Wild Resurgence spend and trade slots and uses. A 2014 character keeps
// the 2014 class at any table.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const J = (v) => JSON.parse(JSON.stringify(v));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const C = get('RULESET_CONTEXT');
const CP24 = get('CLASS_PROGRESSION_2024');
const CP14 = get('CLASS_PROGRESSION');
const edOf = (r) => get('contentEditionOf')(r);
const withRender = (id, fn) => { const prev = C.render; C.render = id; try { return fn(); } finally { C.render = prev; } };
const prog = (e) => get('resolveProgression')(e);

const CASTERS = ['Bard', 'Cleric', 'Druid', 'Sorcerer', 'Warlock', 'Wizard'];
const pc = (cls, level, over = {}) => get('applyLevelUp')({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2024', class: cls, level: Math.max(1, level - 1),
  classes: [{ class: cls, level: Math.max(1, level - 1) }], hp: { current: 30, max: 30 }, ac: 12, conditions: [],
  stats: { str: 10, dex: 14, con: 14, int: 16, wis: 16, cha: 16 }, speeds: { walk: 30 }, speed: 30, darkvision: 0,
  economy: A.baseEconomy(), items: [], spellbook: [], featureUses: {}, sizeCategory: 'Medium', faction: 'party',
  weaponProfs: { simple: true, martial: false, specific: [] }, ...over }, { level, ...(over.choices ? { choices: over.choices } : {}) });
const pc14 = (cls, level, over = {}) => pc(cls, level, { ruleset: '2014', ...over });
const resMax = (e, id) => prog(e).resources.find(r => r.id === id)?.max;
const column = (cls, fn) => Array.from({ length: 20 }, (_, i) => fn(pc(cls, i + 1), cls));
const foe = (o = {}) => ({ id: 'o', name: 'Ghoul', type: 'Monster', faction: 'foes', creatureType: 'undead', cr: '1', conditions: [],
  hp: { current: 40, max: 40 }, ac: 5, stats: { wis: 1, con: 1 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const world = (p, { rules = 'dnd5e-2024', combat = false, others = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rules };
  st.entities = { p, o: foe(), ...others };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.clockHours = 10;
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const act = (st, actionId, details = {}, o = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId, isDM: true, details, ...o });
const P = (st) => st.entities.p;
const last = (st) => st.chat.at(-1).text;
const left = (e, id) => get('featureUsesLeft')(e, id);

describe('SRD 5.2.1, Classes: the six casters, each a 2024 record', () => {
  test('all twelve classes have a 2024 record; the casters are edition 2024, source SRD 5.2.1, subclass at 3', () => {
    assert.equal(Object.keys(CP24).length, 12);
    for (const c of CASTERS) {
      assert.equal(edOf(CP24[c]), '2024', c);
      assert.equal(CP24[c].source, 'srd-5.2.1', c);
      // "Level 3: <Class> Subclass" in each Features table
      assert.equal(CP24[c].subclassLevel, 3, c);
      assert.equal(CP24[c].subclassLabel, `${c} Subclass`, c);
      // "You gain this feature again at <Class> levels 8, 12, and 16"; Epic Boon at 19
      assert.deepEqual(J(CP24[c].asiLevels), [4, 8, 12, 16, 19], c);
      assert.deepEqual(J((CP24[c].levels[19] || []).map(f => f.name)), ['Epic Boon'], c);
    }
    assert.equal(CP14.Cleric.subclassLevel, 1, '2014 keeps its own');
  });
  test('every feature says what the app does and what the table does', () => {
    for (const c of CASTERS) for (const fs2 of Object.values(CP24[c].levels)) for (const f of fs2) assert.ok(f.auto || f.manual, `${c}: ${f.name}`);
  });
  test('the Class Features column, level by level', () => {
    const names = (c, L) => (CP24[c].levels[L] || []).map(f => f.name);
    assert.deepEqual(J(names('Bard', 2)), ['Expertise', 'Jack of All Trades']);
    assert.deepEqual(J(names('Bard', 10)), ['Magical Secrets']);
    assert.deepEqual(J(names('Cleric', 5)), ['Sear Undead']);
    assert.deepEqual(J(names('Cleric', 7)), ['Blessed Strikes']);
    assert.deepEqual(J(names('Druid', 2)), ['Wild Shape', 'Wild Companion']);
    assert.deepEqual(J(names('Druid', 5)), ['Wild Resurgence']);
    assert.deepEqual(J(names('Sorcerer', 1)), ['Spellcasting', 'Innate Sorcery']);
    assert.deepEqual(J(names('Sorcerer', 7)), ['Sorcery Incarnate']);
    assert.deepEqual(J(names('Warlock', 9)), ['Eldritch Invocations (+1)', 'Contact Patron']);
    assert.deepEqual(J(names('Wizard', 1)), ['Spellcasting', 'Ritual Adept', 'Arcane Recovery']);
    assert.deepEqual(J(names('Wizard', 5)), ['Memorize Spell']);
  });
});

describe('the spell columns of each Features table', () => {
  test('Prepared Spells: Bard, Cleric and Druid agree; Sorcerer, Warlock and Wizard each differ', () => {
    const full = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
    assert.deepEqual(column('Bard', (e, c) => get('spellsKnownForClass')(e, c)), full);
    assert.deepEqual(column('Cleric', (e, c) => get('preparedLimitForClass')(e, c)), full);
    assert.deepEqual(column('Druid', (e, c) => get('preparedLimitForClass')(e, c)), full);
    assert.deepEqual(column('Sorcerer', (e, c) => get('spellsKnownForClass')(e, c)), [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]);
    assert.deepEqual(column('Warlock', (e, c) => get('spellsKnownForClass')(e, c)), [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]);
    assert.deepEqual(column('Wizard', (e, c) => get('preparedLimitForClass')(e, c)), [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25]);
  });
  test('a list changed only on gaining a level is kept as the spells known, and called Prepared', () => {
    // Bard, Sorcerer, Warlock: "Whenever you gain a <Class> level, you can replace one spell on your list"
    for (const c of ['Bard', 'Sorcerer', 'Warlock']) {
      assert.equal(get('preparedLimitForClass')(pc(c, 3), c), null, c);
      assert.equal(get('knownAsPreparedOf')(pc(c, 3)), true, c);
    }
    // Cleric, Druid, Wizard: "Whenever you finish a Long Rest, you can change your list"
    for (const c of ['Cleric', 'Druid', 'Wizard']) {
      assert.equal(get('spellsKnownForClass')(pc(c, 3), c), null, c);
      assert.equal(get('knownAsPreparedOf')(pc(c, 3)), false, c);
    }
    assert.equal(get('knownAsPreparedOf')(pc14('Bard', 3)), false, '2014 knows its spells');
    assert.equal(get('spellsKnownForClass')(pc14('Sorcerer', 2), 'Sorcerer'), 3, '2014 Sorcerer table');
  });
  test('the Cantrips column: one more at 4 and at 10', () => {
    const at = (c) => [1, 4, 10].map(L => get('cantripsKnownForClass')(pc(c, L), c));
    assert.deepEqual(at('Bard'), [2, 3, 4]);
    assert.deepEqual(at('Cleric'), [3, 4, 5]);
    assert.deepEqual(at('Druid'), [2, 3, 4]);
    assert.deepEqual(at('Sorcerer'), [4, 5, 6]);
    assert.deepEqual(at('Warlock'), [2, 3, 4]);
    assert.deepEqual(at('Wizard'), [3, 4, 5]);
  });
  test('spell slots: the full casters read the 2014 full-caster rows; Pact Magic its Spell Slots and Slot Level columns', () => {
    const slots = (e) => J(get('spellSlotsMaxFor')(e));
    assert.deepEqual(slots(pc('Wizard', 1)), { 1: 2 });
    assert.deepEqual(slots(pc('Cleric', 3)), { 1: 4, 2: 2 });
    assert.deepEqual(slots(pc('Druid', 18)), { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 1, 7: 1, 8: 1, 9: 1 });
    assert.deepEqual(slots(pc('Bard', 20)), { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 });
    const pact = (L) => J(get('pactMagicFor')(pc('Warlock', L)));
    assert.deepEqual([1, 2, 3, 5, 7, 9, 11, 17].map(pact), [{ slots: 1, level: 1 }, { slots: 2, level: 1 }, { slots: 2, level: 2 }, { slots: 2, level: 3 },
      { slots: 2, level: 4 }, { slots: 2, level: 5 }, { slots: 3, level: 5 }, { slots: 4, level: 5 }]);
  });
  test('"Multiclassing": all of your levels in the full casters, combined', () => {
    const mc = { ...pc('Cleric', 3), classes: [{ class: 'Cleric', level: 3 }, { class: 'Wizard', level: 2 }], level: 5 };
    assert.deepEqual(J(get('spellSlotsMaxFor')(mc)), { 1: 4, 2: 3, 3: 2 });
  });
});

describe('SRD 5.2.1, Bard', () => {
  test('Bardic Inspiration: Charisma modifier uses, a Long Rest; Font of Inspiration (5) a Short Rest; the Bardic Die column', () => {
    assert.equal(resMax(pc('Bard', 1), 'bardicInspiration'), 3);
    assert.equal(prog(pc('Bard', 4)).resources.find(r => r.id === 'bardicInspiration').recharge, 'long');
    assert.equal(prog(pc('Bard', 5)).resources.find(r => r.id === 'bardicInspiration').recharge, 'short');
    assert.deepEqual([1, 5, 10, 15].map(L => get('bardicDieOf')(pc('Bard', L))), [6, 8, 10, 12]);
  });
  test('Expertise at 2 and 9 (2014: 3 and 10)', () => {
    const ids = (e) => prog(e).choices.filter(c => c.kind === 'expertise').map(c => c.id);
    assert.deepEqual(J(ids(pc('Bard', 2))), ['bardExpertise1']);
    assert.deepEqual(J(ids(pc('Bard', 9))), ['bardExpertise1', 'bardExpertise2']);
    assert.deepEqual(J(ids(pc14('Bard', 2))), []);
  });
  test('Level 10: Magical Secrets, "the Bard, Cleric, Druid, and Wizard spell lists"', () => {
    const bless = { name: 'Bless', level: 1, classes: ['Cleric', 'Paladin'] };
    assert.equal(get('spellListEligible')(pc('Bard', 9), bless).ok, false);
    assert.equal(get('spellListEligible')(pc('Bard', 10), bless).ok, true);
    assert.equal(get('spellListEligible')(pc14('Bard', 10), bless).ok, false, '2014 has no such feature at 10');
  });
});

describe('SRD 5.2.1, Cleric', () => {
  test('the Channel Divinity column (2, 3 at 6, 4 at 18); one comes back on a Short Rest', () => {
    assert.deepEqual([2, 5, 6, 17, 18, 20].map(L => resMax(pc('Cleric', L), 'channelDivinity')), [2, 2, 3, 3, 4, 4]);
    assert.equal(prog(pc('Cleric', 2)).resources.find(r => r.id === 'channelDivinity').shortRegain, 1);
  });
  test('Level 1: Divine Order. Protector: Martial weapons and Heavy armor; Thaumaturge: a cantrip and WIS on Arcana and Religion', () => {
    const prot = pc('Cleric', 1, { choices: { divineOrder: 'Protector' } });
    assert.equal(get('armorProfsFor')(prot).heavy, true);
    assert.equal(get('weaponProficient')(prot, { name: 'Longsword', category: 'martial' }), true);
    const plain = pc('Cleric', 1);
    assert.equal(get('armorProfsFor')(plain).heavy, false);
    assert.equal(get('weaponProficient')(plain, { name: 'Longsword', category: 'martial' }), false);
    const th = pc('Cleric', 1, { choices: { divineOrder: 'Thaumaturge' } });
    assert.equal(get('cantripsKnownForClass')(th, 'Cleric'), 4);
    assert.equal(get('skillCheckMod')(th, 'Religion') - get('skillCheckMod')(plain, 'Religion'), 3, 'WIS 16: +3');
    assert.equal(get('skillCheckMod')(th, 'History'), get('skillCheckMod')(plain, 'History'));
    const lowWis = pc('Cleric', 1, { choices: { divineOrder: 'Thaumaturge' }, stats: { str: 10, dex: 10, con: 10, int: 10, wis: 8, cha: 10 } });
    assert.equal(get('classOrderCheckBonus')(lowWis, 'Arcana'), 1, '"(minimum of +1)"');
  });
  test('Divine Spark: 1d8 + WIS (2d8 at 7, 3d8 at 13, 4d8 at 18), healing or damage with a Constitution save for half', () => {
    assert.deepEqual([2, 7, 13, 18].map(L => get('divineSparkDice')(pc('Cleric', L))), [1, 2, 3, 4]);
    const M = get('DIVINE_SPARK_MODES');
    const hurt = { ...foe({ id: 'a', name: 'Ally', faction: 'party', creatureType: 'humanoid' }), hp: { current: 10, max: 40 } };
    let st = world(pc('Cleric', 7), { others: { a: hurt } });
    st.tokens.ta = { id: 'ta', entityId: 'a', mapId: 'm', x: 50, y: 50 };
    const healed = act(st, 'divineSpark', { mode: M.heal, targetId: 'a' }, { rng: () => 0.5 });
    assert.equal(healed.entities.a.hp.current, 10 + 5 + 5 + 3, '2d8 at 5 each + 3');
    assert.equal(left(P(healed), 'channelDivinity'), 2);
    const hit = act(st, 'divineSpark', { mode: M.radiant, targetId: 'o' }, { rng: () => 0.5 });
    assert.ok(hit.entities.o.hp.current < 40);
    assert.match(last(hit), /radiant damage/);
    assert.equal(hit.entities.o.hp.current, 40 - 13, 'a failed save: all 13');
    st = { ...st, entities: { ...st.entities, o: { ...st.entities.o, stats: { con: 30 } } } };
    const half = act(st, 'divineSpark', { mode: M.necrotic, targetId: 'o' }, { rng: () => 0.5 });
    assert.equal(half.entities.o.hp.current, 40 - 6, '"half as much damage (round down)"');
    assert.ok(get('channelDivinityOptionsFor')(pc('Cleric', 2)).includes('divineSpark'));
    assert.ok(!get('channelDivinityOptionsFor')(pc14('Cleric', 2)).includes('divineSpark'), 'not a 2014 option');
  });
  test('Turn Undead: Frightened and Incapacitated for a minute, until damage; Sear Undead (5) Radiant first; no Destroy Undead', () => {
    const st = world(pc('Cleric', 8));
    const out = act(st, 'turnUndead', {}, { rng: () => 0.5 });
    const g = out.entities.o;
    assert.ok(g.conditions.includes('Frightened') && g.conditions.includes('Incapacitated'));
    assert.ok(!g.conditions.includes('Turned'));
    assert.ok(g.conditionTimers.every(t => t.endsOnDamage));
    assert.equal(g.hp.current, 40 - 5 * 3, 'three d8s (WIS +3), rolled once, and alive: not destroyed at 8');
    const old = act(world(pc14('Cleric', 8)), 'turnUndead', {}, { rng: () => 0.5 }).entities.o;
    assert.equal(old.hp.current, 0, '2014: Destroy Undead (CR 1) at 8');
    const old2 = act(world(pc14('Cleric', 2)), 'turnUndead', {}, { rng: () => 0.5 }).entities.o;
    assert.ok(old2.conditions.includes('Turned'), '2014 keeps Turned');
  });
  test('Level 7: Blessed Strikes, Potent Spellcasting: "Add your Wisdom modifier to the damage you deal with any Cleric cantrip"', () => {
    const flame = get('STANDARD_SPELLS').find(s => s.name === 'Sacred Flame');
    const flat = (sp) => get('spellDamageParts')(sp.dmg)[0].flat || 0;
    const potent = pc('Cleric', 7, { choices: { blessedStrikes: 'Potent Spellcasting' } });
    assert.equal(flat(get('applyCasterSpellFeatures')(flame, potent)) - flat(flame), 3);
    const strike = pc('Cleric', 7, { choices: { blessedStrikes: 'Divine Strike' } });
    assert.equal(flat(get('applyCasterSpellFeatures')(flame, strike)), flat(flame));
    const fire = get('STANDARD_SPELLS').find(s => s.name === 'Fire Bolt');
    assert.equal(flat(get('applyCasterSpellFeatures')(fire, potent)), flat(fire), 'not a Cleric cantrip');
  });
});

describe('SRD 5.2.1, Druid: Wild Shape', () => {
  const druid = (L, o = {}) => pc('Druid', L, o);
  const forms = (d) => Object.fromEntries(get('wildShapeForms')(world(d), d).map(f => [f.id, f.ok]));
  test('the Wild Shape column (2, 3 at 6, 4 at 17); one back on a Short Rest; a Bonus Action', () => {
    assert.deepEqual([2, 5, 6, 16, 17, 20].map(L => resMax(druid(L), 'wildShape')), [2, 2, 3, 3, 4, 4]);
    assert.equal(prog(druid(2)).resources.find(r => r.id === 'wildShape').shortRegain, 1);
    assert.equal(get('featureCostKind')('wildShape', druid(2)), 'featureUseBonus');
    assert.equal(get('featureCostKind')('wildShape', pc14('Druid', 2)), 'featureUseAction', '2014: an action');
  });
  test('the Beast Shapes table: 4 forms CR 1/4, 6 at 4 CR 1/2, 8 at 8 CR 1 with a Fly Speed; swimming is no bar', () => {
    const lim = (L) => { const l = get('wildShapeLimits')(druid(L)); return [l.known, l.cr, l.fly]; };
    assert.deepEqual([lim(2), lim(4), lim(8)], [[4, 0.25, false], [6, 0.5, false], [8, 1, true]]);
    const f2 = forms(druid(2));
    // v26.157: a 2024 druid at a 2024 table takes the SRD 5.2.1 frog; the 2014 one is not offered (R12a, 11ow)
    assert.deepEqual([f2['bnb:bank_vole'], f2['bnb:house_spider'], f2['srd24:familiar-frog'], f2['bnb:robin'], f2['bnb:natterjack_toad']], [true, true, true, false, false]);
    assert.equal(f2['srd:frog'], undefined);
    assert.equal(forms(pc14('Druid', 2))['srd:frog'], false, '2014: no swimming speed before Druid 4');
    assert.equal(forms(druid(4))['bnb:natterjack_toad'], true);
    assert.equal(forms(druid(4))['bnb:blue_tit'], false);
    assert.equal(forms(druid(8))['bnb:blue_tit'], true);
  });
  test('"Known Forms": a form is learned when first taken, up to the table\'s count', () => {
    let st = world(druid(2));
    st = act(st, 'wildShape', { form: 'bnb:bank_vole' });
    assert.deepEqual(J(P(st).wildShapeKnown), ['bnb:bank_vole']);
    assert.match(last(st), /known forms \(1 of 4\)/);
    const full = druid(2, { wildShapeKnown: ['bnb:bank_vole', 'bnb:house_spider', 'srd:frog', 'srd:rat'] });
    const why = get('wildShapeForms')(world(full), full);
    assert.equal(why.find(f => f.id === 'bnb:bank_vole').known, true);
    const spider = why.find(f => f.id === 'srd:cat') || why.find(f => f.ok === false && /known forms/.test(f.why || ''));
    assert.ok(spider && /not one of your 4 known forms/.test(spider.why));
    const r = A.adjudicateIntent(world(full), A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'standard',
      options: { actionId: 'wildShape', details: { form: spider.id } } }), { isDM: false });
    assert.equal(r.apply.length, 0, 'the host refuses a fifth form');
  });
  test('"Temporary Hit Points ... equal to your Druid level"; the druid keeps its own Hit Points', () => {
    let st = world(druid(5));
    st = act(st, 'wildShape', { form: 'bnb:bank_vole' });
    assert.equal(P(st).hp.current, 30);
    assert.equal(P(st).hp.max, 30);
    assert.equal(P(st).tempHp, 5);
    assert.equal(P(st).stats.str, 2, 'the beast\'s Strength');
    assert.equal(P(st).stats.wis, 16, 'the druid\'s Wisdom');
    assert.equal(P(st).wildShape.model, 'tempHp');
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'p', delta: -8 });
    assert.equal(P(st).tempHp, 0);
    assert.equal(P(st).hp.current, 27, 'the temporary 5 first, then 3 of the druid\'s');
    assert.ok(P(st).wildShape, 'still a vole');
    st = act(st, 'revertWildShape');
    assert.equal(P(st).hp.current, 27, 'hit points stay on leaving the form');
    assert.equal(P(st).stats.str, 10);
  });
  test('at 0 Hit Points the form ends ("until you ... have the Incapacitated condition")', () => {
    let st = act(world(druid(5)), 'wildShape', { form: 'bnb:bank_vole' });
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'p', delta: -100 });
    assert.equal(P(st).wildShape, null);
    assert.equal(P(st).hp.current, 0);
    assert.match(st.chat.map(c => c.text).join(' '), /drops to 0 hit points and leaves the .* form/);
  });
  test('2014 keeps the beast\'s hit points as the pool', () => {
    let st = act(world(pc14('Druid', 2), { rules: 'dnd5e-2014' }), 'wildShape', { form: 'bnb:bank_vole' });
    assert.equal(P(st).hp.max, 3);
    assert.equal(P(st).wildShape.model, undefined);
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'p', delta: -5 });
    assert.equal(P(st).wildShape, null);
    assert.equal(P(st).hp.current, 28, 'the excess 2 carries over');
  });
  test('the duration, half the Druid level in hours, and no spells in the form until Beast Spells (18)', () => {
    const st = act(world(druid(6)), 'wildShape', { form: 'bnb:bank_vole' });
    assert.equal(P(st).wildShape.expiresAtHour, 13);
    assert.equal(get('wildShapeCanCast')(P(st)), false);
    const st18 = act(world(druid(18)), 'wildShape', { form: 'bnb:bank_vole' });
    assert.equal(get('wildShapeCanCast')(P(st18)), true);
  });
});

describe('SRD 5.2.1, Druid: Wild Companion, Wild Resurgence and Primal Order', () => {
  const druid = (L, o = {}) => pc('Druid', L, o);
  const Pay = get('WILD_COMPANION_PAY');
  test('Level 2: Wild Companion, "expend a spell slot or a use of Wild Shape to cast the Find Familiar spell"', () => {
    const viaUse = act(world(druid(2)), 'wildCompanion', { pay: Pay.use });
    assert.equal(left(P(viaUse), 'wildShape'), 1);
    assert.match(last(viaUse), /Find Familiar/);
    const viaSlot = act(world(druid(3)), 'wildCompanion', { pay: Pay.slot, level: 2 });
    assert.equal(P(viaSlot).spellSlotsUsed[2], 1);
    assert.equal(left(P(viaSlot), 'wildShape'), 2);
    assert.equal(get('casterActionProblem')(world(pc14('Druid', 2)), pc14('Druid', 2), 'wildCompanion', { pay: Pay.use }).reason, 'Wren does not have Wild Companion');
  });
  test('Level 5: Wild Resurgence: a slot for a use when none is left, once a turn; a use for a level 1 slot, once a Long Rest', () => {
    const spent = { ...druid(5) };
    spent.featureUses = { ...spent.featureUses, wildShape: { ...spent.featureUses.wildShape, used: 2 } };
    const prob = (st, e, id, d) => get('casterActionProblem')(st, e, id, d);
    assert.match(prob(world(druid(5)), druid(5), 'wildResurgenceUse', { level: 1 }).reason, /still left/);
    let st = world(spent, { combat: true });
    st = act(st, 'wildResurgenceUse', { level: 3 });
    assert.equal(left(P(st), 'wildShape'), 1);
    assert.equal(P(st).spellSlotsUsed[3], 1);
    const again = { ...P(st), featureUses: { ...P(st).featureUses, wildShape: { ...P(st).featureUses.wildShape, used: 2 } } };
    assert.match(prob({ ...st, entities: { ...st.entities, p: again } }, again, 'wildResurgenceUse', { level: 1 }).reason, /already/);
    let s2 = act(world(druid(5)), 'wildResurgenceSlot');
    assert.equal(left(P(s2), 'wildShape'), 1);
    assert.equal(P(s2).createdSlots[1], 1);
    assert.equal(get('spellSlotsMaxFor')(P(s2))[1], 5);
    assert.match(prob(s2, P(s2), 'wildResurgenceSlot', {}).reason, /Long Rest|already traded/);
  });
  test('Level 1: Primal Order. Warden: Medium armor and Martial weapons; Magician: a cantrip and WIS on Arcana and Nature', () => {
    const w = druid(1, { choices: { primalOrder: 'Warden' } });
    assert.equal(get('armorProfsFor')(w).medium, true);
    assert.equal(get('weaponProficient')(w, { name: 'Scimitar', category: 'martial' }), true);
    const m = druid(1, { choices: { primalOrder: 'Magician' } });
    assert.equal(get('cantripsKnownForClass')(m, 'Druid'), 3);
    assert.equal(get('classOrderCheckBonus')(m, 'Nature'), 3);
    assert.equal(get('classOrderCheckBonus')(m, 'Religion'), 0);
  });
});

describe('SRD 5.2.1, Sorcerer', () => {
  test('Font of Magic: the Sorcery Points column, and "Creating Spell Slots" with its minimum Sorcerer level', () => {
    assert.deepEqual([2, 5, 20].map(L => resMax(pc('Sorcerer', L), 'sorceryPoints')), [2, 5, 20]);
    const sor = pc('Sorcerer', 4);
    const prob = (e, level) => get('flexibleCastingProblem')(e, { mode: get('FLEX_MODES').toSlot, level });
    assert.match(prob(sor, 3)?.reason || '', /needs Sorcerer level 5/);
    assert.equal(prob(pc('Sorcerer', 5), 3), null);
    const old = pc14('Sorcerer', 4);
    assert.ok(!/needs Sorcerer level/.test(prob(old, 3)?.reason || ''), '2014: no minimum level');
  });
  test('Metamagic: two at 2, two more at 10 and at 17, from ten options; Heightened 2 points, Twinned 1', () => {
    const picks = (L) => prog(pc('Sorcerer', L)).choices.filter(c => c.kind === 'metamagic').reduce((n, c) => n + c.pick, 0);
    assert.deepEqual([2, 10, 17].map(picks), [2, 4, 6]);
    assert.equal(CP24.Sorcerer.levels[2][1].choices[0].from.length, 10);
    assert.equal(get('metamagicCostOf')(pc('Sorcerer', 5), 'heightened', 3), 2);
    assert.equal(get('metamagicCostOf')(pc('Sorcerer', 5), 'twinned', 3), 1);
    assert.equal(get('metamagicCostOf')(pc14('Sorcerer', 5), 'heightened', 3), 3, '2014 costs');
    assert.equal(get('metamagicCostOf')(pc14('Sorcerer', 5), 'twinned', 3), 3);
  });
  test('Innate Sorcery: twice per Long Rest, a Bonus Action', () => {
    assert.equal(resMax(pc('Sorcerer', 1), 'innateSorcery'), 2);
    assert.equal(get('featureCostKind')('innateSorcery', pc('Sorcerer', 1)), 'featureUseBonus');
  });
});

describe('SRD 5.2.1, Warlock', () => {
  test('the Eldritch Invocations column, and each option by its prerequisite level', () => {
    const count = (L) => prog(pc('Warlock', L)).choices.filter(c => c.kind === 'invocation').reduce((n, c) => n + c.pick, 0);
    assert.deepEqual([1, 2, 5, 7, 9, 12, 15, 18, 20].map(count), [1, 3, 5, 6, 7, 8, 9, 10, 10]);
    const at1 = CP24.Warlock.levels[1][0].choices[0].from;
    assert.ok(at1.includes('Pact of the Blade') && at1.includes('Armor of Shadows') && !at1.includes('Agonizing Blast'));
    assert.ok(CP24.Warlock.levels[5][0].choices[0].from.includes('Thirsting Blade'));
    assert.equal(Object.keys(get('INVOCATION_LEVELS_2024')).length, 28);
  });
  test('the pacts are invocations: Pact of the Blade and Thirsting Blade at 5', () => {
    const w = pc('Warlock', 5, { choices: { invocations: ['Pact of the Blade'], invocations2: ['Devil\u2019s Sight', 'Eldritch Mind'], invocations5: ['Thirsting Blade', 'Agonizing Blast'] } });
    assert.equal(get('pactBoonOf')(w), 'Pact of the Blade');
    assert.equal(get('thirstingBladeActive')(w), true);
  });
  test('Magical Cunning: half the maximum (round up), once per Long Rest; Eldritch Master (20): all', () => {
    const w = { ...pc('Warlock', 11), pactSlots: { used: 3 } };
    assert.equal(get('magicalCunningRegain')(w), 2, '3 slots: up to 2');
    const st = act(world(w), 'magicalCunning');
    assert.equal(P(st).pactSlots.used, 1);
    assert.equal(left(P(st), 'magicalCunning'), 0);
    assert.match(get('casterActionProblem')(st, P(st), 'magicalCunning', {}).reason, /used/);
    assert.equal(get('magicalCunningRegain')({ ...pc('Warlock', 20), pactSlots: { used: 4 } }), 4);
  });
});

describe('SRD 5.2.1, Wizard', () => {
  test('Level 2: Scholar, Expertise in one of six skills', () => {
    const ch = prog(pc('Wizard', 2)).choices.find(c => c.id === 'wizardScholar');
    assert.deepEqual(J(ch.from), ['Arcana', 'History', 'Investigation', 'Medicine', 'Nature', 'Religion']);
    assert.equal(ch.kind, 'expertise');
    // the level panel offers only those, of the skills the wizard is proficient in
    const w = pc('Wizard', 2, { skillProfs: { Arcana: 'proficient', Athletics: 'proficient', History: 'proficient' } });
    const html = withRender('2024', () => H.renderToString(get('LevelUpPanel'), { entity: w, canEdit: true, onField: () => {} }));
    const block = html.slice(html.indexOf('Scholar'));
    assert.match(block, />Arcana<\/button>/);
    assert.match(block, />History<\/button>/);
    assert.doesNotMatch(block.slice(0, block.indexOf('</div></div>') + 12), />Athletics<\/button>/);
  });
  test('Level 1: Ritual Adept, "You needn\'t have the spell prepared"', () => {
    const alarm = { name: 'Alarm', level: 1, ritual: true, classes: ['Wizard'], prepared: false };
    assert.equal(get('preparationCheck')(pc('Wizard', 1), alarm, { asRitual: true }).ok, true);
    assert.equal(get('preparationCheck')(pc('Wizard', 1), alarm, {}).ok, false, 'not as a ritual');
    assert.equal(get('preparationCheck')(pc14('Wizard', 1), alarm, { asRitual: true }).ok, false, '2014 unchanged');
  });
});

describe('the host, the coverage and the doors', () => {
  test('every class resource has a use, in both rulesets; a use that works only through its action says so', () => {
    assert.deepEqual(J(get('featureEffectCoverage')().missing), []);
    let st = world(pc('Warlock', 2));
    st = A.reducer(st, { type: 'FEATURE_USE', id: 'p', featureId: 'magicalCunning' });
    assert.equal(left(P(st), 'magicalCunning'), 1, 'not spent for nothing');
    assert.match(last(st), /Magical Cunning is in the action list/);
  });
  test('a player\'s Wild Companion goes through the host, which checks it', () => {
    const Pay = get('WILD_COMPANION_PAY');
    const ok = A.adjudicateIntent(world(pc('Druid', 2)), A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'standard',
      options: { actionId: 'wildCompanion', details: { pay: Pay.use } } }), { isDM: false });
    assert.equal(ok.apply[0]?.type, 'STANDARD_ACTION', ok.result.explanation);
    const no = A.adjudicateIntent(world(pc('Druid', 2)), A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'standard',
      options: { actionId: 'wildCompanion', details: { pay: Pay.slot, level: 3 } } }), { isDM: false });
    assert.equal(no.apply.length, 0);
  });
  test('the action list: Wild Companion, Wild Resurgence, Magical Cunning, Divine Spark, each to its form', () => {
    const ids = (e) => get('drawerFeatureOptions')(world(e), e).map(o => o.id);
    assert.ok(ids(pc('Druid', 5)).includes('druid:wildCompanion'));
    assert.ok(ids(pc('Druid', 5)).includes('druid:wildResurgenceUse'));
    assert.ok(ids(pc('Druid', 5)).includes('feature:wildResurgence'));
    assert.ok(!ids(pc14('Druid', 5)).includes('druid:wildCompanion'));
    assert.ok(ids(pc('Warlock', 2)).includes('feature:magicalCunning'));
    assert.ok(ids(pc('Cleric', 2)).includes('channel:divineSpark'));
    const flow = (id) => get('workflowForOption')(world(pc('Druid', 5)), { id }, { entityId: 'p' })?.props?.actionId;
    assert.deepEqual(['druid:wildCompanion', 'druid:wildResurgenceUse', 'feature:wildResurgence', 'feature:magicalCunning'].map(flow),
      ['wildCompanion', 'wildResurgenceUse', 'wildResurgenceSlot', 'magicalCunning']);
  });
  test('the sheet: the known forms, each with Forget; the field is the player\'s, behind the level lock', () => withRender('2024', () => {
    const d = pc('Druid', 2, { wildShapeKnown: ['bnb:bank_vole'] });
    let patch = null;
    const html = H.renderToString(get('WildShapeFormsBlock'), { entity: d, state: world(d), canEdit: true, onField: (p) => { patch = p; } });
    assert.match(html, /Wild Shape forms/);
    assert.match(html, /1 \/ 4/);
    assert.match(html, /Forget Bank Vole|aria-label="Forget [^"]+"/);
    assert.equal(get('fieldCategory')('wildShapeKnown'), 'build');
    assert.equal(get('sheetLockGroupOf')('wildShapeKnown').id, 'levelUp');
    void patch;
  }));
  test('the class picker at a 2024 table lists all twelve unlabelled', () => withRender('2024', () => {
    const html = H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} });
    for (const c of CASTERS) assert.match(html, new RegExp(`<option value="${c}">${c}</option>`));
  }));
  test('the source names each SRD 5.2.1 section it follows', () => {
    assert.match(SRC, /SRD 5\.2\.1, "Classes": the Bard, Cleric, Druid, Sorcerer, Warlock and Wizard/);
    assert.match(SRC, /SRD 5\.2\.1 Druid, Wild Shape: the Beast Shapes table/);
    assert.match(SRC, /SRD 5\.2\.1 Druid 2, Wild Companion/);
  });
});
