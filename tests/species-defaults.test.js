'use strict';
// ============================================================================
// SPECIES DATA AND THE ONE DEFAULTS HELPER (v26.130, CONTRACT 11nv)
// ----------------------------------------------------------------------------
// Sheet step 5a, finding 8 of the sheet review. A level 1 Elf Druid arrived
// with darkvision 0, no languages and no saving throws; a Halfling was
// Medium. DND_RACES held darkvision and languages only as a sentence, and the
// builder copied the sentence. Species records now carry the facts as data,
// `speciesNamed` reads them by the table's edition, and `characterDefaultsFor`
// is the one helper the builder (and, in 5b, the sheet) applies.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const get = H.get;
const plain = (x) => JSON.parse(JSON.stringify(x));

const ALL_RACES = get('DND_RACES');
// v26.149 (R8): the 2024 species sit in the same list; these tests are the
// 2014 records' (tests/origins-2024.test.js has the 2024 ones) (11oo)
const RACES = ALL_RACES.filter(r => get('contentEditionOf')(r) === '2014');
const build = (p, opts = {}) => get('newCharacterEntityFrom')({ level: 1, stats: {}, hp: 8, ...p }, {}, { manual: true, ...opts });
const rowsOf = (e, pick) => plain(get('characterDefaultsFor')(e, pick).map(r => [r.id, r.to, r.typed]));

describe('Species records carry the facts the rules read', () => {
  test('every SRD species has a type, darkvision, languages and traits with ids', () => {
    assert.equal(RACES.length, 9);
    for (const r of RACES) {
      assert.equal(r.creatureType, 'humanoid', r.name);
      assert.ok(Number.isFinite(r.darkvision), r.name);
      assert.ok(Array.isArray(r.languages) && r.languages.includes('Common'), r.name);   // 2014: the race gives languages
      assert.ok(Array.isArray(r.traits) && r.traits.length > 0, r.name);
      const ids = r.traits.map(t => t.id);
      assert.equal(new Set(ids).size, ids.length, `${r.name} trait ids are unique`);
      for (const t of r.traits) assert.match(t.id, /^[a-z0-9-]+$/);
    }
    const by = Object.fromEntries(RACES.map(r => [r.name, r]));
    assert.equal(by.Elf.darkvision, 60);
    assert.equal(by.Halfling.darkvision, 0);
    assert.deepEqual(plain(by.Elf.skills), ['Perception']);
    assert.deepEqual(plain(by['Half-Orc'].skills), ['Intimidation']);
    assert.deepEqual(plain(by.Dwarf.resist), ['poison']);
    assert.deepEqual(plain(by.Tiefling.resist), ['fire']);
  });
  test('records keep the stamped edition and source', () => {
    for (const r of RACES) {
      assert.equal(get('contentEditionOf')(r), '2014', r.name);
      assert.equal(get('contentSourceOf')(r), 'srd-5.1', r.name);
    }
  });
  test('speciesNamed reads the table’s edition when two records share a name', () => {
    // v26.149 (R8): the 2024 Elf is a built-in now (11oo)
    const other = ALL_RACES.find(r => r.name === 'Elf' && get('contentEditionOf')(r) === '2024');
    assert.ok(other);
    assert.equal(get('speciesNamed')('Elf', '2024'), other);
    assert.notEqual(get('speciesNamed')('elf', '2014'), other);
    assert.equal(get('speciesNamed')('Elf', '2014').skills[0], 'Perception');
    assert.equal(get('speciesNamed')('Half-Elf', '2024').name, 'Half-Elf', 'the other edition when it is all there is');
    assert.equal(get('speciesNamed')('Kenku-homebrew', '2014'), null);
  });
});

