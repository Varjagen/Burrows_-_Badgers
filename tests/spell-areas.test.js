'use strict';
// ============================================================================
// SPELL AREAS (v26.110, CONTRACT 11nb)
// ----------------------------------------------------------------------------
// What an area may say beyond its shape and size, read as data from the area
// record and resolved by the shared services, never by spell name:
//   - two shapes: a ring wall and a hemisphere
//   - forms the caster picks at cast (Wall of Fire: a wall or a ring)
//   - creatures the caster spares (Spirit Guardians: any it can see)
//   - an emanation that moves with its caster and spares it
//   - a zone that drifts at the start of its caster's turn (Cloudkill)
//   - a zone the caster moves with its action (Moonbeam)
//   - several areas in one cast
//   - a spell limited to, or with no effect on, kinds of creature
//     (Hold Person: humanoids; Blight: not undead or constructs)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const SCHEMA = require('../spell-schema.js');

const A = new Proxy({}, { get: (_, k) => H.get(k) });
const { reducer, PX_PER_FOOT, pointInPoly } = A;
const ft = (n) => n * PX_PER_FOOT;
const J = (x) => JSON.parse(JSON.stringify(x));
const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
const S = (n, o = {}) => ({ ...A.spellFromLibrary(LIB(n)), id: n, prepared: true, ...o });

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', faction: 'party', conditions: [], level: 9,
  class: 'Cleric', classes: [{ class: 'Cleric', level: 9 }], proficiencyBonus: 4,
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 18, cha: 10 },
  hp: { current: 50, max: 50 }, ac: 14, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Holy Symbol', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, size: 'Medium', economy: A.baseEconomy(),
  spellbook: ['Spirit Guardians', 'Hold Person'].map(n => S(n)), ...o,
});
const MON = (id, o = {}) => ({ id, name: id, type: 'Monster', faction: 'goblins', conditions: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: 30, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: A.baseEconomy(), level: 2, ...o });
const world = (toks = {}, pc = PC()) => {
  const st = A.migrateState(A.makeDefaultState());
  const entities = { pc };
  const tokens = { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } };
  for (const [id, pos] of Object.entries(toks)) {
    entities[id] = MON(id, pos.o || {});
    tokens[`t_${id}`] = { id: `t_${id}`, entityId: id, mapId: 'm', x: pos.x, y: pos.y, visible: true };
  }
  return { ...st, currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
    entities, tokens, claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, hazards: {},
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', roll: 15 }, { entityId: 'g', roll: 5 }] } };
};
// the app runs in its own realm: compare plain copies
const same = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const zone = (s) => (s.hazards?.m || [])[0];

