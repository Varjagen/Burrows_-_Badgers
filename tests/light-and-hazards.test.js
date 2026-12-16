'use strict';
// ============================================================================
// LIGHT AND HAZARDS (v26.148, CONTRACT 11on). Spell plan PR 8.
// ----------------------------------------------------------------------------
// The rules, from SRD 5.1, Spells (the built-in spells are SRD 5.1 records):
//   Produce Flame: "The flame sheds bright light in a 10-foot radius and dim
//     light for an additional 10 feet. The spell ends if you dismiss it as an
//     action or if you cast it again."
//   Faerie Fire: "Any creature in the area when the spell is cast is also
//     outlined in light if it fails a Dexterity saving throw. For the
//     duration, objects and affected creatures shed dim light in a 10-foot
//     radius."
//   Moonbeam: "Until the spell ends, dim light fills the cylinder. When a
//     creature enters the spell's area for the first time on a turn or starts
//     its turn there ... it must make a Constitution saving throw. It takes
//     2d10 radiant damage on a failed save ... the damage increases by 1d10
//     for each slot level above 2nd."
//   Cloudkill: "When a creature enters the spell's area for the first time
//     on a turn or starts its turn there, that creature must make a
//     Constitution saving throw."
//   Spirit Guardians: "An affected creature's speed is halved in the area,
//     and when the creature enters the area for the first time on a turn or
//     starts its turn there, it must make a Wisdom saving throw."
//   Wall of Fire: "When the wall appears, each creature within its area must
//     make a Dexterity saving throw. On a failed save, a creature takes 5d8
//     fire damage, or half as much damage on a successful save. One side of
//     the wall, selected by you when you cast this spell, deals 5d8 fire
//     damage to each creature that ends its turn within 10 feet of that side
//     or inside the wall. A creature takes the same damage when it enters the
//     wall for the first time on a turn or ends its turn there. The other
//     side of the wall deals no damage."
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const SCHEMA = require('../spell-schema.js');
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const ft = (n) => n * A.PX_PER_FOOT;
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), id: name, prepared: true });
const face = (n) => () => (n - 1) / 20 + 0.001;
const SPRIG = { id: 's', name: 'Druidic focus (sprig)', type: 'focus', focus: 'druidic focus', equipped: true };
const under = (st, fn) => get('withTableRules')(st, fn);

const druid = (o = {}) => ({ id: 'd', name: 'Fern', type: 'PC', faction: 'party', class: 'Druid', level: 9,
  classes: [{ class: 'Druid', level: 9 }], stats: { str: 10, dex: 12, con: 14, int: 10, wis: 18, cha: 10 },
  conditions: [], hp: { current: 50, max: 50 }, spellSlotsUsed: {}, items: [SPRIG], economy: A.baseEconomy(),
  speed: 30, speeds: { walk: 30 }, spellbook: ['Produce Flame', 'Faerie Fire', 'Moonbeam', 'Wall of Fire'].map(LIB), ...o });
const foe = (id, o = {}) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 60, max: 60 },
  stats: { str: 12, dex: 10, con: 10, int: 8, wis: 8, cha: 8 }, ac: 12, speed: 30, speeds: { walk: 30 },
  economy: A.baseEconomy(), items: [], weapons: [], spellbook: [], ...o });
// Fern at (0,0); goblins as placed. A dark map unless asked.
const world = (id, foes = { g: { x: 40, y: 0 } }, { light = 'darkness', pc = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = { d: druid(pc) };
  st.tokens = { td: { id: 'td', entityId: 'd', mapId: 'm', x: 0, y: 0, visible: true } };
  for (const [fid, p] of Object.entries(foes)) {
    st.entities[fid] = foe(fid, p.o || {});
    st.tokens[`t_${fid}`] = { id: `t_${fid}`, entityId: fid, mapId: 'm', x: ft(p.x), y: ft(p.y), visible: true };
  }
  st.maps = { m: { id: 'm', ambientLight: light } };
  st.currentMapId = 'm';
  st.hazards = {};
  st.claims = { p1: { pc: 'd', familiars: [], playerName: 'Ann' } };
  st.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'd' }, ...Object.keys(foes).map(entityId => ({ entityId }))] };
  return st;
};
const level = (st, x, y) => under(st, () => A.lightLevelAt(st, { x: ft(x), y: ft(y) }, 'm'));
const zoneOf = (st, name, center, opts = {}) => {
  const sp = { ...LIB(name), ...(opts.form != null ? {} : {}) };
  const spell = opts.form ? A.spellWithAreaForm(sp, opts.form) : sp;
  return under(st, () => A.spellLingerHazard(spell, st.entities.d, center, 'm', 15, opts.angle || 0, opts.zopts || {}));
};
const withZone = (st, h) => ({ ...st, hazards: { m: [...(st.hazards?.m || []), h] } });