describe('The builder applies the species and class defaults', () => {
  test('a level 1 Elf Druid gets darkvision, languages, Perception and the Druid’s saves', () => {
    const e = build({ name: 'Ivy', class: 'Druid', race: 'Elf', hp: 9, stats: { con: 12, wis: 15 } });
    assert.equal(e.darkvision, 60);
    assert.equal(e.languages, 'Common, Elvish');
    assert.equal(e.creatureType, 'humanoid');
    assert.equal(get('skillProfLevel')(e, 'Perception'), 'proficient');
    assert.deepEqual(plain(e.saveProfs), { int: true, wis: true });
    assert.equal(e.speciesEdition, '2014');
  });
  test('hit points and hit dice stay the builder’s', () => {
    const e = build({ name: 'Ivy', class: 'Druid', race: 'Elf', hp: 9, stats: { con: 12 } });
    assert.deepEqual(plain(e.hp), { current: 9, max: 9 });
    assert.equal(e.hitDice, '1d8');
  });
  test('a Halfling is Small and walks 25 ft', () => {
    const e = build({ name: 'Pip', class: 'Rogue', race: 'Halfling' });
    assert.equal(e.sizeCategory, 'Small');
    assert.equal(get('sizeCategoryOf')(e), 'Small');
    assert.equal(get('walkSpeedOf')(e), 25);
  });
  test('languages the player picked are kept and the species’ are added; resistance is copied', () => {
    const e = build({ name: 'Tor', class: 'Wizard', race: 'Tiefling', languages: 'Common, Elvish' });
    assert.equal(e.languages, 'Common, Elvish, Infernal');
    assert.deepEqual(plain(e.resist), ['fire']);
  });
  test('a homebrew species keeps the player’s speed and gets no species rows', () => {
    const e = build({ name: 'Kee', class: 'Bard', race: 'Kenku', speed: 35 });
    assert.equal(e.speed, 35);
    assert.equal(e.darkvision, 0);
    assert.deepEqual(plain(e.saveProfs), { dex: true, cha: true });
  });
  test('the hand-entered review draft is built the same way', () => {
    const A = require('./load-app.js').loadApp();
    const s = A.migrateState(A.makeDefaultState());
    s.pendingRequests = { g1: { id: 'g1', peerId: 'p1', kind: 'new_character', status: 'accepted', ts: 1 } };
    const out = get('manualCharacterSubmission')(s, 'p1', { name: 'Ivy', class: 'Druid', race: 'Elf', level: 1,
      stats: { str: 10, dex: 14, con: 12, int: 10, wis: 15, cha: 8 }, hp: 9 });
    assert.ok(out.request, JSON.stringify(out));
    assert.equal(out.request.payload.draft.darkvision, 60);
  });
});

describe('characterDefaultsFor lists changes and marks typed values', () => {
  const blank = () => get('makeEntity')({ type: 'PC', name: 'New' });
  test('a blank character gets every species and class row, none marked typed', () => {
    const rows = rowsOf(blank(), { race: 'Dwarf', cls: 'Fighter' });
    assert.deepEqual(rows.map(r => r[0]), ['speed', 'darkvision', 'creatureType', 'languages', 'resist', 'hitDice', 'saveProfs']);
    assert.ok(rows.every(r => r[2] === false));
  });
  test('a darkvision typed by hand is offered but marked typed', () => {
    const rows = rowsOf({ ...blank(), race: 'Elf', darkvision: 90 }, { race: 'Dwarf' });
    assert.deepEqual(rows.find(r => r[0] === 'darkvision'), ['darkvision', 60, true]);
  });
  test('the old species’ own value is not typed: switching Elf to Halfling replaces it', () => {
    const rows = rowsOf({ ...blank(), race: 'Elf', darkvision: 60, speed: 30, raceProfs: { skills: ['Perception'] } }, { race: 'Halfling' });
    assert.deepEqual(rows.find(r => r[0] === 'darkvision'), ['darkvision', 0, false]);
    assert.deepEqual(rows.find(r => r[0] === 'raceSkills'), ['raceSkills', [], false]);
    assert.deepEqual(rows.find(r => r[0] === 'size'), ['size', 'Small', false]);
  });
  test('saving throws set by hand are marked typed; the old class’s are not', () => {
    assert.equal(rowsOf({ ...blank(), saveProfs: { dex: true } }, { cls: 'Fighter' }).find(r => r[0] === 'saveProfs')[2], true);
    assert.equal(rowsOf({ ...blank(), class: 'Wizard', saveProfs: { int: true, wis: true } }, { cls: 'Fighter' }).find(r => r[0] === 'saveProfs')[2], false);
  });
  test('nothing to change gives no rows', () => {
    const e = build({ name: 'Ivy', class: 'Druid', race: 'Elf', hp: 9 });
    assert.deepEqual(rowsOf(e, { race: 'Elf' }), []);
  });
  test('patchFromDefaultRows keeps only the ticked rows', () => {
    const rows = get('characterDefaultsFor')(blank(), { race: 'Dwarf' });
    const p = plain(get('patchFromDefaultRows')(rows, new Set(['darkvision'])));
    assert.deepEqual(p, { darkvision: 60, speciesEdition: '2014' });
  });
});
