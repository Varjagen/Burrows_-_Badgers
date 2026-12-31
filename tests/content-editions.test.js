'use strict';
// v26.109: edition and source on every content record (CONTRACT 11na).
//
// Every class, subclass, species, background, feat, spell, item, monster and
// condition says which ruleset it is written for ('2014', '2024' or
// 'shared') and where it comes from (SRD 5.1, SRD 5.2.1, this setting, not in
// either SRD, homebrew). Pickers list the table's edition and both; the GM
// can show the other. The host refuses content a player adds that fits
// neither the table nor the character. The built-ins that are in neither SRD
// are copied into each character that uses them, so the release that takes
// them out of the app breaks no character. Nothing changes at a 2014 table.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;
const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const J = (v) => JSON.parse(JSON.stringify(v));

const CLASS_PROGRESSION = get('CLASS_PROGRESSION');
const BACKGROUND_DEFS = get('BACKGROUND_DEFS');
const FEATS = get('FEATS');
const DND_RACES = get('DND_RACES');
const STANDARD_SPELLS = get('STANDARD_SPELLS');
const edOf = get('contentEditionOf');
const srcOf = get('contentSourceOf');

const pc = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2014', hp: { current: 30, max: 30 }, conditions: [],
  stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 10 }, spellbook: [], ...over,
});
const world = (rulesVersion, ents = { p: pc() }) => ({
  entities: ents, tokens: {}, maps: { m: { id: 'm' } }, currentMapId: 'm', chat: [],
  claims: { p1: { pc: 'p' } }, table: { rulesVersion },
});
// v26.136 (11ob): sheet locks default to locked for most groups; these tests
// are about the ruleset gate, so every lock is opened first.
const UNLOCKED = Object.fromEntries(get('SHEET_LOCK_GROUPS').map(g => [g.id, 'allow']));
const playerCtx = (s, entity = s.entities.p) => ({ isDM: false, owns: true, sheetMode: 'edit',
  state: { ...s, playerPermissions: { ...(s.playerPermissions || {}), ...UNLOCKED } }, entity });
// Run `fn` with a record added to a built-in table, and take it out after.
function withRecord(table, key, rec, fn) {
  const had = Object.prototype.hasOwnProperty.call(table, key);
  const old = table[key];
  table[key] = rec;
  try { return fn(); } finally { if (had) table[key] = old; else delete table[key]; }
}

