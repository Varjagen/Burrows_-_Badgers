'use strict';
// ============================================================================
// THE HP PULSE (v26.98)
// ----------------------------------------------------------------------------
// With HP obfuscation on, a player is sent another creature's hit points as a
// band, so a hit inside a band changed nothing the player could see and no
// damage or heal animation played on that token. The reducer now stamps an
// amount-free pulse on every change of current hit points; the player filter
// passes it on, as an opaque token, only for a banded creature whose token the
// player can see. (CONTRACT 11mp)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./load-app.js').loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm', name: 'Cave' } },
    entities: {
      hero: { id: 'hero', type: 'PC', name: 'Hero', hp: { current: 30, max: 30 }, conditions: [] },
      ally: { id: 'ally', type: 'PC', name: 'Ally', hp: { current: 30, max: 30 }, conditions: [] },
      orc: { id: 'orc', type: 'Monster', name: 'Orc', hp: { current: 100, max: 100 }, conditions: [] },
      lurker: { id: 'lurker', type: 'Monster', name: 'Lurker', hp: { current: 100, max: 100 }, conditions: [] },
      offmap: { id: 'offmap', type: 'Monster', name: 'Far', hp: { current: 100, max: 100 }, conditions: [] },
    },
    tokens: {
      th: { id: 'th', entityId: 'hero', mapId: 'm', x: 0, y: 0, visible: true },
      ta: { id: 'ta', entityId: 'ally', mapId: 'm', x: 50, y: 0, visible: true },
      to: { id: 'to', entityId: 'orc', mapId: 'm', x: 100, y: 0, visible: true },
      tl: { id: 'tl', entityId: 'lurker', mapId: 'm', x: 150, y: 0, visible: false },
      tf: { id: 'tf', entityId: 'offmap', mapId: 'elsewhere', x: 0, y: 0, visible: true },
    },
    entityOrder: ['hero', 'ally', 'orc', 'lurker', 'offmap'],
    claims: {
      p1: { pc: 'hero', familiars: [], playerName: 'Ann' },
      p2: { pc: 'ally', familiars: [], playerName: 'Bo' },
      spec: { pc: null, familiars: [], playerName: 'Cy', spectator: true },
    },
  };
};
const hit = (s, id, delta) => A.reducer(s, { type: 'ENTITY_HP_ADJUST', id, delta, ignoreTempHp: true });
const forPeer = (s, peer, obf = true) => A.filterStateForPlayer(s, peer, obf);
// the app runs in its own context, so compare plain shapes
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));

describe('the reducer stamps a pulse on every change of current hit points', () => {
  test('damage and healing each bump the count and record which way', () => {
    let s = hit(world(), 'orc', -3);
    same(s.entities.orc.hpPulse, { n: 1, kind: 'damage' });
    s = hit(s, 'orc', 2);
    same(s.entities.orc.hpPulse, { n: 2, kind: 'heal' });
  });
  test('no change of hit points, no pulse; other creatures untouched', () => {
    const w = world();
    const s = hit(w, 'orc', -3);
    assert.equal(s.entities.hero, w.entities.hero);
    assert.equal(s.entities.hero.hpPulse, undefined);
    const again = A.reducer(s, { type: 'ENTITY_HP_SET', id: 'orc', current: 97 });
    same(again.entities.orc.hpPulse, { n: 1, kind: 'damage' });
  });
  test('a player\'s copy of the broadcast keeps the host\'s pulse as sent', () => {
    const w = world();
    const mine = forPeer(w, 'p1');
    const sent = forPeer(hit(w, 'orc', -60), 'p1');
    assert.notEqual(sent.entities.orc.hp.current, mine.entities.orc.hp.current, 'the band moved');
    const got = A.reducer(mine, { type: 'REPLACE', payload: sent });
    same(got.entities.orc.hpPulse, sent.entities.orc.hpPulse);
    const loaded = A.reducer(w, { type: 'HYDRATE', state: hit(w, 'orc', -3) });
    same(loaded.entities.orc.hpPulse, { n: 1, kind: 'damage' });
    const fresh = A.reducer(w, { type: 'HYDRATE', state: { ...w, entities: { ...w.entities, orc: { ...w.entities.orc, hp: { current: 5, max: 100 } } } } });
    assert.equal(fresh.entities.orc.hpPulse, undefined, 'loading a save is not a hit');
  });
  test('the GM set path pulses too', () => {
    const s = A.reducer(world(), { type: 'ENTITY_HP_SET', id: 'orc', current: 90 });
    same(s.entities.orc.hpPulse, { n: 1, kind: 'damage' });
  });
  test('a player cannot write the pulse', () => {
    const w = world();
    assert.equal(A.canPlayerWriteField('hpPulse', { state: w, entity: w.entities.hero }).ok, false);
    assert.equal(A.canPlayerWriteField('hpPulse', { state: w, entity: w.entities.hero }).category, 'dm');
  });
});