describe('The ring wall and the hemisphere', () => {
  test('the schema and the engine list the same shapes', () => {
    same([...A.AREA_SHAPE_IDS].sort(), [...SCHEMA.SPELL_AREA_SHAPES].sort());
  });
  test('a ring catches its band, not its middle, and stops at its height', () => {
    const dims = { radius: 10, width: 1, height: 20 };
    const has = (x, y, elev = 0) => A.areaContains('ring', dims, { x: 0, y: 0 }, { x, y }, 0, 0, { elevationFt: elev });
    assert.equal(has(ft(10), 0), true, 'on the ring');
    assert.equal(has(0, ft(9.5)), true, 'within its 1 ft thickness');
    assert.equal(has(0, 0), false, 'the middle is clear');
    assert.equal(has(ft(5), 0), false);
    assert.equal(has(ft(12), 0), false, 'outside it');
    assert.equal(has(ft(10), 0, 25), false, 'above its 20 ft height');
  });
  test('its outline, as a lingering zone, has a hole the hit test respects', () => {
    const g = A.areaGeometry('ring', { radius: 10, width: 2, height: null }, 0, 0);
    assert.equal(g.kind, 'polygon');
    assert.equal(g.ring, true);
    assert.equal(pointInPoly(0, 0, g.points), false, 'the middle');
    assert.equal(pointInPoly(ft(9), 0, g.points), true, 'the band');
    assert.equal(pointInPoly(0, ft(-9), g.points), true, 'the band, the other side');
    assert.equal(pointInPoly(ft(11), 0, g.points), false, 'outside');
  });
  test('a hemisphere stands on the ground, as high as its radius', () => {
    const has = (x, elev) => A.areaContains('hemisphere', { radius: 10 }, { x: 0, y: 0 }, { x, y: 0 }, 0, 0, { elevationFt: elev });
    assert.equal(has(ft(5), 0), true);
    assert.equal(has(ft(5), 10), true);
    assert.equal(has(ft(5), 15), false, 'above the dome');
    assert.equal(has(ft(15), 0), false);
  });
  test('each has its dimensions to edit at cast', () => {
    same(J(A.areaDimsOf({ shape: 'ring', size: 10, width: 1, height: 20 })), { radius: 10, width: 1, height: 20 });
    same(J(A.sanitizeAreaDims('ring', { radius: 15, width: 2, height: '' }, A.areaDimsOf({ shape: 'ring', size: 10 }))), { radius: 15, width: 2, height: null });
    same(J(A.areaDimsOf({ shape: 'hemisphere', size: 10 })), { radius: 10 });
  });
});

describe('Wall of Fire: a wall or a ring, chosen at cast', () => {
  const wof = () => S('Wall of Fire');
  test('the spell offers both forms, the wall first', () => {
    const forms = A.spellAreaForms(wof());
    same(forms.map(f => f.shape), ['line', 'ring']);
    same(J(A.areaDimsOf(forms[1])), { radius: 10, width: 1, height: 20 });
    assert.equal(forms[1].linger, true, 'the ring lingers as the wall does');
    assert.equal('alternatives' in forms[1], false);
  });
  test('the ring\'s lingering zone is a ring', () => {
    const sp = A.spellWithAreaForm(wof(), 1);
    const hz = A.spellLingerHazard(sp, { id: 'pc', name: 'Wren' }, { x: 0, y: 0 }, 'm', 15, 0);
    assert.equal(pointInPoly(0, 0, hz.points), false);
    assert.equal(pointInPoly(ft(9.6), 0, hz.points), true);
  });
  test('the host refuses a form the spell does not have', () => {
    assert.equal(A.areaCastProblem(world(), { casterId: 'pc', spell: wof(), areaForm: 1 }), null);
    assert.match(A.areaCastProblem(world(), { casterId: 'pc', spell: wof(), areaForm: 2 }), /no such form/);
    assert.match(A.areaCastProblem(world(), { casterId: 'pc', spell: S('Fireball'), areaForm: 1 }), /no such form/);
  });
  test('the placement panel offers the forms, and picking one asks for it', () => {
    const st = world();
    const p = A.workflowAreaPlacement(st, 'pc', { flow: 'area', props: { spell: wof() }, areaForm: 1 });
    assert.equal(p.shape, 'ring');
    assert.equal(p.areaForm, 1);
    let got = null;
    const t = H.renderTree(H.get('AreaFlow'), { state: st, placement: p,
      areaOptions: { forms: A.spellAreaForms(wof()), onForm: (f) => { got = f; }, spareLimit: 0, count: 1 } });
    const radios = t.root.findAll(n => n.type === 'button' && n.props.role === 'radio');
    assert.equal(radios.length, 2);
    assert.equal(radios[1].props['aria-checked'], true);
    H.act(() => radios[0].props.onClick());
    assert.equal(got, 0);
    t.unmount();
  });
});