describe('every built-in record carries its edition and source', () => {
  const kinds = () => [
    ['class', Object.entries(CLASS_PROGRESSION)],
    ['subclass', Object.values(CLASS_PROGRESSION).flatMap(t => Object.entries(t.subclasses || {}))],
    ['species', DND_RACES.map(r => [r.name, r])],
    ['background', Object.entries(BACKGROUND_DEFS)],
    ['feat', Object.entries(FEATS)],
    ['spell', STANDARD_SPELLS.map(s => [s.name, s])],
    ['item', [...get('ITEM_PRESETS'), ...get('WEAPON_PRESETS'), ...get('ARMOR_PRESETS')].map(r => [r.name, r])
      .concat(Object.entries(get('MAGIC_ITEMS')))],
    ['monster', get('BUILTIN_TOKEN_PRESETS').map(p => [p.name, p])],
    ['condition', Object.entries(get('CONDITION_RULES'))],
  ];
  test('each of the nine kinds: an edition and a known source on every record', () => {
    const sources = Object.keys(get('CONTENT_SOURCES'));
    for (const [kind, list] of kinds()) {
      assert.ok(list.length > 0, `${kind}: has records`);
      for (const [name, rec] of list) {
        const d = Object.getOwnPropertyDescriptor(rec, 'edition');
        assert.ok(d && ['2014', '2024', 'shared'].includes(d.value), `${kind} ${name}: edition`);
        assert.ok(sources.includes(srcOf(rec)) && srcOf(rec) !== 'homebrew', `${kind} ${name}: a built-in source`);
      }
    }
    assert.deepEqual(J(get('CONTENT_KINDS')), ['class', 'subclass', 'species', 'background', 'feat', 'spell', 'item', 'monster', 'condition']);
  });
  test('a built-in keeps its shape: the edition and source are not enumerable, so copies and snapshots are unchanged', () => {
    for (const rec of [CLASS_PROGRESSION.Fighter, FEATS.Alert, BACKGROUND_DEFS.Acolyte, STANDARD_SPELLS[0], DND_RACES[0]]) {
      assert.equal(Object.keys(rec).includes('edition'), false);
      assert.equal(Object.keys(rec).includes('source'), false);
    }
    assert.equal('edition' in J(STANDARD_SPELLS[0]), false);
  });
  test('the non-SRD built-ins are named: 12 subclasses, 12 backgrounds, 5 feats; this setting has 7 backgrounds', () => {
    const subs = Object.values(CLASS_PROGRESSION).flatMap(t => Object.entries(t.subclasses || {}));
    assert.equal(subs.filter(([, d]) => srcOf(d) === 'non-srd').length, 12);
    assert.equal(subs.filter(([, d]) => srcOf(d) === 'srd-5.1').length, 12);
    const bgs = Object.values(BACKGROUND_DEFS);
    assert.equal(bgs.filter(d => srcOf(d) === 'non-srd').length, 12);
    assert.equal(bgs.filter(d => srcOf(d) === 'bnb').length, 7);
    assert.deepEqual(Object.entries(BACKGROUND_DEFS).filter(([, d]) => srcOf(d) === 'srd-5.1').map(([n]) => n), ['Acolyte']);
    assert.equal(Object.values(FEATS).filter(d => srcOf(d) === 'non-srd').length, 5);
    // every built-in is a 2014 record today, or one for both rulesets
    for (const d of [...subs.map(([, x]) => x), ...bgs, ...Object.values(FEATS)]) assert.equal(edOf(d), '2014');
  });
  test('this setting\'s creatures and gear fit both rulesets; the SRD ones are 2014', () => {
    const presets = get('BUILTIN_TOKEN_PRESETS');
    const bnb = presets.filter(p => get('presetWorld')(p) === 'bnb');
    assert.ok(bnb.length > 0);
    for (const p of bnb) { assert.equal(edOf(p), 'shared'); assert.equal(srcOf(p), 'bnb'); }
    // v26.157: only the SRD stat blocks are SRD records: the SRD 5.1 ones 2014,
    // the SRD 5.2.1 ones (R12a) 2024. The map objects, campaign NPCs and the
    // animals named in neither SRD fit both, as this setting's own (11ow)
    const srdIds = get('SRD_51_CREATURE_PRESET_IDS');
    const dnd = presets.filter(p => get('presetWorld')(p) === 'dnd');
    for (const p of dnd.filter(p => srdIds.has(p.id))) { assert.equal(edOf(p), '2014', p.id); assert.equal(srcOf(p), 'srd-5.1'); }
    for (const p of dnd.filter(p => /^srd24:/.test(p.id))) { assert.equal(edOf(p), '2024', p.id); assert.equal(srcOf(p), 'srd-5.2.1'); }
    const other = dnd.filter(p => !srdIds.has(p.id) && !/^srd24:/.test(p.id));
    for (const p of other) { assert.equal(edOf(p), 'shared', p.id); assert.equal(srcOf(p), 'bnb'); }
    assert.deepEqual([srdIds.size, dnd.filter(p => /^srd24:/.test(p.id)).length], [28, 25]);
    for (const id of ['builtin:chest', 'builtin:door', 'builtin:jake', 'builtin:priest', 'builtin:horse', 'srd:dog', 'srd:mouse']) assert.ok(other.some(p => p.id === id), id);
    const conds = get('CONDITION_RULES');
    assert.equal(srcOf(conds.Blinded), 'srd-5.1');
  });
  test('a source and an edition read the same on a badge', () => {
    // v26.154: the first built-in, Fog Cloud, is one record for both SRDs now (11ot)
    // v26.155: Fireball, as Darkness is one record for both now (11ou);
    // v26.156: Cone of Cold, as Fireball is (11ov)
    assert.equal(get('contentSourceLabel')(STANDARD_SPELLS.find(s => s.name === 'Cone of Cold')), 'SRD 5.1');
    assert.equal(get('contentSourceLabel')(STANDARD_SPELLS[0]), 'SRD 5.1 and 5.2.1');
    assert.equal(get('contentSourceLabel')({ name: 'Mine' }), 'Homebrew');
    assert.equal(get('contentEditionLabel')({ edition: 'shared' }), 'Both rulesets');
    assert.equal(get('contentEditionLabel')({ edition: '2024' }), '2024 rules');
  });
});