describe('The records say it', () => {
  test('each clause is data on the spell, and its text says it is applied', () => {
    const pf = LIB('Produce Flame'), ff = LIB('Faerie Fire'), mb = LIB('Moonbeam'), sg = LIB('Spirit Guardians'), wf = LIB('Wall of Fire');
    assert.deepEqual(J(pf.light), { on: 'caster', brightFt: 10, dimFt: 20 });
    assert.deepEqual(J(ff.light), { on: 'affected', dimFt: 10 });
    assert.deepEqual(J(mb.area.light), { dimFt: 5 });
    assert.equal(sg.halvesSpeed, true);
    assert.equal(wf.area.noSave, true);
    assert.equal(wf.area.damagingSideFt, 10);
    assert.equal(wf.dmg.save.half, true, 'half damage on the save when the wall appears');
    assert.equal(SCHEMA.SPELL_TEXT_FIELDS.light(pf.light), 'The caster sheds bright light in a 10-foot radius and dim light for an additional 10 feet while the spell lasts.');
    assert.equal(SCHEMA.SPELL_TEXT_FIELDS.light(ff.light), 'Each creature it affects sheds dim light in a 10-foot radius while the spell lasts.');
    assert.doesNotMatch(SCHEMA.SPELL_TEXT_FIELDS.halvesSpeed(true), /GM applies/);
    for (const n of ['Moonbeam', 'Spirit Guardians']) {
      const v3 = A.STANDARD_SPELLS.find(s => s.name === n);
      assert.equal(v3.effects.some(e => e.kind === 'text' && /Triggers:/.test(e.text)), false, `${n}: its zone applies the triggers`);
    }
    for (const n of ['Produce Flame', 'Faerie Fire', 'Moonbeam', 'Spirit Guardians', 'Wall of Fire']) {
      const rec = A.STANDARD_SPELLS.find(s => s.name === n);
      assert.equal(SCHEMA.spellRecordConsistent(rec), true, `${n}: blocks and fields agree`);
      assert.deepEqual(J(SCHEMA.spellStructureProblems(rec)), [], n);
    }
  });
  test('the validator refuses a malformed light or side', () => {
    const errs = SCHEMA.spellStructureProblems;
    assert.ok(errs({ name: 'x', light: { on: 'everyone', dimFt: 10 } }).some(e => /light/.test(e)));
    assert.ok(errs({ name: 'x', light: { dimFt: -5 } }).some(e => /light/.test(e)));
    assert.ok(errs({ name: 'x', area: { shape: 'line', size: 60, damagingSideFt: 500 } }).some(e => /side/.test(e)));
  });
});

