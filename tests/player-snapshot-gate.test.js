'use strict';
// ============================================================================
// THE PLAYER SNAPSHOT IS AN ALLOWLIST (v26.77)
// ----------------------------------------------------------------------------
// `filterStateForPlayer` built each player's state from `...state` and then
// replaced the fields it knew were sensitive. Everything else went to every
// player whole: the GM's cast transactions, scheduled spell areas, other
// players' check and spell requests, the area resolver's hand-off, the
// dedupe ledgers and the last adjudication results. Every top-level key now
// has a rule, and a key without one is not sent. (CONTRACT 11lt)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const SECRET = 'lurker_SECRET';
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm', name: 'Cave' } },
    entities: {
      hero: { id: 'hero', type: 'PC', name: 'Hero', hp: { current: 10, max: 10 }, conditions: [] },
      ally: { id: 'ally', type: 'PC', name: 'Ally', hp: { current: 10, max: 10 }, conditions: [] },
      orc: { id: 'orc', type: 'Monster', name: 'Orc', hp: { current: 10, max: 10 }, conditions: [] },
      [SECRET]: { id: SECRET, type: 'Monster', name: 'Lurker', hp: { current: 50, max: 50 }, conditions: [] },
    },
    tokens: {
      th: { id: 'th', entityId: 'hero', mapId: 'm', x: 0, y: 0, visible: true },
      ta: { id: 'ta', entityId: 'ally', mapId: 'm', x: 50, y: 0, visible: true },
      to: { id: 'to', entityId: 'orc', mapId: 'm', x: 100, y: 0, visible: true },
      ts: { id: 'ts', entityId: SECRET, mapId: 'm', x: 150, y: 0, visible: false },
    },
    entityOrder: ['hero', 'ally', 'orc', SECRET],
    claims: {
      p1: { pc: 'hero', familiars: [], playerName: 'Ann' },
      p2: { pc: 'ally', familiars: [], playerName: 'Bo' },
      spec: { pc: null, familiars: [], playerName: 'Cy', spectator: true },
    },
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'hero' }, { entityId: 'ally' }, { entityId: 'orc' }] },
    // every field below was sent whole before this version
    castTransactions: {
      tx_gm: { id: 'tx_gm', casterId: SECRET, spellId: 'Hold Person', parts: {} },
      tx_hero: { id: 'tx_hero', casterId: 'hero', spellId: 'Bless', parts: {} },
      tx_ally: { id: 'tx_ally', casterId: 'ally', spellId: 'Sleep', parts: {} },
    },
    scheduledEffects: [
      { id: 'se_hidden_far', casterId: SECRET, casterName: 'Lurker', spellName: 'Cloudkill', mapId: 'm', targetIds: ['orc'] },
      { id: 'se_hidden_on_hero', casterId: SECRET, casterName: 'Lurker', spellName: 'Web', mapId: 'm', targetIds: ['hero'] },
      { id: 'se_orc', casterId: 'orc', spellName: 'Fog', mapId: 'm', targetIds: [] },
      { id: 'se_orc_other_map', casterId: 'orc', spellName: 'Fog', mapId: 'elsewhere', targetIds: [] },
      { id: 'se_hero', casterId: 'hero', spellName: 'Spirit Guardians', mapId: 'm', targetIds: [] },
    ],
    spellRequests: [
      { id: 'sr1', entityId: 'hero', kind: 'reclaim', level: 1 },
      { id: 'sr2', entityId: 'ally', kind: 'cast', level: 3, spellName: 'Counterspell' },
    ],
    checkRequests: [
      { id: 'cr1', entityId: 'hero', skill: 'Stealth' },
      { id: 'cr2', entityId: 'ally', skill: 'Insight' },
    ],
    correctionLog: [
      { id: 'c1', entityId: 'hero', resource: 'action' },
      { id: 'c2', entityId: SECRET, resource: 'reaction', reason: 'ambush prep' },
    ],
    rollModifiers: [
      { id: 'm1', targetId: 'hero', sourceName: 'Bless', casterId: 'ally', applies: { kind: 'attack' } },
      { id: 'm2', targetId: SECRET, sourceName: 'Shield of Faith', casterId: SECRET, applies: { kind: 'ac' } },
      { id: 'm3', targetId: 'hero', sourceName: 'Hex', casterId: SECRET, applies: { kind: 'check' } },
      { id: 'm4', targetId: 'hero', sourceName: 'Careful', applies: { kind: 'save', againstId: SECRET } },
      { id: 'm5', targetId: SECRET, sourceName: 'Bless', applies: { kind: 'attack' } },
    ],
    pendingAreaResolve: { casterId: SECRET, spellId: 'Cone of Cold', center: { x: 1, y: 1 } },
    actionTokens: { [`${SECRET}:x`]: 1 },
    effectFires: { [`${SECRET}:fire`]: 1 },
    lastCastResult: { ok: false, explanation: `${SECRET} lacks a slot` },
    lastMoveResult: { tokenId: 'ts' },
    lastAttackResult: { attackerId: SECRET },
    lastActionResult: { entityId: SECRET },
    empoweredCasts: [{ castTx: 'tx_gm', casterId: SECRET }],
    attackQueue: [{ attackerId: SECRET, targetId: 'hero' }],
    pendingOpportunity: { reactorId: SECRET, moverId: 'hero' },
    movement: { entityId: SECRET, usedFt: 20, mode: 'walk', dashCount: 0 },
    turnEnd: { entityId: SECRET, round: 1, turn: 0 },
    groupCheck: { skill: 'Perception', dc: 18, results: { hero: null } },
    gmScratchpad: { plan: `${SECRET} springs at round 3` },
  };
};
const forP1 = (s = world()) => A.filterStateForPlayer(s, 'p1');
const ids = (xs) => [...xs].map(x => x.id);