describe('the spell record names its edition', () => {
  test('migrateState writes `edition` on every spellbook spell, from its old rulesVersion; rulesVersion stays as an alias', () => {
    // v26.154: Cure Wounds, a 2014 record (Fog Cloud is one for both now, 11ot)
    const lib = get('spellFromLibrary')(STANDARD_SPELLS.find(s => s.name === 'Cure Wounds' && edOf(s) === '2014'));
    const old24 = { ...lib, id: 'b', rulesVersion: '2024' };
    assert.equal(get('spellFromLibrary')(STANDARD_SPELLS.find(s => s.name === 'Fog Cloud')).edition, 'shared', 'a copy of one for both stays one for both');
    const s = get('migrateState')(world('dnd5e-2014', { p: pc({ spellbook: [lib, old24] }) }));
    const [a, b] = s.entities.p.spellbook;
    assert.equal(edOf(a), '2014'); assert.ok(Object.keys(a).includes('edition'));
    assert.equal(edOf(b), '2024'); assert.equal(b.rulesVersion, '2024', 'the old field is kept for one release');
    assert.deepEqual(J(get('migrateState')(s).entities.p.spellbook), J(s.entities.p.spellbook), 'stable on a second load');
  });
  test('a spell from before the field existed is 2014; an imported spell names its edition', () => {
    const s = get('migrateState')(world('dnd5e-2014', { p: pc({ spellbook: [{ name: 'Old Bolt', level: 1, dmg: { on: false, parts: [] } }] }) }));
    assert.equal(edOf(s.entities.p.spellbook[0]), '2014');
    const r = get('spellPackImport')({ spells: [{ name: 'Pack Bolt', edition: 'shared' }] }, []);
    assert.equal(r.spells[0].edition, 'shared');
  });
  test('`edition` is a spell meta field: it survives the v3 round trip', () => {
    const KEYS = get('SPELL_META_KEYS');
    assert.ok(KEYS.includes('edition') && KEYS.includes('rulesVersion'));
    const rec = get('spellRecordFromV2')({ ...get('newSpell')(), edition: '2024' });
    assert.equal(rec.edition, '2024');
  });
});

describe('the spell index by id holds both editions of a spell', () => {
  // v26.154: Fog Cloud is one record for both rulesets now; Cure Wounds has
  // one record per edition (Spell plan PR 10a, 11ot)
  const fog = () => STANDARD_SPELLS.find(s => s.name === 'Cure Wounds' && get('contentEditionOf')(s) === '2014');
  const fog24 = () => ({ ...fog(), edition: '2024', source: 'srd-5.2.1', description: '2024 text' });
  test('a built-in spell\'s id carries its edition', () => {
    assert.equal(get('contentIdOf')('spell', fog()), 'spell:2014:cure-wounds');
    assert.equal(get('contentIdOf')('spell', fog24()), 'spell:2024:cure-wounds');
    assert.equal(get('standardSpellsById')()['spell:2014:cure-wounds'], fog());
    const real24 = get('standardSpellsById')()['spell:2024:cure-wounds'];
    assert.ok(real24 && real24 !== fog() && get('contentEditionOf')(real24) === '2024', 'and the built-in 2024 record beside it');
    assert.equal(get('contentIdOf')('spell', STANDARD_SPELLS.find(s => s.name === 'Fog Cloud')), 'spell:shared:fog-cloud');
  });
  test('by name: the table\'s edition first, then one for both, then the other', () => {
    const shared = { ...fog(), edition: 'shared', description: 'both' };
    const lib = [fog(), fog24()];
    const named = get('librarySpellNamed');
    assert.equal(named('Cure Wounds', '2014', lib), fog());
    assert.equal(named('cure wounds', '2024', lib).description, '2024 text');
    assert.equal(named('Cure Wounds', '2024', [fog(), shared]).description, 'both');
    assert.equal(named('Cure Wounds', '2024', [fog()]), fog(), 'the other edition when it is all there is');
    assert.equal(named('Nothing', '2014', lib), null);
  });
  test('the 2014 corrections to a library spell read the 2014 record, not a 2024 one with the same name', () => {
    // v26.154: or a built-in for both rulesets (11ot)
    assert.match(SRC, /x\?\.zone && String\(x\.name\)\.toLowerCase\(\) === String\(sp\.name \|\| ''\)\.toLowerCase\(\) && contentEditionServes\(x, sp\)/);
    assert.match(SRC, /=== key && contentEditionServes\(x, sp\)\);/);
    assert.equal(get('contentEditionServes')(STANDARD_SPELLS.find(s => s.name === 'Thunderwave'), { name: 'x' }), true, 'one for both serves an old copy');
    assert.equal(get('contentEditionServes')(fog24(), { name: 'x' }), false);
    assert.equal(get('sameContentEdition')(fog(), { name: 'x' }), true, 'an old copy with no edition is 2014');
    assert.equal(get('sameContentEdition')(fog24(), { name: 'x' }), false);
  });
});