describe('the player is sent a pulse only for a banded creature they can see', () => {
  test('a hit inside a band: the band is unchanged and a damage pulse arrives', () => {
    // v26.103: a full creature is its own band (Unhurt), so start it hurt
    const w = hit(world(), 'orc', -5);
    const s = hit(w, 'orc', -3);
    const before = forPeer(w, 'p1').entities.orc, after = forPeer(s, 'p1').entities.orc;
    same(after.hp, before.hp);
    assert.ok(after.hpPulse && typeof after.hpPulse.id === 'string');
    assert.equal(after.hpPulse.kind, 'damage');
    same(Object.keys(after.hpPulse).sort(), ['id', 'kind']);
    const healed = forPeer(hit(s, 'orc', 1), 'p1').entities.orc.hpPulse;
    assert.equal(healed.kind, 'heal');
    assert.notEqual(healed.id, after.hpPulse.id);
  });
  test('the pulse token does not reveal the count', () => {
    const ids = [1, 2, 3, 4, 5, 10, 100].map(n => A.hpPulseToken({ n, kind: 'damage' }).id);
    assert.equal(new Set(ids).size, ids.length);
    for (const [i, n] of [1, 2, 3, 4, 5, 10, 100].entries()) assert.notEqual(ids[i], String(n));
    assert.equal(A.hpPulseToken(null), null);
    assert.equal(A.hpPulseToken({ n: 0 }), null);
  });
  test('a creature whose token is hidden: nothing, not even an event', () => {
    const s = hit(world(), 'lurker', -3);
    const p = forPeer(s, 'p1');
    assert.equal(JSON.stringify(p).includes('hpPulse'), false);
  });
  test('a creature on another map: nothing', () => {
    const s = hit(world(), 'offmap', -3);
    assert.equal(forPeer(s, 'p1').entities.offmap?.hpPulse, undefined);
  });
  test('another PC whose token the player cannot see: nothing', () => {
    const w = world();
    // a dark map: a token outside every vision radius of the player's own
    // creatures is cut, PCs included
    w.maps.m.alwaysDark = true;
    w.tokens.ta = { ...w.tokens.ta, x: 50000, y: 50000 };
    const s = hit(w, 'ally', -3);
    const ally = forPeer(s, 'p1').entities.ally;
    assert.ok(ally, 'the party roster still lists the ally');
    assert.equal(ally.hpPulse, undefined);
  });
  test('exact hit points (obfuscation off): no pulse, the number already animates', () => {
    const s = hit(world(), 'orc', -3);
    assert.equal(forPeer(s, 'p1', false).entities.orc.hpPulse, undefined);
  });
  test('the player\'s own creature: no pulse, they see the number', () => {
    const s = hit(world(), 'hero', -3);
    assert.equal(forPeer(s, 'p1').entities.hero.hpPulse, undefined);
    // v26.103: a claimed PC is party, and party HP is exact by default, so
    // the other player sees the number too; banding the party brings the
    // pulse back (CONTRACT 11mu)
    assert.equal(forPeer(s, 'p2').entities.hero.hpPulse, undefined);
    assert.equal(forPeer(s, 'p2').entities.hero.hp.current, 27);
    const banded = { ...s, table: { ...s.table, partyHpExact: false } };
    assert.ok(forPeer(banded, 'p2').entities.hero.hpPulse, 'the other player gets one when the party is banded');
  });
  test('a spectator gets the pulse for a visible token and nothing for a hidden one', () => {
    let s = hit(world(), 'orc', -3);
    s = hit(s, 'lurker', -3);
    const p = forPeer(s, 'spec');
    assert.equal(p.entities.orc.hpPulse?.kind, 'damage');
    assert.equal(p.entities.lurker?.hpPulse, undefined);
    assert.equal(JSON.stringify(p).includes('"n":'), false);
  });
  test('a spectator gets no pulse for a PC whose token is on another map', () => {
    const w = world();
    w.tokens.ta = { ...w.tokens.ta, mapId: 'elsewhere' };
    const p = forPeer(hit(w, 'ally', -3), 'spec');
    assert.ok(p.entities.ally, 'the party roster still lists the ally');
    assert.equal(p.entities.ally.hpPulse, undefined);
  });
});

describe('the token animates from the pulse', () => {
  test('a visible change decides; a new pulse alone animates; nothing new, nothing', () => {
    assert.equal(A.tokenHpFx({ hp: 50, pulse: null }, { hp: 15, pulse: 'a', pulseKind: 'heal' }), 'damage');
    assert.equal(A.tokenHpFx({ hp: 50, pulse: 'a' }, { hp: 50, pulse: 'b', pulseKind: 'damage' }), 'damage');
    assert.equal(A.tokenHpFx({ hp: 50, pulse: 'a' }, { hp: 50, pulse: 'b', pulseKind: 'heal' }), 'heal');
    assert.equal(A.tokenHpFx({ hp: 50, pulse: 'a' }, { hp: 50, pulse: 'a', pulseKind: 'damage' }), null);
    assert.equal(A.tokenHpFx({ hp: 50, pulse: 'a' }, { hp: 50, pulse: null }), null);
    assert.equal(A.tokenHpFx(null, { hp: 50, pulse: 'b' }), null);
  });
  test('TokenView re-runs its effect when the pulse changes', () => {
    assert.match(SRC, /const fx = tokenHpFx\(prev, \{ hp: curHpFx, pulse: pulseId, pulseKind: entity\.hpPulse\?\.kind \}\);/);
    assert.match(SRC, /\}, \[curHpFx, condKey, pulseId\]\);/);
  });
});
