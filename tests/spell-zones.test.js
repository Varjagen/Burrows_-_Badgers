'use strict';
// ============================================================================
// SPELLS THAT MAKE ZONES (v26.75)
// ----------------------------------------------------------------------------
// The map understood fog, magical darkness and difficult terrain (11lk, 11lq),
// but only when the GM painted them. No spell made one: Fog Cloud, Darkness,
// Grease and Entangle were missing from the library, and Web's
// `difficultTerrain` was a line on its card. A cast now leaves its zone where
// it was aimed, owned by the caster, and the zone ends with the spell: by
// rounds, by the world clock, on a rest, or when concentration ends.
// (CONTRACT 11lr)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { adjudicateIntent, makePlayerIntent, reducer, makeAreaPlacement, areaPlacementAt, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
const S = (n, o = {}) => {
  const sp = LIB(n);
  assert.ok(sp, `no such spell: ${n}`);
  return { ...A.spellFromLibrary(sp), id: n, prepared: true, ...o };
};
const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', faction: 'party', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellbook: ['Fog Cloud', 'Darkness', 'Grease', 'Entangle', 'Fireball', 'Web', 'Bless'].map(n => S(n)), spellSlotsUsed: {},
  size: 'Medium', economy: A.baseEconomy(), ...o,
});
const MON = (id, name) => ({ id, name, type: 'Monster', faction: 'goblins', conditions: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: 30, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: A.baseEconomy(), level: 2 });
const world = ({ combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
    entities: { pc: E(), near: MON('near', 'Near Goblin'), far: MON('far', 'Far Goblin') },
    tokens: {
      t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
      tNear: { id: 'tNear', entityId: 'near', mapId: 'm', x: ft(40), y: 0 },
      tFar: { id: 'tFar', entityId: 'far', mapId: 'm', x: ft(200), y: 0 },
    },
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    chat: [], rollModifiers: [], hazards: {}, clockHours: 10,
    initiative: combat
      ? { active: true, entries: [{ entityId: 'pc', initiative: 20 }, { entityId: 'near', initiative: 10 }], turn: 0, round: 1 }
      : { active: false, entries: [], turn: 0, round: 0 },
  };
};
const placement = (name, at = { x: ft(40), y: 0 }) => {
  const sp = LIB(name);
  return areaPlacementAt(makeAreaPlacement({ casterId: 'pc', shape: sp.area.shape, sizeFt: sp.area.size,
    rangeFt: sp.range, sourceName: name, mapId: 'm' }), at);
};
const playerCast = (name, s = world(), over = {}) => {
  const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1',
    action: 'spell', options: { kind: 'area', spellId: name, castLevel: LIB(name).level,
      mode: 'normal', placement: placement(name), clientAffected: [], ...over } }), { isDM: true });
  return { r, out: r.apply.reduce((a, x) => reducer(a, x), s) };
};
const dmCast = (name, s = world(), center = { x: ft(40), y: 0 }) => {
  const plan = A.dmAreaCastPlan(s, { casterId: 'pc', spellId: name, center, angle: 0, mapId: 'm' });
  assert.ok(plan.ok, plan.explanation);
  return { plan, out: plan.actions.reduce((a, x) => reducer(a, x), s) };
};
const zones = (s, kind) => (s.hazards?.m || []).filter(h => !kind || h.hazardKind === kind);
const dist = (h) => Math.max(...h.points.map(([x, y]) => Math.hypot(x - ft(40), y)));

describe('The library', () => {
  test('Fog Cloud, Darkness, Grease and Entangle exist and name their zone', () => {
    assert.equal(LIB('Fog Cloud').zone.kind, 'fog');
    assert.equal(LIB('Darkness').zone.kind, 'darkness');
    assert.equal(LIB('Grease').zone.kind, 'difficult');
    assert.equal(LIB('Entangle').zone.kind, 'difficult');
    assert.equal(LIB('Web').zone.kind, 'difficult');
  });
  test('they pass the spell schema', () => {
    const bad = A.validateSpellLibrary(A.STANDARD_SPELLS).problems.filter(r => /Fog Cloud|Darkness|Grease|Entangle/.test(r.name || ''));
    assert.equal(bad.length, 0, JSON.stringify(bad));
  });
  test('a Web saved before this version gains its zone on load', () => {
    const old = { ...S('Web') }; delete old.zone;
    const st = A.migrateState({ ...world(), entities: { pc: E({ spellbook: [old] }) } });
    assert.equal(st.entities.pc.spellbook[0].zone?.kind, 'difficult');
  });
  test('one a user set to no zone keeps none; a homebrew spell is untouched', () => {
    const st = A.migrateState({ ...world(), entities: { pc: E({ spellbook: [{ ...S('Web'), zone: null }, { id: 'h', name: 'Goo Blast' }] }) } });
    assert.equal(st.entities.pc.spellbook[0].zone, null);
    assert.equal('zone' in st.entities.pc.spellbook[1], false);
  });
  test('the spell card says what the zone does', () => {
    const rows = A.spellEffectLines(LIB('Fog Cloud'));
    assert.ok(rows.some(r => r.k === 'Zone' && /sight/.test(r.v)), JSON.stringify(rows));
    assert.ok(A.spellEffectLines(LIB('Grease')).some(r => r.k === 'Terrain'));
    assert.ok(!A.spellEffectLines(LIB('Fireball')).some(r => r.k === 'Zone'));
  });
});

