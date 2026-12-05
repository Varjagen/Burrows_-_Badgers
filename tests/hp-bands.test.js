'use strict';
// ============================================================================
// ONE HEALTH SCALE, AND EXACT HP FOR THE PARTY (v26.103)
// ----------------------------------------------------------------------------
// With HP obfuscation on, a creature above 70% was sent as 85 of 100, so a
// creature at full HP drew a bar with a chunk missing; three label functions
// read that number on three scales, so the views disagreed (a full goblin was
// "hurt" in Foes and "Strong" in its tooltip); and the party was banded too.
// `hpBandOf` is now the one scale, with a band for exactly full; the table's
// "Exact HP for the party" (on by default) sends exact HP for claimed PCs and
// the familiars bonded to them, and bands for everything else. (CONTRACT 11mu)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./load-app.js').loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const world = (table = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  const tok = (id, entityId, x) => ({ id, entityId, mapId: 'm', x, y: 0, visible: true });
  return {
    ...st,
    table: { ...st.table, obfuscateHp: true, ...table },
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {
      wren: { id: 'wren', type: 'PC', name: 'Wren', hp: { current: 10, max: 10 }, conditions: [] },
      bram: { id: 'bram', type: 'PC', name: 'Bram', hp: { current: 12, max: 12 }, conditions: [] },
      lost: { id: 'lost', type: 'PC', name: 'Nobody', hp: { current: 9, max: 9 }, conditions: [] },
      hoot: { id: 'hoot', type: 'Familiar', name: 'Hoot', hp: { current: 1, max: 1 }, conditions: [] },
      whisker: { id: 'whisker', type: 'Familiar', name: 'Whisker', bondedPcId: 'bram', hp: { current: 1, max: 1 }, conditions: [] },
      squeak: { id: 'squeak', type: 'Familiar', name: 'Squeak', hp: { current: 1, max: 1 }, conditions: [] },
      gob: { id: 'gob', type: 'Monster', name: 'Goblin', hp: { current: 7, max: 7 }, conditions: [] },
    },
    tokens: Object.fromEntries(['wren', 'bram', 'lost', 'hoot', 'whisker', 'squeak', 'gob'].map((id, i) => [`t${id}`, tok(`t${id}`, id, i * 40)])),
    claims: {
      p1: { pc: 'wren', familiars: ['hoot'], playerName: 'Ann' },
      p2: { pc: 'bram', familiars: [], playerName: 'Bo' },
    },
  };
};
const forP1 = (s) => A.filterStateForPlayer(s, 'p1', s.table.obfuscateHp === true);

describe('One scale, with a band for exactly full', () => {
  test('a creature at full HP is sent as 100 of 100, so its bar is full', () => {
    same(A.bandHpForPlayer({ current: 7, max: 7 }), { current: 100, max: 100 });
    same(A.bandHpForPlayer({ current: 6, max: 7 }), { current: 85, max: 100 });
    same(A.bandHpForPlayer({ current: 0, max: 7 }), { current: 0, max: 100 });
  });
  test('the bands', () => {
    const k = (c, m) => A.hpBandOf(c, m).key;
    assert.equal(k(100, 100), 'unhurt');
    assert.equal(k(71, 100), 'hurt');
    assert.equal(k(70, 100), 'bloodied');
    assert.equal(k(30, 100), 'bloodied');
    assert.equal(k(29, 100), 'near-death');
    assert.equal(k(0, 100), 'down');
    assert.equal(A.hpBandOf(5, 0), null);
  });
  test('the label read from the band always equals the label read from the exact value', () => {
    for (let max = 1; max <= 60; max += 7) {
      for (let cur = -2; cur <= max + 2; cur++) {
        const exact = { hp: { current: cur, max } };
        const banded = { hp: A.bandHpForPlayer(exact.hp) };
        assert.equal(A.hpBandLabel(banded), A.hpBandLabel(exact), `${cur}/${max}`);
        const pct = (h) => (h.max > 0 ? h.current / h.max * 100 : 0);
        assert.equal(A.hpLabel(pct(banded.hp)).text, A.hpLabel(pct(exact.hp)).text, `${cur}/${max}`);
      }
    }
  });
  test('the Foes roster, the tooltip and the party cards speak the same words', () => {
    for (const [c, m] of [[7, 7], [6, 7], [3, 7], [1, 7], [0, 7]]) {
      assert.equal(A.hpBandLabel({ hp: { current: c, max: m } }), A.hpLabel(c / m * 100).text.toLowerCase());
    }
  });
  test('no other scale is left in the code', () => {
    assert.doesNotMatch(SRC, /'Waning'|'Rough'|'Strong';/);
    assert.doesNotMatch(SRC, /frac >= 0\.995/);
    assert.doesNotMatch(SRC, /status-\$\{[^}]*\.text\.toLowerCase\(\)\}/);
  });
});

