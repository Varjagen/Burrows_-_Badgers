'use strict';
// ============================================================================
// SPELLS KNOWN AND CANTRIPS KNOWN (v26.90)
// ----------------------------------------------------------------------------
// The class tables for spells known (Bard, Ranger, Sorcerer, Warlock) and
// cantrips known (Bard, Cleric, Druid, Sorcerer, Warlock, Wizard), from SRD 5.1.
// `knownLimitOf` only read a hand-set `knownLimit`, and nothing counted
// cantrips at all. The limit is enforced when a spell is LEARNED: the host
// refuses a player's spellbook that grows past it, the spell panel says why
// first, and the GM is warned and goes ahead. Cast time still enforces only a
// hand-set limit, so a saved sheet over the table keeps casting.
// (CONTRACT 11mh)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const g = (n) => {
  const v = H.get(n);
  assert.ok(v !== undefined, `${n} is not defined in the bundle`);
  return v;
};
const spellsKnownForClass = g('spellsKnownForClass');
const cantripsKnownForClass = g('cantripsKnownForClass');
const spellsKnownByClass = g('spellsKnownByClass');
const knownLimitOf = g('knownLimitOf');
const cantripsKnownLimitOf = g('cantripsKnownLimitOf');
const spellbookLimitCheck = g('spellbookLimitCheck');
const knownCheck = g('knownCheck');
const filterPlayerPatch = g('filterPlayerPatch');
const canPlayerWriteField = g('canPlayerWriteField');

let n = 0;
// a whole spell record, as the panel builds one, so the cards render
const newSpell = g('newSpell');
const sp = (level, o = {}) => ({ ...newSpell(), id: `s${n += 1}`, name: `Spell ${n}`, level, prepared: true, ...o });
const book = (cantrips, spells) => [
  ...Array.from({ length: cantrips }, () => sp(0)),
  ...Array.from({ length: spells }, () => sp(1)),
];
const PC = (cls, level, o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], class: cls, level,
  classes: [{ class: cls, level, subclass: o.subclass || null }],
  stats: { str: 10, dex: 14, con: 14, int: 16, wis: 16, cha: 16 },
  spellbook: [], items: [], weapons: [], ...o,
});
const MC = (pairs, o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], class: pairs[0][0], level: pairs[0][1],
  classes: pairs.map(([c, l, s]) => ({ class: c, level: l, subclass: s || null })),
  stats: { str: 10, dex: 14, con: 14, int: 16, wis: 16, cha: 16 }, spellbook: [], ...o,
});
const row = (cls) => Array.from({ length: 20 }, (_, i) => spellsKnownForClass(PC(cls, i + 1), cls));
const cantripRow = (cls) => Array.from({ length: 20 }, (_, i) => cantripsKnownForClass(PC(cls, i + 1), cls));

describe('The SRD tables', () => {
  test('spells known, every level, for the four known-casters', () => {
    assert.deepEqual(row('Bard'), [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22]);
    assert.deepEqual(row('Ranger'), [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11]);
    assert.deepEqual(row('Sorcerer'), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15]);
    assert.deepEqual(row('Warlock'), [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]);
  });
  test('cantrips known step up at class levels 4 and 10', () => {
    const steps = (a, b, c) => [...Array(3).fill(a), ...Array(6).fill(b), ...Array(11).fill(c)];
    assert.deepEqual(cantripRow('Bard'), steps(2, 3, 4));
    assert.deepEqual(cantripRow('Cleric'), steps(3, 4, 5));
    assert.deepEqual(cantripRow('Druid'), steps(2, 3, 4));
    assert.deepEqual(cantripRow('Sorcerer'), steps(4, 5, 6));
    assert.deepEqual(cantripRow('Warlock'), steps(2, 3, 4));
    assert.deepEqual(cantripRow('Wizard'), steps(3, 4, 5));
  });
  test('preparers learn no fixed number of spells; non-casters and half-casters no cantrips', () => {
    for (const c of ['Cleric', 'Druid', 'Wizard', 'Paladin', 'Fighter']) assert.equal(spellsKnownForClass(PC(c, 5), c), null, c);
    for (const c of ['Paladin', 'Ranger', 'Fighter', 'Rogue', 'Barbarian', 'Monk']) assert.equal(cantripsKnownForClass(PC(c, 5), c), null, c);
  });
  test('non-SRD casting subclasses have no table: Eldritch Knight, Arcane Trickster', () => {
    assert.equal(cantripsKnownLimitOf(PC('Fighter', 7, { subclass: 'Eldritch Knight' })), null);
    assert.equal(knownLimitOf(PC('Fighter', 7, { subclass: 'Eldritch Knight' })), null);
  });
  test('Additional Magical Secrets: a Lore bard knows two more from 6th level', () => {
    assert.equal(spellsKnownForClass(PC('Bard', 5, { subclass: 'College of Lore' }), 'Bard'), 8);
    assert.equal(spellsKnownForClass(PC('Bard', 6, { subclass: 'College of Lore' }), 'Bard'), 11);
    assert.equal(spellsKnownForClass(PC('Bard', 6, { subclass: 'College of Valor' }), 'Bard'), 9);
  });
});

