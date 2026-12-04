'use strict';
// 2014 positioning mechanics: flight & falling (with hover/magic exceptions),
// fall damage, forced movement (no budget, no opportunity attacks), mounts,
// entering/moving through/ending in creatures' spaces, size-based restrictions,
// dragging/carrying, token footprints, and teleportation kept distinct.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { flyingFalls, fallDamage, provokesOpportunityAttack, canMoveThroughSpace, canEndInSpace,
  tokenFootprintFt, tokenFootprintSquares, sizeRank, canHover, canRide, canCarry, canDrag,
  mountDismountCost, carryCapacity, pushDragLiftCapacity, isTeleport, forcedMovementConsumesBudget,
  tokenScaleForSize, reducer } = A;

// v25.1: MOVE_TOKEN with `kind: 'forced'` replaced the deleted TOKEN_FORCE_MOVE,
// and it runs through `prepareMove` - so it needs a real map, a current map id
// and a movement record, where the dead case took a bare token.
const base = (id, over = {}) => ({ id, name: id, type: 'Monster', conditions: [],
  hp: { current: 10, max: 10 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', speeds: { walk: 30 }, ...over });
const forcedWorld = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { m: base('m') };
  st.tokens = { t: { id: 't', entityId: 'm', mapId: 'map', x: 0, y: 0, scale: 1 } };
  st.maps = { map: { id: 'map', name: 'M' } };
  st.currentMapId = 'map';
  st.movement = { entityId: 'm', mode: 'walk', usedFt: 0, dashCount: 0 };
  st.initiative = { active: false };
  return st;
};
const mountWorld = () => {
  const st = forcedWorld();
  st.entities = {
    r: base('r', { type: 'PC', mountedOnId: null, sizeCategory: 'Medium' }),
    mt: base('mt', { name: 'Warhorse', sizeCategory: 'Large' }),
  };
  st.tokens = {
    tr: { id: 'tr', entityId: 'r', mapId: 'map', x: 0, y: 0, scale: 1 },
    tm: { id: 'tm', entityId: 'mt', mapId: 'map', x: 0, y: 0, scale: 1 },
  };
  st.movement = { entityId: 'mt', mode: 'walk', usedFt: 0, dashCount: 0 };
  return st;
};
const flier = (over = {}) => ({ id: 'f', type: 'Monster', conditions: [], speeds: { walk: 10, fly: 60 }, flying: true, elevation: 30, abilities: '', stats: { str: 14 }, sizeCategory: 'Medium', ...over });

test('a flying creature falls when knocked prone / reduced to 0 speed / deprived of movement', () => {
  assert.equal(flyingFalls(flier(), { prone: true }), true);
  assert.equal(flyingFalls(flier(), { zeroSpeed: true }), true);
  assert.equal(flyingFalls(flier(), { deprivedOfMovement: true }), true);
  // a grounded creature does not "fall"
  assert.equal(flyingFalls(flier({ flying: false, elevation: 0 }), { prone: true }), false);
});

test('hover and magical flight are exceptions - no fall', () => {
  assert.equal(canHover(flier({ abilities: 'Hover. It can hover.' })), true);
  assert.equal(flyingFalls(flier({ abilities: 'Hover.' }), { prone: true }), false);
  assert.equal(flyingFalls(flier({ magicalFlight: true }), { prone: true }), false);
});

test('fall damage is 1d6 per 10 ft, capped at 20d6, and lands prone', () => {
  assert.equal(fallDamage(30).diceExpr, '3d6');
  assert.equal(fallDamage(30).average, 10);
  assert.equal(fallDamage(200).dice, 20);
  assert.equal(fallDamage(500).dice, 20, 'capped at 20d6');
  assert.equal(fallDamage(5).dice, 0, 'less than 10 ft = no damage');
  assert.equal(fallDamage(30).prone, true);
  assert.equal(fallDamage(5).prone, false);
});

test('the ENTITY_FALL reducer applies fall damage, prone, and zeroes elevation', () => {
  let s = { entities: { f: flier({ hp: { current: 50, max: 50 } }) }, tokens: {} };
  s = reducer(s, { type: 'ENTITY_FALL', id: 'f', feet: 30 });
  assert.equal(s.entities.f.hp.current, 40); // 3d6 avg 10
  assert.ok(s.entities.f.conditions.includes('Prone'));
  assert.equal(s.entities.f.elevation, 0);
});

test('knocking a flying creature prone makes it fall (via ENTITY_TOGGLE_CONDITION)', () => {
  let s = { entities: { f: flier({ hp: { current: 50, max: 50 } }) }, tokens: {}, chat: [] };
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'f', condition: 'Prone' });
  assert.equal(s.entities.f.hp.current, 40, 'took fall damage');
  assert.equal(s.entities.f.elevation, 0);
  assert.ok(s.chat.some(m => /falls/.test(m.text)));
  // a hovering creature does NOT fall when knocked prone
  let s2 = { entities: { f: flier({ hp: { current: 50, max: 50 }, abilities: 'Hover.' }) }, tokens: {}, chat: [] };
  s2 = reducer(s2, { type: 'ENTITY_TOGGLE_CONDITION', id: 'f', condition: 'Prone' });
  assert.equal(s2.entities.f.hp.current, 50, 'hover: no fall');
});

