'use strict';
// ============================================================================
// A FAMILIAR IS PARTY, NEVER A FOE (v26.102)
// ----------------------------------------------------------------------------
// A familiar's `faction` field holds its bond ("Bonded to": the master's
// name). Five hostility checks compared faction text, so two party familiars
// with different masters were enemies (an opportunity attack between them),
// and a familiar was hostile to every creature with a faction. The Foes panel
// listed every familiar the player did not own; the party lists showed them
// flat, or not at all. One helper now decides hostility (`areHostile`, via
// `allegianceFaction`), a party familiar sits under its owner, and an unclaimed
// one is listed as neutral. The stored field is unchanged. (CONTRACT 11mt)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./load-app.js').loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const base = (id, type, name, extra = {}) => ({ id, type, name, conditions: [], exhaustion: 0, level: 1,
  stats: { str: 10, dex: 16, con: 12, int: 10, wis: 10, cha: 10 }, hp: { current: 10, max: 10 },
  speeds: { walk: 30 }, items: [], skillProfs: {}, economy: { action: false, bonus: false, reaction: false, attacksMade: 0 }, ...extra });
const world = (over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  const tok = (id, entityId, x, y) => ({ id, entityId, mapId: 'm', x, y, visible: true });
  const s = {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {
      wren: A.applyLevelUp(base('wren', 'PC', 'Wren', { class: 'Rogue', classSkills: ['Stealth', 'Perception'] }), { level: 5 }),
      bram: base('bram', 'PC', 'Bram'),
      hoot: base('hoot', 'Familiar', 'Hoot', { faction: 'Wren' }),                       // Wren's, by claim
      whisker: base('whisker', 'Familiar', 'Whisker', { faction: 'Bram', bondedPcId: 'bram' }), // Bram's, by bond
      squeak: base('squeak', 'Familiar', 'Squeak'),                                      // nobody's
      gob: base('gob', 'Monster', 'Goblin', { faction: 'goblins' }),
      mayor: base('mayor', 'NPC', 'Mayor', { faction: 'town' }),
    },
    tokens: {
      tw: tok('tw', 'wren', 0, 0), tb: tok('tb', 'bram', 200, 0),
      th: tok('th', 'hoot', 100, 100), tk: tok('tk', 'whisker', 140, 100),
      ts: tok('ts', 'squeak', 300, 300), tg: tok('tg', 'gob', 40, 0), tm: tok('tm', 'mayor', 100, 140),
    },
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'hoot', initiative: 10 }] },
    claims: {
      p1: { pc: 'wren', familiars: ['hoot'], playerName: 'Ann' },
      p2: { pc: 'bram', familiars: [], playerName: 'Bo' },
    },
  };
  return { ...s, ...over };
};
const E = (s, id) => s.entities[id];
const DAGGER = { id: 'w', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, finesse: true, damage: { count: 1, sides: 4, type: 'Piercing' } };

describe('Two party familiars with different masters are allies', () => {
  test('one helper says so', () => {
    const s = world();
    assert.equal(A.areHostile(E(s, 'hoot'), E(s, 'whisker')), false);
    assert.equal(A.sameSide(E(s, 'hoot'), E(s, 'whisker')), true);
  });
  test('no opportunity attack when one leaves the other’s reach', () => {
    const s = world();
    const prov = [...A.opportunityProvokersFor(s, 'hoot', { x: 100, y: 100 }, { x: 100, y: 600 })];
    assert.equal(prov.some(p => JSON.stringify(p).includes('whisker')), false);
  });
  test('nor from a neutral NPC with a faction, as for a PC without one', () => {
    const s = world();
    const prov = JSON.stringify([...A.opportunityProvokersFor(s, 'hoot', { x: 100, y: 100 }, { x: 100, y: 600 })]);
    assert.equal(prov.includes('mayor'), false);
    assert.equal(A.areHostile(E(s, 'hoot'), E(s, 'mayor')), A.areHostile(E(s, 'bram'), E(s, 'mayor')));
  });
  test('an adjacent fellow familiar does not impose ranged-in-melee disadvantage', () => {
    const s = world();
    s.tokens = { ...s.tokens, tg: { ...s.tokens.tg, x: 900, y: 900 }, tm: { ...s.tokens.tm, x: 900, y: 800 } };
    assert.equal(A.hostileWithin5Of(s, 'hoot'), false);
  });
  test('ally targeting works between them', () => {
    const s = world();
    assert.equal(A.targetsAreAllied(E(s, 'hoot'), E(s, 'whisker')), true);
    assert.equal(A.targetsAreAllied(E(s, 'hoot'), E(s, 'wren')), true);
  });
  test('Sneak Attack counts a fellow familiar as the rogue’s ally beside the target', () => {
    const s = world();
    // Whisker (Bram's) is the only creature within 5 ft of the goblin
    s.tokens = { ...s.tokens, tg: { ...s.tokens.tg, x: 600, y: 600 }, tk: { ...s.tokens.tk, x: 640, y: 600 } };
    const out = A.sneakAttackFor(s, { attackerId: 'wren', targetId: 'gob', weapon: DAGGER, advMode: 'normal' });
    assert.equal(out.eligible, true, out.reason);
  });
  test('a familiar is still the enemy of a monster', () => {
    const s = world();
    assert.equal(A.areHostile(E(s, 'hoot'), E(s, 'gob')), true);
    const g = { ...E(s, 'gob'), faction: '' };
    assert.equal(A.areHostile(E(s, 'hoot'), g), true);
  });
});

