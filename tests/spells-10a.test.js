'use strict';
// ============================================================================
// SPELL PLAN PR 10a: CANTRIPS AND 1ST LEVEL, BOTH EDITIONS (v26.154, CONTRACT 11ot)
// ----------------------------------------------------------------------------
// The cantrips and 1st level spells of SRD 5.1 and SRD 5.2.1 are built in: one
// record for both rulesets where the two SRDs agree, one per edition where
// they differ. This file casts what the release made the engine do (False
// Life's temporary hit points, Spare the Dying's stabilising, the GM's steps
// told to the GM, a costly component carried as an item), and checks the
// pickers: one record per name, the table's or the character's, with the
// 2014 records of levels not yet written listed, labelled, at a 2024 table.
// Each 2024 rule is cited to its SRD 5.2.1 section beside the test. The rules
// here are the same in both editions, so the file also runs at a 2024 table
// (tests/shared-rules.json).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const HR = require('./load-app-render.js').loadRender();

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const J = (v) => JSON.parse(JSON.stringify(v));
const edOf = (r) => A.contentEditionOf(r);
// the built-in of that name and edition ('2014', '2024' or 'shared')
const REC = (n, ed) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n && (!ed || edOf(x) === ed));
  assert.ok(sp, `${n} (${ed || 'any'}) is not built in`);
  return sp;
};
const LIB = (n, ed) => ({ ...A.spellFromLibrary(REC(n, ed)), id: `${n}:${ed || ''}`, prepared: true });
const CASTER = (cls, level, spells, o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level, class: cls, classes: [{ class: cls, level }],
  proficiencyBonus: 2 + Math.floor((level - 1) / 4),
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 18, cha: 10 }, hp: { current: 40, max: 40 }, ac: 12,
  speeds: { walk: 30 }, skillProfs: {}, items: [{ id: 'f', name: 'Focus', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, tempEffects: [], spellbook: spells, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null }, ...o,
});
const ALLY = (id, o = {}) => ({ id, name: `Bram ${id}`, type: 'PC', conditions: [], tempEffects: [],
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 20, max: 20 }, ac: 12,
  speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [], economy: {}, level: 2, ...o });
// a 2024 record is cast at a 2024 table (a 2014 table refuses it, CONTRACT 11na)
const T24 = { rulesVersion: 'dnd5e-2024' };
const world = (caster, others = [], table = {}) => {
  const entities = { pc: caster }, tokens = { tp: { id: 'tp', entityId: 'pc', mapId: 'm', x: 0, y: 0 } };
  for (const [e, xFt] of others) { entities[e.id] = e; tokens[`t${e.id}`] = { id: `t${e.id}`, entityId: e.id, mapId: 'm', x: ft(xFt), y: 0, visible: true }; }
  return { currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(400), h: ft(400) } }, entities, tokens,
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, chat: [], blockZones: {}, rollModifiers: [], terrainZones: {},
    castTransactions: {}, initiative: { active: true, entries: [], turn: 0, round: 1 }, pendingAreaResolve: null, table };
};
// a player's cast, through the host
const cast = (st, spellId, ids, extra = {}) => {
  const res = A.playerCastActions(st, 'p1', { casterId: 'pc', spellId, parts: [{ targetIds: ids }], ...extra });
  assert.ok(res, 'the host dropped the request');
  return res.ok ? { ok: true, st: res.actions.reduce((s, a) => reducer(s, { ...a, rng: () => 0.5 }), st) } : { ok: false, why: res.explanation };
};
// the GM's own cast, with a fixed roll: every die lands on its middle face
const gmCast = (st, spellId, targetIds = [], extra = {}) =>
  reducer(st, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId, targetIds, isDM: true, ...extra }, rng: () => 0.5 });