describe('Spirit Guardians: spares whom the caster chooses, and moves with the caster', () => {
  const st = () => world({ a: { x: ft(10), y: 0 }, b: { x: 0, y: ft(10) }, g: { x: ft(100), y: 0 } });
  test('the built-in says so as data', () => {
    const sg = S('Spirit Guardians');
    same(J(sg.area.exempt), { choose: 'any' });
    assert.equal(A.spellAreaExemptLimit(sg), Infinity);
    assert.equal(A.areaFollowsOrigin(sg.area), true);
    assert.equal('casterChoosesExempt' in sg, false, 'no longer a GM note');
  });
  test('the resolver spares the chosen creature and never the caster in its own aura', () => {
    const s = st();
    const sg = s.entities.pc.spellbook[0];
    const r = A.resolveSpell(s, { casterId: 'pc', spell: sg, area: { center: { x: 0, y: 0 }, angle: 0, mapId: 'm', exemptIds: ['b'] } });
    same(r.proposals.map(p => p.entityId), ['a']);
    same(r.shielded.map(x => [x.name, x.reason]), [['b', 'spared']]);
  });
  test('its zone spares them too, at every trigger', () => {
    const s = st();
    const hz = A.spellLingerHazard(s.entities.pc.spellbook[0], s.entities.pc, { x: 0, y: 0 }, 'm', 15, 0, { exemptIds: ['b'] });
    same(J(hz.exemptIds).sort(), ['b', 'pc']);
    const s2 = { ...s, hazards: { m: [hz] } };
    assert.equal(A.damagingHazardsAt(s2, 'm', 0, 0, 'pc').length, 0, 'the caster');
    assert.equal(A.damagingHazardsAt(s2, 'm', 0, ft(10), 'b').length, 0, 'the spared');
    assert.equal(A.damagingHazardsAt(s2, 'm', ft(10), 0, 'a').length, 1, 'anyone else');
  });
  test('the zone goes where the caster goes, whichever way the token moves', () => {
    const s = st();
    const hz = A.spellLingerHazard(s.entities.pc.spellbook[0], s.entities.pc, { x: 0, y: 0 }, 'm', 15, 0);
    let s2 = { ...s, hazards: { m: [hz] } };
    s2 = reducer(s2, { type: 'TOKEN_MOVE', id: 't1', x: ft(50), y: 0 });
    assert.equal(pointInPoly(ft(50), 0, zone(s2).points), true);
    assert.equal(pointInPoly(0, 0, zone(s2).points), false, 'it left the old spot');
    same(J(zone(s2).center), { x: ft(50), y: 0 });
    s2 = reducer(s2, { type: 'TOKEN_MOVE_MANY', moves: [{ id: 't1', x: ft(50), y: ft(30) }] });
    same(J(zone(s2).center), { x: ft(50), y: ft(30) });
    const before = zone(s2);
    s2 = reducer(s2, { type: 'TOKEN_MOVE', id: 't_a', x: ft(200), y: 0 });
    assert.equal(zone(s2), before, 'another creature\'s move leaves it be');
  });
  test('the host refuses sparing for a spell that cannot, past its limit, or an unseen creature', () => {
    const s = st();
    assert.match(A.areaCastProblem(s, { casterId: 'pc', spell: S('Fireball'), exemptIds: ['a'] }), /cannot spare/);
    assert.equal(A.areaCastProblem(s, { casterId: 'pc', spell: s.entities.pc.spellbook[0], exemptIds: ['a', 'b'], actorPeerId: 'p1' }), null);
    const hid = { ...s, tokens: { ...s.tokens, t_b: { ...s.tokens.t_b, visible: false } } };
    assert.match(A.areaCastProblem(hid, { casterId: 'pc', spell: s.entities.pc.spellbook[0], exemptIds: ['b'], actorPeerId: 'p1' }), /only creatures you can see/);
    assert.equal(A.areaCastProblem(hid, { casterId: 'pc', spell: s.entities.pc.spellbook[0], exemptIds: ['b'], isDM: true }), null, 'the GM sees all');
    const one = { ...S('Fireball'), area: { ...S('Fireball').area, exempt: { choose: 1 } } };
    assert.match(A.areaCastProblem(s, { casterId: 'pc', spell: one, exemptIds: ['a', 'b'] }), /at most 1/);
    assert.match(A.areaCastProblem(s, { casterId: 'pc', spell: one, exemptIds: ['nobody'] }), /not here/);
  });
  test('a player\'s area cast carries the choice to the cast and the resolver; the host cleans it', () => {
    const s = st();
    const p = A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'pc', area: s.entities.pc.spellbook[0].area, rangeFt: 15, sourceName: 'Spirit Guardians' }), { x: 0, y: 0 });
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'area', spellId: 'Spirit Guardians', castLevel: 3, mode: 'normal',
        placement: { ...p, exemptIds: ['b', 'b'] }, clientAffected: ['t_a'] } }), { isDM: false });
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    const pend = r.apply.find(a => a.type === 'AREA_RESOLVE_SET');
    same(J(cast.request.exemptIds), ['b']);
    same(J(pend.pending.exemptIds), ['b']);
    same(J(A.areaResolvePresetFrom(pend.pending).exemptIds), ['b']);
    // and Fireball, which cannot spare, carries nothing
    const pc2 = PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }], spellbook: [S('Fireball')] });
    const s2 = world({ a: { x: ft(40), y: 0 } }, pc2);
    const p2 = A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'pc', area: S('Fireball').area, rangeFt: 150, sourceName: 'Fireball' }), { x: ft(40), y: 0 });
    const r2 = A.adjudicateIntent(s2, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'area', spellId: 'Fireball', castLevel: 3, mode: 'normal', placement: { ...p2, exemptIds: ['a'] }, clientAffected: ['t_a'] } }), { isDM: false });
    const c2 = r2.apply.find(a => a.type === 'SPELL_CAST');
    assert.equal('exemptIds' in c2.request, false);
  });
  test('prepareSpellCast refuses a request that spares what it may not', () => {
    const pc2 = PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }], spellbook: [S('Fireball')] });
    const s = world({ a: { x: ft(40), y: 0 } }, pc2);
    const res = A.prepareSpellCast(s, { casterId: 'pc', spellId: 'Fireball', isDM: true, exemptIds: ['a'] });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'area-choice');
  });
  test('the placement panel lets the caster spare a creature it caught', () => {
    const s = st();
    const sg = s.entities.pc.spellbook[0];
    const p = A.workflowAreaPlacement(s, 'pc', { flow: 'area', props: { spell: sg }, pointer: { x: 0, y: 0 }, exemptIds: ['b'] });
    const pv = A.areaPreview(s, p);
    same(pv.affected.map(t => t.entityId), ['a']);
    same(pv.spared.map(t => t.entityId), ['b']);
    let got = null;
    const t = H.renderTree(H.get('AreaFlow'), { state: s, placement: p,
      areaOptions: { forms: [sg.area], spareLimit: Infinity, onSpare: (id) => { got = id; }, count: 1 } });
    const btns = t.root.findAll(n => n.type === 'button' && n.props['aria-pressed'] !== undefined);
    same(btns.map(b => [String(b.props.children), b.props['aria-pressed']]), [['a', false], ['b', true]]);
    H.act(() => btns[0].props.onClick());
    assert.equal(got, 'a');
    t.unmount();
  });
  test('a player is not told of a creature it was not sent', () => {
    assert.equal(A.hazardAreaForPlayer({ id: 'h', follows: { entityId: 'x', at: { x: 0, y: 0 } }, exemptIds: ['x', 'y'], movedThisTurn: { key: '1:0', ft: 5 } }, new Set(['y'])).follows, undefined);
    same(J(A.hazardAreaForPlayer({ id: 'h', exemptIds: ['x', 'y'] }, new Set(['y'])).exemptIds), ['y']);
    assert.equal('movedThisTurn' in A.hazardAreaForPlayer({ id: 'h', movedThisTurn: { key: '1:0', ft: 5 } }, new Set()), false);
  });
});

