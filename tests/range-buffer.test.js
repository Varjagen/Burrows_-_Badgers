'use strict';
// Attack range uses a flat ~3 ft forgiveness buffer so two tokens don't have to
// nearly overlap before a melee attack "reaches". (Tuned down from a full
// edge-to-edge radii subtraction, which read closer to 5 ft for medium tokens.)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');
const fs = require('fs');
const path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const { tokenEdgeDistanceFt } = loadApp();

const T = (x, scale = 1) => ({ x, y: 0, scale });

test('the buffer is a flat 3 ft off the centre-to-centre distance', () => {
  // 70px = 7ft centres -> 7 - 3 = 4ft
  assert.equal(tokenEdgeDistanceFt(T(0), T(70)), 4);
  // 120px = 12ft centres -> 9ft
  assert.equal(tokenEdgeDistanceFt(T(0), T(120)), 9);
});

test('a diagonally-adjacent target is within a 5 ft melee reach', () => {
  const edge = tokenEdgeDistanceFt(T(0), T(70));
  assert.ok(edge <= 5, `diagonal target should be meleeable (got ${edge} ft)`);
});

test('the buffer never makes distance negative', () => {
  assert.equal(tokenEdgeDistanceFt(T(0), T(0)), 0, 'overlapping tokens: 0, not negative');
  assert.equal(tokenEdgeDistanceFt(T(0), T(20)), 0, 'closer than the buffer clamps to 0');
});

test('the buffer is flat regardless of token size', () => {
  // 90px = 9ft centres, whatever the scales -> 6ft
  assert.equal(tokenEdgeDistanceFt(T(0, 2), T(90, 1)), 6);
  assert.equal(tokenEdgeDistanceFt(T(0, 1), T(90, 1)), 6);
});

test('missing / off-map tokens report Infinity', () => {
  assert.equal(tokenEdgeDistanceFt(null, T(10)), Infinity);
  assert.equal(tokenEdgeDistanceFt(T(10), undefined), Infinity);
});

// ============================================================================
// v9.82: the buffer must be CONSUMED, not merely computed. Until now
// `tokenEdgeDistanceFt` had exactly one caller - a display list - and
// `prepareWeaponAttack` measured raw centre-to-centre, so two tokens visibly
// touching could be "out of reach" of a 5 ft melee weapon while the readout
// beside them said 5 ft.
// ============================================================================
const { describe } = require('node:test');
const A = loadApp();
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const SWORD = { id: 'w1', name: 'Sword', kind: 'melee', reach: 5, category: 'martial',
  equipped: true, damage: { count: 1, sides: 8, type: 'Slashing' } };
const PIKE = { id: 'w3', name: 'Pike', kind: 'melee', reach: 10, category: 'martial',
  equipped: true, damage: { count: 1, sides: 10, type: 'Piercing' } };
const BOW = { id: 'w2', name: 'Bow', kind: 'ranged', category: 'simple', equipped: true,
  range: { normal: 80, long: 320 }, damage: { count: 1, sides: 6, type: 'Piercing' } };
const E = (o = {}) => ({
  id: 'pc', name: 'X', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, ac: 13, speeds: { walk: 30 }, skillProfs: {}, saveProfs: {},
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD, PIKE, BOW], spellbook: [],
  economy: { action: false, attacksMade: 0, actionTaken: null }, ...o,
});
const world = (centresFt) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(centresFt), y: 0 } },
  claims: {}, chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
});
const reaches = (centresFt, weaponId = 'w1') =>
  A.prepareWeaponAttack(world(centresFt), { attackerId: 'pc', targetId: 'orc', weaponId, isDM: true }).ok;
const measured = (centresFt, weaponId = 'w1') => {
  const r = A.prepareWeaponAttack(world(centresFt), { attackerId: 'pc', targetId: 'orc', weaponId, isDM: true });
  return r.ok ? r.plan.distFt : null;
};