describe('pickers list the table\'s edition and both; the GM can show the other', () => {
  const view = (table, ent, other) => get('contentViewOf')(table, ent, other);
  const shown = (v, r) => get('contentShownFor')(v, r);
  test('the rule', () => {
    const r14 = { edition: '2014', source: 'srd-5.1' }, r24 = { edition: '2024', source: 'srd-5.2.1' };
    const both = { edition: 'shared', source: 'bnb' }, home24 = { edition: '2024' };
    assert.equal(shown(view('2014'), r14), true);
    assert.equal(shown(view('2014'), r24), false);
    assert.equal(shown(view('2014'), both), true);
    assert.equal(shown(view('2014'), home24), true, 'homebrew always lists: the table wrote it');
    assert.equal(shown(view('2014', { type: 'PC', ruleset: '2024' }), r24), true, 'the character\'s own ruleset');
    assert.equal(shown(view('2014', null, true), r24), true, 'the GM\'s filter');
    assert.equal(shown(view('2024'), r14), false);
  });
  const Ctx = () => get('EditionViewContext');
  const wrap = (Comp, value) => function Wrapped(props) {
    return React.createElement(Ctx().Provider, { value }, React.createElement(Comp, props));
  };
  const withRender = (id, fn) => {
    const C = get('RULESET_CONTEXT');
    const prev = C.render;
    C.render = id;
    try { return fn(); } finally { C.render = prev; }
  };
  test('the spell library: a 2024 spell is hidden at a 2014 table, and shown by the GM\'s filter; players have no filter', () => {
    const extra = { ...STANDARD_SPELLS.find(s => s.name === 'Fog Cloud'), name: 'Mist Veil', edition: '2024', source: 'srd-5.2.1' };
    STANDARD_SPELLS.push(extra);
    try {
      const props = { known: [], onAdd: () => {}, onClose: () => {} };
      const Modal = get('SpellLibraryModal');
      const player = withRender('2014', () => H.renderToString(wrap(Modal, { isGM: false, showOther: false, setShowOther: null }), props));
      assert.match(player, /Fog Cloud/);
      assert.doesNotMatch(player, /Mist Veil/);
      assert.doesNotMatch(player, /Show other edition/, 'no filter for a player');
      const gm = withRender('2014', () => H.renderToString(wrap(Modal, { isGM: true, showOther: false, setShowOther: () => {} }), props));
      assert.match(gm, /Show other edition/);
      assert.doesNotMatch(gm, /Mist Veil/);
      const gmAll = withRender('2014', () => H.renderToString(wrap(Modal, { isGM: true, showOther: true, setShowOther: () => {} }), props));
      assert.match(gmAll, /Mist Veil/);
      assert.match(gmAll, /SRD 5\.2\.1 · 2024 rules/, 'a record from the other edition says so');
      assert.match(gmAll, /SRD 5\.1/, 'each built-in shows its source');
      const at24 = withRender('2024', () => H.renderToString(wrap(Modal, { isGM: false, showOther: false, setShowOther: null }), props));
      assert.match(at24, /Mist Veil/);
      // v26.154: Fog Cloud is one record for both rulesets now, so it lists
      // at a 2024 table; a spell with a 2024 record lists once, as that
      // record; a 2014 spell of a level not yet written lists, labelled (11ot)
      assert.match(at24, /Fog Cloud/);
      assert.equal(at24.match(/>Cure Wounds </g).length, 1, 'one Cure Wounds');
      assert.match(at24, /Cure Wounds <span class="spell-lib-school">Abjuration<\/span> <span class="content-source" title="2024 rules">SRD 5\.2\.1</);
      // v26.155: Fireball, a level 3 spell, as Darkness is one record for both now (11ou);
      // v26.156: Cone of Cold, level 5, as Fireball is (11ov)
      assert.match(at24, /Cone of Cold <span class="spell-lib-school">Evocation<\/span> <span class="content-source[^>]*>SRD 5\.1 · 2014 rules</);
    } finally { STANDARD_SPELLS.pop(); }
  });
  test('backgrounds, feats and subclasses: a 2024 record is not offered at a 2014 table', () => {
    const ent = pc({ class: 'Cleric', level: 4, classes: [{ class: 'Cleric', level: 4 }], background: '' });
    const props = { entity: ent, canEdit: true, onField: () => {} };
    const html = withRecord(BACKGROUND_DEFS, 'Farhand', { skills: ['History'], tools: [], languages: 0, edition: '2024', source: 'srd-5.2.1' }, () => {
      get('BACKGROUND_NAMES').push('Farhand');
      try { return withRender('2014', () => H.renderToString(wrap(get('BackgroundSelector'), { isGM: false, showOther: false }), props)); }
      finally { get('BACKGROUND_NAMES').pop(); }
    });
    assert.match(html, /Acolyte/);
    assert.doesNotMatch(html, /Farhand/);
    const lvl = withRecord(FEATS, 'Lucky Star', { desc: 'x', edition: '2024', source: 'srd-5.2.1' }, () => {
      get('FEAT_NAMES').push('Lucky Star');
      try { return withRender('2014', () => H.renderToString(wrap(get('LevelUpPanel'), { isGM: false, showOther: false }), props)); }
      finally { get('FEAT_NAMES').pop(); }
    });
    assert.match(lvl, /Observant/);
    assert.doesNotMatch(lvl, /Lucky Star/);
  });
  test('at a 2014 table every picker lists exactly what it listed before', () => {
    const v = view('2014', pc());
    for (const n of get('BACKGROUND_NAMES')) assert.ok(shown(v, BACKGROUND_DEFS[n]), n);
    for (const n of get('FEAT_NAMES')) assert.ok(shown(v, FEATS[n]), n);
    for (const t of Object.values(CLASS_PROGRESSION)) {
      assert.ok(shown(v, t));
      for (const d of Object.values(t.subclasses || {})) assert.ok(shown(v, d));
    }
    // v26.149: the 2024 species (R8) sit beside them and are not listed here
    const races14 = DND_RACES.filter(r => get('contentEditionOf')(r) === '2014');
    assert.equal(races14.length, 9);
    for (const r of DND_RACES.filter(r => !races14.includes(r))) assert.equal(shown(v, r), false, `${r.name} (2024) is not listed at a 2014 table`);
    // v26.154: the 2024 spells (Spell plan PR 10a) sit beside them and are not listed here (11ot)
    const spells24 = STANDARD_SPELLS.filter(s => get('contentEditionOf')(s) === '2024');
    assert.ok(spells24.length >= 50);
    for (const r of spells24) assert.equal(shown(v, r), false, `${r.name} (2024) is not listed at a 2014 table`);
    // v26.157: and the 2024 creatures (R12a) are not listed here either (11ow)
    const monsters24 = get('BUILTIN_TOKEN_PRESETS').filter(p => get('contentEditionOf')(p) === '2024');
    assert.equal(monsters24.length, 25);
    for (const r of monsters24) assert.equal(shown(v, r), false, `${r.name} (2024) is not listed at a 2014 table`);
    // v26.158: and the 2024 gear (R12b) is not listed here (11ox)
    const gear24 = [...get('ITEM_PRESETS'), ...get('WEAPON_PRESETS'), ...get('ARMOR_PRESETS')].filter(p => get('contentEditionOf')(p) === '2024');
    assert.equal(gear24.length, 9);
    for (const r of gear24) assert.equal(shown(v, r), false, `${r.name} (2024) is not listed at a 2014 table`);
    for (const r of [...races14, ...STANDARD_SPELLS.filter(s => !spells24.includes(s)), ...[...get('ITEM_PRESETS'), ...get('WEAPON_PRESETS'), ...get('ARMOR_PRESETS')].filter(p => !gear24.includes(p)),
      ...get('BUILTIN_TOKEN_PRESETS').filter(p => !monsters24.includes(p)), ...get('allWeaponPresets')().filter(p => !gear24.includes(p))]) assert.ok(shown(v, r), r.name);
  });
  test('the doors: every picker reads the edition view', () => {
    for (const name of ['SpellLibraryModal', 'BestiaryMenu', 'ItemLibraryModal', 'WeaponLibraryModal', 'InventoryManager',
      'ArmorManager', 'BackgroundSelector', 'LevelUpPanel', 'ClassSelect', 'RaceSelect', 'NewCharacterBuilder']) {
      const start = SRC.indexOf(`function ${name}(`);
      assert.ok(start > 0, name);
      assert.match(SRC.slice(start, start + 600), /useContentFilter\(/, `${name} filters by edition`);
    }
    for (const name of ['SpellLibraryModal', 'BestiaryMenu', 'ItemLibraryModal', 'WeaponLibraryModal', 'BackgroundSelector']) {
      const start = SRC.indexOf(`function ${name}(`);
      const end = SRC.indexOf('\nfunction ', start + 10);
      assert.match(SRC.slice(start, end), /<EditionFilterToggle \/>/, `${name} has the GM's filter`);
    }
  });
});

describe('the homebrew editors have an edition field', () => {
  test('spell, stat block, item and custom background', () => {
    const stat = H.renderToString(get('StatblockEditor'), { entity: { id: 'm', type: 'Monster', name: 'Mole', stats: {}, hp: { current: 5, max: 5 } }, canEdit: true, onField: () => {} });
    assert.match(stat, /aria-label="Edition"/);
    assert.match(stat, /Both rulesets/);
    const bg = H.renderToString(get('BackgroundSelector'), { entity: pc({ background: 'Custom', customBackground: { name: 'Hedge' } }), canEdit: true, onField: () => {} });
    assert.match(bg, /aria-label="Edition"/);
    const item = H.renderToString(get('ItemBuilder'), { item: { id: 'i', name: 'Rope', list: 'misc', effect: {} }, entity: pc(), onSave: () => {}, onCancel: () => {} });
    assert.match(item, /aria-label="Edition"/);
    // v26.153: the spell editor's edition field writes the blocks (11os)
    assert.match(SRC, /<label>Edition<EditionSelect record=\{v3\} onChange=\{\(v\) => setMeta\(\{ edition: v,/);
    assert.match(SRC, /n\.edition = activeRules\(\)\.id;/, 'a new spell starts at the table\'s ruleset');
  });
  test('the stat block\'s edition is the GM\'s; a character\'s copies are nobody\'s to write but the host', () => {
    const can = get('canPlayerWriteField');
    assert.equal(can('edition', { isDM: false, owns: true, sheetMode: 'edit' }).ok, false);
    assert.equal(can('contentCopies', { isDM: false, owns: true, sheetMode: 'edit' }).ok, false);
    assert.equal(can('edition', { isDM: true }).ok, true);
  });
});

describe('characters keep a copy of every non-SRD built-in they use', () => {
  const cleric = () => pc({ class: 'Cleric', level: 6, subclass: 'War Domain', classes: [{ class: 'Cleric', level: 6, subclass: 'War Domain' }],
    background: 'Sage', asiChoices: { 4: { feat: 'Alert' } } });
  test('on load: the War Domain, Sage and Alert are copied; the SRD ones are not', () => {
    const s = get('migrateState')(world('dnd5e-2014', { p: cleric(), q: pc({ id: 'q', class: 'Cleric', level: 2, subclass: 'Life Domain', background: 'Acolyte' }) }));
    const c = s.entities.p.contentCopies;
    assert.deepEqual(Object.keys(c.subclass.Cleric), ['War Domain']);
    assert.deepEqual(Object.keys(c.background), ['Sage']);
    assert.deepEqual(Object.keys(c.feat), ['Alert']);
    assert.equal(c.subclass.Cleric['War Domain'].source, 'non-srd');
    assert.equal(c.subclass.Cleric['War Domain'].edition, '2014');
    const walk = (v) => (typeof v === 'function' ? 1 : v && typeof v === 'object' ? Object.values(v).reduce((n, x) => n + walk(x), 0) : 0);
    assert.equal(walk(c), 0, 'plain data: no functions, so it saves and loads as it is');
    assert.equal(s.entities.q.contentCopies, undefined, 'an SRD character has nothing to copy');
  });
  test('a resource sized by a function is kept as a level table', () => {
    const s = get('migrateState')(world('dnd5e-2014', { p: cleric() }));
    const lvl1 = s.entities.p.contentCopies.subclass.Cleric['War Domain'].levels[1];
    const res = lvl1.find(f => f.resource && f.resource.id === 'warPriest').resource;
    assert.equal(res.max, undefined);
    assert.equal(res.maxByLevel.length, 20);
    const built = CLASS_PROGRESSION.Cleric.subclasses['War Domain'].levels[1].find(f => f.resource?.id === 'warPriest').resource;
    for (let L = 1; L <= 20; L++) assert.equal(res.maxByLevel[L - 1], built.max(L, null));
  });
  test('with the built-ins gone, the character reads exactly as before', () => {
    const s = get('migrateState')(world('dnd5e-2014', { p: cleric() }));
    const e = s.entities.p;
    const snap = () => J({
      prog: get('resolveMulticlassProgression')(e), bg: get('backgroundDefOf')(e), feats: get('featsOf')(e),
      profs: get('resolveProficiencies')(e), casters: get('casterClassesOf')(e),
    });
    const before = snap();
    const subs = CLASS_PROGRESSION.Cleric.subclasses;
    const war = subs['War Domain'], sage = BACKGROUND_DEFS.Sage, alert = FEATS.Alert;
    delete subs['War Domain']; delete BACKGROUND_DEFS.Sage; delete FEATS.Alert;
    try {
      const after = snap();
      // (`table` is the class's own built-in table, which lists its subclasses;
      // `maxByLevel` is the kept form of a function JSON cannot show, checked
      // value by value above, and the resource sizes it gives are compared here)
      const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (['edition', 'source', 'table', 'maxByLevel'].includes(k) ? undefined : v)));
      assert.deepEqual(strip(after), strip(before));
    } finally { subs['War Domain'] = war; BACKGROUND_DEFS.Sage = sage; FEATS.Alert = alert; }
  });
  test('a character who takes one later gets the copy from the reducer; a copy is never overwritten', () => {
    const s0 = get('migrateState')(world('dnd5e-2014', { p: pc({ class: 'Rogue', level: 3, classes: [{ class: 'Rogue', level: 3 }] }) }));
    const s1 = get('reducer')(s0, { type: 'ENTITY_PATCH', id: 'p', patch: { subclass: 'Arcane Trickster', classes: [{ class: 'Rogue', level: 3, subclass: 'Arcane Trickster' }] } });
    const kept = s1.entities.p.contentCopies?.subclass?.Rogue?.['Arcane Trickster'];
    assert.ok(kept, 'copied when chosen');
    const edited = { ...s1.entities.p, contentCopies: { ...s1.entities.p.contentCopies, subclass: { Rogue: { 'Arcane Trickster': { ...kept, note: 'mine' } } } } };
    const again = get('embedContentCopies')(edited);
    assert.equal(again, edited, 'already kept: untouched');
  });
  test('the player sees the copies: their sheet reads them once the built-ins are gone', () => {
    const s = get('migrateState')(world('dnd5e-2014', { p: cleric() }));
    const seen = get('sanitizeEntityForPlayer')(s.entities.p, { isOwned: true });
    assert.deepEqual(J(seen.contentCopies), J(s.entities.p.contentCopies));
  });
});

describe('the host holds what a player adds to the table\'s or the character\'s ruleset, for every kind', () => {
  const F = () => get('filterPlayerPatch');
  const r24 = (extra = {}) => ({ edition: '2024', source: 'srd-5.2.1', ...extra });
  const refusedFor = (res, field) => res.refused.find(r => r.field === field && r.edition);
  test('background, feat, subclass, class and species from 2024, at a 2014 table, on a 2014 character: refused with the reason', () => {
    // (this campaign lets players change classes without asking, so the edition is what decides)
    const s = { ...get('migrateState')(world('dnd5e-2014', { p: pc({ class: 'Cleric', level: 4, classes: [{ class: 'Cleric', level: 4 }] }) })),
      playerPermissions: { multiclass: 'allow' } };
    const ctx = playerCtx(s);
    withRecord(BACKGROUND_DEFS, 'Farhand', r24({ skills: [] }), () => {
      const v = F()({ background: 'Farhand' }, ctx);
      assert.equal('background' in v.allowed, false);
      assert.match(refusedFor(v, 'background').reason, /Farhand is written for another ruleset/);
      assert.ok('background' in F()({ background: 'Acolyte' }, ctx).allowed, 'a 2014 background is fine');
    });
    withRecord(FEATS, 'Lucky Star', r24({ desc: 'x' }), () => {
      assert.ok(refusedFor(F()({ asiChoices: { 4: { feat: 'Lucky Star' } } }, ctx), 'asiChoices'));
      assert.ok('asiChoices' in F()({ asiChoices: { 4: { feat: 'Alert' } } }, ctx).allowed);
    });
    withRecord(CLASS_PROGRESSION.Cleric.subclasses, 'Star Domain', r24({ levels: {} }), () => {
      assert.ok(refusedFor(F()({ subclass: 'Star Domain' }, ctx), 'subclass'));
      assert.ok(refusedFor(F()({ classes: [{ class: 'Cleric', level: 4, subclass: 'Star Domain' }] }, ctx), 'classes'));
    });
    withRecord(CLASS_PROGRESSION, 'Seer', r24({ levels: {} }), () => {
      assert.ok(refusedFor(F()({ class: 'Seer' }, ctx), 'class'));
    });
    DND_RACES.push(r24({ name: 'Starborn' }));
    try { assert.ok(refusedFor(F()({ race: 'Starborn' }, ctx), 'race')); } finally { DND_RACES.pop(); }
  });
  test('gear that names another edition is refused; gear that names none is the player\'s own and stays allowed', () => {
    const s = get('migrateState')(world('dnd5e-2014'));
    const ctx = playerCtx(s);
    assert.ok(refusedFor(F()({ items: [{ id: 'i1', name: 'Star Lens', ...r24() }] }, ctx), 'items'));
    assert.ok(refusedFor(F()({ armor: { name: 'Star Mail', ...r24() } }, ctx), 'armor'));
    assert.ok('items' in F()({ items: [{ id: 'i2', name: 'Rope' }] }, ctx).allowed);
    assert.ok('items' in F()({ items: [{ id: 'i3', name: 'Lantern', edition: 'shared' }] }, ctx).allowed);
  });
  test('the table\'s ruleset or the character\'s own fits; what the character already has stays; the GM may add anything', () => {
    withRecord(BACKGROUND_DEFS, 'Farhand', r24({ skills: [] }), () => {
      const at24 = get('migrateState')(world('dnd5e-2024', { p: pc({ ruleset: '2014' }) }));
      assert.ok('background' in F()({ background: 'Farhand' }, playerCtx(at24)).allowed, 'the table\'s');
      const own = get('migrateState')(world('dnd5e-2014', { p: pc({ ruleset: '2024' }) }));
      assert.ok('background' in F()({ background: 'Farhand' }, playerCtx(own)).allowed, 'the character\'s own');
      const has = get('migrateState')(world('dnd5e-2014', { p: pc({ background: 'Farhand' }) }));
      assert.ok('background' in F()({ background: 'Farhand' }, playerCtx(has)).allowed, 'kept');
      const s = get('migrateState')(world('dnd5e-2014'));
      assert.equal(F()({ background: 'Farhand' }, { ...playerCtx(s), isDM: true }).refused.some(r => r.edition), false);
    });
  });
  test('a custom background a player marks for another edition is refused; one left at the character\'s is fine', () => {
    const s = get('migrateState')(world('dnd5e-2014'));
    const ctx = playerCtx(s);
    assert.ok(refusedFor(F()({ customBackground: { name: 'Hedge', edition: '2024' } }, ctx), 'customBackground'));
    assert.ok('customBackground' in F()({ customBackground: { name: 'Hedge', edition: '2014' } }, ctx).allowed);
    assert.ok('customBackground' in F()({ customBackground: { name: 'Hedge' } }, ctx).allowed);
  });
});
