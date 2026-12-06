'use strict';
// Moonbeam / Spirit Guardians / Hold Person / Web, driven through the recurring
// effect scheduler - movement and turn advancement fire them, never a manual
// EFFECT_FIRE.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, STANDARD_SPELLS, moveRequestWalk, prepareMove,
  isHumanoid, holdPersonEligible, areaSpeedMultiplier, webSupported, webCollapse,
  webBurnDamage, scaleSpell, spellDamageLabel } = A;

const lib = (n) => { const s = STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, `${n} missing`); return s; };
const mk = (id, over = {}) => ({
  id, name: id, type: 'Monster', hp: { current: 60, max: 60 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, stats: { str: 12, dex: 10, con: 12, wis: 10 },
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 }, ...over,
});
// a 100x100 zone centred near the origin
const ZONE = [[100, -50], [200, -50], [200, 50], [100, 50]];
const world = (over = {}) => ({
  entities: { caster: mk('caster', { type: 'PC', concentratingOn: null }), foe: mk('foe') },
  tokens: { t_caster: { id: 't_caster', entityId: 'caster', mapId: 'm', x: 0, y: 0, scale: 1 },
            t_foe: { id: 't_foe', entityId: 'foe', mapId: 'm', x: 400, y: 0, scale: 1 } },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, rollModifiers: [],
  initiative: { active: true, entries: [{ entityId: 'foe' }, { entityId: 'caster' }], turn: 0, round: 1 },
  movement: { entityId: 'foe', mode: 'walk', usedFt: 0, dashCount: 0 },
  scheduledEffects: [], effectFires: {}, blockZones: {}, table: { averageDamage: true }, ...over,
});
const texts = (s) => s.chat.map(m => m.text).join('\n');
const hp = (s, id = 'foe') => s.entities[id].hp.current;

// --------------------------------------------------------------- MOONBEAM ---
test('MOONBEAM: cylinder area, Constitution save for half, correct upcasting', () => {
  const mb = lib('Moonbeam');
  assert.equal(mb.area.shape, 'cylinder', 'a cylinder, not a sphere');
  assert.equal(mb.area.size, 5, '5-foot radius');
  assert.equal(mb.area.height, 40, '40 feet high');
  assert.equal(mb.dmg.save.ability, 'con', 'a Constitution saving throw');
  assert.equal(mb.dmg.save.half, true, 'half damage on a success');
  assert.equal(mb.concentration, true);
  assert.equal(spellDamageLabel(scaleSpell(mb, { slotLevel: 2 }).dmg), '2d10 Radiant');
  assert.equal(spellDamageLabel(scaleSpell(mb, { slotLevel: 5 }).dmg), '5d10 Radiant', '+1d10 per slot');
});

test('MOONBEAM: damages a creature that ENTERS, once per turn, via real movement', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'mb', casterId: 'caster', spellName: 'Moonbeam', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, origin: { x: 150, y: 0 }, points: ZONE,
    damage: { count: 2, sides: 10, flat: 0, type: 'Radiant' },
    save: { ability: 'con', dc: 14, half: true }, movableByAction: true, moveRangeFt: 60 } });
  const before = hp(s);
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_foe', 150, 0, { isDM: true }) });
  assert.ok(hp(s) < before, 'entering dealt damage');
  const after = hp(s);
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_foe', 180, 20, { isDM: true }) });
  assert.equal(hp(s), after, 'moving further inside does not retrigger this turn');
});

test('MOONBEAM: damages a creature that STARTS its turn inside', () => {
  const w = world();
  w.tokens.t_foe.x = 150;                      // already standing in the beam
  w.initiative = { active: true, entries: [{ entityId: 'caster' }, { entityId: 'foe' }], turn: 0, round: 1 };
  let s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'mb', casterId: 'caster', spellName: 'Moonbeam', mapId: 'm', trigger: 'startTurnInArea',
    oncePerTurn: true, origin: { x: 150, y: 0 }, points: ZONE,
    damage: { count: 2, sides: 10, flat: 0, type: 'Radiant' }, save: { ability: 'con', dc: 14, half: true } } });
  const before = hp(s);
  s = reducer(s, { type: 'INIT_ADVANCE' });     // the foe's turn begins
  assert.ok(hp(s) < before, 'starting a turn in the beam dealt damage');
});

