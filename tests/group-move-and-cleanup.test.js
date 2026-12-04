'use strict';
// ============================================================================
// THE DM'S GROUP DRAG, AND WHAT A DISMISSED CREATURE LEAVES BEHIND (v26.34)
// ----------------------------------------------------------------------------
// Three actions that no test dispatched (TRIAGE-DEAD-ACTIONS.md lists them):
//
//   TOKEN_MOVE_MANY  the DM dragging several selected tokens. It placed them
//                    and did nothing else: a lingering zone's entry trigger
//                    did not fire, an "on entry" hazard queued nothing, and
//                    nobody was re-checked for hiding. A single drag did all
//                    three.
//   GRAPPLE_END      left the target's condition source naming the grappler.
//   SUMMON_DISMISS   removed the creatures and left everything that pointed
//                    at them: the creature it grappled stayed Grappled, a
//                    fear only it caused stayed, and roll modifiers on it or
//                    from it stayed in the list. (CONTRACT 11kc)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Rogue', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 10, dex: 16, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [], ...o });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: E('r', { name: 'Rae' }), b: E('b', { name: 'Bo' }),
    orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs', class: 'Fighter' }) };
  st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 0, y: 0, visible: true },
    tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 0, y: 50, visible: true },
    to: { id: 'to', entityId: 'orc', mapId: 'm', x: 300, y: 0, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.blockZones = { m: [{ id: 'wall', type: 'rect', x: 140, y: -200, w: 20, h: 400, opaque: true }] };
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const many = (st, moves) => A.reducer(st, { type: 'TOKEN_MOVE_MANY', moves });

describe('The DM\'s group drag', () => {
  test('moves every selected token', () => {
    const st = many(world(), [{ id: 'tr', x: 10, y: 0 }, { id: 'tb', x: 10, y: 50 }, { id: 'nope', x: 1, y: 1 }]);
    assert.deepEqual([st.tokens.tr.x, st.tokens.tb.x], [10, 10]);
  });
  test('a lingering zone\'s entry trigger fires for each token that walks in', () => {
    let st = world();
    st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z', casterId: 'orc', spellName: 'Wall of Fire', mapId: 'm',
      trigger: 'enterArea', oncePerTurn: false, points: [[-50, 100], [50, 100], [50, 200], [-50, 200]],
      damage: { count: 1, sides: 1, flat: 4, type: 'Fire' } } });
    const out = many(st, [{ id: 'tr', x: 0, y: 150 }, { id: 'tb', x: 0, y: 160 }]);
    assert.ok(out.entities.r.hp.current < 30, 'Rae walked into the fire unharmed');
    assert.ok(out.entities.b.hp.current < 30, 'Bo walked into the fire unharmed');
  });
  test('a hidden creature dragged into view is re-checked', () => {
    let st = A.reducer(world(), { type: 'STANDARD_ACTION', entityId: 'r', actionId: 'hide', isDM: true, details: { stealth: 5 } });
    assert.ok(st.entities.r.conditions.includes('Hidden'), 'fixture: not hidden');
    st = many(st, [{ id: 'tr', x: 0, y: 500 }, { id: 'tb', x: 0, y: 550 }]);
    assert.equal(st.entities.r.conditions.includes('Hidden'), false, 'still hidden in plain view');
  });
  test('the hazards a dragged token enters are the same for one token or several', () => {
    let st = world();
    st.hazards = { m: [{ id: 'h', hazardKind: 'fire', points: [[-50, 100], [50, 100], [50, 200], [-50, 200]],
      damage: { onEntry: true, count: 1, sides: 6, type: 'Fire' } }] };
    const ev = get('hazardEntryEvents');
    const one = plain(ev(st, 'tr', 0, 150));
    assert.equal(one.length, 1, `no entry event: ${JSON.stringify(st.hazards)}`);
    assert.equal(one[0].entityId, 'r');
    assert.equal(one[0].reason, 'entry');
    assert.equal(ev(st, 'tr', 0, -150).length, 0, 'an event outside the hazard');
    st.hazards.m[0].damage = { ...st.hazards.m[0].damage, onEntry: false, perTurn: true };   // hurts each turn, not on entry
    assert.equal(ev(st, 'tr', 0, 150).length, 0, 'a hazard that does not trigger on entry queued one');
  });
});

describe('Ending a grapple', () => {
  test('clears the condition and its source', () => {
    let st = world();
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'orc', condition: 'Grappled', on: true, sourceId: 'r' });
    st = { ...st, entities: { ...st.entities, r: { ...st.entities.r, grapplingId: 'orc' } } };
    const out = A.reducer(st, { type: 'GRAPPLE_END', grapplerId: 'r' });
    assert.deepEqual(plain(out.entities.orc.conditions), []);
    assert.equal(plain(out.entities.orc.conditionSources || {}).Grappled, undefined);
    assert.equal(out.entities.r.grapplingId, null);
  });
});

describe('Dismissing a summon', () => {
  const summoned = () => {
    let st = world();
    st.entities.wolf = E('wolf', { name: 'Wolf', type: 'Monster', summon: { casterId: 'orc' } });
    st.tokens.tw = { id: 'tw', entityId: 'wolf', mapId: 'm', x: 0, y: 100 };
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'r', condition: 'Grappled', on: true, sourceId: 'wolf' });
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'b', condition: 'Frightened', on: true, sourceId: 'wolf' });
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'b', condition: 'Poisoned', on: true });
    st = { ...st, entities: { ...st.entities, wolf: { ...st.entities.wolf, grapplingId: 'r' } },
      rollModifiers: [A.makeRollModifier({ id: 'm1', targetId: 'wolf', applies: { kind: 'attack' }, effect: { type: 'adv' } }),
        A.makeRollModifier({ id: 'm2', targetId: 'b', casterId: 'wolf', applies: { kind: 'attack' }, effect: { type: 'adv' } }),
        A.makeRollModifier({ id: 'm3', targetId: 'b', applies: { kind: 'attack' }, effect: { type: 'adv' } })] };
    return A.reducer(st, { type: 'SUMMON_DISMISS', ids: ['wolf'] });
  };
  test('the creature and its token are gone', () => {
    const st = summoned();
    assert.equal(st.entities.wolf, undefined);
    assert.equal(st.tokens.tw, undefined);
  });
  test('what it grappled is free; a fear only it caused ends; other conditions stay', () => {
    const st = summoned();
    assert.equal(st.entities.r.conditions.includes('Grappled'), false);
    assert.equal(st.entities.b.conditions.includes('Frightened'), false);
    assert.equal(st.entities.b.conditions.includes('Poisoned'), true);
  });
  test('a creature grappling it lets go, and an attack involving it is dropped', () => {
    let st = world();
    st.entities.wolf = E('wolf', { name: 'Wolf', type: 'Monster' });
    st.entities.r = { ...st.entities.r, grapplingId: 'wolf' };
    st.activeAttack = { id: 'a1', attackerId: 'wolf', targetId: 'b', components: [] };
    const out = A.reducer(st, { type: 'SUMMON_DISMISS', ids: ['wolf'] });
    assert.equal(out.entities.r.grapplingId, null);
    assert.equal(out.activeAttack, null);
  });
  test('roll modifiers on it, or from it, are dropped; others stay', () => {
    assert.deepEqual(plain(summoned().rollModifiers.map(m => m.id)), ['m3']);
  });
});
