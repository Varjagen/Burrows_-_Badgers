'use strict';
// Real, assertion-based security tests for the player-facing serialization
// boundary and the map-image transport. Runs the BUILT bundle in a Node vm
// (see load-app.js) - no browser, no Playwright, no dev server. Every check is
// an explicit assert, so `node --test` exits non-zero the moment an invariant
// breaks. These guard the recurring leak classes: hidden entities/prep, another
// player's secrets, exact HP, and - the two most recent - cross-map disclosure
// of tokens/hazards/drawings/layers and map-image bytes sent from the wrong
// authorization context.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  filterStateForPlayer, effectiveMapIdForPeer, mapImageJobsForPeer, reducer, migrateState,
} = loadApp();

const DATA = (tag) => 'data:image/png;base64,' + Buffer.from('img-' + tag).toString('base64');

function fixture() {
  return {
    currentMapId: 'A',
    timeOfDay: 0,
    forcedView: null,
    forcedViewPerPeer: { peerForced: { mapId: 'B' } },
    maps: {
      A: { id: 'A', name: 'Alpha', parentId: 'root', notes: 'DM SECRET note A', imageUrl: DATA('A') },
      B: { id: 'B', name: 'SECRET Beta', parentId: null, notes: 'AMBUSH on B', imageUrl: DATA('B') },
      root: { id: 'root', name: 'Overworld', parentId: null, notes: 'DM SECRET root' },
    },
    entities: {
      hero: { id: 'hero', type: 'PC', name: 'Hero', hp: { current: 12, max: 20 }, notes: 'DM note about Hero', deathSaves: { successes: 0, failures: 0 } },
      ally: { id: 'ally', type: 'PC', name: 'Ally', hp: { current: 8, max: 15 }, notes: 'DM note about Ally', deathSaves: { successes: 0, failures: 0 } },
      orcA: { id: 'orcA', type: 'Monster', name: 'OrcA', hp: { current: 20, max: 30 }, ac: 13, notes: 'boss twist', deathSaves: { successes: 0, failures: 0 } },
      hiddenMon: { id: 'hiddenMon', type: 'Monster', name: 'Assassin', hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 } },
      orcB: { id: 'orcB', type: 'Monster', name: 'OrcB_SECRET', hp: { current: 25, max: 25 }, deathSaves: { successes: 0, failures: 0 } },
    },
    tokens: {
      tHeroA: { id: 'tHeroA', entityId: 'hero', mapId: 'A', x: 10, y: 10, visible: true },
      tAllyA: { id: 'tAllyA', entityId: 'ally', mapId: 'A', x: 20, y: 10, visible: true },
      tOrcA: { id: 'tOrcA', entityId: 'orcA', mapId: 'A', x: 50, y: 10, visible: true },
      tHiddenA: { id: 'tHiddenA', entityId: 'hiddenMon', mapId: 'A', x: 80, y: 10, visible: false },
      tOrcB: { id: 'tOrcB', entityId: 'orcB', mapId: 'B', x: 30, y: 30, visible: true },
      tHeroB: { id: 'tHeroB', entityId: 'hero', mapId: 'B', x: 5, y: 5, visible: true },
    },
    entityOrder: ['hero', 'ally', 'orcA', 'hiddenMon', 'orcB'],
    initiative: { active: true, turn: 0, round: 1, entries: [{ entityId: 'orcA' }, { entityId: 'hiddenMon' }, { entityId: 'hero' }] },
    claims: {
      peerA: { pc: 'hero', familiars: [], playerName: 'Alice', playerId: 'SECRET-ALICE', spectator: false },
      peerSpec: { pc: null, familiars: [], playerName: 'Sam', playerId: 'SECRET-SAM', spectator: true },
      peerForced: { pc: null, familiars: [], playerName: 'Fred', playerId: 'SECRET-FRED', spectator: true },
    },
    presets: { boss: { name: 'Boss Fight', tokens: [{ entityId: 'orcA' }] } },
    tokenPresets: { tp1: { id: 'tp1', name: 'Homebrew Wyrm', entity: { hp: { current: 200, max: 200 } } } },
    summonablePresets: {},
    hazards: {
      A: [
        { id: 'hzA', type: 'polygon', points: [[0, 0], [9, 0], [9, 9]], hazardKind: 'fire', visible: true },
        { id: 'hzAhidden', type: 'polygon', points: [[0, 0], [9, 0], [9, 9]], hazardKind: 'acid', visible: false },
      ],
      B: [{ id: 'hzB_SECRET', type: 'polygon', points: [[0, 0], [9, 0], [9, 9]], hazardKind: 'cold', visible: true }],
    },
    drawings: { A: [{ id: 'dA', points: [[1, 1]] }], B: [{ id: 'dB_SECRET', points: [[2, 2]] }] },
    blockZones: { A: [{ id: 'bzA', x: 0, y: 0, w: 5, h: 5 }], B: [{ id: 'bzB_SECRET', x: 0, y: 0, w: 5, h: 5 }] },
    layers: {
      A: [{ id: 'lA', imageUrl: DATA('lA'), hidden: false }, { id: 'lAsecret', imageUrl: DATA('lAsecret'), hidden: true }],
      B: [{ id: 'lB_SECRET', imageUrl: DATA('lB'), hidden: false }],
    },
    reminders: {}, chat: [], pendingRequests: {}, movement: { entityId: null }, tokenGroups: {},
    spellTemplate: { mapId: 'B', shape: 'circle', size: 10 },
    bookReads: {},
  };
}