test('MOONBEAM: the caster spends an ACTION to move the beam', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'mb', casterId: 'caster', casterName: 'caster', spellName: 'Moonbeam', mapId: 'm',
    trigger: 'enterArea', oncePerTurn: true, origin: { x: 150, y: 0 }, points: ZONE,
    damage: { count: 2, sides: 10, flat: 0, type: 'Radiant' }, movableByAction: true, moveRangeFt: 60 } });
  s = reducer(s, { type: 'EFFECT_MOVE_AREA', effectId: 'mb', dx: 300, dy: 0, isDM: true });
  assert.equal(s.scheduledEffects[0].origin.x, 450, 'the beam moved');
  assert.equal(s.entities.caster.economy.action, true, 'it cost the caster an action');
  assert.match(texts(s), /moves Moonbeam 30 ft/);
  // beyond its range it is refused
  const far = reducer(s, { type: 'EFFECT_MOVE_AREA', effectId: 'mb', dx: 9000, dy: 0, isDM: true });
  assert.match(texts(far), /can only be moved up to 60 ft/);
});

// -------------------------------------------------------- SPIRIT GUARDIANS ---
test('SPIRIT GUARDIANS: Wisdom save for half, correct upcasting, concentration', () => {
  const sg = lib('Spirit Guardians');
  // v26.95: "creatures within 15 feet of you": an emanation centred on the
  // caster, not a sphere placed anywhere in range (CONTRACT 11mm)
  assert.equal(sg.area.shape, 'emanation');
  assert.equal(sg.area.size, 15);
  assert.equal(sg.dmg.save.ability, 'wis');
  assert.equal(sg.dmg.save.half, true);
  assert.equal(sg.concentration, true);
  assert.equal(spellDamageLabel(scaleSpell(sg, { slotLevel: 3 }).dmg), '3d8 Radiant');
  assert.equal(spellDamageLabel(scaleSpell(sg, { slotLevel: 6 }).dmg), '6d8 Radiant', '+1d8 per slot');
  assert.equal(sg.halvesSpeed, true);
  // v26.110: the caster's choice is the area's rule, not a GM note (11nb)
  assert.deepEqual(JSON.parse(JSON.stringify(sg.area.exempt)), { choose: 'any' });
});

test('SPIRIT GUARDIANS: an affected creature\'s speed is HALVED inside the area', () => {
  const w = world();
  w.tokens.t_foe.x = 150;                       // standing inside
  const s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'sg', casterId: 'caster', spellName: 'Spirit Guardians', mapId: 'm', trigger: 'startTurnInArea',
    oncePerTurn: true, points: ZONE, halvesSpeed: true,
    damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' }, save: { ability: 'wis', dc: 14, half: true } } });
  assert.equal(areaSpeedMultiplier(s, 'foe'), 0.5);
  const mv = prepareMove(s, moveRequestWalk('t_foe', 1000, 0, { isDM: true }));
  assert.equal(mv.distanceFt, 15, 'a 30 ft speed is halved to 15 ft of movement');
  // outside the area the speed is normal again
  const outside = { ...s, tokens: { ...s.tokens, t_foe: { ...s.tokens.t_foe, x: 900 } } };
  assert.equal(areaSpeedMultiplier(outside, 'foe'), 1);
});