describe('A player casts Fog Cloud', () => {
  test('the slot is spent and the fog lands where it was aimed', () => {
    const { r, out } = playerCast('Fog Cloud');
    assert.ok(r.apply.some(a => a.type === 'SPELL_CAST'));
    const fog = zones(out, 'fog');
    assert.equal(fog.length, 1);
    assert.ok(Math.abs(dist(fog[0]) - ft(20)) < 2, 'a 20 ft radius around the aimed point');
    assert.equal(fog[0].spell.casterId, 'pc');
    assert.equal(out.entities.pc.concentratingOn, 'Fog Cloud');
    assert.equal(out.entities.pc.spellSlotsUsed?.[1] || out.entities.pc.spellSlotsUsed?.['1'], 1);
  });
  test('nothing is handed to the area resolver: there is nothing to roll', () => {
    const { r, out } = playerCast('Fog Cloud');
    assert.ok(!r.apply.some(a => a.type === 'AREA_RESOLVE_SET'));
    assert.ok(!out.pendingAreaResolve);
  });
  test('it blocks sight into it and through it', () => {
    const s = world();
    assert.equal(A.canSeeCreature(s, 'pc', 'near').canSee, true);
    assert.equal(A.canSeeCreature(s, 'pc', 'far').canSee, true);
    const { out } = playerCast('Fog Cloud', s);
    assert.equal(A.canSeeCreature(out, 'pc', 'near').canSee, false);
    assert.equal(A.canSeeCreature(out, 'pc', 'far').canSee, false);
  });
  test('cast at 2nd level, the radius is 40 ft', () => {
    const { out } = playerCast('Fog Cloud', world(), { castLevel: 2 });
    assert.ok(Math.abs(dist(zones(out, 'fog')[0]) - ft(40)) < 2);
  });
});

describe('Grease and Entangle', () => {
  test('Grease makes difficult terrain AND still rolls its save', () => {
    const { r, out } = playerCast('Grease');
    assert.ok(r.apply.some(a => a.type === 'AREA_RESOLVE_SET'), 'the Prone save still resolves');
    assert.equal(zones(out, 'difficult').length, 1);
    // the goblin walking out of it pays double
    const mv = A.prepareMove({ ...out, movement: { entityId: 'near', mode: 'walk', usedFt: 0, dashCount: 0 } },
      { tokenId: 'tNear', toX: ft(40), toY: ft(10), isDM: true });
    assert.equal(mv.costFt, 20);
  });
  test('Grease is not concentration; its zone survives the caster concentrating on another spell', () => {
    let { out } = playerCast('Grease');
    out = A.endConcentration(out, 'pc');
    assert.equal(zones(out, 'difficult').length, 1);
  });
  test('Entangle cast by the GM leaves a 20 ft square of difficult terrain', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, class: 'Druid', classes: [{ class: 'Druid', level: 9 }], stats: { ...s.entities.pc.stats, wis: 18 } };
    const { out } = dmCast('Entangle', s);
    const z = zones(out, 'difficult');
    assert.equal(z.length, 1);
    const xs = z[0].points.map(p => p[0]);
    assert.equal(Math.max(...xs) - Math.min(...xs), ft(20));
  });
  test('Web leaves its webbing too', () => {
    assert.equal(zones(dmCast('Web').out, 'difficult').length, 1);
  });
});

describe('The GM casts Darkness', () => {
  test('a darkness zone, and no resolver to open', () => {
    const { plan, out } = dmCast('Darkness');
    assert.equal(plan.preset, null);
    assert.equal(zones(out, 'darkness').length, 1);
  });
  test('a damaging area still opens the resolver', () => {
    assert.ok(dmCast('Fireball').plan.preset);
    assert.equal(zones(dmCast('Fireball').out).length, 0, 'Fireball leaves nothing behind');
  });
  test('darkvision does not see into it', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, senses: { darkvision: 60 } };
    assert.equal(A.canSeeCreature(s, 'pc', 'near').canSee, true);
    const { out } = dmCast('Darkness', s);
    assert.equal(A.canSeeCreature(out, 'pc', 'near').canSee, false);
  });
});