describe('Cloudkill drifts away from its caster', () => {
  const ck = () => S('Cloudkill');
  const st = () => {
    const s = world({ g: { x: ft(100), y: 0 } }, PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }], spellbook: [ck()] }));
    const hz = A.spellLingerHazard(ck(), s.entities.pc, { x: ft(60), y: 0 }, 'm', 15, 0);
    return { ...s, hazards: { m: [hz] } };
  };
  test('10 ft directly away at the start of the caster\'s turn', () => {
    const s = A.driftAreas(st(), 'pc');
    same(J(zone(s).center), { x: ft(70), y: 0 });
    assert.match(s.chat.at(-1).text, /drifts 10 ft away from Wren/);
    same(J(zone(A.driftAreas(st(), 'g')).center), { x: ft(60), y: 0 });
  });
  test('the turn order runs it', () => {
    let s = { ...st(), initiative: { active: true, round: 1, turn: 1, entries: [{ entityId: 'pc', roll: 15 }, { entityId: 'g', roll: 5 }] } };
    s = reducer(s, { type: 'INIT_ADVANCE' });
    assert.equal(s.initiative.turn, 0);
    same(J(zone(s).center), { x: ft(70), y: 0 });
  });
  test('a caster at the centre gives no direction: the GM places it', () => {
    let s = st();
    s = { ...s, tokens: { ...s.tokens, t1: { ...s.tokens.t1, x: ft(60) } } };
    const d = A.driftAreas(s, 'pc');
    same(J(zone(d).center), { x: ft(60), y: 0 });
    assert.match(d.chat.at(-1).text, /GM chooses the direction/);
  });
});