describe('Every top-level key has a rule', () => {
  test('the default state, a migrated one, and the keys reducers add later', () => {
    const keys = new Set([...Object.keys(A.migrateState(A.makeDefaultState())),
      'campaignRules', 'clockHours', 'turnEnd', 'playerPermissions', 'obfuscateHp',
      'lastMoveResult', 'lastCastResult', 'lastAttackResult', 'lastActionResult',
      'pendingOpportunity', 'empoweredCasts', 'attackQueue']);
    const missing = [...keys].filter(k => !(k in A.PLAYER_SNAPSHOT_RULES));
    assert.equal(missing.length, 0, `no rule for: ${missing.join(', ')}`);
  });
  test('a key with no rule is not sent', () => {
    assert.equal('gmScratchpad' in forP1(), false);
    assert.equal('gmScratchpad' in A.filterStateForPlayer(world(), 'spec'), false);
  });
});

describe('Nothing in the payload names the hidden creature', () => {
  test('a player', () => {
    assert.equal(JSON.stringify(forP1()).includes(SECRET), false, 'the hidden creature leaked');
  });
  test('a spectator', () => {
    assert.equal(JSON.stringify(A.filterStateForPlayer(world(), 'spec')).includes(SECRET), false);
  });
});

describe('Each field, as this player should see it', () => {
  test('castTransactions: only this player\'s own casts', () => {
    assert.deepEqual(Object.keys(forP1().castTransactions), ['tx_hero']);
  });
  test('spellRequests and checkRequests: only this player\'s own', () => {
    assert.deepEqual(ids(forP1().spellRequests), ['sr1']);
    assert.deepEqual(ids(forP1().checkRequests), ['cr1']);
    assert.deepEqual(ids(A.filterStateForPlayer(world(), 'p2').spellRequests), ['sr2']);
  });
  test('scheduledEffects: own, holding own creature (caster unnamed), a visible caster\'s on this map', () => {
    const se = forP1().scheduledEffects;
    assert.deepEqual(ids(se).sort(), ['se_hero', 'se_hidden_on_hero', 'se_orc']);
    const web = se.find(e => e.id === 'se_hidden_on_hero');
    assert.equal(web.casterId, null);
    assert.equal(web.casterName, '');
    assert.equal(web.spellName, 'Web', 'the player still sees what holds them');
    assert.equal(se.find(e => e.id === 'se_orc').casterId, 'orc');
  });
  test('rollModifiers: on a creature it was sent, naming no creature it was not', () => {
    assert.deepEqual(ids(forP1().rollModifiers), ['m1']);
  });
  test('correctionLog: about creatures it was sent', () => {
    assert.deepEqual(ids(forP1().correctionLog), ['c1']);
  });
  test('the GM\'s working state is emptied', () => {
    const p = forP1();
    assert.equal(p.pendingAreaResolve, null);
    assert.deepEqual({ ...p.actionTokens }, {});
    assert.deepEqual({ ...p.effectFires }, {});
    for (const k of ['lastCastResult', 'lastMoveResult', 'lastAttackResult', 'lastActionResult']) assert.equal(p[k], null, k);
    // v26.87: the mover's owner is told its move is held, without the unseen reactor (11md)
    assert.deepEqual({ ...p.pendingOpportunity }, { id: null, moverId: 'hero', reactorId: null, waiting: true });
    assert.equal(A.filterStateForPlayer(world(), 'p2').pendingOpportunity, null, 'nor anyone else');
    assert.equal(p.empoweredCasts.length, 0);
    assert.equal(p.attackQueue.length, 0);
  });
  test('movement and turnEnd of a hidden creature are blanked; a visible one\'s are not', () => {
    const p = forP1();
    assert.equal(p.movement.entityId, null);
    assert.equal(p.turnEnd, null);
    const s = world();
    s.movement = { entityId: 'orc', usedFt: 10, mode: 'walk', dashCount: 0 };
    s.turnEnd = { entityId: 'hero', round: 1, turn: 0 };
    const q = forP1(s);
    assert.equal(q.movement.usedFt, 10);
    assert.equal(q.turnEnd.entityId, 'hero');
  });
  test('the group check DC is withheld from spectators too', () => {
    assert.equal(forP1().groupCheck.dc, null);
    assert.equal(A.filterStateForPlayer(world(), 'spec').groupCheck.dc, null);
    assert.equal(A.filterStateForPlayer(world(), 'spec').groupCheck.skill, 'Perception');
  });
  test('table-wide settings still arrive', () => {
    const s = { ...world(), clockHours: 7, campaignRules: { underwater: false }, timeOfDay: 0.25 };
    const p = forP1(s);
    assert.equal(p.clockHours, 7);
    assert.equal(p.campaignRules.underwater, false);
    assert.equal(p.timeOfDay, 0.25);
    assert.equal(p.currentMapId, 'm');
  });
  test('a spectator gets no one\'s casts or requests', () => {
    const sp = A.filterStateForPlayer(world(), 'spec');
    assert.equal(Object.keys(sp.castTransactions).length, 0);
    assert.equal(sp.spellRequests.length, 0);
    assert.equal(sp.checkRequests.length, 0);
  });
});

