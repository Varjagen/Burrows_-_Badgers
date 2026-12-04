'use strict';
// ============================================================================
// THE MOVEMENT WORKFLOW (v9.31)
// ----------------------------------------------------------------------------
// `prepareMove` already reported terrain, opportunity attacks and jumps. What
// was missing was presentation: no ghost, no reachable region, no warning
// before leaving a reach, and no explanation when the host moved you somewhere
// other than where you clicked.
//
// The rule under test throughout: NEVER SHOW AN ILLEGAL MOVE AS IF IT WILL
// SUCCEED. An over-long preview is clamped and says so.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  MOVE_MODES, MOVE_MODE_IDS, availableMoveModes, movementStatus, movePreview,
  reachableRegion, explainMoveCorrection, moveReconciliation,
  moveBudget, reducer, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: entity, orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },  // v10.1: these fixtures set `initiative: null` while asserting combat
  // movement budgets and opportunity attacks. Both of those are TURN
  // mechanics, so the fixture contradicted the behaviour under test; it
  // passed only because the code did not check whether combat was on.
 terrainZones: {},
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const prev = (o = {}, s = world()) => movePreview(s, { tokenId: 't1', toX: ft(20), toY: 0, isDM: true, ...o });
const status = (e = E(), over = {}) => movementStatus(world(e, over), 'pc');

// ============================================================================
describe('The readout shows everything', () => {
  test('mode, spent, remaining and dash uses', () => {
    const s = status();
    assert.equal(s.mode, 'walk');
    assert.equal(s.usedFt, 0);
    assert.equal(s.remainingFt, 30);
    assert.equal(s.dashCount, 0);
    assert.match(s.label, /30 \/ 30 ft/);
  });
  test('movement spent is reflected', () => {
    const s = movementStatus(world(E(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 10, dashCount: 0 } }), 'pc');
    assert.equal(s.usedFt, 10);
    assert.equal(s.remainingFt, 20);
  });
  test('a Dash raises the budget', () => {
    const s = movementStatus(world(E(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 1 } }), 'pc');
    assert.equal(s.dashCount, 1);
    assert.equal(s.remainingFt, 60);
  });
  test('crawling is reported', () => {
    assert.equal(status(E({ conditions: ['Prone'] })).prone, true);
  });
  test('jump limits are reported', () => {
    const j = status().jump;
    assert.ok(j);
    assert.equal(j.longJump, 16, 'a running long jump equals Strength');
    assert.ok(j.highJump > 0);
  });
  test('grapple dragging is reported with its penalty', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, grappledBy: 'pc', conditions: ['Grappled'] };
    const st = movementStatus(s, 'pc');
    assert.ok(st.dragging);
    assert.equal(st.dragging.multiplier, 0.5);
    assert.match(st.dragging.note, /halves/);
  });
  test('not dragging reports null rather than a false object', () => {
    assert.equal(status().dragging, null);
  });
  test('a condition that stops movement is named', () => {
    assert.match(status(E({ conditions: ['Restrained'] })).blockedBy, /speed is 0/);
  });
  test('exhaustion is reflected in the budget', () => {
    assert.equal(status(E({ exhaustion: 2 })).remainingFt, 15);
  });
});