describe('The zone ends with the spell', () => {
  test('when concentration ends', () => {
    let { out } = playerCast('Fog Cloud');
    out = A.endConcentration(out, 'pc');
    assert.equal(zones(out, 'fog').length, 0);
  });
  test('when the caster casts a different concentration spell', () => {
    let { out } = playerCast('Fog Cloud');
    out = reducer({ ...out, entities: { ...out.entities, pc: { ...out.entities.pc, economy: A.baseEconomy() } } },
      { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Web', isDM: true, origin: { x: ft(200), y: ft(200) } } });
    assert.equal(out.entities.pc.concentratingOn, 'Web');
    assert.equal(zones(out, 'difficult').length, 1);
    assert.equal(zones(out, 'fog').length, 0);
  });
  test('a second Fog Cloud replaces the first: one concentration, one cloud', () => {
    let { out } = playerCast('Fog Cloud');
    out = { ...out, entities: { ...out.entities, pc: { ...out.entities.pc, economy: A.baseEconomy() } } };
    out = dmCast('Fog Cloud', out, { x: ft(100), y: ft(100) }).out;
    const fog = zones(out, 'fog');
    assert.equal(fog.length, 1);
    assert.ok(fog[0].points.every(([x]) => x > ft(60)), 'the NEW cloud is the one left');
  });
  test('when its rounds run out: Grease lasts 10 rounds', () => {
    let { out } = dmCast('Grease');
    const rounds = () => zones(out, 'difficult')[0]?.spell.turnsLeft;
    assert.equal(rounds(), 10);
    for (let i = 0; i < 9 * 2; i++) out = reducer({ ...out, activeAttack: null }, { type: 'INIT_ADVANCE' });
    assert.equal(zones(out, 'difficult').length, 1, 'still there after 9 rounds');
    for (let i = 0; i < 2; i++) out = reducer({ ...out, activeAttack: null }, { type: 'INIT_ADVANCE' });
    assert.equal(zones(out, 'difficult').length, 0, 'gone after 10');
  });
  test('when the world clock passes its duration, out of combat', () => {
    let { out } = dmCast('Fog Cloud', world({ combat: false }));
    out = reducer(out, { type: 'CLOCK_ADVANCE', hours: 0.5 });
    assert.equal(zones(out, 'fog').length, 1, 'half an hour in, the cloud remains');
    out = reducer(out, { type: 'CLOCK_ADVANCE', hours: 0.5 });
    assert.equal(zones(out, 'fog').length, 0, 'an hour in, it lifts');
    assert.equal(out.entities.pc.concentratingOn, null, 'and the caster stops concentrating on it');
    assert.ok(out.chat.some(m => /Fog Cloud ends/.test(m.text)));
  });
  test('when the caster takes a long rest', () => {
    let { out } = dmCast('Fog Cloud', world({ combat: false }));
    out = reducer(out, { type: 'LONG_REST', entityIds: ['pc'] });
    assert.equal(zones(out, 'fog').length, 0);
  });
  test('the clock leaves a zone that is not a spell\'s alone', () => {
    const s = world({ combat: false });
    s.hazards = { m: [{ id: 'painted', type: 'polygon', hazardKind: 'fog', points: [[0, 0], [10, 0], [10, 10]], visible: true }] };
    assert.equal(zones(reducer(s, { type: 'CLOCK_ADVANCE', hours: 100 }), 'fog').length, 1);
  });
  test('the caster keeps concentrating on a SECOND zone of the same spell still up', () => {
    const s = world({ combat: false });
    const z = (id, at) => ({ id, type: 'polygon', hazardKind: 'fog', points: [[0, 0], [10, 0], [10, 10]],
      spell: { casterId: 'pc', spellName: 'Fog Cloud', concentration: true, expiresAtHour: at } });
    s.hazards = { m: [z('a', 10.5), z('b', 12)] };
    s.entities.pc = { ...s.entities.pc, concentratingOn: 'Fog Cloud' };
    const out = reducer(s, { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.deepEqual(zones(out).map(h => h.id), ['b']);
    assert.equal(out.entities.pc.concentratingOn, 'Fog Cloud');
  });
});

describe('Edges', () => {
  test('a zone spell cast with no point says so and places nothing', () => {
    const out = reducer(world(), { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Fog Cloud', isDM: true } });
    assert.equal(zones(out).length, 0);
    assert.ok(out.chat.some(m => /no point on the map/.test(m.text)));
  });
  test('spellZoneHazard refuses what is not a zone', () => {
    assert.equal(A.spellZoneHazard(LIB('Fireball'), null, { x: 0, y: 0 }), null);
    assert.equal(A.spellZoneHazard({ ...LIB('Fog Cloud'), zone: { kind: 'lava' } }, null, { x: 0, y: 0 }), null);
    assert.equal(A.spellZoneHazard(LIB('Fog Cloud'), null, null), null);
  });
  test('spellIsZoneOnly: Fog Cloud yes; Grease, Web and Fireball no', () => {
    assert.equal(A.spellIsZoneOnly(S('Fog Cloud')), true);
    assert.equal(A.spellIsZoneOnly(S('Grease')), false);
    assert.equal(A.spellIsZoneOnly(S('Web')), false);
    assert.equal(A.spellIsZoneOnly(S('Fireball')), false);
    assert.equal(A.spellIsZoneOnly({ ...S('Fog Cloud'), summon: { on: true, groups: [{ presetId: 'x', qty: 1 }] } }), false, 'a zone that also summons');
  });
});
