'use strict';
// v26.145, Spell 7: forced movement (CONTRACT 11ok).
//
// One plan moves a creature in a straight line away from, or toward, a point:
// a shove, Repelling Blast and a spell rider (Thunderwave) all use it.
// The rules, checked against the SRD text:
//   Thunderwave   SRD 5.1, Spells, "Thunderwave": "On a failed save, a
//                 creature takes 2d8 thunder damage and is pushed 10 feet away
//                 from you. On a successful save, the creature takes half as
//                 much damage and isn't pushed." SRD 5.2.1, Spells,
//                 "Thunderwave": "On a failed save, a creature takes 2d8
//                 Thunder damage and is pushed 10 feet away from you. On a
//                 successful save, a creature takes half as much damage only."
//                 Unsecured objects are not modelled (a GM call).
//   Repelling     SRD 5.1, Warlock, Eldritch Invocations, "Repelling Blast":
//   Blast         "you can push the creature up to 10 feet away from you in a
//                 straight line."
//   Shove         SRD 5.1, Combat, "Shoving a Creature": "push it 5 feet away
//                 from you". SRD 5.2.1, Rules Glossary, "Unarmed Strike",
//                 Shove: "you either push it 5 feet away or cause it to have
//                 the Prone condition".
//   No opportunity attack, no movement spent: SRD 5.1, Combat, "Opportunity
//                 Attacks": "You also don't provoke an opportunity attack when
//                 you teleport or when someone or something moves you without
//                 using your movement, action, or reaction." SRD 5.2.1, Playing
//                 the Game, "Avoiding Opportunity Attacks": "You also don't
//                 provoke an Opportunity Attack when you Teleport or when you
//                 are moved without using your movement, action, Bonus Action,
//                 or Reaction."
//   Spaces        SRD 5.1, Combat, "Moving Around Other Creatures": "You can
//                 move through a nonhostile creature's space. In contrast, you
//                 can move through a hostile creature's space only if the
//                 creature is at least two sizes larger or smaller than you."
//                 SRD 5.2.1, Playing the Game, "Moving around Other Creatures":
//                 "you can pass through the space of an ally". Which spaces a
//                 creature may pass is the movement path's own rule
//                 (prepareMove's collision); a push asks it at each 5-ft step
//                 and never ends in an occupied space.
// Every test runs under both rulesets, through the table's own context.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const under = (st, fn) => get('withTableRules')(st, fn);
const FT = 10; // px per foot
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), prepared: true });
const FOCUS = { id: 'f', name: 'Orb', type: 'focus', focus: 'arcane focus', equipped: true };

const mon = (id, faction = 'orcs') => ({ id, name: id === 'o' ? 'Orc' : id, type: 'Monster', faction, conditions: [],
  hp: { current: 40, max: 40 }, ac: 5, stats: { con: 10, str: 10, dex: 10 }, economy: A.baseEconomy(), speed: 30 });