// ============================================================================
describe('Movement modes', () => {
  test('every mode from the brief exists', () => {
    for (const m of ['walk', 'dash', 'crawl', 'climb', 'swim', 'fly', 'teleport', 'forced']) {
      assert.ok(MOVE_MODES[m], `missing ${m}`);
    }
  });
  test('teleport and forced cost nothing and provoke nothing', () => {
    for (const m of ['teleport', 'forced']) {
      assert.equal(MOVE_MODES[m].costs, false, m);
      assert.equal(MOVE_MODES[m].provokes, false, m);
    }
  });
  test('walking costs and provokes', () => {
    assert.equal(MOVE_MODES.walk.costs, true);
    assert.equal(MOVE_MODES.walk.provokes, true);
  });
  test('flying needs a flying speed, and says so when absent', () => {
    const fly = availableMoveModes(world(), 'pc').find(m => m.id === 'fly');
    assert.equal(fly.available, false);
    assert.match(fly.reason, /no flying speed/);
  });
  test('and is available with one', () => {
    const s = world(E({ speeds: { walk: 30, fly: 60 } }));
    const fly = availableMoveModes(s, 'pc').find(m => m.id === 'fly');
    assert.equal(fly.available, true);
    assert.equal(fly.speedFt, 60);
  });
  test('crawling needs to be prone', () => {
    assert.equal(availableMoveModes(world(), 'pc').find(m => m.id === 'crawl').available, false);
    const prone = world(E({ conditions: ['Prone'] }));
    assert.equal(availableMoveModes(prone, 'pc').find(m => m.id === 'crawl').available, true);
  });
  test('walking is unavailable while prone', () => {
    const prone = world(E({ conditions: ['Prone'] }));
    const walk = availableMoveModes(prone, 'pc').find(m => m.id === 'walk');
    assert.equal(walk.available, false);
    assert.match(walk.reason, /stand up or crawl/);
  });
  test('forced movement is never player-selectable', () => {
    const forced = availableMoveModes(world(), 'pc').find(m => m.id === 'forced');
    assert.equal(forced.available, false);
    assert.match(forced.reason, /only an effect/);
  });
  test('a creature that cannot move has no costing mode available', () => {
    const held = world(E({ conditions: ['Restrained'] }));
    const modes = availableMoveModes(held, 'pc');
    for (const m of modes.filter(x => x.costs)) assert.equal(m.available, false, m.id);
  });
  test('an unavailable mode is LISTED, not hidden', () => {
    assert.equal(availableMoveModes(world(), 'pc').length, MOVE_MODE_IDS.length);
  });
});

// ============================================================================
describe('The preview never shows an illegal move as legal', () => {
  test('a move within budget is legal and reports its cost', () => {
    const p = prev();
    assert.equal(p.ok, true);
    assert.equal(p.legal, true);
    assert.equal(p.distanceFt, 20);
    assert.equal(p.costFt, 20);
    assert.equal(p.remainingAfterFt, 10);
  });
  test('an over-long move is CLAMPED, not drawn as it was aimed', () => {
    const p = prev({ toX: ft(100) });
    assert.equal(p.clamped, true);
    assert.equal(p.distanceFt, 30, 'clamped to the budget');
    assert.match(p.clampNote, /furthest point you can reach/);
  });
  test('the ghost is where the token would ACTUALLY land', () => {
    const p = prev({ toX: ft(100) });
    assert.ok(p.ghost);
    assert.ok(Math.abs(p.ghost.x - ft(100)) > 1, 'not where the cursor is');
    assert.equal(p.ghost.x, p.destination.x);
  });
  test('a refused move draws NO ghost at all', () => {
    const held = world(E({ conditions: ['Restrained'] }));
    const p = movePreview(held, { tokenId: 't1', toX: ft(20), toY: 0, actorPeerId: 'p1' });
    if (!p.ok) {
      assert.equal(p.ghost, null, 'an outright refusal must not be drawn');
      assert.ok(p.reason);
    }
  });
  test('the requested point is kept alongside the accepted one', () => {
    const p = prev({ toX: ft(100) });
    assert.equal(p.requested.x, ft(100));
    assert.notEqual(p.destination.x, ft(100));
  });
  test('an exact move is not marked clamped', () => {
    assert.equal(prev({ toX: ft(10) }).clamped, false);
  });
});

