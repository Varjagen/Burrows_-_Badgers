'use strict';
// Lingering spell zones: a damaging area spell can leave a persistent hazard that
// matches its shape and fires on the triggers it specifies (on entry / start of
// turn / end of turn), like the fire hazard. Covers the three example spells and
// the edge-triggered entry logic used by both player and DM moves.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { spellLingerHazard, spellSpawnsHazard, damagingHazardsAt, pointInPoly } = loadApp();

const caster = { id: 'c', name: 'Mage', color: '#f80' };
const mk = (over) => ({
  id: 's', name: 'S', level: 1,
  dmg: { on: true, parts: [{ count: 1, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 13, half: false } },
  area: { shape: 'sphere', size: 5, linger: true, turns: 10, onEntry: true, perTurn: true, endTurn: false },
  concentration: true, ...over,
});

test('spellSpawnsHazard requires a damaging, sized, lingering area', () => {
  assert.equal(spellSpawnsHazard(mk()), true);
  assert.equal(spellSpawnsHazard(mk({ area: { shape: 'sphere', size: 5, linger: false } })), false);
  assert.equal(spellSpawnsHazard(mk({ dmg: { on: false } })), false);
  assert.equal(spellSpawnsHazard(mk({ area: { shape: 'sphere', size: 0, linger: true } })), false);
});

test('Create Bonfire: a circle that hits on entry AND at the start of a turn', () => {
  const hz = spellLingerHazard(mk({ name: 'Create Bonfire' }), caster, { x: 200, y: 200 }, 'A', 13, 0);
  assert.ok(hz);
  assert.equal(hz.damage.onEntry, true);
  assert.equal(hz.damage.perTurn, true);
  assert.equal(hz.damage.endTurn, false);
  assert.equal(hz.spell.turnsLeft, 10);
  assert.ok(hz.points.length > 8);
});

test('Wall of Fire: a 60ft line lasting 50 turns', () => {
  const spell = mk({
    name: 'Wall of Fire', dmg: { on: true, parts: [{ count: 5, sides: 8, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 15, half: false } },
    area: { shape: 'line', size: 60, linger: true, turns: 50, onEntry: true, perTurn: false, endTurn: true },
  });
  const hz = spellLingerHazard(spell, caster, { x: 100, y: 100 }, 'A', 15, 0);
  assert.ok(hz);
  assert.equal(hz.points.length, 4, 'a line/wall is a 4-corner rectangle');
  assert.equal(hz.spell.turnsLeft, 50);
  assert.equal(hz.damage.endTurn, true);
});

// v9.07 AUDIT: this test previously asserted that MOONBEAM damages "only at the
// end of a turn (not entry, not start)". That is not the 2014 rule - Moonbeam
// triggers when a creature FIRST ENTERS the area on a turn OR STARTS its turn
// there (PHB p.261), which is what tests/control-spells.test.js already
// asserted. The two files contradicted each other and this one was wrong.
//
// The builder behaviour it exercised is still worth covering, so it keeps its
// assertions under an honest name and with a spell that really does work that
// way (an end-of-turn zone is a legitimate shape the builder supports).
test('a zone configured for end-of-turn only triggers neither on entry nor at the start', () => {
  const spell = mk({
    name: 'End-of-turn zone', dmg: { on: true, parts: [{ count: 2, sides: 10, flat: 0, type: 'Radiant' }], save: { on: true, ability: 'con', dc: 14, half: false } },
    area: { shape: 'sphere', size: 5, linger: true, turns: 10, onEntry: false, perTurn: false, endTurn: true },
  });
  const hz = spellLingerHazard(spell, caster, { x: 100, y: 100 }, 'A', 14, 0);
  assert.equal(hz.damage.onEntry, false);
  assert.equal(hz.damage.perTurn, false);
  assert.equal(hz.damage.endTurn, true);
});

// The corrected Moonbeam rule, asserted here too so the contradiction cannot
// silently return.
test('MOONBEAM triggers on entry and at the start of a turn, never only at the end', () => {
  const { STANDARD_SPELLS } = require('./load-app.js').loadApp();
  const mb = STANDARD_SPELLS.find(s => s.name === 'Moonbeam');
  assert.ok(mb, 'Moonbeam is in the library');
  assert.doesNotMatch(mb.description, /end of (its|the) turn/i,
    'the description must not claim an end-of-turn trigger');
  assert.match(mb.description, /enters|starts its turn/i);
  // and the zone the builder produces for it keeps entry + start-of-turn
  const hz = spellLingerHazard(mk({ name: 'Moonbeam', area: { shape: 'cylinder', size: 5, linger: true, turns: 10 } }),
    caster, { x: 0, y: 0 }, 'A', 14, 0);
  assert.equal(hz.damage.onEntry, true, 'entering the beam triggers it');
  assert.equal(hz.damage.perTurn, true, 'starting a turn in it triggers it');
});

test('legacy zones (no explicit triggers) keep entry + start-of-turn', () => {
  const hz = spellLingerHazard(mk({ area: { shape: 'sphere', size: 5, linger: true, turns: 8 } }), caster, { x: 0, y: 0 }, 'A', 13, 0);
  assert.equal(hz.damage.onEntry, true);
  assert.equal(hz.damage.perTurn, true);
});

test('a placed zone is detected, and entry is edge-triggered (not while staying in)', () => {
  const hz = spellLingerHazard(mk(), caster, { x: 200, y: 200 }, 'A', 13, 0);
  const state = { hazards: { A: [hz] } };
  assert.equal(damagingHazardsAt(state, 'A', 200, 200).length, 1);
  assert.equal(damagingHazardsAt(state, 'A', 900, 900).length, 0);
  const entered = damagingHazardsAt(state, 'A', 200, 200).filter(h => h.damage.onEntry && !pointInPoly(900, 900, h.points));
  const stayed = damagingHazardsAt(state, 'A', 205, 205).filter(h => h.damage.onEntry && !pointInPoly(200, 200, h.points));
  assert.equal(entered.length, 1, 'entering from outside triggers');
  assert.equal(stayed.length, 0, 'moving within does not re-trigger');
});