describe('Spells shed light', () => {
  test('Produce Flame: the flame in the caster\'s hand lights 10 ft bright and 10 ft more dim, until it is gone', () => {
    for (const id of IDS) {
      let st = world(id, {});
      assert.equal(level(st, 5, 0), 'darkness', `${id}: dark before`);
      st = A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'd', spellId: 'Produce Flame', isDM: true }, rng: face(10) });
      const held = st.entities.d.tempEffects.find(t => t.heldSpell === 'Produce Flame');
      assert.deepEqual(J(held.light), { brightFt: 10, dimFt: 20 }, id);
      assert.equal(level(st, 5, 0), 'bright', id);
      assert.equal(level(st, 15, 0), 'dim', id);
      assert.equal(level(st, 25, 0), 'darkness', id);
      const gone = A.reducer(st, { type: 'ENTITY_PATCH', id: 'd', patch: { tempEffects: st.entities.d.tempEffects.filter(t => t.id !== held.id) } });
      assert.equal(level(gone, 5, 0), 'darkness', `${id}: the flame is gone`);
    }
  });
  test('Faerie Fire: each creature that failed its save sheds dim light 10 ft, until the concentration ends', () => {
    for (const id of IDS) {
      let st = world(id, { g: { x: 40, y: 0 }, h: { x: 80, y: 0 } });
      st = A.reducer(st, { type: 'CONCENTRATION_SET', casterId: 'd', spellName: 'Faerie Fire' });
      st = A.reducer(st, { type: 'SPELL_APPLY_MODIFIERS', casterId: 'd', spell: LIB('Faerie Fire'), targetIds: ['g', 'h'], savedIds: ['h'], sourceId: 'ff' });
      const lit = st.rollModifiers.filter(m => m.light);
      assert.deepEqual(J(lit.map(m => [m.targetId, m.light])), [['g', { brightFt: 0, dimFt: 10 }]], `${id}: one light per affected creature`);
      assert.equal(level(st, 45, 0), 'dim', `${id}: around the goblin`);
      assert.equal(level(st, 55, 0), 'darkness', id);
      assert.equal(level(st, 80, 0), 'darkness', `${id}: the one that saved is not lit`);
      const src = A.lightSourcesOn(st, 'm').find(s => s.id === 't_g');
      assert.deepEqual([src.brightFt, src.dimFt], [0, 10], id);
      const ended = A.endConcentration(st, 'd');
      assert.equal(level(ended, 45, 0), 'darkness', `${id}: the spell ends, the light goes`);
    }
  });
  test('a player\'s view draws the light of a creature it sees', () => {
    let st = world('2014', { g: { x: 40, y: 0 } });
    st = A.reducer(st, { type: 'SPELL_APPLY_MODIFIERS', casterId: 'd', spell: LIB('Faerie Fire'), targetIds: ['g'], sourceId: 'ff' });
    const srcs = A.computePlayerVisionSources(st, 'm', new Set(['d']), 1, true);
    assert.ok(srcs.some(s => s.entityId === 'g' && s.isLight && Math.round(s.radius) === ft(10)), JSON.stringify(srcs.filter(s => s.entityId === 'g')));
    const p = A.filterStateForPlayer(st, 'p1');
    assert.ok((p.rollModifiers || []).some(m => m.targetId === 'g' && m.light), 'the light reaches the player with the creature');
  });
  test('Moonbeam: dim light fills the beam', () => {
    for (const id of IDS) {
      const st = withZone(world(id, {}), zoneOf(world(id, {}), 'Moonbeam', { x: ft(40), y: 0 }));
      assert.equal(level(st, 40, 0), 'dim', id);
      assert.equal(level(st, 44, 0), 'dim', id);
      assert.equal(level(st, 50, 0), 'darkness', id);
    }
  });
  test('a creature\'s own torch still lights as before', () => {
    const st = world('2014', {}, { pc: { lightRadius: 20 } });
    assert.deepEqual(J(A.creatureLightOf(st, st.entities.d, st.tokens.td)), { brightFt: 20, dimFt: 40 });
    assert.equal(level(st, 30, 0), 'dim');
    const set = world('2014', {}, { pc: { lightRadius: 20, dimRadius: 25 } });
    assert.deepEqual(J(A.creatureLightOf(set, set.entities.d, set.tokens.td)), { brightFt: 20, dimFt: 25 });
  });
});

describe('Zones: entry and turn start with the spell\'s own save, at the cast level', () => {
  test('Moonbeam, Cloudkill and Spirit Guardians hurt on entry and at the start of a turn, with their own save', () => {
    for (const [name, ability] of [['Moonbeam', 'CON'], ['Cloudkill', 'CON'], ['Spirit Guardians', 'WIS']]) {
      const st = world('2014', {});
      const h = zoneOf(st, name, { x: ft(40), y: 0 });
      assert.equal(h.damage.onEntry, true, name);
      assert.equal(h.damage.perTurn, true, name);
      assert.equal(h.damage.endTurn, false, name);
      assert.deepEqual(J(h.damage.save), { ability, dc: 15, half: true }, name);
      const s2 = withZone(st, h);
      assert.equal(A.hazardsForTurnPhase(s2, 'm', ft(40), 0, 'g', 'start').length, 1, `${name}: at the start of a turn there`);
      assert.equal(A.hazardsForTurnPhase(s2, 'm', ft(40), 0, 'g', 'end').length, 0, `${name}: not at its end`);
    }
  });
  test('the zone keeps the dice of the slot spent: Moonbeam at 4th level is 4d10', () => {
    const st = world('2014', {});
    const mb = LIB('Moonbeam');
    const scaled = A.scaleSpell(mb, { slotLevel: 4, casterLevel: 9 });
    const zones = A.castLingerZones({ spell: mb, scaled, caster: st.entities.d, center: { x: ft(40), y: 0 }, mapId: 'm' });
    assert.equal(zones.length, 1);
    assert.equal(zones[0].damage.count, 4);
    assert.equal(zones[0].damage.sides, 10);
    assert.equal(A.castLingerZones({ spell: mb, caster: st.entities.d, center: { x: ft(40), y: 0 }, mapId: 'm' })[0].damage.count, 2, 'unscaled');
    assert.deepEqual(J(A.castLingerZones({ spell: mb, scaled, caster: st.entities.d, center: null, mapId: 'm' })), []);
    const two = A.castLingerZones({ spell: mb, scaled, caster: st.entities.d, center: { x: ft(40), y: 0 }, mapId: 'm',
      extraOrigins: [{ x: ft(80), y: 0 }], exemptIds: ['a'] });
    assert.equal(two.length, 2, 'one zone for each area the cast placed');
    assert.equal(A.pointInPoly(ft(80), 0, two[1].points), true);
    assert.deepEqual([two[1].damage.count, J(two[1].exemptIds)], [4, ['a']]);
  });
});