describe('One helper, every check', () => {
  test('no inline faction comparison is left', () => {
    assert.doesNotMatch(SRC, /\(\w+\??\.faction && \w+\??\.faction\) \?/);
    // the Monster-versus-the-rest rule is written once, inside areHostile
    assert.equal((SRC.match(/\.type === 'Monster'\) !== \(\w+\??\.type === 'Monster'\)/g) || []).length, 1);
  });
  test('opportunity attacks, ranged-in-melee, a move’s provokers, Sneak Attack and a drain all ask areHostile', () => {
    for (const fn of ['opportunityProvokersFor', 'hostileWithin5Of', 'prepareMove', 'sneakAttackFor', 'drainHealTarget']) {
      const at = SRC.indexOf(`function ${fn}(`);
      const body = SRC.slice(at, SRC.indexOf('\nfunction ', at + 10));
      assert.match(body, /areHostile\(/, fn);
    }
  });
  test('the stored bond is not changed: a familiar keeps its "Bonded to"', () => {
    const s = A.migrateState(world());
    assert.equal(s.entities.hoot.faction, 'Wren');
    assert.equal(A.sanitizeEntityForPlayer(s.entities.hoot, { factionAliases: {} }).faction, 'Wren');
  });
});

describe('The rosters: party nested, unclaimed neutral, never a foe', () => {
  test('Foes leaves out every party familiar, the other player’s included', () => {
    const s = world();
    const names = [...A.foeRosterModel(s, { viewerId: 'wren', ownedIds: new Set(['wren', 'hoot']) })].map(r => r.baseName);
    assert.equal(names.includes('Whisker'), false);
    assert.equal(names.includes('Hoot'), false);
  });
  test('an unclaimed familiar is listed, as neutral', () => {
    const s = world();
    const rows = [...A.foeRosterModel(s, { viewerId: 'wren', ownedIds: new Set(['wren', 'hoot']) })];
    const sq = rows.find(r => r.baseName === 'Squeak');
    assert.ok(sq);
    assert.equal(sq.neutral, true);
    assert.equal(rows.find(r => r.baseName === 'Goblin').neutral, false);
  });
  test('the same on the player’s own copy of the state', () => {
    const v = A.filterStateForPlayer(world(), 'p1');
    const rows = [...A.foeRosterModel(v, { viewerId: 'wren', ownedIds: new Set(['wren', 'hoot']) })];
    assert.equal(rows.some(r => r.baseName === 'Whisker'), false);
    assert.equal(rows.find(r => r.baseName === 'Squeak')?.neutral, true);
  });
  test('the party list nests each familiar under its owner, and omits the unclaimed one', () => {
    const rows = [...A.partyRosterModel(world(), { peerId: 'p1' })].map(r => `${r.name}${r.nestedUnder ? '>' + r.nestedUnder : ''}`);
    assert.deepEqual(rows, ['Wren', 'Hoot>wren', 'Bram', 'Whisker>bram']);
  });
  test('the other player sees the same party', () => {
    const rows = [...A.partyRosterModel(world(), { peerId: 'p2' })].map(r => `${r.name}${r.nestedUnder ? '>' + r.nestedUnder : ''}`);
    assert.deepEqual(rows, ['Bram', 'Whisker>bram', 'Wren', 'Hoot>wren']);
  });
  test('whose familiar it is: by bond first, then by the controlling player’s PC', () => {
    const s = world();
    assert.equal(A.familiarOwnerPcId(s, 'whisker'), 'bram');
    assert.equal(A.familiarOwnerPcId(s, 'hoot'), 'wren');
    assert.equal(A.familiarOwnerPcId(s, 'squeak'), null);
    assert.equal(A.familiarInParty(s, 'squeak'), false);
  });
  test('the GM roster says "Familiar of Bram", not "NPC"', () => {
    const s = world();
    assert.equal(A.rosterTypeLabel(s, E(s, 'whisker')), 'Familiar of Bram');
    assert.equal(A.rosterTypeLabel(s, E(s, 'squeak')), 'Familiar, unclaimed');
    assert.equal(A.rosterTypeLabel(s, E(s, 'mayor')), 'NPC');
  });
  test('the desktop party sidebar nests through the same helper', () => {
    const at = SRC.indexOf('function PartySidebar(');
    const body = SRC.slice(at, SRC.indexOf('\nfunction ', at + 10));
    assert.match(body, /nestPartyMembers\(/);
    assert.match(body, /familiarInParty\(/);
  });
});