// ============================================================================
describe('Opportunity-attack warnings', () => {
  test('the preview reports whether leaving provokes', () => {
    const p = prev({ toX: ft(30) });
    assert.ok(p.opportunity);
    assert.equal(typeof p.opportunity.risk, 'boolean');
  });
  test('teleporting provokes nothing, and says so', () => {
    const p = prev({ mode: 'teleport', toX: ft(30) });
    assert.equal(p.opportunity.risk, false);
    assert.match(p.opportunity.note, /provokes no opportunity attacks/);
  });
  test('forced movement provokes nothing either', () => {
    assert.equal(prev({ mode: 'forced', toX: ft(30) }).opportunity.risk, false);
  });
  test('a warning names who would attack', () => {
    const p = prev({ toX: ft(30) });
    if (p.opportunity.risk) {
      assert.ok(p.opportunity.from.length > 0);
      assert.match(p.opportunity.note, /provokes an opportunity attack/);
    }
  });
});

// ============================================================================
describe('Cost by mode', () => {
  test('teleporting costs no movement', () => {
    const p = prev({ mode: 'teleport', toX: ft(100) });
    assert.equal(p.costFt, 0);
    assert.match(p.costNote, /costs no movement/);
  });
  test('forced movement costs the target nothing', () => {
    const p = prev({ mode: 'forced', toX: ft(20) });
    assert.equal(p.costFt, 0);
    assert.match(p.costNote, /costs you nothing/);
  });
  test('walking costs its distance', () => {
    assert.equal(prev({ toX: ft(15) }).costFt, 15);
  });
  test('difficult terrain is reported when present', () => {
    const p = prev();
    assert.ok('difficult' in p);
    assert.equal(typeof p.difficult, 'boolean');
  });
  test('the terrain detail is carried through', () => {
    assert.ok(prev().terrain, 'the transaction reports it and the preview keeps it');
  });
  test('crawling doubles the cost', () => {
    const prone = world(E({ conditions: ['Prone'] }));
    const p = movePreview(prone, { tokenId: 't1', toX: ft(10), toY: 0, mode: 'crawl', isDM: true });
    assert.ok(p.costFt >= 20, `crawling 10 ft should cost 20, got ${p.costFt}`);
  });
});

// ============================================================================
describe('Reachable region', () => {
  test('it reports cells with their reachability', () => {
    const r = reachableRegion(world(), { tokenId: 't1', stepFt: 10, maxRings: 3 });
    assert.ok(r.cells.length > 0);
    for (const c of r.cells) assert.equal(typeof c.reachable, 'boolean');
  });
  test('near cells are reachable and far ones are not', () => {
    const r = reachableRegion(world(), { tokenId: 't1', stepFt: 10, maxRings: 5 });
    assert.ok(r.cells.some(c => c.reachable), 'something is reachable');
    assert.ok(r.cells.some(c => !c.reachable), 'and something is not');
  });
  test('it reports the budget it worked from', () => {
    assert.equal(reachableRegion(world(), { tokenId: 't1', maxRings: 2 }).budgetFt, 30);
  });
  test('a Dash enlarges the region', () => {
    const dashed = world(E(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 1 } });
    const a1 = reachableRegion(world(), { tokenId: 't1', stepFt: 10, maxRings: 6 }).cells.filter(c => c.reachable).length;
    const a2 = reachableRegion(dashed, { tokenId: 't1', stepFt: 10, maxRings: 6 }).cells.filter(c => c.reachable).length;
    assert.ok(a2 > a1, `dashing should reach further: ${a2} vs ${a1}`);
  });
  test('an unknown token yields nothing', () => {
    isEmpty(reachableRegion(world(), { tokenId: 'nope' }).cells);
  });
});