describe('Spirit Guardians halves speed in its zone', () => {
  const sgWorld = (id) => {
    const st = world(id, { g: { x: 10, y: 0 }, a: { x: 0, y: 10, o: { faction: 'party', type: 'PC' } }, far: { x: 60, y: 0 } },
      { light: 'bright', pc: { class: 'Cleric', classes: [{ class: 'Cleric', level: 9 }], spellbook: [LIB('Spirit Guardians')] } });
    return withZone(st, zoneOf(st, 'Spirit Guardians', { x: 0, y: 0 }, { zopts: { exemptIds: ['a'] } }));
  };
  test('a creature in the zone moves at half speed; one outside, one spared and the caster do not', () => {
    for (const id of IDS) {
      const st = sgWorld(id);
      assert.equal(st.hazards.m[0].halvesSpeed, true, id);
      assert.equal(A.areaSpeedMultiplier(st, 'g'), 0.5, `${id}: the goblin`);
      assert.equal(A.areaSpeedMultiplier(st, 'a'), 1, `${id}: the spared ally`);
      assert.equal(A.areaSpeedMultiplier(st, 'd'), 1, `${id}: its caster`);
      assert.equal(A.areaSpeedMultiplier(st, 'far'), 1, `${id}: outside`);
      const mv = under(st, () => A.prepareMove({ ...st, movement: { entityId: 'g', mode: 'walk', usedFt: 0, dashCount: 0 } },
        A.moveRequestWalk('t_g', ft(200), 0, { isDM: true })));
      assert.equal(mv.distanceFt, 15, `${id}: 30 ft halved`);
    }
  });
});

describe('Wall of Fire burns on one side', () => {
  const wfWorld = (id, side, foes) => {
    const st = world(id, foes, { light: 'bright' });
    // a 60 ft wall running east from (20, 0); "right" of its run is south (+y)
    return withZone(st, zoneOf(st, 'Wall of Fire', { x: ft(20), y: 0 }, { zopts: side ? { wallSide: side } : {} }));
  };
  test('its zone hurts with no save; the first damage keeps the DEX save for half', () => {
    const h = wfWorld('2014', null, {}).hazards.m[0];
    assert.equal(h.damage.save, null);
    assert.equal(h.damage.onEntry, true);
    assert.equal(h.damage.endTurn, true);
    assert.equal(h.damage.perTurn, false);
    assert.deepEqual(J(h.wall), { shape: 'line', side: 'right', sideFt: 10 }, 'right by default');
  });
  test('a creature ending its turn within 10 ft of the burning side, or in the wall, is hurt; on the other side it is not', () => {
    for (const id of IDS) {
      const foes = { s5: { x: 40, y: 5 }, s15: { x: 40, y: 15 }, n5: { x: 40, y: -5 }, in: { x: 40, y: 0 }, past: { x: 90, y: 5 } };
      const right = wfWorld(id, 'right', foes);
      const hit = (st, who, phase = 'end') => A.hazardsForTurnPhase(st, 'm', st.tokens[`t_${who}`].x, st.tokens[`t_${who}`].y, who, phase).length;
      assert.equal(hit(right, 's5'), 1, `${id}: 5 ft on the burning side`);
      assert.equal(hit(right, 's15'), 0, `${id}: 15 ft away`);
      assert.equal(hit(right, 'n5'), 0, `${id}: the other side`);
      assert.equal(hit(right, 'in'), 1, `${id}: inside the wall`);
      assert.equal(hit(right, 'past'), 0, `${id}: beyond its end`);
      assert.equal(hit(right, 's5', 'start'), 0, `${id}: not as a turn starts`);
      const left = wfWorld(id, 'left', foes);
      assert.equal(hit(left, 's5'), 0, id);
      assert.equal(hit(left, 'n5'), 1, id);
      const spared = { ...right, hazards: { m: [{ ...right.hazards.m[0], exemptIds: ['s5'] }] } };
      assert.equal(hit(spared, 's5'), 0, `${id}: a creature the zone spares`);
    }
  });
  test('a ring burns inside or outside', () => {
    const st = world('2014', {}, { light: 'bright' });
    const ring = (side) => withZone(st, zoneOf(st, 'Wall of Fire', { x: ft(40), y: 0 }, { form: 1, zopts: { wallSide: side } }));
    const at = (s, x, y) => A.hazardsForTurnPhase(s, 'm', ft(x), ft(y), 'g', 'end').length;
    const inside = ring('inside'), outside = ring('outside');
    assert.equal(inside.hazards.m[0].wall.shape, 'ring');
    assert.equal(at(inside, 40, 0), 1, 'the middle of a burning inside');
    assert.equal(at(inside, 55, 0), 0, '5 ft outside');
    assert.equal(at(outside, 55, 0), 1, '5 ft outside a burning outside');
    assert.equal(at(outside, 65, 0), 0, '15 ft out');
    assert.equal(at(outside, 40, 0), 0, 'the middle');
    assert.equal(A.wallSideOf('ring', 'left'), 'inside', 'a side the ring does not have is its first');
  });
  test('the band moves with the wall\'s outline', () => {
    const st = wfWorld('2014', 'right', {});
    const moved = A.translateHazard(st.hazards.m[0], ft(100), 0);
    const band = A.wallSideBand(moved);
    assert.equal(A.pointInPoly(ft(140), ft(5), band), true);
    assert.equal(A.pointInPoly(ft(40), ft(5), band), false);
  });
});