test('forced movement does not consume movement and does not provoke opportunity attacks', () => {
  assert.equal(forcedMovementConsumesBudget(), false);
  assert.equal(provokesOpportunityAttack({ usedOwnMovement: true, leftReach: true }), true, 'walking out provokes');
  assert.equal(provokesOpportunityAttack({ usedOwnMovement: true, leftReach: true, forced: true }), false);
  assert.equal(provokesOpportunityAttack({ usedOwnMovement: true, leftReach: true, teleport: true }), false);
  assert.equal(provokesOpportunityAttack({ usedOwnMovement: true, leftReach: true, disengaged: true }), false);
  // v25.1: this drove `TOKEN_FORCE_MOVE`, deleted as superseded by MOVE_TOKEN
  // with `kind: 'forced'` (CONTRACT 11il). Retargeted onto that path, which
  // needs a real map and movement record because it goes through `prepareMove`.
  let s = forcedWorld();
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 't', toX: 100, toY: 0, isDM: true, kind: 'forced' } });
  assert.equal(s.tokens.t.x, 100);
  assert.equal(s.movement.usedFt, 0, 'budget untouched');
});

test('teleportation is distinct from movement (no budget, no opportunity attacks)', () => {
  assert.equal(isTeleport('teleport'), true);
  assert.equal(isTeleport('walk'), false);
  // v25.6: `TOKEN_TELEPORT` deleted as superseded. The live teleport is
  // MOVE_TOKEN with `kind: 'teleport'`, so this needs a real map and movement
  // record - it goes through `prepareMove`, the same note the forced-movement
  // test above carries. (CONTRACT 11iq)
  let s = forcedWorld();
  s.movement = { ...s.movement, usedFt: 5 };
  s.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'm', init: 10 }] };
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 't', toX: 300, toY: 300, isDM: true, kind: 'teleport' } });
  assert.equal(s.tokens.t.x, 300, 'and it is NOT clamped to the walking speed');
  assert.equal(s.movement.usedFt, 5, 'teleport never spends movement');
  assert.equal(s.lastMoveResult.mode, 'teleport');
  assert.equal(s.lastMoveResult.charge, false);
  assert.equal(s.lastMoveResult.opportunity.provokes, false);
  assert.match(s.lastMoveResult.opportunity.why, /teleport/);
});

