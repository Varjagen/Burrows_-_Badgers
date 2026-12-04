'use strict';
// ============================================================================
// A SPECTATOR LEARNS NOTHING ABOUT ANOTHER MAP (v26.80)
// ----------------------------------------------------------------------------
// The spectator snapshot scoped tokens to its map, but judged the initiative
// order against visible tokens on EVERY map and then built its entity list
// from that order. A boss in initiative on another map reached the spectator
// by name and statistics, without its token. (CONTRACT 11lw)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const world = (o = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  const C = (id, name, type) => ({ id, name, type, conditions: [], hp: { current: 50, max: 50 }, ac: 18 });
  return {
    ...st, currentMapId: 'here', maps: { here: { id: 'here' }, there: { id: 'there' } },
    entities: { hero: C('hero', 'Hero', 'PC'), orc: C('orc', 'Orc', 'Monster'), boss: C('boss', 'Vexmora_BOSS', 'Monster') },
    tokens: {
      th: { id: 'th', entityId: 'hero', mapId: 'here', x: 0, y: 0, visible: true },
      to: { id: 'to', entityId: 'orc', mapId: 'here', x: 50, y: 0, visible: true },
      tb: { id: 'tb', entityId: 'boss', mapId: 'there', x: 0, y: 0, visible: true },
    },
    claims: { p1: { pc: 'hero', familiars: [] }, spec: { pc: null, familiars: [], spectator: true } },
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'boss' }, { entityId: 'hero' }, { entityId: 'orc' }] },
    ...o,
  };
};
const has = (x, s) => JSON.stringify(x).includes(s);

describe('A creature on another map', () => {
  test('a spectator: not in the entities, not in initiative, nowhere in the payload', () => {
    const p = A.filterStateForPlayer(world(), 'spec');
    assert.equal('boss' in p.entities, false);
    assert.deepEqual(p.initiative.entries.map(e => e.entityId), ['hero', 'orc']);
    assert.equal(has(p, 'Vexmora_BOSS'), false);
    assert.equal(has(p, '"boss"'), false);
  });
  test('a player: the same', () => {
    const p = A.filterStateForPlayer(world(), 'p1');
    assert.equal('boss' in p.entities, false);
    assert.equal(has(p, 'Vexmora_BOSS'), false);
  });
});

describe('A creature the spectator may see', () => {
  test('on its own map, visible: sent with its initiative place', () => {
    const s = world();
    s.tokens.tb = { ...s.tokens.tb, mapId: 'here' };
    const p = A.filterStateForPlayer(s, 'spec');
    assert.ok(p.entities.boss);
    assert.ok(p.initiative.entries.some(e => e.entityId === 'boss'));
  });
  test('on its own map but not revealed: not sent', () => {
    const s = world();
    s.tokens.tb = { ...s.tokens.tb, mapId: 'here', visible: false };
    assert.equal(has(A.filterStateForPlayer(s, 'spec'), 'Vexmora_BOSS'), false);
  });
  test('when the GM shows the spectator the other map, the boss is there and the orc is not', () => {
    const p = A.filterStateForPlayer(world({ forcedViewPerPeer: { spec: { mapId: 'there' } } }), 'spec');
    assert.ok(p.entities.boss);
    assert.equal('orc' in p.entities, false);
    assert.deepEqual(p.initiative.entries.map(e => e.entityId), ['boss', 'hero']);
  });
  test('the party is always listed, on any map', () => {
    const s = world();
    s.tokens.th = { ...s.tokens.th, mapId: 'there' };
    const p = A.filterStateForPlayer(s, 'spec');
    assert.ok(p.entities.hero);
    assert.ok(p.initiative.entries.some(e => e.entityId === 'hero'));
  });
});