describe('In play: a hidden caster\'s real cast', () => {
  test('the GM casts for a hidden creature; its transaction never reaches a player, the player\'s own does', () => {
    const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
    const spell = (n) => ({ ...LIB(n), id: n, prepared: true });
    let s = world();
    s = { ...s, castTransactions: {}, scheduledEffects: [], rollModifiers: [] };
    const caster = (id, cls) => ({ ...s.entities[id], level: 5, class: cls, classes: [{ class: cls, level: 5 }],
      stats: { str: 10, dex: 10, con: 10, int: 16, wis: 16, cha: 16 }, economy: A.baseEconomy(), spellSlotsUsed: {},
      items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }], spellbook: [spell('Fog Cloud')] });
    s.entities = { ...s.entities, [SECRET]: caster(SECRET, 'Wizard'), hero: caster('hero', 'Wizard') };
    s = A.reducer(s, { type: 'SPELL_CAST', request: { casterId: SECRET, spellId: 'Fog Cloud', isDM: true, origin: { x: 600, y: 600 } } });
    s = A.reducer(s, { type: 'SPELL_CAST', request: { casterId: 'hero', spellId: 'Fog Cloud', isDM: true, origin: { x: 0, y: 300 } } });
    assert.equal(Object.keys(s.castTransactions).length, 2, 'both casts recorded on the host');
    const p = forP1(s);
    assert.deepEqual(Object.values(p.castTransactions).map(t => t.casterId), ['hero']);
    assert.equal(JSON.stringify(p.castTransactions).includes(SECRET), false);
  });
  test('its fog zone reaches the player as a zone, without naming its caster', () => {
    const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
    let s = { ...world(), castTransactions: {}, scheduledEffects: [], rollModifiers: [] };
    s.entities = { ...s.entities, [SECRET]: { ...s.entities[SECRET], level: 5, class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
      stats: { int: 16 }, economy: A.baseEconomy(), spellSlotsUsed: {}, items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
      spellbook: [{ ...LIB('Fog Cloud'), id: 'Fog Cloud', prepared: true }] } };
    s = A.reducer(s, { type: 'SPELL_CAST', request: { casterId: SECRET, spellId: 'Fog Cloud', isDM: true, origin: { x: 600, y: 600 } } });
    assert.equal(s.hazards.m[0].spell.casterId, SECRET, 'the host keeps the owner');
    const p = forP1(s);
    assert.equal(p.hazards.m.length, 1);
    assert.equal(p.hazards.m[0].hazardKind, 'fog');
    assert.equal(p.hazards.m[0].spell.casterId, null);
    assert.equal(JSON.stringify(p).includes(SECRET), false, 'the whole payload');
    assert.equal(JSON.stringify(p).includes('Lurker'), false, 'nor its name');
  });
});