// Wren at (0, 0); the Orc 5 ft east of her. `more` adds creatures by x position.
const world = (id, { more = {}, walls = [], combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = {
    c: { id: 'c', name: 'Wren', type: 'PC', class: 'Wizard', level: 5, classes: [{ class: 'Wizard', level: 5 }],
      stats: { int: 18, dex: 12, str: 10 }, conditions: [], hp: { current: 30, max: 30 }, spellSlotsUsed: {}, items: [FOCUS],
      economy: A.baseEconomy(), speed: 30, spellbook: [LIB('Thunderwave')] },
    o: mon('o'),
  };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 5 * FT, y: 0, visible: true } };
  for (const [eid, spec] of Object.entries(more)) {
    st.entities[eid] = mon(eid, spec.faction || 'orcs');
    st.tokens[`t${eid}`] = { id: `t${eid}`, entityId: eid, mapId: 'm', x: spec.x * FT, y: spec.y || 0, visible: true };
  }
  st.blockZones = { m: walls.map((w, i) => ({ id: `w${i}`, x: w * FT - 2, y: -100, w: 4, h: 200 })) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 'c' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const plan = (st, o) => under(st, () => A.forcedMovePlan(st, { targetId: 'o', sourceId: 'c', ...o }));
const xOf = (st, tok = 'to') => st.tokens[tok].x / FT;

describe('The forced-movement plan', () => {
  test('a push goes straight away from the source, as far as it says', () => {
    for (const id of IDS) {
      const p = plan(world(id), { distanceFt: 10 });
      assert.equal(p.ok, true, id);
      assert.equal(p.movedFt, 10, id);
      assert.deepEqual(J(p.to), { x: 15 * FT, y: 0 }, id);
      assert.equal(p.stoppedBy, null, id);
    }
  });
  test('a wall stops it short; a wall right behind stops it altogether', () => {
    for (const id of IDS) {
      const short = plan(world(id, { walls: [13] }), { distanceFt: 10 });
      assert.equal(short.movedFt, 5, `${id}: one step, then the wall`);
      assert.equal(short.stoppedBy, 'wall', id);
      assert.equal(A.forcedMoveLine('Orc', short), 'Orc is pushed 5 ft (a wall stops it).');
      const none = plan(world(id, { walls: [8] }), { distanceFt: 10 });
      assert.equal(none.ok, false, id);
      assert.equal(none.reason, 'a wall is in the way', id);
      assert.equal(A.forcedMoveLine('Orc', none), 'Orc is not pushed: a wall is in the way.');
    }
  });
  test('it cannot pass a hostile creature, and passes a friendly one without ending in its space', () => {
    for (const id of IDS) {
      // a creature hostile to the Orc, 5 ft behind it
      const foe = plan(world(id, { more: { k: { x: 10, faction: 'party' } } }), { distanceFt: 10 });
      assert.equal(foe.ok, false, `${id}: blocked by a hostile creature`);
      assert.equal(foe.reason, 'the space behind is blocked');
      // its ally 5 ft behind it: through, and out the far side
      const ally = plan(world(id, { more: { a: { x: 10 } } }), { distanceFt: 10 });
      assert.equal(ally.movedFt, 10, `${id}: through the ally's space`);
      // the ally 10 ft behind: it stops after 5, never on the ally
      const end = plan(world(id, { more: { a: { x: 15 } } }), { distanceFt: 10 });
      assert.equal(end.movedFt, 5, id);
      assert.equal(end.stoppedBy, 'creature', id);
    }
  });
  test('a pull comes toward the source and stops next to it', () => {
    for (const id of IDS) {
      const st = world(id);
      st.tokens.to = { ...st.tokens.to, x: 30 * FT };
      const p = plan(st, { distanceFt: 40, direction: 'toward' });
      assert.equal(p.movedFt, 25, `${id}: from 30 ft to 5 ft`);
      assert.deepEqual(J(p.to), { x: 5 * FT, y: 0 });
      assert.equal(A.forcedMoveLine('Orc', p, 'pulled'), 'Orc is pulled 25 ft.');
      const next = plan(world(id), { distanceFt: 10, direction: 'toward' });
      assert.equal(next.ok, false, `${id}: already adjacent`);
    }
  });
  test('off the map, or on the source itself, there is nowhere to go', () => {
    for (const id of IDS) {
      const st = world(id);
      delete st.tokens.to;
      assert.match(plan(st, {}).reason, /on the map/);
      const same = world(id);
      same.tokens.to = { ...same.tokens.to, x: 0 };
      assert.match(plan(same, {}).reason, /no direction/);
    }
  });
  test('carried out, it spends none of the creature’s movement and provokes nothing', () => {
    for (const id of IDS) {
      // a creature hostile to the Orc stands next to it, so a walk away would provoke
      const st = world(id, { more: { k: { x: 5, y: 5 * FT, faction: 'party' } } });
      st.initiative = { active: true, entries: [{ entityId: 'o' }, { entityId: 'c' }], turn: 0, round: 1 };
      const p = plan(st, { distanceFt: 10 });
      const req = A.moveRequestForced(p.tokenId, p.to.x, p.to.y);
      const mres = under(st, () => A.prepareMove(st, req));
      assert.equal(mres.costFt, 0, id);
      assert.equal(mres.opportunity?.provokes || false, false, id);
      const walk = under(st, () => A.prepareMove(st, { tokenId: 'to', toX: p.to.x, toY: p.to.y, isDM: true }));
      assert.equal(walk.opportunity?.provokes, true, `${id}: the same walk would provoke`);
      const out = under(st, () => A.applyForcedMove(st, p));
      assert.equal(xOf(out), 15, id);
      assert.ok(!out.pendingOpportunity, `${id}: no opportunity attack is asked`);
      assert.equal(out.movement?.usedFt || 0, st.movement?.usedFt || 0, `${id}: no movement spent`);
    }
  });
});

describe('Thunderwave pushes a creature that fails its save', () => {
  const castAt = (st) => under(st, () => {
    const sp = st.entities.c.spellbook[0];
    const res = A.dmCastActions(st, { casterId: 'c', spellId: sp.id, parts: [{ targetIds: ['o'] }] });
    assert.equal(res.ok, true, res.explanation);
    return res.actions.reduce((s, a) => A.reducer(s, a), st);
  });
  const atkOf = (st) => [st.activeAttack, ...(st.attackQueue || [])].find(a => a && a.targetId === 'o');
  // AttackCinematicLayer's apply: the damage, then the riders
  const apply = (st, atk, success) => {
    const a = { ...atk, saveResult: { success } };
    const out = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'o', delta: -4 });
    return A.reducer(out, { type: 'SPELL_RIDERS_APPLY', targetId: 'o', casterId: 'c', riders: a.riders,
      spellName: a.attackName, landed: A.spellAttackLanded(a), dealt: 4 });
  };
  test('the push rides on the cast, fixed in the record', () => {
    for (const id of IDS) {
      const atk = atkOf(castAt(world(id)));
      assert.deepEqual(J(atk.riders), [{ on: 'fail', effect: 'push', distanceFt: 10 }], id);
    }
  });
  test('the area resolver’s records carry it too (the path a real cast takes)', () => {
    for (const id of IDS) {
      const st = world(id);
      const found = under(st, () => A.resolveSpell(st, { casterId: 'c', spell: st.entities.c.spellbook[0],
        area: { center: { x: 0, y: 0 }, angle: 0, mapId: 'm' } }));
      const orc = found.proposals.find(p => p.entityId === 'o');
      assert.ok(orc, `${id}: the cube catches the Orc`);
      assert.deepEqual(J(orc.res.attack.riders), [{ on: 'fail', effect: 'push', distanceFt: 10 }], id);
      const out = apply(st, orc.res.attack, false);
      assert.equal(xOf(out), 15, id);
    }
  });
  test('a failed save: pushed 10 ft away from the caster, and the log says so', () => {
    for (const id of IDS) {
      const st = castAt(world(id));
      const out = apply(st, atkOf(st), false);
      assert.equal(xOf(out), 15, id);
      assert.equal(out.chat.at(-1).text, 'Orc is pushed 10 ft.', id);
    }
  });
  test('a successful save: half damage only, no push', () => {
    for (const id of IDS) {
      const st = castAt(world(id));
      const out = apply(st, atkOf(st), true);
      assert.equal(xOf(out), 5, id);
    }
  });
  test('a wall behind stops the push short', () => {
    for (const id of IDS) {
      const st = castAt(world(id, { walls: [13] }));
      const out = apply(st, atkOf(st), false);
      assert.equal(xOf(out), 10, id);
      assert.equal(out.chat.at(-1).text, 'Orc is pushed 5 ft (a wall stops it).', id);
    }
  });
  test('the spell says it, and no longer leaves it to the GM', () => {
    const S = require('../spell-schema.js');
    const tw = A.STANDARD_SPELLS.find(s => s.name === 'Thunderwave');
    assert.equal(S.SPELL_TEXT_FIELDS.riders(tw.riders),
      'A creature that fails its save is pushed 10 ft away from the caster, stopping at a wall or a creature.');
  });
});

describe('Shove and Repelling Blast use the same plan', () => {
  test('a shove does not push a creature through a wall', () => {
    for (const id of IDS) {
      const st = world(id, { walls: [8] });
      const d = under(st, () => A.shovePushDestination(st, { attackerId: 'c', targetId: 'o' }));
      assert.equal(d.ok, false, id);
      assert.equal(d.reason, 'a wall is in the way');
      const opts = under(st, () => A.contestPushOptions(st, { attackerId: 'c', targetId: 'o' }));
      assert.equal(opts.options.find(o => o.id === 'away').legal, false, `${id}: the picker agrees`);
    }
  });
  test('Repelling Blast pushes up to 10 ft: as far as the way is clear', () => {
    for (const id of IDS) {
      const st = world(id, { walls: [13] });
      const d = under(st, () => A.shovePushDestination(st, { attackerId: 'c', targetId: 'o', distanceFt: 10 }));
      assert.equal(d.ok, true, `${id}: 5 ft is still a push`);
      assert.equal(d.movedFt, 5, id);
    }
  });
});