const mapKeys = (obj) => Object.keys(obj || {});
const hasStr = (payload, s) => JSON.stringify(payload).includes(s);

test('player payload: own PC visible, secrets withheld, HP banded', () => {
  const pv = filterStateForPlayer(fixture(), 'peerA', true);
  assert.ok(pv.entities.hero, 'own PC present');
  // v26.79: the GM's notes reach no player, the owner included (11lv)
  assert.equal(pv.entities.hero.notes || '', '', 'own DM notes stripped too');
  assert.ok(!hasStr(pv, 'DM note about Hero'), 'nor anywhere else in the payload');
  assert.equal(pv.entities.ally?.notes || '', '', "another PC's DM notes stripped");
  assert.equal(pv.entities.orcA?.notes || '', '', "monster's DM notes stripped");
  assert.ok(!hasStr(pv, 'SECRET-ALICE') && !hasStr(pv, 'SECRET-SAM') && !hasStr(pv, 'SECRET-FRED'), 'no playerId leaks');
  assert.ok(Object.values(pv.claims || {}).every(c => !('playerId' in c)), 'claims carry no playerId');
  assert.equal(mapKeys(pv.presets).length, 0, 'DM encounter presets stripped');
  assert.equal(mapKeys(pv.tokenPresets).length, 0, 'homebrew tokenPresets stripped');
  assert.ok(!hasStr(pv, 'Homebrew Wyrm'), 'homebrew name not leaked');
  assert.notEqual(pv.entities.orcA.hp.max, 30, 'enemy exact HP hidden when obfuscation on');
});

test('player payload: hidden + off-map entities and tokens are absent', () => {
  const pv = filterStateForPlayer(fixture(), 'peerA', false);
  assert.ok(!pv.entities.hiddenMon, 'hidden monster entity absent');
  assert.ok(!pv.tokens.tHiddenA, 'hidden monster token absent');
  assert.ok(!(pv.initiative.entries || []).some(e => e.entityId === 'hiddenMon'), 'hidden monster not in initiative');
  assert.ok(!pv.tokens.tOrcB, 'off-map (map B) token absent');
  assert.ok(!pv.entities.orcB, 'off-map-only entity absent');
  assert.ok(!hasStr(pv, 'OrcB_SECRET'), 'off-map entity name not leaked');
});