describe('The cast log line', () => {
  const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
  const withCaster = (id) => {
    const s = world();
    s.entities = { ...s.entities, [id]: { ...s.entities[id], level: 5, class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
      stats: { int: 16 }, economy: A.baseEconomy(), spellSlotsUsed: {}, items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
      spellbook: [{ ...LIB('Fog Cloud'), id: 'Fog Cloud', prepared: true }] } };
    return A.reducer(s, { type: 'SPELL_CAST', request: { casterId: id, spellId: 'Fog Cloud', isDM: true, origin: { x: 600, y: 600 } } });
  };
  const castLine = (s) => s.chat.find(m => /casts Fog Cloud/.test(m.text));
  test('a hidden caster\'s is the GM\'s alone', () => {
    const s = withCaster(SECRET);
    assert.equal(castLine(s).whisperTo, 'dm', 'the host keeps it, for the GM');
    assert.equal(forP1(s).chat.some(m => /casts Fog Cloud/.test(m.text)), false);
  });
  test('a visible caster\'s is everyone\'s', () => {
    const s = withCaster('orc');
    assert.equal(castLine(s).whisperTo, undefined);
    assert.ok(forP1(s).chat.some(m => /Orc casts Fog Cloud/.test(m.text)));
  });
  test('unknownToParty: party never; no token or an unrevealed one, yes', () => {
    const s = world();
    assert.equal(A.unknownToParty(s, 'hero'), false);
    assert.equal(A.unknownToParty(s, 'orc'), false);
    assert.equal(A.unknownToParty(s, SECRET), true);
    const noTok = { ...s, tokens: { th: s.tokens.th } };
    assert.equal(A.unknownToParty(noTok, 'orc'), true);
    assert.equal(A.unknownToParty(noTok, 'ally'), false, 'a party member with no token is still known');
    // a creature that has hidden from every party member, its token still up
    const hid = { ...s, entities: { ...s.entities, orc: { ...s.entities.orc, faction: 'orcs', hidden: true } } };
    assert.equal(A.unknownToParty(hid, 'orc'), true);
    const spotted = { ...s, entities: { ...s.entities, orc: { ...s.entities.orc, faction: 'orcs', hidden: true, hiddenSpottedBy: ['hero'] } } };
    assert.equal(A.unknownToParty(spotted, 'orc'), false, 'one party member has spotted it');
  });
});