describe('Moonbeam: its caster moves the beam with an action', () => {
  const mb = () => S('Moonbeam');
  const st = () => {
    const s = world({ g: { x: ft(100), y: 0 } }, PC({ class: 'Druid', classes: [{ class: 'Druid', level: 9 }], spellbook: [mb()] }));
    const hz = A.spellLingerHazard(mb(), s.entities.pc, { x: ft(30), y: 0 }, 'm', 15, 0);
    return { ...s, hazards: { m: [hz] } };
  };
  test('the beam\'s zone may be moved, up to 60 ft', () => {
    same(J(zone(st()).movable), { byAction: true, rangeFt: 60 });
  });
  test('the first step of a turn spends the action; steps add up against the range', () => {
    let s = st();
    const id = zone(s).id;
    s = reducer(s, { type: 'EFFECT_MOVE_AREA', hazardId: id, mapId: 'm', dx: ft(30), dy: 0, isDM: true });
    same(J(zone(s).center), { x: ft(60), y: 0 });
    assert.equal(s.entities.pc.economy.action, true, 'the action is spent');
    s = reducer(s, { type: 'EFFECT_MOVE_AREA', hazardId: id, mapId: 'm', dx: ft(30), dy: 0, isDM: true });
    same(J(zone(s).center), { x: ft(90), y: 0 }, 'a second step in the same turn is the same action');
    const s3 = reducer(s, { type: 'EFFECT_MOVE_AREA', hazardId: id, mapId: 'm', dx: ft(5), dy: 0, isDM: true });
    same(J(zone(s3).center), { x: ft(90), y: 0 }, 'past 60 ft in a turn');
    assert.match(s3.chat.at(-1).text, /moved 60 ft this turn/);
  });
  test('a zone that is not movable stays', () => {
    let s = st();
    s = { ...s, hazards: { m: [{ ...zone(s), movable: undefined }] } };
    const s2 = reducer(s, { type: 'EFFECT_MOVE_AREA', hazardId: zone(s).id, mapId: 'm', dx: ft(5), dy: 0, isDM: true });
    same(J(zone(s2).points), J(zone(s).points));
    assert.match(s2.chat.at(-1).text, /cannot be moved/);
  });
  test('the GM\'s hazard list has the arrows', () => {
    const s = st();
    const t = H.renderTree(H.get('HazardsPanel'), { state: s, dispatch: () => {}, onClose: () => {} });
    const arrows = t.root.findAll(n => n.type === 'button' && /Move Moonbeam 5 feet/.test(n.props['aria-label'] || ''));
    assert.equal(arrows.length, 4);
    t.unmount();
  });
});

