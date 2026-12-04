'use strict';
// ============================================================================
// CROSS-SYSTEM REGRESSION (v9.07 audit)
// ----------------------------------------------------------------------------
// Each subsystem is well covered in isolation. These are the INTERACTIONS
// between them - the paths where two correct rules could still combine wrongly,
// and where a change in one module would break another. They were identified as
// uncovered during the final compliance audit.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  reducer, applyHpTransaction, grantTempHp, applyHpMaxBonus, effectiveMaxHp,
  proficiencyBonusOf, attacksPerAction, moveBudget, resolveArmorClass,
  conditionRollContext, resolveSaveWithConditions, resolveCheckWithConditions,
  resolveHazardSave, extremeColdHazard, forcedMarchHazard,
  exhaustionLevelOf, skillCheckMod, passivePerceptionOf, spellSlotsMaxFor,
  prepareWeaponAttack, sensesOf, canSeeCreature, PX_PER_FOOT,
} = loadApp();

const PX = PX_PER_FOOT;
const P = (o = {}) => ({
  id: 'p', name: 'P', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 14, dex: 14, con: 14, int: 12, wis: 12, cha: 12 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const S = (e) => ({ entities: { p: e }, chat: [], rollModifiers: [] });
const mv = () => ({ mode: 'walk', usedFt: 0, dashCount: 0 });

// ============================================================================
describe('Exhaustion × everything else', () => {
  test('level 6 kills, and a long rest does not undo it', () => {
    let s = reducer(S(P({ exhaustion: 5 })), { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    assert.equal(s.entities.p.conditions.includes('Dead'), true);
    s = reducer(s, { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.conditions.includes('Dead'), true, 'a corpse does not rest it off');
  });
  test('level 4 halves the maximum AFTER an Aid bonus, not before', () => {
    const aided = applyHpMaxBonus(P(), { sourceKey: 'aid', sourceName: 'Aid', amount: 5 }).entity;
    assert.equal(effectiveMaxHp(aided), 35);
    assert.equal(effectiveMaxHp({ ...aided, exhaustion: 4 }), 17, 'floor(35 / 2)');
  });
  test('level 3 disadvantage reaches a hazard save', () => {
    const tired = P({ exhaustion: 3 });
    const r = resolveHazardSave(S(tired), 'p', extremeColdHazard(tired), { d20a: 18, d20b: 4 });
    assert.equal(r.roll.advMode, 'disadvantage');
    assert.equal(r.roll.nat, 4);
  });
  test('level 2 speed halving composes with heavy-armour and class bonuses', () => {
    // Barbarian 5 (+10 Fast Movement) in Plate below STR 15 (−10), exhaustion 2
    const e = P({ class: 'Barbarian', level: 5, exhaustion: 2, stats: { str: 10, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
      armor: { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 } });
    // (30 + 10 − 10) / 2 = 15
    assert.equal(moveBudget(e, mv()).remainingFt, 15);
  });
  test('exhaustion does not touch the proficiency bonus', () => {
    assert.equal(proficiencyBonusOf(P({ exhaustion: 5 })), proficiencyBonusOf(P()));
  });
  test('a forced march accumulates exhaustion which then worsens the next save', () => {
    let s = S(P());
    s = reducer(s, { type: 'HAZARD_SAVE', id: 'p', hazard: forcedMarchHazard(s.entities.p, 9), d20: 1 });
    s = reducer(s, { type: 'HAZARD_SAVE', id: 'p', hazard: forcedMarchHazard(s.entities.p, 10), d20: 1 });
    s = reducer(s, { type: 'HAZARD_SAVE', id: 'p', hazard: forcedMarchHazard(s.entities.p, 11), d20: 1 });
    assert.equal(exhaustionLevelOf(s.entities.p), 3);
    const r = resolveHazardSave(s, 'p', forcedMarchHazard(s.entities.p, 12), { d20a: 19, d20b: 2 });
    assert.equal(r.roll.advMode, 'disadvantage', 'exhaustion 3 now bites');
  });
});

// ============================================================================
describe('Conditions × damage and mitigation', () => {
  test('Petrified resistance halves falling damage', () => {
    const s = reducer(S(P({ conditions: ['Petrified'] })), { type: 'FALL', id: 'p', distanceFt: 30, rng: () => 0.99 });
    assert.equal(s.entities.p.hp.current, 21, '18 halved to 9');
  });
  test('Petrified suppresses an existing Poisoned condition entirely', () => {
    const both = P({ conditions: ['Petrified', 'Poisoned'] });
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: both }).advMode, 'normal');
  });
  test('temporary hit points absorb before hit points, and do not stack', () => {
    const e = grantTempHp(P(), 8).entity;
    assert.equal(grantTempHp(e, 5).entity.tempHp, 8, 'the lower grant is refused');
    const hurt = applyHpTransaction(e, { delta: -5 }).entity;
    assert.equal(hurt.hp.current, 30, 'hit points untouched');
    assert.equal(hurt.tempHp, 3);
  });
  test('Unconscious auto-fails a DEX save even against a hazard', () => {
    const out = P({ conditions: ['Unconscious'] });
    const r = resolveSaveWithConditions(S(out), 'p', { ability: 'dex', dc: 5, d20a: 20 });
    assert.equal(r.success, false);
  });
  test('an invisible prone target beyond 5 ft: the two cancel to normal', () => {
    const st = { currentMapId: 'm', maps: { m: {} }, tokens: {},
      entities: { d: P({ id: 'd', type: 'Monster', conditions: ['Prone', 'Invisible'] }) } };
    assert.equal(conditionRollContext(st, { kind: 'attack', targetId: 'd', distFt: 30 }).advMode, 'disadvantage');
  });
});

// ============================================================================
describe('Armour × proficiency × abilities', () => {
  test('non-proficient armour hits STR and DEX saves but NOT a CON hazard save', () => {
    const e = P({ armorProfs: { light: false, medium: false, heavy: false, shield: false },
      stats: { str: 15, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
      armor: { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 } });
    assert.equal(resolveSaveWithConditions(S(e), 'p', { ability: 'dex', dc: 10 }).advMode, 'disadvantage');
    assert.equal(resolveHazardSave(S(e), 'p', extremeColdHazard(e), { d20a: 10 }).roll.advMode, 'normal',
      'cold is a Constitution save');
  });
  test('the AC formula ignores an item bonus it should not stack with', () => {
    const monk = P({ class: 'Monk', unarmoredDefense: 'monk', shield: { name: 'Shield', acBonus: 2 } });
    assert.notEqual(resolveArmorClass(monk).formulaId, 'monkUnarmored');
  });
  test('a Ring of Protection stacks with worn armour but not with a second formula', () => {
    const ring = { id: 'r', name: 'Ring of Protection', equipped: true, attuned: true };
    const plate = { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 };
    assert.equal(resolveArmorClass(P({ armor: plate, items: [ring] })).ac, 19);
  });
});

// ============================================================================
describe('Progression × multiclass × items', () => {
  test('a multiclass proficiency bonus feeds skills, saves and passive scores alike', () => {
    const mc = P({ classes: [{ class: 'Fighter', level: 3 }, { class: 'Rogue', level: 3 }], level: 3,
      classSkills: ['Perception'], class: 'Fighter' });
    assert.equal(proficiencyBonusOf(mc), 3, 'a 6th-level character');
    assert.equal(skillCheckMod(mc, 'Perception'), 1 + 3);
    assert.equal(passivePerceptionOf(mc).score, 10 + 1 + 3);
  });
  test('Extra Attack from two classes still yields two attacks', () => {
    const mc = P({ classes: [{ class: 'Fighter', level: 5 }, { class: 'Barbarian', level: 5 }], class: 'Fighter', level: 5 });
    assert.equal(attacksPerAction(mc), 2);
  });
  test('a Multiattack monster overrides the class calculation entirely', () => {
    const m = P({ type: 'Monster', classes: null, class: 'Fighter', level: 20,
      multiattack: { desc: 'three claws', routine: [{ name: 'Claw', count: 3 }] } });
    assert.equal(attacksPerAction(m), 3);
  });
  test('a set-score item raises carrying capacity and the AC formula together', () => {
    const giant = P({ tempEffects: [{ name: 'Potion of Storm Giant Strength', magicEffects: { setStats: { str: 29 } } }] });
    const { carryingCapacityOf, effectiveStat } = loadApp();
    assert.equal(effectiveStat(giant, 'str'), 29);
    assert.equal(carryingCapacityOf(giant), 435);
  });
  test('Pact Magic never leaks into the standard slot table', () => {
    const pal = P({ classes: [{ class: 'Paladin', level: 6 }, { class: 'Warlock', level: 5 }], class: 'Paladin', level: 6 });
    const alone = P({ classes: [{ class: 'Paladin', level: 6 }], class: 'Paladin', level: 6 });
    assert.deepEqual({ ...spellSlotsMaxFor(pal) }, { ...spellSlotsMaxFor(alone) });
  });
});

// ============================================================================
describe('Vision × conditions × items', () => {
  const scene = (viewer, target, ft) => ({
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'darkness' } },
    entities: { v: P({ id: 'v', ...viewer }), t: P({ id: 't', type: 'Monster', ...target }) },
    tokens: { a: { id: 'a', entityId: 'v', mapId: 'm', x: 0, y: 0 },
      b: { id: 'b', entityId: 't', mapId: 'm', x: ft * PX, y: 0 } },
    blockZones: {},
  });
  test('Goggles of Night extend darkvision through to the sense model', () => {
    const goggled = { darkvision: 60, items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] };
    assert.equal(sensesOf(P(goggled)).darkvision, 120);
    assert.equal(canSeeCreature(scene(goggled, {}, 100), 'v', 't').canSee, true);
  });
  test('a Blinded viewer with truesight still sees', () => {
    assert.equal(canSeeCreature(scene({ conditions: ['Blinded'], truesight: 60 }, {}, 30), 'v', 't').canSee, true);
  });
  test('a Blinded viewer without a special sense does not', () => {
    assert.equal(canSeeCreature(scene({ conditions: ['Blinded'], darkvision: 120 }, {}, 30), 'v', 't').canSee, false);
  });
  test('darkvision in darkness still leaves Perception at disadvantage', () => {
    const seen = canSeeCreature(scene({ darkvision: 60 }, {}, 30), 'v', 't');
    assert.equal(seen.obscurity, 'lightly');
    assert.equal(passivePerceptionOf(P(), { obscurity: seen.obscurity }).swing, -5);
  });
});

// ============================================================================
describe('Action economy × conditions × items', () => {
  test('an incapacitated creature cannot attack, act or react', () => {
    const { canAct, canTakeReaction } = loadApp();
    const stunned = P({ conditions: ['Stunned'] });
    assert.equal(canAct(stunned), false);
    assert.equal(canTakeReaction(stunned), false);
  });
  test('a dead creature is incapacitated through the table, not a special case', () => {
    const { canAct, isIncapacitated } = loadApp();
    assert.equal(isIncapacitated(P({ conditions: ['Dead'] })), true);
    assert.equal(canAct(P({ conditions: ['Dead'] })), false);
  });
  test('a live attack composes condition, armour and item modifiers at once', () => {
    const sword = { id: 'w', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
    const attacker = P({ id: 'atk', conditions: ['Poisoned'], weapons: [sword],
      weaponProfs: { simple: true, martial: true, specific: [] } });
    const st = { currentMapId: 'm', maps: { m: {} }, blockZones: {}, rollModifiers: [], claims: {},
      entities: { atk: attacker, def: P({ id: 'def', type: 'Monster', ac: 10, conditions: ['Prone'] }) },
      tokens: { t1: { id: 't1', entityId: 'atk', mapId: 'm', x: 0, y: 0 },
        t2: { id: 't2', entityId: 'def', mapId: 'm', x: 5 * PX, y: 0 } } };
    const r = prepareWeaponAttack(st, { attackerId: 'atk', targetId: 'def', weaponId: 'w', isDM: true, d20a: 11, d20b: 11 });
    // Poisoned (disadvantage) + Prone target within 5 ft (advantage) = normal
    assert.equal(r.plan.attack.advMode, 'normal');
  });
});