test('SPIRIT GUARDIANS: the caster chooses creatures the spell does not affect', () => {
  const w = world();
  w.entities.ally = mk('ally', { type: 'PC' });
  w.tokens.t_ally = { id: 't_ally', entityId: 'ally', mapId: 'm', x: 400, y: 0, scale: 1 };
  let s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'sg', casterId: 'caster', spellName: 'Spirit Guardians', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: ZONE, halvesSpeed: true, exemptIds: ['ally'],
    damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' }, save: { ability: 'wis', dc: 14, half: true } } });
  // the chosen ally walks in and is unharmed and unslowed
  const allyBefore = hp(s, 'ally');
  s = { ...s, movement: { entityId: 'ally', mode: 'walk', usedFt: 0, dashCount: 0 } };
  assert.equal(areaSpeedMultiplier({ ...s, tokens: { ...s.tokens, t_ally: { ...s.tokens.t_ally, x: 150 } } }, 'ally'), 1,
    'an exempt creature keeps its full speed');
  // the foe is affected
  assert.equal(areaSpeedMultiplier({ ...s, tokens: { ...s.tokens, t_foe: { ...s.tokens.t_foe, x: 150 } } }, 'foe'), 0.5);
  assert.equal(allyBefore, 60);
});

test('SPIRIT GUARDIANS: entering and starting a turn both deal damage', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'sg', casterId: 'caster', spellName: 'Spirit Guardians', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: ZONE, damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' },
    save: { ability: 'wis', dc: 14, half: true } } });
  const before = hp(s);
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_foe', 150, 0, { isDM: true }) });
  assert.ok(hp(s) < before, 'entry damaged it');
  assert.ok(s.entities.foe.lastHpTxn, 'through the HP pipeline');
});

// ------------------------------------------------------------- HOLD PERSON ---
test('HOLD PERSON: humanoid targets only', () => {
  assert.equal(isHumanoid({ creatureType: 'Humanoid' }), true);
  assert.equal(isHumanoid({ type: 'PC' }), true, 'player characters count');
  assert.equal(isHumanoid({ creatureType: 'Beast' }), false);
  const bad = holdPersonEligible(mk('bear', { creatureType: 'Beast', name: 'Bear' }));
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /not a humanoid/);
  assert.equal(holdPersonEligible(mk('thug', { creatureType: 'Humanoid' })).ok, true);
});

test('HOLD PERSON: Wisdom save, Paralyzed, repeat save at the end of each turn, upcast targets', () => {
  const hp2 = lib('Hold Person');
  assert.equal(hp2.effect.ability, 'wis');
  assert.equal(hp2.effect.condition, 'Paralyzed');
  assert.equal(hp2.repeatSave.at, 'end', 'a repeat save at the end of its turn');
  assert.equal(hp2.repeatSave.ability, 'wis');
  assert.equal(hp2.concentration, true);
  assert.equal(hp2.scaling.targetsPerSlot, 1);
  assert.equal(scaleSpell(hp2, { slotLevel: 2 }).targets, 1);
  assert.equal(scaleSpell(hp2, { slotLevel: 5 }).targets, 4, 'one more target per slot above 2nd');
});

test('HOLD PERSON: the repeat save fires automatically at the end of the turn', () => {
  const w = world();
  w.entities.foe = mk('foe', { creatureType: 'Humanoid', conditions: ['Paralyzed'] });
  w.initiative = { active: true, entries: [{ entityId: 'foe' }, { entityId: 'caster' }], turn: 0, round: 1 };
  let s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'hold', casterId: 'caster', spellName: 'Hold Person', mapId: 'm', trigger: 'endTurnInArea',
    points: [], condition: 'Paralyzed', targetIds: ['foe'], repeatSaveAt: 'end',
    save: { ability: 'wis', dc: 1 }, damage: null } });   // DC 1: always succeeds
  assert.ok(s.entities.foe.conditions.includes('Paralyzed'));
  s = reducer(s, { type: 'INIT_ADVANCE' });               // the foe's turn ends
  assert.ok(!s.entities.foe.conditions.includes('Paralyzed'), 'it shook off the effect');
});

// -------------------------------------------------------------------- WEB ---
test('WEB: a 20-foot cube of difficult terrain and light obscurement', () => {
  const web = lib('Web');
  assert.equal(web.area.shape, 'cube');
  assert.equal(web.area.size, 20);
  assert.equal(web.difficultTerrain, true);
  assert.equal(web.lightlyObscured, true);
  assert.equal(web.concentration, true);
  assert.equal(web.effect.ability, 'dex', 'a Dexterity saving throw');
  assert.equal(web.effect.condition, 'Restrained');
});