describe('The caster chooses the side; the host checks it', () => {
  test('the choice is kept only for a spell with a damaging side, and only a side it has', () => {
    const wf = LIB('Wall of Fire'), mb = LIB('Moonbeam');
    assert.equal(A.areaCastChoices(wf, { wallSide: 'left' }).wallSide, 'left');
    assert.equal(A.areaCastChoices(wf, { areaForm: 1, wallSide: 'left' }).wallSide, 'inside', 'a ring has no left');
    assert.equal('wallSide' in A.areaCastChoices(mb, { wallSide: 'left' }), false);
    assert.equal('wallSide' in A.areaCastChoices(wf, {}), false, 'no choice made, none carried');
    const st = world('2014', {});
    assert.equal(A.areaCastProblem(st, { casterId: 'd', spell: wf, wallSide: 'left' }), null);
    assert.match(A.areaCastProblem(st, { casterId: 'd', spell: wf, wallSide: 'up' }), /no such side/);
    assert.match(A.areaCastProblem(st, { casterId: 'd', spell: mb, wallSide: 'left' }), /no damaging side/);
    assert.match(A.areaCastProblem(st, { casterId: 'd', spell: wf, areaForm: 1, wallSide: 'left' }), /no such side/);
    const res = A.prepareSpellCast(st, { casterId: 'd', spellId: 'Wall of Fire', isDM: true, origin: { x: ft(20), y: 0 }, mapId: 'm', wallSide: 'up' });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'area-choice');
  });
  test('a player\'s cast carries it to the cast, the resolver and the zone', () => {
    const st = world('2014', { g: { x: 40, y: 5 } }, { light: 'bright' });
    const wf = st.entities.d.spellbook.find(s => s.name === 'Wall of Fire');
    const p = A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'd', area: wf.area, rangeFt: 120, sourceName: 'Wall of Fire' }), { x: ft(20), y: 0 });
    const r = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 'd', userId: 'p1', action: 'spell',
      options: { kind: 'area', spellId: 'Wall of Fire', castLevel: 4, mode: 'normal', placement: { ...p, wallSide: 'left' }, clientAffected: [] } }), { isDM: false });
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    const pend = r.apply.find(a => a.type === 'AREA_RESOLVE_SET');
    assert.ok(cast && pend, JSON.stringify([r.result, r.apply.map(a => a.type)]));
    assert.equal(cast.request.wallSide, 'left');
    assert.equal(pend.pending.wallSide, 'left');
    assert.equal(A.areaResolvePresetFrom(pend.pending).wallSide, 'left');
    const plan = A.dmAreaCastPlan(st, { casterId: 'd', spellId: 'Wall of Fire', center: { x: ft(20), y: 0 }, mapId: 'm', wallSide: 'right' });
    assert.ok(plan.ok, plan.explanation);
    assert.equal(plan.preset.wallSide, 'right');
  });
  test('the workflow\'s placement carries the side; the panel offers the two sides', () => {
    const st = world('2014', {});
    const wf = st.entities.d.spellbook.find(s => s.name === 'Wall of Fire');
    const p = A.workflowAreaPlacement(st, 'd', { flow: 'area', props: { spell: wf }, pointer: { x: ft(20), y: 0 }, wallSide: 'left' });
    assert.equal(p.wallSide, 'left');
    let got = null;
    const t = H.renderTree(get('AreaFlow'), { state: st, placement: p,
      areaOptions: { forms: A.spellAreaForms(wf), onForm: () => {}, spareLimit: 0, count: 1, sideShape: 'line', onSide: (s) => { got = s; } } });
    const btns = t.root.findAll(n => n.type === 'button' && /of its run/.test(String(n.props.children)));
    assert.deepEqual(btns.map(b => [String(b.props.children), b.props['aria-pressed']]), [['Right of its run', false], ['Left of its run', true]]);
    H.act(() => btns[0].props.onClick());
    assert.equal(got, 'right');
    t.unmount();
  });
});