describe('The limits a character has', () => {
  test('single class: the table', () => {
    assert.equal(knownLimitOf(PC('Sorcerer', 5)), 6);
    assert.equal(cantripsKnownLimitOf(PC('Sorcerer', 5)), 5);
    assert.equal(knownLimitOf(PC('Wizard', 5)), null, 'a wizard prepares; its spellbook has no cap');
    assert.equal(cantripsKnownLimitOf(PC('Wizard', 5)), 4);
  });
  test('a hand-set limit beats the table, zero included', () => {
    assert.equal(knownLimitOf(PC('Sorcerer', 5, { knownLimit: 3 })), 3);
    assert.equal(knownLimitOf(PC('Sorcerer', 5, { knownLimit: 0 })), 0);
    assert.equal(cantripsKnownLimitOf(PC('Sorcerer', 5, { cantripsKnownLimit: 7 })), 7);
    assert.equal(knownLimitOf(PC('Sorcerer', 5, { knownLimit: null })), 6, 'cleared: back to the table');
    assert.equal(knownLimitOf(PC('Wizard', 5, { knownLimit: 9 })), 9, 'any class can be given one');
  });
  test('multiclass: cantrips add across classes', () => {
    assert.equal(cantripsKnownLimitOf(MC([['Cleric', 1], ['Wizard', 4]])), 3 + 4);
    assert.equal(cantripsKnownLimitOf(MC([['Fighter', 5], ['Warlock', 2]])), 2);
  });
  test('multiclass: spells known add only when every spellcasting class is a known-caster', () => {
    assert.equal(knownLimitOf(MC([['Sorcerer', 3], ['Warlock', 2]])), 4 + 3);
    assert.equal(knownLimitOf(MC([['Fighter', 5], ['Bard', 2]])), 5, 'a non-caster class adds nothing');
    assert.equal(knownLimitOf(MC([['Sorcerer', 5], ['Wizard', 3]])), null, 'a preparer in the mix: spells are not tagged by class');
  });
  test('the per-class summary the panels show', () => {
    const rows = spellsKnownByClass(MC([['Sorcerer', 5], ['Wizard', 3], ['Fighter', 1]])).map(r => ({ ...r }));
    assert.deepEqual(rows.map(r => r.class), ['Sorcerer', 'Wizard'], 'Fighter has nothing to show');
    assert.equal(rows[0].spells, 6); assert.equal(rows[0].cantrips, 5); assert.equal(rows[0].prepared, null);
    assert.equal(rows[1].spells, null); assert.equal(rows[1].cantrips, 3); assert.equal(rows[1].prepared, 3 + 3);
  });
  test('a monster has no limits', () => {
    assert.equal(knownLimitOf({ type: 'Monster', spellbook: book(3, 3) }), null);
    assert.equal(cantripsKnownLimitOf({ type: 'Monster', spellbook: book(3, 3) }), null);
  });
});