test('CROSS-MAP LEAK #1: every map-bound collection scoped to effective map (player)', () => {
  const pv = filterStateForPlayer(fixture(), 'peerA', false);
  assert.deepEqual(mapKeys(pv.hazards), ['A'], 'hazards only for map A');
  assert.deepEqual(mapKeys(pv.drawings), ['A'], 'drawings only for map A');
  assert.deepEqual(mapKeys(pv.blockZones), ['A'], 'block zones only for map A');
  assert.deepEqual(mapKeys(pv.layers), ['A'], 'layers only for map A');
  const tokenMaps = [...new Set(Object.values(pv.tokens).map(t => t.mapId))];
  assert.deepEqual(tokenMaps, ['A'], 'tokens only from map A');
  assert.ok(!(pv.hazards.A || []).some(h => h.id === 'hzAhidden'), 'hidden hazard on A stripped');
  assert.ok(!(pv.layers.A || []).some(l => l.id === 'lAsecret'), 'hidden layer on A stripped');
  assert.ok(!hasStr(pv, 'SECRET'), 'no map-B secret strings anywhere in the payload');
  assert.ok(!hasStr(pv, 'AMBUSH'), 'secret map notes never travel');
});

test('spectator payload is scoped to their effective map, hidden data withheld', () => {
  const pv = filterStateForPlayer(fixture(), 'peerSpec', false);
  assert.deepEqual(mapKeys(pv.hazards), ['A'], 'spectator hazards only for their map');
  assert.deepEqual(mapKeys(pv.drawings), ['A'], 'spectator drawings only for their map');
  assert.deepEqual(mapKeys(pv.blockZones), ['A'], 'spectator block zones only for their map');
  assert.deepEqual(mapKeys(pv.layers), ['A'], 'spectator layers only for their map');
  const tokenMaps = [...new Set(Object.values(pv.tokens).map(t => t.mapId))];
  assert.deepEqual(tokenMaps, ['A'], 'spectator tokens only from their map');
  assert.ok(!pv.entities.hiddenMon, 'spectator: hidden monster absent');
  assert.ok(!pv.tokens.tOrcB && !pv.entities.orcB, 'spectator: map-B data absent');
  assert.ok(!hasStr(pv, 'SECRET') && !hasStr(pv, 'AMBUSH'), 'spectator: no secret map data leaks');
});

test('a force-viewed peer receives THEIR map, not the DM current map', () => {
  const pv = filterStateForPlayer(fixture(), 'peerForced', false);
  assert.equal(effectiveMapIdForPeer(fixture(), 'peerForced'), 'B', 'effective map is forced map B');
  assert.deepEqual(mapKeys(pv.hazards), ['B'], 'forced viewer gets map B hazards');
  assert.deepEqual(mapKeys(pv.drawings), ['B'], 'forced viewer gets map B drawings');
  assert.deepEqual(mapKeys(pv.layers), ['B'], 'forced viewer gets map B layers');
  const tokenMaps = [...new Set(Object.values(pv.tokens).map(t => t.mapId))];
  assert.deepEqual(tokenMaps, ['B'], 'forced viewer sees only map B tokens');
  assert.ok(!(pv.hazards.A), 'forced viewer never receives map A hazards');
});

test('CROSS-MAP LEAK #2: map-image bytes go only to the authorized map (per peer)', () => {
  const st = fixture();
  const normal = mapImageJobsForPeer(st, 'peerA');
  const forced = mapImageJobsForPeer(st, 'peerForced');

  assert.equal(effectiveMapIdForPeer(st, 'peerA'), 'A');
  assert.ok(normal.every(j => j.mapId === 'A'), 'normal peer only gets map A images');
  assert.ok(normal.some(j => j.dataUrl === DATA('A')), 'normal peer gets map A base image');
  assert.ok(normal.some(j => j.key === 'layer:lA'), 'normal peer gets the visible layer');
  assert.ok(!normal.some(j => j.key === 'layer:lAsecret'), 'hidden layer bytes never sent');

  assert.ok(forced.every(j => j.mapId === 'B'), 'forced peer only gets map B images');
  assert.ok(forced.some(j => j.dataUrl === DATA('B')), 'forced peer receives their map (B) image');
  assert.ok(!forced.some(j => j.dataUrl === DATA('A')), "forced peer never receives the DM's current-map bytes");
  assert.ok(forced.some(j => j.key === 'layer:lB_SECRET'), 'forced peer gets their map B layer');
});

