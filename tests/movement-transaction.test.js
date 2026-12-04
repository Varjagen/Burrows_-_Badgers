'use strict';
// ONE atomic movement transaction. These tests drive the real reducers (and the
// shape the multiplayer host uses) rather than poking movement bookkeeping by
// hand. The central invariant: a token never moves farther than it is charged.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, prepareMove, baseEconomy, moveRequestWalk, moveRequestForced, moveRequestTeleport } = A;

const PX = 10; // PX_PER_FOOT
const mover = (over = {}) => ({
  id: 'e', name: 'Runner', type: 'PC', conditions: [], stats: { str: 10, dex: 10 },
  speeds: { walk: 30 }, economy: baseEconomy(), sizeCategory: 'Medium', ...over,
});
const world = (over = {}) => ({
  entities: { e: mover() },
  tokens: { tk: { id: 'tk', entityId: 'e', mapId: 'm', x: 0, y: 0, scale: 1 } },
  currentMapId: 'm', chat: [],
  movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0 },
  initiative: { active: true, entries: [{ entityId: 'e' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, claims: {}, table: {}, ...over,
});
// v9.91: leaving a hostile's reach now parks a pending opportunity attack, and
// this fixture stands the mover next to one. These tests are about MOVEMENT, so
// they resolve the reaction (declining, which spends nothing) and then assert on
// where the token ended up. Draining is a no-op when nothing is parked.
const settleMove = (s) => {
  let out = s, guard = 0;
  while (out.pendingOpportunity && guard++ < 8) {
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: false });
  }
  return out;
};
const move = (s, req) => settleMove(reducer(s, { type: 'MOVE_TOKEN', request: req }));
const ftMoved = (s) => Math.hypot(s.tokens.tk.x, s.tokens.tk.y) / PX;
const charged = (s) => s.movement.usedFt;

test('the transaction returns every field a caller needs', () => {
  const r = prepareMove(world(), moveRequestWalk('tk', 100, 0, { isDM: true }));
  assert.equal(r.ok, true);
  for (const k of ['destination', 'distanceFt', 'costFt', 'mode', 'remainingFt', 'terrain', 'collision', 'zones', 'opportunity']) {
    assert.ok(k in r, `missing ${k}`);
  }
  assert.equal(r.distanceFt, 10);
  assert.equal(r.costFt, 10);
  assert.equal(r.remainingFt, 20, '30 ft speed minus 10 travelled');
});

test('THE EXPLOIT IS CLOSED: a jump never moves farther than it is charged', () => {
  // STR 10 -> running long jump is 10 ft, but the client asks for 30 ft
  let s = world({ movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0, jumpPending: true, jumpRunning: true } });
  s = move(s, moveRequestWalk('tk', 300, 0, { isDM: true }));
  assert.equal(ftMoved(s), 10, 'clamped to the legal jump distance');
  assert.equal(charged(s), 10, 'and charged exactly that');
  assert.equal(ftMoved(s), charged(s), 'distance travelled === movement charged');
});