describe('Several areas in one cast', () => {
  const twin = () => ({ ...S('Fog Cloud'), name: 'Twin Fog', id: 'Twin Fog', area: { ...S('Fog Cloud').area, count: 2 } });
  test('every area\'s creatures, each once', () => {
    const s = world({ a: { x: ft(40), y: 0 }, b: { x: ft(0), y: ft(80) }, c: { x: ft(300), y: 0 } },
      PC({ spellbook: [S('Fireball')] }));
    const fb = { ...S('Fireball'), area: { ...S('Fireball').area, count: 2 } };
    const r = A.resolveSpell(s, { casterId: 'pc', spell: fb, area: { center: { x: ft(40), y: 0 }, angle: 0, mapId: 'm',
      extra: [{ x: ft(0), y: ft(80) }, { x: ft(40), y: ft(5) }] } });
    same(r.proposals.map(p => p.entityId).sort(), ['a', 'b']);
  });
  test('the host allows as many as the spell places, each a legal place', () => {
    const s = world({}, PC({ spellbook: [twin()] }));
    assert.equal(A.areaCastProblem(s, { casterId: 'pc', spell: twin(), extraOrigins: [{ x: ft(20), y: 0 }] }), null);
    assert.match(A.areaCastProblem(s, { casterId: 'pc', spell: twin(), extraOrigins: [{ x: ft(20), y: 0 }, { x: ft(30), y: 0 }] }), /2 areas at most/);
    assert.match(A.areaCastProblem(s, { casterId: 'pc', spell: twin(), extraOrigins: [{ x: ft(500), y: 0 }] }), /range is 120 ft/);
  });
  test('a zone spell leaves a zone at each', () => {
    const s = world({}, PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }], spellbook: [twin()] }));
    const out = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Twin Fog', isDM: true,
      origin: { x: ft(20), y: 0 }, angle: 0, mapId: 'm', extraOrigins: [{ x: ft(60), y: 0 }] } });
    assert.equal(out.lastCastResult.ok, true, out.lastCastResult.explanation);
    const zones = out.hazards.m.filter(h => h.hazardKind === 'fog');
    assert.equal(zones.length, 2);
    assert.equal(pointInPoly(ft(60), 0, zones[1].points), true);
  });
  test('the placement panel keeps one and places the next', () => {
    const s = world({}, PC({ spellbook: [twin()] }));
    const p = A.workflowAreaPlacement(s, 'pc', { flow: 'area', props: { spell: twin() }, pointer: { x: ft(20), y: 0 }, extraOrigins: [{ x: ft(60), y: 0 }] });
    same(J(A.areaPreview(s, p).extraOrigins), [{ x: ft(60), y: 0, angle: 0 }]);
    let pinned = 0;
    const t = H.renderTree(H.get('AreaFlow'), { state: s, placement: { ...p, extraOrigins: [] },
      areaOptions: { forms: [twin().area], spareLimit: 0, count: 2, onPin: () => { pinned++; }, onUnpin: () => {} } });
    const keep = t.root.findAll(n => n.type === 'button' && /Keep this one/.test(String(n.props.children)));
    assert.equal(keep.length, 1);
    H.act(() => keep[0].props.onClick());
    assert.equal(pinned, 1);
    t.unmount();
  });
});