test('a map with no image yields no image jobs', () => {
  const st = fixture();
  delete st.maps.A.imageUrl;
  st.layers.A = [];
  assert.equal(mapImageJobsForPeer(st, 'peerA').length, 0, 'no bytes to send for an imageless map');
});

test('malformed / partial imports are normalized without throwing', () => {
  const junk = [
    null, undefined, {}, { entities: 'not-an-object' }, { maps: null, tokens: 42 },
    { claims: [1, 2, 3], hazards: 'x', layers: 7, drawings: null },
    { entities: { x: null }, tokens: { t: { entityId: 'missing' } } },
  ];
  for (const j of junk) {
    let out;
    assert.doesNotThrow(() => { out = migrateState(j); }, `migrateState survives ${JSON.stringify(j)}`);
    assert.equal(typeof out, 'object', 'returns an object');
    assert.equal(typeof out.entities, 'object', 'entities normalized to an object');
    assert.equal(typeof out.maps, 'object', 'maps normalized to an object');
    assert.doesNotThrow(() => filterStateForPlayer(out, 'ghostPeer', false), 'filter survives a migrated junk state');
  }
});

test('filterStateForPlayer never throws on adversarial state', () => {
  const s = fixture();
  s.claims.evil = { pc: 'does-not-exist', familiars: ['also-missing'], spectator: false };
  s.tokens.tGhost = { id: 'tGhost', entityId: 'nope', mapId: 'A', visible: true };
  assert.doesNotThrow(() => filterStateForPlayer(s, 'evil', false), 'bad claim');
  assert.doesNotThrow(() => filterStateForPlayer(s, 'never-seen-peer', true), 'unknown peer');
  const pv = filterStateForPlayer(s, 'never-seen-peer', false);
  assert.ok(!hasStr(pv, 'SECRET'), 'unknown peer still gets no secrets');
});

test('reducer ignores unknown and malformed actions (no throw, no mutation)', () => {
  const base = migrateState(fixture());
  const before = JSON.stringify(base);
  // The dispatch contract always hands the reducer an action OBJECT; hostile
  // peer messages are validated + shaped by handlePlayerAction before reaching
  // here. So we probe malformed / unknown action objects (missing fields,
  // wrong-typed ids, unknown types, empty), which a buggy or adversarial path
  // could produce.
  const abusive = [
    { type: 'DEFINITELY_NOT_A_REAL_ACTION' },
    { type: 'MAP_DELETE' },
    { type: 'MAP_DELETE', id: 12345 },
    { type: 'ENTITY_PATCH' },
    { type: 'ENTITY_PATCH', id: 'ghost', patch: { hp: 'not-an-object' } },
    { type: 'HAZARD_QUEUE', event: null },
    { type: 'ATTACK_UPDATE', id: 'nope', patch: { rolled: true } },
    { type: 'SUMMON_CREATE', entities: 'bad', tokens: null },
    { type: '' },
    { type: 42 },
    {},
  ];
  for (const a of abusive) {
    let out;
    assert.doesNotThrow(() => { out = reducer(base, a); }, `reducer survives ${JSON.stringify(a)}`);
    assert.equal(typeof out, 'object', 'reducer returns state');
  }
  assert.equal(JSON.stringify(base), before, 'original state object not mutated');
});

test('reducer rejects deleting the last map (no orphan state)', () => {
  let s = migrateState({ currentMapId: 'only', maps: { only: { id: 'only', name: 'Only' } }, tokens: {}, entities: {} });
  s = reducer(s, { type: 'MAP_DELETE', id: 'only' });
  assert.ok(s.maps.only, 'the last remaining map cannot be deleted');
});