// ============================================================================
describe('False Life: temporary hit points, applied when cast', () => {
  // SRD 5.1, Spells, False Life: "you gain 1d4 + 4 temporary hit points";
  // "5 additional temporary hit points for each slot level above 1st".
  // SRD 5.2.1, Spells, False Life: "You gain 2d4 + 4 Temporary Hit Points";
  // "5 additional Temporary Hit Points for each spell slot level above 1".
  // Rules Glossary (both): temporary hit points do not stack; the larger stays.
  test('the 2014 record: 1d4 + 4 (a middle roll of 3 gives 7)', () => {
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('False Life', '2014')])), 'False Life:2014');
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.equal(s.entities.pc.tempHp, 7);
    assert.match(s.chat.at(-1).text, /Wren gains 7 temporary hit points from False Life \(3 rolled\)\./);
  });
  test('the 2024 record: 2d4 + 4 (3 + 3 + 4 = 10)', () => {
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('False Life', '2024')]), [], T24), 'False Life:2024');
    assert.equal(s.entities.pc.tempHp, 10);
  });
  test('5 more for each slot level above the first', () => {
    const s = gmCast(world(CASTER('Wizard', 5, [LIB('False Life', '2014')])), 'False Life:2014', [], { castAtLevel: 3 });
    assert.equal(s.entities.pc.tempHp, 17);
    assert.equal(s.entities.pc.spellSlotsUsed[3], 1);
  });
  test('a larger pool already there is kept', () => {
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('False Life', '2024')], { tempHp: 12 }), [], T24), 'False Life:2024');
    assert.equal(s.entities.pc.tempHp, 12);
    assert.match(s.chat.map(m => m.text).join('\n'), /keeps the 12 it had, which is more/);
  });
  test('a player\'s cast through the host does the same', () => {
    const r = cast(world(CASTER('Wizard', 3, [LIB('False Life', '2024')]), [], T24), 'False Life:2024', ['pc']);
    assert.equal(r.ok, true, r.why);
    assert.equal(r.st.entities.pc.tempHp, 10);
  });
  test('the roll is pure and capped', () => {
    assert.deepEqual(J(A.spellTempHpRoll({ count: 2, sides: 4, flat: 4, perSlotFlat: 5 }, 3, 1, () => 0)), { total: 16, rolls: [1, 1], above: 2 });
    assert.equal(A.spellTempHpRoll(null, 1, 1), null);
    assert.equal(A.spellTempHpRoll({ count: 1e9, sides: 4 }, 1, 1, () => 0).rolls.length, 100);
  });
});

describe('Spare the Dying: a creature at 0 hit points becomes stable', () => {
  // SRD 5.1, Spells, Spare the Dying: "You touch a living creature that has 0
  // hit points. The creature becomes stable." SRD 5.2.1, Spells, Spare the
  // Dying: "Choose a creature within range that has 0 Hit Points and isn't
  // dead. The creature becomes Stable."
  for (const ed of ['2014', '2024']) {
    test(`the ${ed} record`, () => {
      const down = ALLY('a', { hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } });
      const s = gmCast(world(CASTER('Cleric', 1, [LIB('Spare the Dying', ed)]), [[down, 5]], ed === '2024' ? T24 : {}), `Spare the Dying:${ed}`, ['a']);
      assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
      assert.ok(s.entities.a.conditions.includes('Stable'));
      assert.deepEqual(J(s.entities.a.deathSaves), { successes: 0, failures: 0 });
      assert.match(s.chat.map(m => m.text).join('\n'), /Bram a is stable\./);
    });
  }
  test('the 2024 range is 15 feet; the 2014 spell is a touch', () => {
    assert.equal(REC('Spare the Dying', '2024').range, 15);
    assert.equal(REC('Spare the Dying', '2014').range, 5);
  });
  test('no effect on a creature with hit points, or a dead one', () => {
    const up = ALLY('a');
    const s = gmCast(world(CASTER('Cleric', 1, [LIB('Spare the Dying', '2024')]), [[up, 5]], T24), 'Spare the Dying:2024', ['a']);
    assert.equal(s.entities.a.conditions.includes('Stable'), false);
    assert.match(s.chat.map(m => m.text).join('\n'), /no effect on Bram a: it is not at 0 hit points/);
    const dead = ALLY('a', { hp: { current: 0, max: 20 }, conditions: ['Dead'] });
    const d = gmCast(world(CASTER('Cleric', 1, [LIB('Spare the Dying', '2024')]), [[dead, 5]], T24), 'Spare the Dying:2024', ['a']);
    assert.equal(d.entities.a.conditions.includes('Stable'), false);
  });
});