describe('Creature types: Hold Person and Blight', () => {
  const cast = (s, spellId, targetId) => A.prepareSpellCast(s, { casterId: 'pc', spellId, actorPeerId: 'p1', isDM: false, targetIds: [targetId], castAtLevel: 2 });
  const st = (o) => world({ g: { x: ft(20), y: 0, o } });
  test('Hold Person takes only a humanoid, and says so', () => {
    const beast = cast(st({ creatureType: 'Beast' }), 'Hold Person', 'g');
    assert.equal(beast.ok, false);
    assert.match(beast.explanation, /is not a humanoid/);
    assert.equal(cast(st({ creatureType: 'Humanoid (goblinoid)' }), 'Hold Person', 'g').ok, true);
    assert.equal(cast(st({}), 'Hold Person', 'g').ok, true, 'a creature of no known type: the GM decides');
  });
  test('a player character is a humanoid, whatever its race is called', () => {
    assert.equal(A.creatureTypeOf({ type: 'PC', race: 'Elf' }), 'humanoid');
    assert.equal(A.creatureTypeOf({ type: 'Monster', race: '' }), null);
    assert.equal(A.creatureTypeOf({ creatureType: 'Undead' }), 'undead');
  });
  test('the picker gives the same verdict', () => {
    const s = st({ creatureType: 'Beast' });
    const ctx = A.targetingContextForSpell(s, { casterId: 'pc', spell: s.entities.pc.spellbook[1], castLevel: 2 });
    const v = A.evaluateTarget(s, ctx, 't_g');
    assert.equal(v.valid, false);
    assert.equal(v.reason, 'wrong kind of creature');
  });
  test('Blight has no effect on undead or constructs', () => {
    const pc = PC({ class: 'Druid', classes: [{ class: 'Druid', level: 9 }], spellbook: [S('Blight')] });
    const mk = (o) => world({ g: { x: ft(20), y: 0, o } }, pc);
    const r = A.prepareSpellCast(mk({ creatureType: 'Undead' }), { casterId: 'pc', spellId: 'Blight', actorPeerId: 'p1', targetIds: ['g'] });
    assert.equal(r.ok, false);
    assert.match(r.explanation, /no effect on undead/);
    assert.match(A.prepareSpellCast(mk({ creatureType: 'Construct' }), { casterId: 'pc', spellId: 'Blight', actorPeerId: 'p1', targetIds: ['g'] }).explanation, /no effect on a construct/);
    assert.equal(A.prepareSpellCast(mk({ creatureType: 'Plant' }), { casterId: 'pc', spellId: 'Blight', actorPeerId: 'p1', targetIds: ['g'] }).ok, true);
  });
  test('an area spell leaves out a creature of a refused type', () => {
    const s = world({ a: { x: ft(40), y: 0, o: { creatureType: 'Undead' } }, b: { x: ft(45), y: 0 } }, PC({ spellbook: [S('Fireball')] }));
    const fb = { ...S('Fireball'), targetExcludeTypes: ['undead'] };
    const r = A.resolveSpell(s, { casterId: 'pc', spell: fb, area: { center: { x: ft(40), y: 0 }, angle: 0, mapId: 'm' } });
    same(r.proposals.map(p => p.entityId), ['b']);
    assert.match(r.shielded[0].reason, /no effect on undead/);
  });
  test('the GM\'s own pick on the map is the GM\'s ruling', () => {
    const r = A.prepareSpellCast(st({ creatureType: 'Beast' }), { casterId: 'pc', spellId: 'Hold Person', isDM: true, targetOverride: true, targetIds: ['g'], castAtLevel: 2 });
    assert.equal(r.ok, true);
  });
});