describe('"Exact HP for the party", on by default', () => {
  test('a new table and an old save both have it on', () => {
    assert.equal(A.migrateState(A.makeDefaultState()).table.partyHpExact, true);
    assert.equal(A.migrateState({ table: { obfuscateHp: true } }).table.partyHpExact, true);
    assert.equal(A.migrateState({ table: { partyHpExact: false } }).table.partyHpExact, false);
  });
  test('it survives export and import', () => {
    const saved = JSON.parse(JSON.stringify(A.reducer(world(), { type: 'TABLE_CONFIG_SET', patch: { partyHpExact: false } })));
    assert.equal(A.reducer(world(), { type: 'REPLACE', payload: saved }).table.partyHpExact, false);
  });
  test('the party is the claimed PCs and the familiars bonded to them', () => {
    const ids = [...A.partyHpExactIds(world())].sort();
    same(ids, ['bram', 'hoot', 'whisker', 'wren']);
  });
  test('a player sees exact HP for the other PC and its familiar', () => {
    const s = world();
    s.entities.bram.hp = { current: 11, max: 12 };
    const v = forP1(s);
    same(v.entities.bram.hp, { current: 11, max: 12 });
    same(v.entities.whisker.hp, { current: 1, max: 1 });
    assert.equal(v.entities.bram.hpView, 'exact');
    assert.equal(v.entities.wren.hpView, 'exact');
  });
  test('everything else is a band: never the exact number', () => {
    const s = world();
    s.entities.gob.hp = { current: 5, max: 7 };
    const v = forP1(s);
    same(v.entities.gob.hp, { current: 85, max: 100 });
    same(v.entities.lost.hp, { current: 100, max: 100 });     // an unclaimed PC is not party
    same(v.entities.squeak.hp, { current: 100, max: 100 });   // nor an unclaimed familiar
    for (const id of ['gob', 'lost', 'squeak']) assert.equal(v.entities[id].hpView, 'band', id);
  });
  test('off: the party is banded too, and the player’s own creature is shown as a band', () => {
    const s = world({ partyHpExact: false });
    s.entities.bram.hp = { current: 11, max: 12 };
    const v = forP1(s);
    same(v.entities.bram.hp, { current: 85, max: 100 });
    assert.equal(v.entities.wren.hpView, 'band');
    same(v.entities.wren.hp, { current: 10, max: 10 });       // own numbers still travel, as before
  });
  test('obfuscation off: exact for everyone, no band marker', () => {
    const s = world({ obfuscateHp: false });
    s.entities.gob.hp = { current: 5, max: 7 };
    const v = forP1(s);
    same(v.entities.gob.hp, { current: 5, max: 7 });
    assert.equal(v.entities.gob.hpView, undefined);
  });
  test('a spectator follows the same rule', () => {
    const s = world();
    s.claims.spec = { pc: null, familiars: [], playerName: 'Di', spectator: true };
    s.entities.gob.hp = { current: 5, max: 7 };
    s.entities.bram.hp = { current: 11, max: 12 };
    const v = A.filterStateForPlayer(s, 'spec', true);
    same(v.entities.bram.hp, { current: 11, max: 12 });
    same(v.entities.gob.hp, { current: 85, max: 100 });
  });
});

describe('Every place the band is drawn reads the payload’s word', () => {
  test('the phone party list shows a band label, never "85/100"', () => {
    const v = forP1(world({ partyHpExact: false }));
    const bram = [...A.partyRosterModel(v, { peerId: 'p1' })].find(r => r.name === 'Bram');
    assert.equal(bram.hp.banded, true);
    assert.equal(bram.hp.label, 'Unhurt');
  });
  test('tooltip, detail panel, party cards, initiative, top bar and own sheet ask hpView', () => {
    const fnBody = (name) => { const at = SRC.indexOf(`function ${name}(`); return SRC.slice(at, SRC.indexOf('\nfunction ', at + 10)); };
    assert.match(fnBody('TokenTooltip'), /hpView/);
    assert.match(fnBody('TokenDetailPanel'), /hpView/);
    assert.match(fnBody('PartySidebar'), /hpView/);
    assert.match(fnBody('PlayerPartyPanel'), /r\.hp\.banded/);
    assert.match(fnBody('EditMySheetModal'), /hpView/);
    assert.match(fnBody('PlayerOnboardingGate'), /hpView/);
    assert.match(SRC, /showExactHp = mode === 'dm' \|\| \(e\.type === 'PC' && e\.hpView !== 'band'\)/);
  });
});