// ============================================================================
describe('Host correction is explained', () => {
  test('a shortened move explains itself', () => {
    const c = explainMoveCorrection({ x: ft(100), y: 0 }, { x: ft(30), y: 0 }, { costFt: 30 });
    assert.equal(c.changed, true);
    assert.equal(c.shortFt, 70);
    assert.match(c.note, /70 ft further than you could reach/);
    assert.match(c.note, /spending 30 ft/);
  });
  test('it keeps both destinations', () => {
    const c = explainMoveCorrection({ x: ft(100), y: 0 }, { x: ft(30), y: 0 });
    assert.equal(c.requested.x, ft(100));
    assert.equal(c.accepted.x, ft(30));
  });
  test('a custom reason is used', () => {
    const c = explainMoveCorrection({ x: ft(100), y: 0 }, { x: ft(30), y: 0 }, { reason: 'a wall stopped you' });
    assert.match(c.note, /a wall stopped you/);
  });
  test('an unchanged destination produces no correction', () => {
    assert.equal(explainMoveCorrection({ x: ft(30), y: 0 }, { x: ft(30), y: 0 }), null);
  });
});

// ============================================================================
describe('Optimistic reconciliation', () => {
  test('an exact match keeps the optimistic position', () => {
    const r = moveReconciliation({ x: ft(20), y: 0 }, { x: ft(20), y: 0 });
    assert.equal(r.keep, true);
  });
  test('any difference discards it, with an explanation', () => {
    const r = moveReconciliation({ x: ft(100), y: 0 }, { x: ft(30), y: 0 });
    assert.equal(r.keep, false);
    assert.match(r.reason, /somewhere else/);
    assert.ok(r.correction, 'and the player is told what changed');
  });
  test('no answer yet means do not keep it', () => {
    assert.equal(moveReconciliation({ x: 0, y: 0 }, null).keep, false);
  });
  test('nothing optimistic means nothing to keep', () => {
    assert.equal(moveReconciliation(null, { x: 0, y: 0 }).keep, false);
  });
  test('a sub-pixel difference still counts as a match', () => {
    assert.equal(moveReconciliation({ x: 100, y: 0 }, { x: 100.2, y: 0 }).keep, true);
  });
});

// ============================================================================
describe('Committing really moves the token', () => {
  // v9.91: leaving a hostile's reach now parks a pending opportunity attack,
  // and this fixture stands the PC next to an orc. These tests are about
  // MOVEMENT, so they resolve the reaction (declining, which spends nothing)
  // and then assert where the token ended up. A no-op when nothing is parked.
  const settle = (s) => {
    let out = s, guard = 0;
    while (out.pendingOpportunity && guard++ < 8) {
      out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: false });
    }
    return out;
  };
  const commit = (req) => settle(reducer(world(), { type: 'MOVE_TOKEN', request: req }));

  test('a walk out of reach parks an opportunity attack before it completes', () => {
    // the behaviour the settle() above is stepping over, asserted once here so
    // the helper cannot quietly hide a regression in it
    const parked = reducer(world(), { type: 'MOVE_TOKEN', request: { tokenId: 't1', toX: ft(20), toY: 0, isDM: true } });
    assert.ok(parked.pendingOpportunity, 'walking out of the orc\u2019s reach provoked nothing');
    assert.equal(parked.tokens.t1.x, 0, 'the move completed before the reaction was offered');
  });
  test('a walk moves it and spends the movement', () => {
    const out = commit({ tokenId: 't1', toX: ft(20), toY: 0, isDM: true });
    assert.equal(out.tokens.t1.x, ft(20));
    assert.ok(out.movement.usedFt > 0, 'movement was spent');
  });
  test('forced movement does not spend the target\u2019s movement', () => {
    const s = world();
    const out = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 't2', toX: ft(15), toY: 0, isDM: true, kind: 'forced' } });
    assert.equal(out.tokens.t2.x, ft(15));
    assert.equal(out.movement.entityId, 'pc', 'the mover\u2019s own transaction is untouched');
  });
  test('a move beyond the budget lands at the clamped point', () => {
    const out = commit({ tokenId: 't1', toX: ft(100), toY: 0, isDM: true });
    assert.ok(out.tokens.t1.x < ft(100), 'not where it was aimed');
    assert.ok(out.tokens.t1.x > 0, 'but it did move');
  });
});