test('mounts: controlled by default, carried by forced movement, size-gated', () => {
  assert.equal(canRide({ sizeCategory: 'Medium' }, { sizeCategory: 'Large' }), true, 'mount one size larger');
  assert.equal(canRide({ sizeCategory: 'Medium' }, { sizeCategory: 'Medium' }), false);
  assert.equal(mountDismountCost({ speeds: { walk: 30 } }), 15, 'half speed');
  let s = {
    entities: { r: { id: 'r', type: 'PC', conditions: [], mountedOnId: null, sizeCategory: 'Medium' }, mt: { id: 'mt', name: 'Warhorse', type: 'Monster', conditions: [], sizeCategory: 'Large' } },
    tokens: { tr: { id: 'tr', entityId: 'r', x: 0, y: 0 }, tm: { id: 'tm', entityId: 'mt', x: 0, y: 0 } },
  };
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: true });
  assert.equal(s.entities.r.mountedOnId, 'mt');
  assert.equal(s.entities.mt.mountControlled, true, 'controlled mount');
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 50, toY: 0, isDM: true, kind: 'forced' } });
  assert.equal(s.tokens.tm.x, 50);
  assert.equal(s.tokens.tr.x, 50, 'the rider is carried with the mount');
  s = reducer(s, { type: 'MOUNT_CLEAR', riderId: 'r' });
  assert.equal(s.entities.r.mountedOnId, null);
});

// ============================================================================
// AN INDEPENDENT MOUNT THAT GETS SHOVED (v25.1)
// ----------------------------------------------------------------------------
// MOVE_TOKEN filtered the rider carry on `mountControlled !== false` for EVERY
// move, forced ones included - so shoving an independent mount left its rider
// behind, still flagged `mountedOnId` and standing where the mount used to be.
// The deleted `TOKEN_FORCE_MOVE` carried the rider unconditionally, which is the
// right clause for a forced move: being pushed is not steering. Found by diffing
// the dead case before deleting it. (CONTRACT 11il)
// ============================================================================
test('a shoved mount carries its rider even when it is INDEPENDENT', () => {
  let s = mountWorld();
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: false });
  assert.equal(s.entities.mt.mountControlled, false, 'the fixture is not an independent mount');
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 50, toY: 0, isDM: true, kind: 'forced' } });
  assert.equal(s.tokens.tm.x, 50, 'the mount did not move');
  assert.equal(s.tokens.tr.x, 50,
    'the rider was left behind, mounted on a creature that is now elsewhere');
});

test('but a VOLUNTARY move by an independent mount still leaves the rider', () => {
  // unchanged, and deliberately so: whether an independent mount that walks off
  // should take its rider along is a separate rules question, recorded in
  // CONTRACT 11il rather than decided here by accident
  let s = mountWorld();
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: false });
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 10, toY: 0, isDM: true, kind: 'walk' } });
  assert.equal(s.tokens.tm.x, 10);
  assert.equal(s.tokens.tr.x, 0, 'this changed; re-read CONTRACT 11il before accepting it');
});

// ============================================================================
// A RIDDEN MOUNT COULD NOT TAKE A STEP (v25.1)
// ----------------------------------------------------------------------------
// The collision check did not know about mounting, added in v23.7, so the
// RIDER'S OWN TOKEN blocked its mount: every voluntary move by a ridden mount
// was refused with "<rider> already occupies that space", controlled or
// independent. Mounted movement was unusable.
//
// Found while diffing the deleted `TOKEN_FORCE_MOVE`. Its path skips the
// collision check entirely, so forced movement worked - which is exactly why
// nobody noticed: the only mounted-movement test in the suite drove the dead
// forced case. (CONTRACT 11il)
// ============================================================================
test('a ridden mount can walk, and its rider does not block it', () => {
  for (const controlled of [true, false]) {
    let s = mountWorld();
    s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled });
    const out = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 10, toY: 0, isDM: true, kind: 'walk' } });
    assert.equal(out.lastMoveResult.ok, true,
      `a ${controlled ? 'controlled' : 'independent'} mount was refused: ${out.lastMoveResult.explanation}`);
    assert.equal(out.tokens.tm.x, 10);
  }
});