describe('Learning a spell', () => {
  test('within the limit, and up to it, is allowed', () => {
    const e = PC('Sorcerer', 1, { spellbook: book(3, 1) });
    assert.equal(spellbookLimitCheck(e, [...e.spellbook, sp(1), sp(0)]).ok, true, 'reaches 4 cantrips and 2 spells');
  });
  test('past the spells-known limit is refused, by name', () => {
    const e = PC('Sorcerer', 1, { spellbook: book(0, 2) });
    const r = spellbookLimitCheck(e, [...e.spellbook, sp(1)]);
    assert.equal(r.ok, false);
    assert.equal(r.failures[0].reason, 'known-limit');
    assert.match(r.failures[0].explanation, /can know 2 spells and already knows 2/);
  });
  test('past the cantrips-known limit is refused, by name', () => {
    const e = PC('Wizard', 1, { spellbook: book(3, 0) });
    const r = spellbookLimitCheck(e, [...e.spellbook, sp(0)]);
    assert.equal(r.ok, false);
    assert.equal(r.failures[0].reason, 'cantrip-limit');
  });
  test('turning a spell into a cantrip counts as learning one', () => {
    const e = PC('Wizard', 1, { spellbook: book(3, 1) });
    const next = e.spellbook.map(s => (s.level === 1 ? { ...s, level: 0 } : s));
    assert.equal(spellbookLimitCheck(e, next).ok, false);
  });
  test('a sheet already over its table can still remove and edit spells', () => {
    const e = PC('Sorcerer', 1, { spellbook: book(6, 5) });
    assert.equal(spellbookLimitCheck(e, e.spellbook.slice(1)).ok, true, 'remove');
    assert.equal(spellbookLimitCheck(e, e.spellbook.map(s => ({ ...s, name: `${s.name}!` }))).ok, true, 'edit');
    assert.equal(spellbookLimitCheck(e, [...e.spellbook, sp(1)]).ok, false, 'but not grow');
  });
  test('no limit, no refusal (a wizard grows its spellbook freely)', () => {
    const e = PC('Wizard', 1, { spellbook: book(0, 20) });
    assert.equal(spellbookLimitCheck(e, [...e.spellbook, sp(1)]).ok, true);
  });
});

describe('Casting is not blocked by the table', () => {
  test('a saved sorcerer with more spells than the table still casts', () => {
    assert.equal(knownCheck(PC('Sorcerer', 1, { spellbook: book(0, 5) })).ok, true);
  });
  test('a hand-set limit is still enforced at cast time, as before', () => {
    assert.equal(knownCheck(PC('Sorcerer', 1, { knownLimit: 1, spellbook: book(0, 2) })).reason, 'known-limit');
  });
});

describe('The host refuses a player who learns too many', () => {
  const world = (pc) => {
    const st = A.migrateState(A.makeDefaultState());
    return { ...st, entities: { pc }, claims: { p1: { pc: 'pc', familiars: [] } } };
  };
  const edit = (s, spellbook, isDM = false) => A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'edit',
    options: { patch: { spellbook }, sheetMode: 'edit' } }), { isDM });
  test('over the limit: rejected, and the spellbook is untouched', () => {
    const pc = PC('Sorcerer', 1, { spellbook: book(0, 2) });
    const r = edit(world(pc), [...pc.spellbook, sp(1)]);
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED);
    assert.match(String(r.result.explanation || r.result.reason || JSON.stringify(r.result)), /can know 2 spells/);
    assert.equal(r.apply.length, 0);
  });
  test('within the limit: applied', () => {
    const pc = PC('Sorcerer', 1, { spellbook: book(0, 1) });
    const s = world(pc);
    const r = edit(s, [...pc.spellbook, sp(1)]);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.entities.pc.spellbook.length, 2);
  });
  test('the GM is never refused', () => {
    const pc = PC('Sorcerer', 1, { spellbook: book(0, 2) });
    const s = world(pc);
    const r = edit(s, [...pc.spellbook, sp(1)], true);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.entities.pc.spellbook.length, 3);
  });
  test('the field_set filter applies the same check when given the entity', () => {
    const pc = PC('Sorcerer', 1, { spellbook: book(0, 2) });
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: world(pc) };
    const next = [...pc.spellbook, sp(1)];
    assert.equal('spellbook' in filterPlayerPatch({ spellbook: next }, ctx).allowed, true, 'without the entity: the old behaviour');
    const v = filterPlayerPatch({ spellbook: next, name: 'Wren II' }, { ...ctx, entity: pc });
    assert.equal('spellbook' in v.allowed, false);
    assert.equal(v.allowed.name, 'Wren II', 'the rest of the patch still applies');
    assert.equal(v.refused[0].field, 'spellbook');
  });
  test('the overrides are the GM’s to set', () => {
    for (const f of ['knownLimit', 'cantripsKnownLimit']) {
      assert.equal(canPlayerWriteField(f, { isDM: false, owns: true, sheetMode: 'edit' }).ok, false, f);
      assert.equal(canPlayerWriteField(f, { isDM: true }).ok, true, f);
    }
  });
});