describe('the clauses the engine does not apply go to the GM', () => {
  test('cast, the GM is told the spell\'s steps; no player receives them', () => {
    // SRD 5.2.1, Spells, Shield of Faith is all engine; Hex's curse is a GM step
    const s = gmCast(world(CASTER('Warlock', 3, [LIB('Hex', '2024')]), [[ALLY('a'), 30]], T24), 'Hex:2024', ['a']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    const note = s.chat.find(m => /^For the GM, Wren\u2019s Hex:/.test(m.text));
    assert.ok(note, 'the GM is told');
    assert.equal(note.whisperTo, 'dm');
    const seen = A.filterStateForPlayer(s, 'p1').chat.map(m => m.text).join('\n');
    assert.doesNotMatch(seen, /For the GM/);
  });
  test('the spellbook copy keeps the steps', () => {
    const copy = A.spellFromLibrary(REC('Hex', '2024'));
    assert.equal(copy.effects.filter(e => e.kind === 'text').length, 1);
    assert.equal(A.spellRecordConsistent(copy), true);
    const s = A.migrateState(world(CASTER('Warlock', 3, [copy]), [], T24));
    assert.equal(s.entities.pc.spellbook[0].effects.filter(e => e.kind === 'text').length, 1, 'and a reload keeps them');
  });
  test('a spell the engine applies whole sends no note', () => {
    const s = gmCast(world(CASTER('Wizard', 1, [LIB('False Life', '2024')]), [], T24), 'False Life:2024');
    assert.equal(s.chat.some(m => /^For the GM/.test(m.text)), false);
  });
  test('the note is built from the steps alone', () => {
    const sp = { name: 'X', effects: [{ kind: 'text', text: 'Do a thing. The GM applies it.' }, { kind: 'text', text: 'Grants.', legacy: { stabilizes: true } }, { kind: 'damage', parts: [] }] };
    assert.equal(A.spellGmStepsNote(sp, 'Wren'), 'For the GM, Wren\u2019s X: Do a thing.');
    assert.equal(A.spellGmStepsNote({ name: 'Y', effects: [] }), null);
  });
});

describe('a costly component is an item marked with it', () => {
  // SRD 5.1, Spells, Identify: "a pearl worth at least 100 gp"; SRD 5.2.1,
  // Spells, Identify: "a pearl worth 100+ GP" (one record for both)
  test('Identify needs a pearl worth 100 gp: refused without, cast with', () => {
    const book = [LIB('Identify', 'shared')];
    // a 1-minute casting, out of combat
    const calm = (...a) => ({ ...world(...a), initiative: { active: false, entries: [], turn: 0, round: 1 } });
    const r = cast(calm(CASTER('Wizard', 1, book)), 'Identify:shared', ['pc']);
    assert.equal(r.ok, false);
    assert.match(r.why, /pearl/);
    const cheap = cast(calm(CASTER('Wizard', 1, book, { items: [{ id: 'p', name: 'Pearl', materialKey: 'pearl', value: 50, qty: 1 }] })), 'Identify:shared', ['pc']);
    assert.equal(cheap.ok, false, 'worth too little');
    const ok = cast(calm(CASTER('Wizard', 1, book, { items: [{ id: 'p', name: 'Pearl', materialKey: 'pearl', value: 100, qty: 1 }] })), 'Identify:shared', ['pc']);
    assert.equal(ok.ok, true, ok.why);
    assert.equal(ok.st.entities.pc.items.length, 1, 'not consumed');
  });
  test('the item builder sets it: the field lists the components the built-ins name', () => {
    const keys = A.spellMaterialKeys().map(m => m.key);
    for (const k of ['pearl', 'diamond', 'incense', 'ink', 'holy-symbol', 'holy-water']) assert.ok(keys.includes(k), k);
    assert.match(A.spellMaterialHint('pearl'), /Identify \(Both rulesets\)?, 100 gp|Identify, 100 gp/);
    const html = HR.renderToString(A.ItemBuilder, { item: { id: 'i', name: 'Pearl', materialKey: 'pearl', value: 100 }, entity: CASTER('Wizard', 1, []), onSave: () => {}, onCancel: () => {} });
    assert.match(html, /Spell component/);
    assert.match(html, /<option value="pearl" selected="">Pearl<\/option>/);
    assert.match(html, /Worth \(gp each\)/);
    const saved = [];
    const tree = HR.renderTree(A.ItemBuilder, { item: { id: 'i', name: 'Pearl' }, entity: CASTER('Wizard', 1, []), onSave: (it) => saved.push(it), onCancel: () => {} });
    const sel = tree.root.findAll(n => n.type === 'select' && n.props.value === '' && (n.props.children || []).flat().some(c => c?.props?.children === 'Not a costly component'))[0];
    HR.act(() => sel.props.onChange({ target: { value: 'pearl' } }));
    const save = tree.root.findAll(n => n.type === 'button' && /Save/.test(String(n.props.children)))[0];
    HR.act(() => save.props.onClick());
    assert.equal(saved[0].materialKey, 'pearl');
    tree.unmount();
  });
});

describe('the pickers: one record per name', () => {
  const view = (t, ent, other) => A.contentViewOf(t, ent, other, 'spell');
  const shown = (v) => A.contentOnePerName(A.STANDARD_SPELLS.filter(r => A.contentShownFor(v, r)), v);
  test('a 2014 table: the 2014 records and those for both, none of 2024', () => {
    const list = shown(view('2014'));
    assert.equal(list.filter(r => edOf(r) === '2024').length, 0);
    assert.equal(list.filter(r => r.name === 'Cure Wounds').length, 1);
    assert.equal(edOf(list.find(r => r.name === 'Cure Wounds')), '2014');
    assert.equal(new Set(list.map(r => r.name)).size, list.length, 'each name once');
  });
  test('a 2024 table: the 2024 record of a name, else the one for both, else the 2014 one, labelled', () => {
    const list = shown(view('2024'));
    assert.equal(new Set(list.map(r => r.name)).size, list.length, 'each name once');
    assert.equal(edOf(list.find(r => r.name === 'Cure Wounds')), '2024');
    assert.equal(edOf(list.find(r => r.name === 'Fire Bolt')), 'shared');
    // v26.155: Fireball, as level 2 has its 2024 records now (Spell plan PR 10b, 11ou);
    // v26.156: Cone of Cold, as level 3 has them too (10c, 11ov)
    assert.equal(edOf(list.find(r => r.name === 'Cone of Cold')), '2014', 'a level 5 spell, not yet written for 2024');
    assert.equal(list.some(r => r.name === 'Hex'), true, 'a 2024 spell');
    assert.equal(list.some(r => r.name === 'Witch Bolt'), false);
  });
  test('a 2014 character at a 2024 table reads its own edition', () => {
    const list = shown(view('2024', { type: 'PC', ruleset: '2014' }));
    assert.equal(edOf(list.find(r => r.name === 'Cure Wounds')), '2014');
  });
  test('the GM\'s "show other edition" keeps every record', () => {
    const list = shown(view('2024', null, true));
    assert.equal(list.filter(r => r.name === 'Cure Wounds').length, 2);
  });
  test('the spells stay pending at a 2024 table, so the 2014 records of the levels to come stay listed', () => {
    assert.ok(A.rulesetById('2024').contentPending.includes('spells'));
    assert.equal(A.contentFallbackEdition('spell', '2024'), '2014');
    assert.equal(A.RULE_MODULE_LABELS.spells, 'Spells of levels 4 to 9');   // v26.155: 10b adds level 2 (11ou)
  });
  test('the migration index never holds a 2024 record', () => {
    const idx = A.spellLibraryIndex(A.STANDARD_SPELLS);
    assert.equal(edOf(idx['cure wounds']), '2014');
    assert.equal(idx['hex'], undefined);
    assert.equal(edOf(idx['fire bolt']), 'shared');
  });
});

describe('the spell dock says a long casting time', () => {
  test('Identify, a 1-minute casting, is not labelled "action"; Find Familiar\'s hour', () => {
    const st = world(CASTER('Wizard', 3, [LIB('Identify', 'shared'), LIB('Find Familiar', '2014'), LIB('False Life', '2014')]));
    const rows = A.spellListModel(st, 'pc', { query: '' }).groups.flatMap(g => g.spells);
    const label = (n) => rows.find(r => r.name === n).castingTimeLabel;
    assert.equal(label('Identify'), '1 minute');
    assert.equal(label('Find Familiar'), '1 hour');
    assert.equal(label('False Life'), 'action');
  });
});

describe('a session saved before this release loads as before', () => {
  test('an old Thunderwave copy (a cube centred on the caster) is still corrected from the built-in, now one for both', () => {
    const e = A.migrateSpellAreas({ spellbook: [{ name: 'Thunderwave', area: { shape: 'cube', size: 15 } }] });
    assert.equal(e.spellbook[0].area.anchor, REC('Thunderwave', 'shared').area.anchor);
    assert.ok(e.spellbook[0].area.anchor);
  });
  test('an old Fog Cloud copy with no zone gains the built-in\'s zone', () => {
    const e = A.migrateSpellZones({ spellbook: [{ name: 'Fog Cloud', area: { shape: 'sphere', size: 20 } }] });
    assert.deepEqual(J(e.spellbook[0].zone), J(REC('Fog Cloud', 'shared').zone));
  });
});

describe('the editions at the host', () => {
  test('a 2014 table refuses a 2024 record a player adds; a 2024 table takes it', () => {
    // the host reads the table's ruleset at its entry point, as the
    // reducer and the render root set it; a direct call sets it here
    const C = A.RULESET_CONTEXT;
    const at = (table, fn) => { const prev = C.render; C.render = table; try { return fn(); } finally { C.render = prev; } };
    const ctx = (table) => { const s = A.migrateState(world(CASTER('Warlock', 3, [], { ruleset: '2014' }), [], { rulesVersion: `dnd5e-${table}` }));
    // a 2014 character: its own ruleset does not let it in
    return { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.pc }; };
    const refused = (sp, table) => at(table, () => J(A.filterPlayerPatch({ spellbook: [sp] }, ctx(table)).refused.filter(r => r.edition)));
    const hex = A.spellFromLibrary(REC('Hex', '2024'));
    assert.equal(refused(hex, '2014').length, 1);
    assert.deepEqual(refused(hex, '2024'), []);
    const fb = A.spellFromLibrary(REC('Fire Bolt', 'shared'));
    assert.equal(fb.edition, 'shared');
    assert.deepEqual(refused(fb, '2014'), [], 'one for both fits a 2014 table');
    assert.deepEqual(refused(fb, '2024'), [], 'and a 2024 one');
  });
  test('a built-in for both rulesets is badged with both sources', () => {
    assert.equal(A.contentSourceLabel(REC('Fire Bolt', 'shared')), 'SRD 5.1 and 5.2.1');
    assert.equal(A.contentEditionLabel(REC('Fire Bolt', 'shared')), 'Both rulesets');
  });
});