test('ordinary movement is clamped to the remaining budget and charged for it', () => {
  let s = world();
  s = move(s, moveRequestWalk('tk', 1000, 0, { isDM: true })); // asks for 100 ft
  assert.equal(ftMoved(s), 30, 'clamped to a 30 ft walk');
  assert.equal(charged(s), 30);
  // a second move gets nowhere
  const before = ftMoved(s);
  s = move(s, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(ftMoved(s), before, 'no budget left');
});

test('a HIGH jump is vertical: it changes elevation, not map position', () => {
  const strong = mover({ stats: { str: 20 } }); // +5 -> high jump 8 ft running
  let s = world({ entities: { e: strong } });
  const r = prepareMove(s, moveRequestWalk('tk', 500, 0, { isDM: true, jump: { kind: 'high', running: true } }));
  assert.equal(r.mode, 'high-jump');
  assert.equal(r.destination.x, 0, 'horizontal position unchanged');
  assert.equal(r.distanceFt, 0, 'a high jump is not horizontal travel');
  assert.equal(r.verticalFt, 8);
  assert.equal(r.costFt, 8, 'the height is charged as movement');
  s = move(s, moveRequestWalk('tk', 500, 0, { isDM: true, jump: { kind: 'high', running: true } }));
  assert.equal(s.tokens.tk.x, 0, 'the token did not travel horizontally');
  assert.equal(s.entities.e.elevation, 8, 'it went up instead');
  assert.equal(charged(s), 8);
});

test('running-start and standing-jump limits are enforced', () => {
  const str16 = mover({ stats: { str: 16 } }); // long jump 16 running, 8 standing
  const running = prepareMove(world({ entities: { e: str16 } }), moveRequestWalk('tk', 500, 0, { isDM: true, jump: { kind: 'long', running: true } }));
  assert.equal(running.distanceFt, 16);
  const standing = prepareMove(world({ entities: { e: str16 } }), moveRequestWalk('tk', 500, 0, { isDM: true, jump: { kind: 'long', running: false } }));
  assert.equal(standing.distanceFt, 8, 'a standing jump is halved');
});

test('terrain and stance modifiers are reported and charged', () => {
  // difficult terrain doubles the cost, so a 30 ft budget reaches 15 ft
  let s = world({ movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0, difficultTerrain: true } });
  const r = prepareMove(s, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(r.terrain.difficult, true);
  assert.equal(r.terrain.costMultiplier, 2);
  assert.equal(r.distanceFt, 15, 'only 15 ft of ground for a 30 ft budget');
  s = move(s, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(ftMoved(s), 15);
  assert.equal(charged(s), 30, 'charged the full budget for 15 ft of ground');
});

test('modes are integrated: swimming without a swim speed costs double', () => {
  let s = world({ movement: { entityId: 'e', mode: 'swim', usedFt: 0, dashCount: 0 } });
  const r = prepareMove(s, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(r.distanceFt, 15, 'walk 30 at 2x cost');
  // a creature with a swim speed moves normally
  const swimmer = mover({ speeds: { walk: 30, swim: 30 } });
  const r2 = prepareMove(world({ entities: { e: swimmer }, movement: { entityId: 'e', mode: 'swim', usedFt: 0, dashCount: 0 } }), moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(r2.distanceFt, 30);
});

test('Dash extends the distance the transaction will allow', () => {
  let s = world({ movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 1 } });
  s = move(s, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(ftMoved(s), 60, 'a Dash doubles the reach');
  assert.equal(charged(s), 60);
});

test('a creature cannot end its move in another creature\'s space', () => {
  const w = world();
  w.entities.other = { id: 'other', name: 'Guard', type: 'PC', conditions: [], sizeCategory: 'Medium' };
  w.tokens.o = { id: 'o', entityId: 'other', mapId: 'm', x: 100, y: 0, scale: 1 };
  const r = prepareMove(w, moveRequestWalk('tk', 100, 0, { isDM: true }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'space-occupied');
  assert.match(r.explanation, /already occupies/);
});

test('forced movement and teleportation bypass the budget and provoke nothing', () => {
  let s = world();
  s = move(s, moveRequestForced('tk', 1000, 0));
  assert.equal(ftMoved(s), 100, 'forced movement is not clamped by the budget');
  assert.equal(charged(s), 0, 'and costs the target nothing');
  assert.equal(s.lastMoveResult.opportunity.provokes, false);
  let t = world();
  t = move(t, moveRequestTeleport('tk', 2000, 0));
  assert.equal(ftMoved(t), 200);
  assert.equal(charged(t), 0);
  assert.equal(t.lastMoveResult.mode, 'teleport');
});

test('leaving a hostile\'s reach reports an opportunity attack, and Disengage suppresses it', () => {
  const w = world();
  w.entities.orc = { id: 'orc', name: 'Orc', type: 'Monster', conditions: [], sizeCategory: 'Medium' };
  w.tokens.o = { id: 'o', entityId: 'orc', mapId: 'm', x: 20, y: 0, scale: 1 };
  const r = prepareMove(w, moveRequestWalk('tk', 250, 0, { isDM: true }));
  assert.equal(r.opportunity.provokes, true, 'walked out of its reach');
  // after Disengage it does not provoke
  const disengaged = { ...w, entities: { ...w.entities, e: { ...w.entities.e, economy: { ...baseEconomy(), disengaged: true } } } };
  assert.equal(prepareMove(disengaged, moveRequestWalk('tk', 250, 0, { isDM: true })).opportunity.provokes, false);
});

test('zone entry and exit are reported and fire from the accepted move', () => {
  const w = world();
  const zone = { id: 'z', casterId: 'x', spellName: 'Flames', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: [[100, -100], [300, -100], [300, 100], [100, 100]],
    damage: { count: 2, sides: 6, flat: 0, type: 'Fire' } };
  w.entities.e = { ...mover(), hp: { current: 50, max: 50 } };
  w.table = { averageDamage: true };
  let s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: zone });
  const r = prepareMove(s, moveRequestWalk('tk', 200, 0, { isDM: true }));
  assert.deepEqual([...r.zones.entered], ['z'], 'the transaction reports the entry');
  s = move(s, moveRequestWalk('tk', 200, 0, { isDM: true }));
  assert.equal(s.entities.e.hp.current, 43, '2d6 avg 7 applied by the accepted move');
});

test('mounting validates canRide and spends half the rider\'s speed', () => {
  const w = world();
  w.entities.horse = { id: 'horse', name: 'Warhorse', type: 'Monster', conditions: [], sizeCategory: 'Large' };
  w.entities.pony = { id: 'pony', name: 'Pony', type: 'Monster', conditions: [], sizeCategory: 'Medium' };
  // too small -> refused
  const bad = reducer(w, { type: 'MOUNT_SET', riderId: 'e', mountId: 'pony' });
  assert.equal(bad.entities.e.mountedOnId ?? null, null);
  assert.match(bad.chat[bad.chat.length - 1].text, /at least one size larger/);
  // valid -> mounted, and half speed spent
  const ok = reducer(w, { type: 'MOUNT_SET', riderId: 'e', mountId: 'horse' });
  assert.equal(ok.entities.e.mountedOnId, 'horse');
  assert.equal(ok.movement.usedFt, 15, 'half of a 30 ft speed');
  // dismounting costs the same
  const off = reducer(ok, { type: 'MOUNT_CLEAR', riderId: 'e' });
  assert.equal(off.entities.e.mountedOnId, null);
  assert.equal(off.movement.usedFt, 30);
});

test('dragging a grappled creature halves the distance automatically', () => {
  const w = world();
  w.entities.e = { ...mover(), grapplingId: 'victim' };
  w.entities.victim = { id: 'victim', name: 'Victim', type: 'Monster', conditions: ['Grappled'], sizeCategory: 'Medium' };
  const r = prepareMove(w, moveRequestWalk('tk', 1000, 0, { isDM: true }));
  assert.equal(r.distanceFt, 15, 'a 30 ft speed is halved while dragging');
  // a creature two sizes smaller imposes no penalty
  const tiny = { ...w, entities: { ...w.entities, victim: { ...w.entities.victim, sizeCategory: 'Tiny' } } };
  assert.equal(prepareMove(tiny, moveRequestWalk('tk', 1000, 0, { isDM: true })).distanceFt, 30);
});

test('a rider on a controlled mount is carried by the mount\'s move', () => {
  const w = world();
  w.entities.horse = { id: 'horse', name: 'Warhorse', type: 'Monster', conditions: [], sizeCategory: 'Large', mountControlled: true, riderId: 'e' };
  w.tokens.h = { id: 'h', entityId: 'horse', mapId: 'm', x: 0, y: 0, scale: 2 };
  w.entities.e = { ...mover(), mountedOnId: 'horse' };
  w.movement = { entityId: 'horse', mode: 'walk', usedFt: 0, dashCount: 0 };
  const s = move(w, moveRequestWalk('h', 200, 0, { isDM: true }));
  assert.equal(s.tokens.h.x, 200);
  assert.equal(s.tokens.tk.x, 200, 'the rider came along');
});

test('the multiplayer host shape validates ownership', () => {
  const w = world();
  w.claims = { peer1: { pc: 'e', playerId: 'p1' } };
  // the owning peer may move
  assert.equal(prepareMove(w, moveRequestWalk('tk', 100, 0, { actorPeerId: 'peer1', isDM: false })).ok, true);
  // a stranger may not
  const bad = prepareMove(w, moveRequestWalk('tk', 100, 0, { actorPeerId: 'stranger', isDM: false }));
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'not-authorized');
});

test('an incapacitated or surprised creature cannot move under its own power', () => {
  const stunned = world({ entities: { e: mover({ conditions: ['Stunned'] }) } });
  assert.equal(prepareMove(stunned, moveRequestWalk('tk', 100, 0, { isDM: true })).reason, 'cannot-move');
  const surprised = world({ entities: { e: mover({ surprised: true }) } });
  assert.equal(prepareMove(surprised, moveRequestWalk('tk', 100, 0, { isDM: true })).reason, 'cannot-move');
  // but forced movement still works on them
  const forced = move(stunned, moveRequestForced('tk', 100, 0));
  assert.equal(forced.tokens.tk.x, 100);
});

test('a rejected move changes nothing', () => {
  const w = world();
  w.entities.other = { id: 'other', name: 'Guard', type: 'PC', conditions: [], sizeCategory: 'Medium' };
  w.tokens.o = { id: 'o', entityId: 'other', mapId: 'm', x: 100, y: 0, scale: 1 };
  const s = move(w, moveRequestWalk('tk', 100, 0, { isDM: true }));
  assert.equal(s.tokens.tk.x, 0, 'the token did not move');
  assert.equal(s.movement.usedFt, 0, 'and nothing was charged');
  assert.equal(s.lastMoveResult.ok, false);
});
