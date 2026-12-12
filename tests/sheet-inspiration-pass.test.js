'use strict';
// ============================================================================
// INSPIRATION ON THE SHEET, THROUGH THE RULESET MODULE (v26.135, CONTRACT 11oa)
// ----------------------------------------------------------------------------
// Sheet step 8, finding 5 of the sheet review. R5 (11nj) gave Inspiration a
// flag, a GM toggle and the spend on rolls. What the sheet could not do:
//   SRD 5.1, Character Details, "Inspiration", Passing Inspiration: if you
//     have inspiration, you can give it to another player character.
//   SRD 5.2.1, Rules Glossary, "Heroic Inspiration": if you gain it but
//     already have it, it is lost unless you give it to a player character
//     who lacks it.
// And a player whose roll was made at the table had no way to mark it spent.
// How it passes is the module's `pass` ('give' at 2014, 'onGain' at 2024).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');

const pc = (id, name, o = {}) => ({ ...A.makeEntity({ type: 'PC', name, class: 'Fighter', level: 1, race: 'Human' }), id, ...o });
const world = (id, { p = {}, q = {}, r = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = { p: pc('p', 'Pell', p), q: pc('q', 'Quill', q), r: pc('r', 'Rook', r),
    o: { id: 'o', name: 'Orc', type: 'Monster', conditions: [], hp: { current: 9, max: 9 }, stats: {} } };
  st.entityOrder = ['p', 'q', 'r', 'o'];
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  return st;
};
const under = (st, fn) => A.withTableRules(st, fn);

describe('the module says how it passes', () => {
  test('2014 gives, 2024 passes on a second', () => {
    assert.equal(under(world('2014'), () => A.inspirationPass()), 'give');
    assert.equal(under(world('2024'), () => A.inspirationPass()), 'onGain');
  });
  test('only player characters who lack it can receive it', () => {
    const st = world('2014', { p: { inspiration: true }, r: { inspiration: true } });
    assert.deepEqual(plain(A.inspirationGiveTargets(st, 'p').map(e => e.id)), ['q']);
  });
});

describe('2014: the holder gives it to another player character', () => {
  test('INSPIRATION_GIVE moves it', () => {
    const st = world('2014', { p: { inspiration: true } });
    const n = A.reducer(st, { type: 'INSPIRATION_GIVE', fromId: 'p', toId: 'q' });
    assert.equal(n.entities.p.inspiration, undefined);
    assert.equal(n.entities.q.inspiration, true);
  });
  test('refused: no Inspiration to give, a receiver who has one, a monster, or a 2024 table', () => {
    const none = world('2014');
    assert.equal(A.reducer(none, { type: 'INSPIRATION_GIVE', fromId: 'p', toId: 'q' }), none);
    const full = world('2014', { p: { inspiration: true }, q: { inspiration: true } });
    assert.equal(A.reducer(full, { type: 'INSPIRATION_GIVE', fromId: 'p', toId: 'q' }), full);
    const orc = world('2014', { p: { inspiration: true } });
    assert.equal(A.reducer(orc, { type: 'INSPIRATION_GIVE', fromId: 'p', toId: 'o' }), orc);
    const w24 = world('2024', { p: { inspiration: true } });
    assert.equal(A.reducer(w24, { type: 'INSPIRATION_GIVE', fromId: 'p', toId: 'q' }), w24);
  });
});

describe('2024: a second one goes to a character who lacks it, or is lost', () => {
  test('awarding to a holder with passTo gives it to that character', () => {
    const st = world('2024', { p: { inspiration: true } });
    const n = A.reducer(st, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: true, passTo: 'r' });
    assert.equal(n.entities.p.inspiration, true);
    assert.equal(n.entities.r.inspiration, true);
  });
  test('without passTo, or to someone who has one, nothing changes', () => {
    const st = world('2024', { p: { inspiration: true }, r: { inspiration: true } });
    assert.equal(A.reducer(st, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: true }), st);
    assert.equal(A.reducer(st, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: true, passTo: 'r' }), st);
  });
});

describe('marking it spent', () => {
  test('INSPIRATION_SPEND clears it at either table', () => {
    for (const id of ['2014', '2024']) {
      const st = world(id, { p: { inspiration: true } });
      assert.equal(A.reducer(st, { type: 'INSPIRATION_SPEND', entityId: 'p' }).entities.p.inspiration, undefined, id);
    }
  });
});

describe('the sheet', () => {
  function summary(id, entityId, { isDM, p = {} } = {}) {
    const st = world(id, { p });
    const calls = { give: [], spend: 0, award: [] };
    const t = under(st, () => H.renderTree(A.CharacterSheet, { entity: st.entities[entityId], canEdit: true, isDM, sheetMode: isDM ? 'edit' : 'play',
      campaignState: st, initialTab: 'resources', onField: () => {},
      onInspiration: isDM ? (on, passTo) => calls.award.push([on, passTo || null]) : null,
      onGiveInspiration: isDM ? null : (to) => calls.give.push(to),
      onSpendInspiration: isDM ? null : () => { calls.spend += 1; } }));
    const box = t.root.findAll(n => n.props && n.props['data-inspiration'], { deep: true })[0];
    return { st, calls, box };
  }
  test('2014: the owner gives it to another player character from their sheet', () => {
    const s = summary('2014', 'p', { isDM: false, p: { inspiration: true } });
    const sel = s.box.find(n => n.type === 'select');
    assert.equal(sel.props['aria-label'], 'Give your Inspiration to');
    assert.deepEqual(plain(sel.findAll(n => n.type === 'option').map(o => o.props.value)), ['', 'q', 'r']);
    H.act(() => sel.props.onChange({ target: { value: 'r' } }));
    const btn = s.box.findAll(n => n.type === 'button').find(b => textOf(b).trim() === 'Give');
    H.act(() => btn.props.onClick());
    assert.deepEqual(s.calls.give, ['r']);
  });
  test('the owner can mark it spent', () => {
    const s = summary('2024', 'p', { isDM: false, p: { inspiration: true } });
    const btn = s.box.findAll(n => n.type === 'button').find(b => /Mark Heroic Inspiration spent/.test(b.props['aria-label'] || ''));
    H.act(() => btn.props.onClick());
    assert.equal(s.calls.spend, 1);
    assert.equal(s.box.findAll(n => n.type === 'select').length, 0, 'no giving at a 2024 table');
  });
  test('2024: the GM awarding another to a holder picks who gets it', () => {
    const s = summary('2024', 'p', { isDM: true, p: { inspiration: true } });
    const sel = s.box.find(n => n.type === 'select');
    assert.equal(sel.props['aria-label'], 'Award another Heroic Inspiration to');
    // the re-render reads the table's rules, as the app's render does
    under(s.st, () => H.act(() => sel.props.onChange({ target: { value: 'q' } })));
    const btn = s.box.findAll(n => n.type === 'button').find(b => textOf(b).trim() === 'Award');
    under(s.st, () => H.act(() => btn.props.onClick()));
    assert.deepEqual(s.calls.award, [[true, 'q']]);
  });
  test('a player without it sees no spend or give control', () => {
    const s = summary('2014', 'p', { isDM: false });
    assert.equal(s.box.findAll(n => n.type === 'button' || n.type === 'select').length, 0);
  });
});