test('a controlled mount carries its rider as it walks', () => {
  let s = mountWorld();
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: true });
  const out = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 10, toY: 0, isDM: true, kind: 'walk' } });
  assert.equal(out.tokens.tr.x, 10, 'the rider stayed behind on a controlled mount');
});

test('and the rider is not blocked by the mount it is sitting on', () => {
  // the exclusion runs both ways: dismounting or being moved off should not be
  // refused by the mount's own square either
  let s = mountWorld();
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: true });
  s = { ...s, movement: { entityId: 'r', mode: 'walk', usedFt: 0, dashCount: 0 } };
  const out = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tr', toX: 5, toY: 0, isDM: true, kind: 'walk' } });
  assert.equal(out.lastMoveResult.ok, true, `the rider was blocked: ${out.lastMoveResult.explanation}`);
});

test('an UNRELATED creature in the destination still blocks', () => {
  // the exclusion must be narrow: only my own rider and my own mount
  let s = mountWorld();
  s = reducer(s, { type: 'MOUNT_SET', riderId: 'r', mountId: 'mt', controlled: true });
  s = { ...s, entities: { ...s.entities, x: { ...s.entities.mt, id: 'x', name: 'Boulder Golem', mountedOnId: null, mountControlled: undefined } },
    tokens: { ...s.tokens, tx: { id: 'tx', entityId: 'x', mapId: 'map', x: 10, y: 0, scale: 1 } } };
  const out = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tm', toX: 10, toY: 0, isDM: true, kind: 'walk' } });
  assert.equal(out.lastMoveResult.ok, false, 'anything can now be walked through');
  assert.match(out.lastMoveResult.explanation, /already occupies that space/);
});

test('entering / moving through / ending in creatures\' spaces (size based)', () => {
  const M = { sizeCategory: 'Medium' }, H = { sizeCategory: 'Huge' };
  assert.equal(canMoveThroughSpace(M, M, false), true, 'a non-hostile space is passable');
  assert.equal(canMoveThroughSpace(M, M, true), false, 'a same-size hostile blocks passage');
  assert.equal(canMoveThroughSpace(M, H, true), true, 'two sizes apart is passable');
  assert.equal(canEndInSpace(M, M), false, 'cannot end in another creature\'s space');
  assert.equal(canEndInSpace(M, { sizeCategory: 'Gargantuan' }), true, 'three sizes apart is the exception');
});

test('token footprints scale with size (Large and larger)', () => {
  assert.equal(tokenFootprintSquares({ sizeCategory: 'Medium' }), 1);
  assert.equal(tokenFootprintFt({ sizeCategory: 'Large' }), 10);
  assert.equal(tokenFootprintFt({ sizeCategory: 'Huge' }), 15);
  assert.equal(tokenFootprintFt({ sizeCategory: 'Gargantuan' }), 20);
  assert.equal(tokenScaleForSize({ sizeCategory: 'Large' }), 2);
  assert.ok(sizeRank({ sizeCategory: 'Huge' }) > sizeRank({ sizeCategory: 'Medium' }));
});

test('dragging and carrying obey capacity and size', () => {
  const str14 = { stats: { str: 14 }, sizeCategory: 'Medium' };
  assert.equal(carryCapacity(str14), 210); // 14 x 15
  assert.equal(pushDragLiftCapacity(str14), 420); // 14 x 30
  assert.equal(canCarry(str14, { sizeCategory: 'Medium' }, 150), true);
  assert.equal(canCarry(str14, { sizeCategory: 'Large' }, 150), false, 'cannot carry a larger creature');
  assert.equal(canCarry(str14, { sizeCategory: 'Medium' }, 300), false, 'over carrying capacity');
  assert.equal(canDrag(str14, { sizeCategory: 'Large' }, 400), true, 'can drag a one-size-larger creature within push/drag capacity');
});
