'use strict';
// ============================================================================
// AURA OF COURAGE (v26.15)
// ----------------------------------------------------------------------------
// 2014 Paladin 10: "You and friendly creatures within 10 feet of you can't be
// frightened while you are conscious." (30 ft from 18th level.)
//
// The feature granted `conditionImmunities: ['Frightened']` through the
// paladin's own progression - so the paladin was covered and nobody else.
// Now an ally in range cannot be frightened, and one already frightened has
// the condition suppressed while it stays in range.
//
// Found on the way: a lingering zone's condition (`EFFECT_FIRE`) was pushed
// straight onto the conditions array, skipping condition immunity, source
// tracking and this aura. It now goes through `ENTITY_TOGGLE_CONDITION`.
// (CONTRACT 11jj)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 40, max: 40 }, stats: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha: 14 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } }], ...o });
const paladin = (o = {}) => E('pal', { name: 'Aria', class: 'Paladin', level: 10, ...o });

// Bo at (0,0); the paladin `palX` px east (Medium tokens: 150 px is 10 ft edge
// to edge); the orc 5 ft west of Bo.
const world = ({ palX = 150, pal = {}, bo = {}, withPaladin = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { bo: E('bo', { name: 'Bo', ...bo }), orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs' }),
    ...(withPaladin ? { pal: paladin(pal) } : {}) };
  st.tokens = { tb: { id: 'tb', entityId: 'bo', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'orc', mapId: 'm', x: -50, y: 0 },
    ...(withPaladin ? { tp: { id: 'tp', entityId: 'pal', mapId: 'm', x: palX, y: 0 } } : {}) };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const frighten = (st, id = 'bo') => A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id, condition: 'Frightened', on: true, sourceId: 'orc' });
const frightened = (st, id = 'bo') => (st.entities[id].conditions || []).includes('Frightened');

describe('Who cannot be frightened', () => {
  test('an ally 10 ft from the paladin, and the log says why', () => {
    const st = frighten(world());
    assert.equal(frightened(st), false);
    assert.match(st.chat.at(-1).text, /Bo cannot be frightened: Aria's Aura of Courage/);
  });
  test('the paladin itself', () => {
    assert.equal(frightened(frighten(world(), 'pal'), 'pal'), false);
  });
  test('not an ally 15 ft away', () => {
    assert.equal(frightened(frighten(world({ palX: 200 }))), true);
  });
  test('not below 10th level', () => {
    assert.equal(frightened(frighten(world({ pal: { level: 9 } }))), true);
  });
  test('not while the paladin is unconscious', () => {
    assert.equal(frightened(frighten(world({ pal: { conditions: ['Unconscious'] } }))), true);
  });
  test('not an enemy standing as close', () => {
    // the orc moved beside the paladin
    const st = world();
    st.tokens.to = { ...st.tokens.to, x: 200, y: 0 };
    assert.equal(frightened(frighten(st, 'orc'), 'orc'), true);
  });
  test('from 18th level, 30 ft', () => {
    assert.equal(frightened(frighten(world({ palX: 350, pal: { level: 18 } }))), false);
    assert.equal(frightened(frighten(world({ palX: 350, pal: { level: 17 } }))), true);
  });
});

describe('Already frightened, then in the aura: suppressed, not removed', () => {
  // Bo was frightened of the orc before the paladin arrived
  const scared = (palX) => {
    const st = frighten(world({ withPaladin: false }));
    assert.ok(frightened(st), 'fixture: not frightened');
    st.entities.pal = paladin();
    st.tokens.tp = { id: 'tp', entityId: 'pal', mapId: 'm', x: palX, y: 0 };
    return st;
  };
  const attack = (st) => get('prepareWeaponAttack')(st, { attackerId: 'bo', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 }).plan.attack.advMode;
  const check = (st) => get('resolveCheckWithConditions')(st, 'bo', { skill: 'Athletics', d20a: 3, d20b: 17 }).advMode;
  const approach = (st) => get('conditionApproachRestriction')(st, 'bo', { x: 0, y: 0 }, { x: -20, y: 0 }).blocked;
  test('in the aura: no disadvantage, and it may close on the orc', () => {
    const st = scared(150);
    assert.equal(frightened(st), true, 'the condition was removed rather than suppressed');
    assert.equal(attack(st), 'normal');
    assert.equal(check(st), 'normal');
    assert.equal(approach(st), false);
  });
  test('out of it: the fear bites', () => {
    const st = scared(400);
    assert.equal(attack(st), 'disadvantage');
    assert.equal(check(st), 'disadvantage');
    assert.equal(approach(st), true);
  });
});

describe('A lingering zone applies its condition through the condition rules', () => {
  const zone = (st, condition) => {
    let out = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'orc', spellName: 'Fear Zone',
      mapId: 'm', trigger: 'enterArea', oncePerTurn: false, points: [[-30, -30], [30, -30], [30, 30], [-30, 30]],
      condition, save: { ability: 'WIS', dc: 30 } } });
    return A.reducer(out, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 'bo', d20: 1, rng: () => 0 });
  };
  test('a zone cannot frighten a creature in the aura', () => {
    assert.equal(frightened(zone(world(), 'Frightened')), false);
  });
  test('outside it, the fear lands - with the caster as its source', () => {
    const st = zone(world({ withPaladin: false }), 'Frightened');
    assert.equal(frightened(st), true);
    assert.ok(JSON.stringify(st.entities.bo).includes('orc'), 'the zone\'s Frightened has no source to fear');
  });
  test('a creature immune to Poisoned is not poisoned by a zone', () => {
    const st = zone(world({ withPaladin: false, bo: { conditionImmunities: ['Poisoned'] } }), 'Poisoned');
    assert.equal((st.entities.bo.conditions || []).includes('Poisoned'), false, 'condition immunity skipped');
  });
});