describe('The attack path actually uses the buffer', () => {
  test('a 5 ft melee reaches a token 8 ft away centre-to-centre', () => {
    assert.equal(reaches(8), true,
      'two visibly touching tokens are "out of reach" - the buffer is not applied');
  });
  test('a diagonally adjacent target (7 ft) is reachable', () => {
    assert.equal(reaches(7), true);
  });
  // v11.3: these three asserted the FLAT 3 ft buffer, which is the behaviour
  // reported as wrong: two Medium creatures 9 ft apart centre-to-centre are
  // 4 ft apart edge-to-edge, and a 5 ft weapon plainly reaches. The gap is now
  // each creature's real half-footprint, so the numbers move.
  test('9 ft between two Medium creatures IS within a 5 ft weapon', () => {
    // 9 centre-to-centre - 2.5 - 2.5 = 4 ft of air between their bodies
    assert.equal(reaches(9), true, 'a creature it is nearly touching was out of reach');
  });
  test('but 11 ft is genuinely too far', () => {
    assert.equal(reaches(11), false, 'the gap must be the bodies, not a free 5 ft');
  });
  test('a 10 ft reach weapon extends by the same measurement', () => {
    assert.equal(reaches(15, 'w3'), true);
    assert.equal(reaches(16, 'w3'), false);
  });
  test('the measured distance equals the edge distance for these creatures', () => {
    // the attack and the token-to-token readout must not disagree
    const w = world(0);
    const attacker = w.entities.pc, target = w.entities.orc;
    for (const c of [5, 7, 8, 12]) {
      const t1 = { x: 0, y: 0 }, t2 = { x: ft(c), y: 0 };
      assert.equal(measured(c, 'w3'), tokenEdgeDistanceFt(t1, t2, attacker, target),
        `at ${c} ft the attack and the readout disagree`);
    }
  });
  test('an explicit `distFt` still wins, for a replayed attack', () => {
    const r = A.prepareWeaponAttack(world(8),
      { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', distFt: 4, isDM: true });
    assert.equal(r.plan.distFt, 4, 'a supplied distance was overwritten');
  });
  test('ranged bands are measured the same way', () => {
    // v11.3: two Medium creatures, so the gap is 5 ft: 85 centres is 80 measured
    const r = A.prepareWeaponAttack(world(85),
      { attackerId: 'pc', targetId: 'orc', weaponId: 'w2', isDM: true });
    assert.equal(r.ok, true);
    assert.equal(r.plan.distFt, 80);
  });
});

// ============================================================================
// REACH IS MEASURED FROM THE BODIES (v11.3)
// ----------------------------------------------------------------------------
// The buffer was a flat 3 ft whatever the tokens were, so size was invisible to
// reach. Two Medium creatures 9 ft apart centre-to-centre are 4 ft apart edge
// to edge and a 5 ft weapon plainly reaches; 9 - 3 = 6 refused it. The error
// grows with size: a Large creature's own body is 5 ft of the gap, so an Ogre
// could not reach something it was standing against.
// ============================================================================
describe('The gap is each creature\'s real footprint', () => {
  const edge = A.tokenEdgeDistanceFt;
  const ent = (sizeCategory) => ({ id: sizeCategory, name: sizeCategory, type: 'Monster', sizeCategory });
  const at = (c) => ({ x: ft(c), y: 0 });
  const between = (a, b, c) => edge({ x: 0, y: 0 }, at(c), ent(a), ent(b));

  test('the reported case: two Medium tokens 9 ft apart', () => {
    assert.equal(between('Medium', 'Medium', 9), 4,
      'a creature 4 ft from your body read as 6 ft away');
  });

  test('touching creatures measure 0, not 2', () => {
    assert.equal(between('Medium', 'Medium', 5), 0);
  });

  test('a bigger creature closes the gap with its own body', () => {
    // the Large token occupies 10 ft, so half of it is 5 ft of the distance
    assert.ok(between('Medium', 'Large', 9) < between('Medium', 'Medium', 9));
    assert.equal(between('Large', 'Large', 10), 0, 'an Ogre could not reach what it touched');
  });

  test('a Tiny creature barely closes it at all', () => {
    assert.ok(between('Tiny', 'Tiny', 9) > between('Medium', 'Medium', 9));
  });

  test('size is symmetric - who attacks whom does not change the distance', () => {
    assert.equal(between('Medium', 'Huge', 20), between('Huge', 'Medium', 20));
  });

  test('it never goes negative when tokens overlap', () => {
    assert.equal(between('Gargantuan', 'Gargantuan', 1), 0);
  });

  test('with no entities it falls back to the old flat buffer', () => {
    // the display list and any bare-token caller keep working
    assert.equal(edge({ x: 0, y: 0 }, at(9)), 9 - A.ATTACK_RANGE_BUFFER_FT);
  });

  test('a missing or unknown size is treated as Medium', () => {
    assert.equal(edge({ x: 0, y: 0 }, at(9), { id: 'a' }, { id: 'b' }),
      between('Medium', 'Medium', 9));
  });

  test('the same measurement drives the attack', () => {
    // the readout and the rule must not disagree, which is the § 11bw lesson
    assert.equal(reaches(9), true);
    assert.equal(reaches(11), false);
  });
});

describe('A creature\'s size can actually be changed', () => {
  // `sizeCategory` and `size` were in NO field set, so `fieldCategory` returned
  // null and `canPlayerWriteField` refused them as "not a recognised field" -
  // a check that runs BEFORE the isDM branch, so the GM could not change a
  // creature's size either. Both size controls wrote to a rejected field.
  const write = A.canPlayerWriteField;

  test('the GM may set a size', () => {
    assert.equal(write('sizeCategory', { isDM: true }).ok, true,
      'the GM cannot resize a monster');
    assert.equal(write('size', { isDM: true }).ok, true);
  });

  test('and the related stat-block facts', () => {
    assert.equal(write('reach', { isDM: true }).ok, true);
    assert.equal(write('scale', { isDM: true }).ok, true);
  });

  test('a player may not - size is a stat-block fact, not a build choice', () => {
    assert.equal(write('sizeCategory', { isDM: false, owns: true }).ok, false);
  });

  test('the refusal is no longer "not a recognised field"', () => {
    const v = write('sizeCategory', { isDM: false, owns: true });
    assert.equal(/not a recognised field/.test(v.reason || ''), false,
      'the field is still unknown to the write path');
    assert.equal(v.category, 'dm');
  });

  test('a size patch survives the reducer and changes the footprint', () => {
    const e = { id: 'm1', name: 'Ogre', type: 'Monster', conditions: [], exhaustion: 0,
      hp: { current: 10, max: 10 }, stats: { str: 10 }, sizeCategory: 'Medium' };
    const st = { entities: { m1: e }, tokens: {}, chat: [] };
    const out = A.reducer(st, { type: 'ENTITY_PATCH', id: 'm1', patch: { sizeCategory: 'Large', size: 'Large' } });
    assert.equal(out.entities.m1.sizeCategory, 'Large');
    assert.equal(A.creatureSpaceFt(out.entities.m1), 10, 'the footprint did not follow the size');
  });
});

// ============================================================================
// THE BUTTON AND THE RULE MUST AGREE (v12.0)
// ----------------------------------------------------------------------------
// v11.3 made reach edge-to-edge - in `prepareWeaponAttack`. The attack option
// was still greyed out at 9 ft centres, because `attackTargetsFor`, which
// decides whether a target is even offered, measured CENTRE to centre with its
// own `Math.hypot`. So the rule allowed the attack and the button refused it,
// and the button is what the player sees.
//
// Fixing the rule without its gate is half a fix. These tests assert the two
// agree, at the boundary, for every size pairing.
// ============================================================================
describe('The attack option agrees with the attack', () => {
  const PX = 10;
  const being = (id, name, type, sizeCategory = 'Medium', reachFt = 5) => ({
    id, name, type, conditions: [], exhaustion: 0, hp: { current: 20, max: 20 }, ac: 12,
    proficiencyBonus: 2, sizeCategory, items: [],
    stats: { str: 16, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
    weapons: [{ id: 'w1', name: 'Longsword', equipped: true,
      attacks: [{ id: 'a1', name: 'Slash', toHit: 5, range: reachFt,
        damage: [{ count: 1, sides: 8, modifier: 3, type: 'Slashing' }] }] }],
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false },
  });
  const world = (centresFt, targetSize = 'Medium') => ({
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } }, chat: [],
    entities: { f: being('f', 'Fighter', 'PC'), o: being('o', 'Orc', 'Monster', targetSize) },
    tokens: { t1: { id: 't1', entityId: 'f', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'o', mapId: 'm', x: centresFt * PX, y: 0 } },
    initiative: { active: true, entries: [{ entityId: 'f' }], turn: 0, round: 1 },
  });
  const offered = (centresFt, size) => {
    const row = A.attackTargetsFor(world(centresFt, size), { attackerId: 'f', weaponId: 'w1', isDM: true })
      .find(t => t && t.entityId === 'o');
    return { row, ok: row.band !== 'out' };
  };
  const allowed = (centresFt, size) =>
    A.prepareWeaponAttack(world(centresFt, size), { attackerId: 'f', targetId: 'o', weaponId: 'w1', isDM: true }).ok;

  test('the reported case: 9 ft centres is offered', () => {
    const { row, ok } = offered(9);
    assert.equal(ok, true, 'the attack option is still greyed out');
    assert.equal(row.distFt, 4, 'the readout still shows centre-to-centre');
  });

  test('and the rule allows it, as it already did', () => {
    assert.equal(allowed(9), true);
  });

  test('no "out of range" reason is attached', () => {
    const { row } = offered(9);
    assert.equal((row.reasons || []).some(r => /out of range/.test(r)), false);
  });

  test('touching is 0 ft, not 5', () => {
    assert.equal(offered(5).row.distFt, 0);
  });

  test('the limit still bites one step further out', () => {
    assert.equal(offered(10).ok, true, '10 ft centres is 5 ft of air: reachable');
    assert.equal(offered(11).ok, false, '11 ft centres is 6 ft of air: too far');
  });

  test('a Large target is closer by its own body', () => {
    // same centres, bigger creature, less air between them
    assert.ok(offered(14, 'Large').row.distFt < offered(14, 'Medium').row.distFt);
  });

  test('the gate and the rule agree at every distance', () => {
    // this is the actual invariant; the numbers above are examples of it
    for (const c of [5, 7, 9, 10, 11, 13, 15, 20]) {
      for (const size of ['Tiny', 'Medium', 'Large', 'Huge']) {
        assert.equal(offered(c, size).ok, allowed(c, size),
          `at ${c} ft centres against a ${size} creature the button and the rule disagree`);
      }
    }
  });

  test('neither reads raw centre-to-centre any more', () => {
    // three sites had their own Math.hypot; the attack gate was one of them
    // bounded window: the next top-level `function` can be far below, and a
    // slice that overshoots picks up unrelated Math.hypot calls
    const i = SRC.indexOf('function attackTargetsFor');
    const block = SRC.slice(i, i + 1800);
    assert.equal(/Math\.hypot/.test(block), false,
      'the target list measures distance its own way again');
    assert.match(block, /tokenEdgeDistanceFt\(atkTok, t, attacker, e\)/);
  });

  test('contests measure the same way', () => {
    const i = SRC.indexOf('function contestEligibility');
    const block = SRC.slice(i, i + 1800);
    assert.equal(/Math\.hypot/.test(block), false, 'a grapple still measures centre to centre');
  });
});