describe('A saved session keeps loading', () => {
  test('a spellbook copy saved before v26.148 gains the new clauses; one the user changed keeps its own', () => {
    const lib = (n) => J(LIB(n));
    const strip = (sp, f) => { const c = J(sp); f(c); return c; };
    const old = {
      pf: strip(lib('Produce Flame'), c => { delete c.light; }),
      mb: strip(lib('Moonbeam'), c => { delete c.area.light; c.effectSchedule = [{ trigger: 'enterArea', oncePerTurn: true }]; }),
      wf: strip(lib('Wall of Fire'), c => { delete c.area.noSave; delete c.area.damagingSideFt; c.dmg.save.half = false; }),
      mine: strip(lib('Faerie Fire'), c => { c.light = { on: 'affected', dimFt: 30 }; }),
    };
    const up = (sp) => J(A.spellAreaOptionUpgrade(sp));
    assert.deepEqual(up(old.pf).light, { on: 'caster', brightFt: 10, dimFt: 20 });
    assert.deepEqual(up(old.mb).area.light, { dimFt: 5 });
    assert.equal('effectSchedule' in up(old.mb), false);
    const wf = up(old.wf);
    assert.deepEqual([wf.area.noSave, wf.area.damagingSideFt, wf.dmg.save.half], [true, 10, true]);
    assert.deepEqual(up(old.mine).light, { on: 'affected', dimFt: 30 }, 'the user\'s own light');
    const st = A.migrateState({ ...world('2014', {}), entities: { d: druid({ spellbook: [old.pf, old.wf] }) } });
    assert.deepEqual(J(st.entities.d.spellbook[0].light), { on: 'caster', brightFt: 10, dimFt: 20 }, 'through migrateState');
    assert.equal(st.entities.d.spellbook[1].area.damagingSideFt, 10);
  });
});

describe('A refused area cast resolves nothing', () => {
  test('a player\'s Wall of Fire with the action already spent leaves no area to resolve', () => {
    for (const id of IDS) {
      let st = world(id, { g: { x: 40, y: 5 } }, { light: 'bright' });
      const wf = st.entities.d.spellbook.find(s => s.name === 'Wall of Fire');
      const p = A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'd', area: wf.area, rangeFt: 120, sourceName: 'Wall of Fire' }), { x: ft(20), y: 0 });
      const send = (s) => {
        const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'd', userId: 'p1', action: 'spell',
          options: { kind: 'area', spellId: 'Wall of Fire', castLevel: 4, mode: 'normal', placement: p, clientAffected: [] } }), { isDM: false });
        return r.apply.reduce((acc, a) => A.reducer(acc, a), s);
      };
      const ok = send(st);
      assert.equal(ok.lastCastResult.ok, true, id);
      assert.ok(ok.pendingAreaResolve, `${id}: a cast that goes ahead is resolved`);
      st = { ...st, entities: { ...st.entities, d: { ...st.entities.d, economy: { ...A.baseEconomy(), action: true } } } };
      const refused = send(st);
      assert.equal(refused.lastCastResult.ok, false, id);
      assert.equal(refused.pendingAreaResolve || null, null, `${id}: nothing to resolve`);
    }
  });
});