describe('The doors', () => {
  const SpellManager = g('SpellManager');
  const LevelUpPanel = g('LevelUpPanel');
  const gm = { isDM: true, owns: true, sheetMode: 'edit' };
  const player = { isDM: false, owns: true, sheetMode: 'edit' };
  test('the spell panel counts against the limits', () => {
    const html = H.renderToString(SpellManager, { entity: PC('Sorcerer', 5, { spellbook: book(2, 3) }), canEdit: true, onField: () => {}, writeCtx: player });
    assert.match(html, /Cantrips <b>2\/5<\/b>/);
    assert.match(html, /Known <b>3\/6<\/b>/);
    assert.doesNotMatch(html, /\(over\)/);
    assert.doesNotMatch(html, /Spells known limit/, 'a player gets no override inputs');
  });
  test('over the limit is marked in words, not only colour', () => {
    const html = H.renderToString(SpellManager, { entity: PC('Sorcerer', 1, { spellbook: book(0, 5) }), canEdit: true, onField: () => {}, writeCtx: player });
    assert.match(html, /Known <b>5\/2<\/b> \(over\)/);
  });
  test('the GM sees the two override inputs', () => {
    const html = H.renderToString(SpellManager, { entity: PC('Sorcerer', 5), canEdit: true, onField: () => {}, writeCtx: gm });
    assert.match(html, /aria-label="Cantrips known limit"/);
    assert.match(html, /aria-label="Spells known limit"/);
  });
  const buildButton = (tree) => tree.root.findAll(x => x.type === 'button' && [].concat(x.props.children).join('').includes('Build custom spell'))[0];
  test('a player at the cantrip limit is told why and nothing is written', () => {
    const fields = [], toasts = [];
    const tree = H.renderTree(SpellManager, { entity: PC('Wizard', 1, { spellbook: book(3, 0) }), canEdit: true,
      onField: (p) => fields.push(p), toast: (m, k) => toasts.push([m, k]), writeCtx: player });
    H.act(() => buildButton(tree).props.onClick());
    assert.equal(fields.length, 0);
    assert.match(toasts[0][0], /can know 3 cantrips/);
    assert.equal(toasts[0][1], 'error');
    tree.unmount();
  });
  test('the GM at the limit is warned and the spell is added', () => {
    const fields = [], toasts = [];
    const tree = H.renderTree(SpellManager, { entity: PC('Wizard', 1, { spellbook: book(3, 0) }), canEdit: true,
      onField: (p) => fields.push(p), toast: (m, k) => toasts.push([m, k]), writeCtx: gm });
    H.act(() => buildButton(tree).props.onClick());
    assert.equal(fields.length, 1);
    assert.equal(fields[0].spellbook.length, 4);
    assert.equal(toasts[0][1], 'warn');
    tree.unmount();
  });
  test('the level-up panel lists each class and what is left to learn', () => {
    const html = H.renderToString(LevelUpPanel, { entity: PC('Sorcerer', 5, { spellbook: book(4, 5) }), canEdit: true, onField: () => {} });
    assert.match(html, /Sorcerer 5/);
    assert.match(html, /5 cantrips known/);
    assert.match(html, /6 spells known/);
    assert.match(html, /Still to learn: 1 cantrip and 1 spell/);
  });
});