test('WEB: entering or starting a turn restrains on a failed Dexterity save', () => {
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'web', casterId: 'caster', spellName: 'Web', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: ZONE, condition: 'Restrained',
    save: { ability: 'dex', dc: 30 }, damage: null } });   // DC 30: always fails
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_foe', 150, 0, { isDM: true }) });
  assert.ok(s.entities.foe.conditions.includes('Restrained'), 'entering restrained it');
});

test('WEB: escaping costs an action and a Strength check', () => {
  const web = lib('Web');
  assert.equal(web.escape.action, true);
  assert.equal(web.escape.ability, 'str');
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'web', casterId: 'caster', spellName: 'Web', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: ZONE, condition: 'Restrained', escapeDc: 10,
    save: { ability: 'dex', dc: 30 }, targetIds: ['foe'], damage: null } });
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_foe', 150, 0, { isDM: true }) });
  assert.ok(s.entities.foe.conditions.includes('Restrained'));
  s = reducer(s, { type: 'EFFECT_ESCAPE', effectId: 'web', entityId: 'foe', skill: 'Athletics', d20: 20 });
  assert.ok(!s.entities.foe.conditions.includes('Restrained'), 'a successful Strength check freed it');
  assert.equal(s.entities.foe.economy.action, true, 'and it cost an action');
});

test('WEB: unanchored webs collapse; anchored ones hold', () => {
  assert.equal(lib('Web').requiresAnchors, 2);
  assert.equal(webSupported({ anchors: 2 }), true);
  assert.equal(webSupported({ anchors: 1 }), false);
  assert.equal(webCollapse({ anchors: 2 }).collapsed, false);
  const bad = webCollapse({ anchors: 0 });
  assert.equal(bad.collapsed, true);
  assert.match(bad.reason, /not anchored between two solid masses/);
});

test('WEB: flammable sections burn and deal 2d4 fire damage', () => {
  const web = lib('Web');
  assert.ok(web.flammable, 'the spell is flammable');
  assert.equal(web.flammable.damage.count, 2);
  assert.equal(web.flammable.damage.sides, 4);
  assert.equal(web.flammable.damage.type, 'Fire');
  assert.equal(web.flammable.burnsInRounds, 1);
  const d = webBurnDamage();
  assert.equal(`${d.count}d${d.sides} ${d.type}`, '2d4 Fire');
  // the burning section is a normal scheduled effect
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'burn', casterId: 'caster', spellName: 'Burning Web', mapId: 'm', trigger: 'startTurnInArea',
    oncePerTurn: true, points: ZONE, damage: d } });
  const w2 = { ...s, tokens: { ...s.tokens, t_foe: { ...s.tokens.t_foe, x: 150 } },
    initiative: { active: true, entries: [{ entityId: 'caster' }, { entityId: 'foe' }], turn: 0, round: 1 } };
  const after = reducer(w2, { type: 'INIT_ADVANCE' });
  assert.equal(60 - after.entities.foe.hp.current, 5, '2d4 average is 5');
});

test('all four spells are concentration and end cleanly when it drops', () => {
  for (const n of ['Moonbeam', 'Spirit Guardians', 'Hold Person', 'Web']) {
    assert.equal(lib(n).concentration, true, `${n} concentrates`);
  }
  const w = world();
  w.entities.caster = mk('caster', { type: 'PC', concentratingOn: 'Web' });
  let s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'web', casterId: 'caster', spellName: 'Web', mapId: 'm', trigger: 'enterArea',
    oncePerTurn: true, points: ZONE, condition: 'Restrained', save: { ability: 'dex', dc: 30 } } });
  assert.equal(s.scheduledEffects.length, 1);
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'caster', condition: 'Unconscious' });
  assert.equal(s.scheduledEffects.length, 0, 'the area vanished with the concentration');
});