describe('The validator', () => {
  const bad = (area) => SCHEMA.spellStructureProblems({ name: 'X', level: 1, area });
  test('refuses malformed area options', () => {
    assert.match(bad({ shape: 'blob', size: 5 }).join(), /unknown shape/);
    assert.match(bad({ shape: 'sphere', size: 5, exempt: { choose: 0 } }).join(), /exempt/);
    assert.match(bad({ shape: 'sphere', size: 5, exempt: true }).join(), /exempt/);
    assert.match(bad({ shape: 'sphere', size: 5, drift: { ft: 0 } }).join(), /drift/);
    assert.match(bad({ shape: 'sphere', size: 5, drift: { ft: 10, away: 'north' } }).join(), /drift/);
    assert.match(bad({ shape: 'sphere', size: 5, count: 21 }).join(), /count/);
    assert.match(bad({ shape: 'sphere', size: 5, emanation: 'yes' }).join(), /emanation/);
    assert.match(bad({ shape: 'sphere', size: 5, alternatives: [{ size: 5 }] }).join(), /needs a shape/);
    assert.match(bad({ shape: 'sphere', size: 5, alternatives: [{ shape: 'ring', size: 5, alternatives: [] }] }).join(), /cannot have alternatives/);
    assert.match(SCHEMA.spellStructureProblems({ name: 'X', level: 1, targetExcludeTypes: [3] }).join(), /creature types/);
  });
  test('accepts every built-in', () => {
    for (const sp of A.STANDARD_SPELLS) same(SCHEMA.spellStructureProblems(sp), [], sp.name);
  });
  test('a malformed area option is refused from a player', () => {
    const s = world();
    const book = [...s.entities.pc.spellbook, { ...S('Fireball'), area: { shape: 'sphere', size: 20, count: 999 } }];
    const bad = A.spellbookProblems(book);
    assert.equal(bad.length, 1);
    assert.match(bad[0].problems.join(), /count/);
  });
});

describe('Spellbooks saved before v26.110', () => {
  const old = (name, patch) => ({ ...J(S(name)), ...patch });
  test('a GM note that is now a rule becomes the rule, on any spell', () => {
    const homebrew = { id: 'hb', name: 'Charm Folk', level: 1, targetType: 'creature', humanoidOnly: true,
      dmg: { on: false }, area: { shape: 'none', size: 0 } };
    const glow = { id: 'gl', name: 'Kind Glow', level: 2, targetType: 'area', casterChoosesExempt: true,
      area: { shape: 'sphere', size: 10 }, dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Radiant' }] } };
    const s = A.migrateState({ ...A.makeDefaultState(), entities: { pc: PC({ spellbook: [homebrew, glow] }) } });
    const [hb, gl] = s.entities.pc.spellbook;
    assert.equal(hb.targetRestriction, 'humanoid');
    assert.equal('humanoidOnly' in hb, false);
    same(J(gl.area.exempt), { choose: 'any' });
    assert.equal('casterChoosesExempt' in gl, false);
    assert.equal(SCHEMA.spellRecordConsistent(hb), true);
    assert.equal(SCHEMA.spellRecordConsistent(gl), true);
  });
  test('an old copy of Cloudkill, Wall of Fire or Blight gains its option; an edited one does not', () => {
    const ck = old('Cloudkill', {}); delete ck.area.drift;
    const ckEdited = old('Cloudkill', { id: 'ck2' }); delete ckEdited.area.drift; ckEdited.area.size = 30;
    const wof = old('Wall of Fire', {}); delete wof.area.alternatives;
    const bl = old('Blight', {}); delete bl.targetExcludeTypes; delete bl.plantRider;
    const s = A.migrateState({ ...A.makeDefaultState(), entities: { pc: PC({ spellbook: [ck, ckEdited, wof, bl].map(x => SCHEMA.spellRecordFromV2(SCHEMA.spellRuntimeOf(x))) }) } });
    const [a, b, c, d] = s.entities.pc.spellbook;
    same(J(a.area.drift), { ft: 10, away: 'caster' });
    assert.equal(b.area.drift, undefined, 'edited: left alone');
    assert.equal(c.area.alternatives[0].shape, 'ring');
    same(J(d.targetExcludeTypes), ['undead', 'construct']);
    assert.equal(d.plantRider, true, 'and its plant clause as a GM step');
    const again = A.migrateState(J(s));
    same(J(again.entities.pc.spellbook), J(s.entities.pc.spellbook), 'loading again changes nothing');
  });
});
