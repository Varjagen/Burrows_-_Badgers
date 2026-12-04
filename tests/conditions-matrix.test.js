'use strict';
// ============================================================================
// THE CONDITION MATRIX (2014)
// ----------------------------------------------------------------------------
// One `describe` per core condition, one assertion per mechanical clause of the
// rules text, asserted through the SHARED SERVICES (conditionProfile,
// conditionRollContext, conditionSpeedProfile, ...) rather than by reading the
// table back. A clause that no service exposes therefore fails here, which is
// the point: the matrix proves the mechanics are wired, not merely written down.
//
// Clause coverage is itself asserted at the bottom: every key present in
// CONDITION_RULES must be claimed by a test in this file, so adding a clause to
// the table without covering it breaks the build.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  CONDITION_RULES, CORE_CONDITIONS, CONDITIONS,
  conditionSet, conditionClosure, conditionProfile, conditionImmunitiesOf,
  conditionEconomyProfile, conditionVisibilityProfile, conditionCanSee,
  conditionSpeedProfile, conditionApproachRestriction, conditionTargetingRestriction,
  conditionDamageMods, conditionRollContext, conditionSocialAdvantage,
  conditionIsIncapacitating, conditionDeprivesMovement, conditionAutoEnds,
  applyConditionOnset, resolveSaveWithConditions,
  isIncapacitated, canAct, canMove, canTakeReaction, moveBudget,
  damageModsOf, autoMitigationForType, prepareWeaponAttack, prepareMove, reducer,
} = loadApp();

// --- fixtures ---------------------------------------------------------------
const ent = (over = {}) => ({
  id: 'a', name: 'Subject', type: 'PC', conditions: [],
  stats: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
  hp: { current: 20, max: 20 }, ac: 12, speeds: { walk: 30 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
const withCond = (...c) => ent({ conditions: c });
const mv = (over = {}) => ({ mode: 'walk', usedFt: 0, dashCount: 0, ...over });

// A two-token state so range-dependent and sight-dependent clauses are real.
const PX = 10; // PX_PER_FOOT
function arena(attackerOver = {}, targetOver = {}, distFt = 5) {
  const attacker = ent({
    id: 'atk', name: 'Attacker', type: 'PC',
    weapons: [
      { id: 'w1', name: 'Shortsword', category: 'simple', kind: 'melee', reach: 5, damage: { count: 1, sides: 6, type: 'Piercing' } },
      // a bow, so clauses that depend on attacking from beyond 5 ft can be
      // asserted through the real transaction instead of the pure service
      { id: 'w2', name: 'Longbow', category: 'martial', kind: 'ranged', range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } },
    ],
    weaponProfs: { simple: true, martial: true, specific: [] },
    economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
    ...attackerOver,
  });
  const target = ent({ id: 'def', name: 'Defender', type: 'Monster', ac: 10, ...targetOver });
  return {
    currentMapId: 'm1',
    entities: { atk: attacker, def: target },
    tokens: {
      t1: { id: 't1', entityId: 'atk', mapId: 'm1', x: 0, y: 0, visible: true },
      t2: { id: 't2', entityId: 'def', mapId: 'm1', x: distFt * PX, y: 0, visible: true },
    },
    maps: { m1: { id: 'm1', name: 'Arena' } },
    blockZones: {}, rollModifiers: [], claims: {},
  };
}
// advantage mode a live weapon attack actually resolves with
function attackAdv(state, over = {}) {
  const r = prepareWeaponAttack(state, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 11, d20b: 11, ...over });
  return r.ok ? r.plan.attack.advMode : { error: r.reason };
}

// clauses claimed by this file, checked for completeness at the end
const covered = {};
const claim = (condition, ...clauses) => {
  covered[condition] = new Set([...(covered[condition] || []), ...clauses]);
};

// ============================================================================
describe('Blinded', () => {
  claim('Blinded', 'senses', 'checks', 'attack');

  test('cannot see', () => {
    assert.equal(conditionVisibilityProfile(withCond('Blinded')).canSee, false);
    assert.equal(conditionCanSee(withCond('Blinded'), ent()), false);
  });
  test('automatically fails any ability check that requires sight', () => {
    const c = conditionRollContext({}, { kind: 'check', actor: withCond('Blinded'), requiresSight: true });
    assert.equal(c.autoFail, true);
    // a check that does not depend on sight is unaffected
    assert.equal(conditionRollContext({}, { kind: 'check', actor: withCond('Blinded'), requiresSight: false }).autoFail, false);
  });
  test('its own attack rolls have disadvantage', () => {
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: withCond('Blinded') }).advMode, 'disadvantage');
    assert.equal(attackAdv(arena({ conditions: ['Blinded'] })), 'disadvantage');
  });
  test('attack rolls against it have advantage', () => {
    assert.equal(conditionRollContext({}, { kind: 'attack', target: withCond('Blinded'), distFt: 5 }).advMode, 'advantage');
    assert.equal(attackAdv(arena({}, { conditions: ['Blinded'] })), 'advantage');
  });
});

// ============================================================================
describe('Charmed', () => {
  claim('Charmed', 'tracksSource', 'targeting', 'checks');

  const charmed = () => withCond('Charmed');
  const st = () => {
    const s = arena({}, { conditions: ['Charmed'], conditionSources: { Charmed: 'atk' } });
    return s;
  };
  test('cannot attack the charmer', () => {
    const s = arena({ conditions: ['Charmed'], conditionSources: { Charmed: 'def' } });
    const r = prepareWeaponAttack(s, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'condition-blocked');
    assert.match(r.explanation, /charmed/i);
  });
  test('cannot target the charmer with harmful abilities or magical effects', () => {
    const s = arena({ conditions: ['Charmed'], conditionSources: { Charmed: 'def' } });
    assert.equal(conditionTargetingRestriction(s, 'atk', 'def').blocked, true);
    // anyone else is a legal target
    assert.equal(conditionTargetingRestriction(s, 'atk', 'other').blocked, false);
  });
  test('may still attack creatures other than the charmer', () => {
    const s = arena({ conditions: ['Charmed'], conditionSources: { Charmed: 'someoneElse' } });
    assert.equal(prepareWeaponAttack(s, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true }).ok, true);
  });
  test('the charmer has advantage on social interaction checks with it', () => {
    const s = st();
    assert.equal(conditionSocialAdvantage(s, 'atk', 'def').advantage, true);
    // a third party gets nothing
    assert.equal(conditionSocialAdvantage(s, 'stranger', 'def').advantage, false);
  });
  test('being charmed imposes no attack or check penalty by itself', () => {
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: charmed() }).advMode, 'normal');
    assert.equal(conditionRollContext({}, { kind: 'check', actor: charmed() }).advMode, 'normal');
  });
});

// ============================================================================
describe('Deafened', () => {
  claim('Deafened', 'senses', 'checks');

  test('cannot hear', () => {
    assert.equal(conditionVisibilityProfile(withCond('Deafened')).canHear, false);
  });
  test('automatically fails any ability check that requires hearing', () => {
    assert.equal(conditionRollContext({}, { kind: 'check', actor: withCond('Deafened'), requiresHearing: true }).autoFail, true);
    assert.equal(conditionRollContext({}, { kind: 'check', actor: withCond('Deafened'), requiresSight: true }).autoFail, false);
  });
  test('sight is unaffected', () => {
    assert.equal(conditionVisibilityProfile(withCond('Deafened')).canSee, true);
  });
});

// ============================================================================
describe('Frightened', () => {
  claim('Frightened', 'tracksSource', 'attack', 'checks', 'movement');

  const feared = (over = {}) => arena({ conditions: ['Frightened'], conditionSources: { Frightened: 'def' }, ...over });

  test('disadvantage on attack rolls while the source is in line of sight', () => {
    assert.equal(attackAdv(feared()), 'disadvantage');
  });
  test('disadvantage on ability checks while the source is in line of sight', () => {
    const s = feared();
    assert.equal(conditionRollContext(s, { kind: 'check', actorId: 'atk' }).advMode, 'disadvantage');
  });
  test('no penalty when the source is NOT in line of sight', () => {
    const s = feared();
    assert.equal(conditionRollContext(s, { kind: 'attack', actorId: 'atk', sourceInSight: false }).advMode, 'normal');
    assert.equal(conditionRollContext(s, { kind: 'check', actorId: 'atk', sourceInSight: false }).advMode, 'normal');
  });
  test('a blinded frightened creature cannot see its source, so the penalty lifts', () => {
    const s = feared({ conditions: ['Frightened', 'Blinded'] });
    // Blinded still applies its own disadvantage, but Frightened's clause does not
    const c = conditionRollContext(s, { kind: 'check', actorId: 'atk' });
    assert.equal(c.reasons.some(r => /Frightened/.test(r)), false);
  });
  test('cannot willingly move closer to the source of its fear', () => {
    const s = feared();
    const closer = conditionApproachRestriction(s, 'atk', { x: 0, y: 0 }, { x: 20, y: 0 });
    assert.equal(closer.blocked, true);
    assert.match(closer.reason, /cannot willingly move closer/i);
  });
  test('may move away from, or laterally to, the source', () => {
    const s = feared();
    assert.equal(conditionApproachRestriction(s, 'atk', { x: 0, y: 0 }, { x: -20, y: 0 }).blocked, false);
    assert.equal(conditionApproachRestriction(s, 'atk', { x: 0, y: 0 }, { x: 0, y: 20 }).blocked, false);
  });
  test('the live movement transaction rejects an approach', () => {
    const s = { ...feared(), movement: { entityId: 'atk', mode: 'walk', usedFt: 0 } };
    const r = prepareMove(s, { tokenId: 't1', toX: 20, toY: 0, isDM: true });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'cannot-approach');
  });
  test('forced movement and teleportation are not willing movement', () => {
    const s = { ...feared(), movement: { entityId: 'atk', mode: 'walk', usedFt: 0 } };
    assert.equal(prepareMove(s, { tokenId: 't1', toX: 20, toY: 0, kind: 'forced' }).ok, true);
    assert.equal(prepareMove(s, { tokenId: 't1', toX: 20, toY: 0, kind: 'teleport' }).ok, true);
  });
});

// ============================================================================
describe('Grappled', () => {
  claim('Grappled', 'tracksSource', 'movement', 'endsWhen');

  test('speed becomes 0', () => {
    assert.equal(conditionSpeedProfile(withCond('Grappled')).speedOverride, 0);
    assert.equal(moveBudget(withCond('Grappled'), mv()).remainingFt, 0);
  });
  test('cannot benefit from any bonus to its speed', () => {
    assert.equal(conditionSpeedProfile(withCond('Grappled')).ignoreSpeedBonuses, true);
    // even a Dash leaves it at 0
    assert.equal(moveBudget(withCond('Grappled'), mv({ dashCount: 2 })).remainingFt, 0);
  });
  test('ends if the grappler becomes incapacitated', () => {
    const s = arena({}, { conditions: ['Grappled'], conditionSources: { Grappled: 'atk' } });
    s.entities.atk = { ...s.entities.atk, conditions: ['Stunned'] };
    const ends = conditionAutoEnds(s, 'def');
    assert.equal(ends.length, 1);
    assert.equal(ends[0].reason, 'grapplerIncapacitated');
  });
  test('ends if an effect removes it from the grappler’s reach', () => {
    const s = arena({}, { conditions: ['Grappled'], conditionSources: { Grappled: 'atk' } }, 50);
    const ends = conditionAutoEnds(s, 'def');
    assert.equal(ends.some(e => e.reason === 'removedFromReach'), true);
  });
  test('does not end while the grappler is able and within reach', () => {
    const s = arena({}, { conditions: ['Grappled'], conditionSources: { Grappled: 'atk' } }, 5);
    // NB: arrays returned from the vm sandbox are cross-realm, so deepEqual
    // against a host-realm literal fails on the constructor. Compare length.
    assert.equal(conditionAutoEnds(s, 'def').length, 0);
  });
  test('imposes no attack penalty by itself', () => {
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: withCond('Grappled') }).advMode, 'normal');
  });
});

// ============================================================================
describe('Incapacitated', () => {
  claim('Incapacitated', 'economy');

  test('cannot take actions', () => {
    assert.equal(conditionEconomyProfile(withCond('Incapacitated')).canTakeActions, false);
    assert.equal(canAct(withCond('Incapacitated')), false);
  });
  test('cannot take reactions', () => {
    assert.equal(conditionEconomyProfile(withCond('Incapacitated')).canTakeReactions, false);
    assert.equal(canTakeReaction(withCond('Incapacitated')), false);
  });
  test('cannot take bonus actions', () => {
    assert.equal(conditionEconomyProfile(withCond('Incapacitated')).canTakeBonusActions, false);
  });
  test('isIncapacitated is derived, not a hardcoded name list', () => {
    for (const c of ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious']) {
      assert.equal(isIncapacitated(withCond(c)), true, `${c} should be incapacitating`);
    }
    for (const c of ['Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Invisible', 'Poisoned', 'Prone', 'Restrained']) {
      assert.equal(isIncapacitated(withCond(c)), false, `${c} should NOT be incapacitating`);
    }
  });
  test('movement itself is not removed by Incapacitated alone', () => {
    // 2014: Incapacitated removes actions and reactions, not speed.
    assert.equal(conditionSpeedProfile(withCond('Incapacitated')).canMove, true);
  });
});

// ============================================================================
describe('Invisible', () => {
  claim('Invisible', 'visibility', 'attack');

  test('is impossible to see without special sense or magic', () => {
    assert.equal(conditionVisibilityProfile(withCond('Invisible')).unseen, true);
    assert.equal(conditionCanSee(ent(), withCond('Invisible')), false);
  });
  test('counts as heavily obscured for the purpose of hiding', () => {
    assert.equal(conditionVisibilityProfile(withCond('Invisible')).heavilyObscured, true);
  });
  test('its own attack rolls have advantage', () => {
    assert.equal(attackAdv(arena({ conditions: ['Invisible'] })), 'advantage');
  });
  test('attack rolls against it have disadvantage', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Invisible'] })), 'disadvantage');
  });
  test('an invisible attacker striking a blinded target: both advantages, still advantage', () => {
    assert.equal(attackAdv(arena({ conditions: ['Invisible'] }, { conditions: ['Blinded'] })), 'advantage');
  });
});

// ============================================================================
describe('Paralyzed', () => {
  claim('Paralyzed', 'implies', 'speech', 'movement', 'saves', 'attack', 'crit');

  const p = () => withCond('Paralyzed');

  test('is incapacitated (no actions or reactions)', () => {
    assert.equal(conditionSet(p()).has('Incapacitated'), true);
    assert.equal(canAct(p()), false);
    assert.equal(canTakeReaction(p()), false);
  });
  test('cannot move', () => {
    assert.equal(conditionSpeedProfile(p()).canMove, false);
    assert.equal(canMove(p()), false);
    assert.equal(moveBudget(p(), mv()).remainingFt, 0);
  });
  test('cannot speak', () => {
    assert.equal(conditionEconomyProfile(p()).canSpeak, false);
  });
  test('automatically fails Strength saving throws', () => {
    assert.equal(conditionRollContext({}, { kind: 'save', actor: p(), ability: 'str' }).autoFail, true);
    const r = resolveSaveWithConditions({ entities: { a: p() } }, 'a', { ability: 'str', dc: 5, d20a: 20 });
    assert.equal(r.success, false, 'even a natural 20 fails');
    assert.equal(r.conditionAutoFail, true);
  });
  test('automatically fails Dexterity saving throws', () => {
    assert.equal(conditionRollContext({}, { kind: 'save', actor: p(), ability: 'dex' }).autoFail, true);
  });
  test('other saving throws are unaffected', () => {
    for (const ab of ['con', 'int', 'wis', 'cha']) {
      assert.equal(conditionRollContext({}, { kind: 'save', actor: p(), ability: ab }).autoFail, false, ab);
    }
  });
  test('attack rolls against it have advantage', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Paralyzed'] }, 5)), 'advantage');
    // and at range, through the live path with a bow
    assert.equal(attackAdv(arena({}, { conditions: ['Paralyzed'] }, 30), { weaponId: 'w2' }), 'advantage');
  });
  test('any attack that hits from within 5 ft is a critical hit', () => {
    const s = arena({}, { conditions: ['Paralyzed'], ac: 1 }, 5);
    const r = prepareWeaponAttack(s, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 10, d20b: 10 });
    assert.equal(r.ok, true);
    assert.equal(r.plan.criticalHit, true);
    assert.equal(r.plan.attack.nat20, true);
  });
  test('an attack from beyond 5 ft is NOT automatically a critical hit', () => {
    const s = arena({}, { conditions: ['Paralyzed'], ac: 1 }, 30);
    const r = prepareWeaponAttack(s, { attackerId: 'atk', targetId: 'def', weaponId: 'w2', isDM: true, d20a: 10, d20b: 10 });
    assert.equal(r.ok, true);
    assert.equal(r.plan.attack.success, true, 'the shot still hits');
    assert.equal(r.plan.criticalHit, false, 'but it is not a critical hit');
  });
  test('a MISS from within 5 ft is still a miss', () => {
    const s = arena({}, { conditions: ['Paralyzed'], ac: 99 }, 5);
    const r = prepareWeaponAttack(s, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 2, d20b: 2 });
    assert.equal(r.plan.attack.success, false);
    assert.equal(r.plan.criticalHit, false);
  });
});

// ============================================================================
describe('Petrified', () => {
  claim('Petrified', 'implies', 'speech', 'aware', 'movement', 'saves', 'attack',
    'crit', 'damage', 'immuneConditions', 'weightMultiplier', 'ageless');

  const p = () => withCond('Petrified');

  test('is incapacitated, cannot move and cannot speak', () => {
    assert.equal(canAct(p()), false);
    assert.equal(conditionSpeedProfile(p()).canMove, false);
    assert.equal(conditionEconomyProfile(p()).canSpeak, false);
  });
  test('is unaware of its surroundings', () => {
    assert.equal(conditionEconomyProfile(p()).aware, false);
  });
  // v9.78: petrified is Incapacitated, so any hit from within 5 ft is a
  // critical - the clause Paralyzed and Unconscious already carried and this
  // condition was missing.
  test('any hit from within 5 ft is a critical', () => {
    const p = conditionProfile({ conditions: ['Petrified'] });
    assert.ok(p.crit, 'a petrified creature takes ordinary damage from a helpless blow');
    assert.equal(p.crit.withinFt, 5);
    assert.equal(p.crit.condition, 'Petrified');
  });
  test('its weight increases by a factor of ten', () => {
    assert.equal(conditionProfile(p()).weightMultiplier, 10);
  });
  test('it ceases aging', () => {
    assert.equal(conditionProfile(p()).ageless, true);
  });
  test('automatically fails Strength and Dexterity saving throws', () => {
    assert.equal(conditionRollContext({}, { kind: 'save', actor: p(), ability: 'str' }).autoFail, true);
    assert.equal(conditionRollContext({}, { kind: 'save', actor: p(), ability: 'dex' }).autoFail, true);
  });
  test('attack rolls against it have advantage', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Petrified'] })), 'advantage');
  });
  test('has resistance to ALL damage', () => {
    assert.equal(conditionDamageMods(p()).resistAll, true);
    const mods = damageModsOf(p());
    for (const t of ['Slashing', 'Fire', 'Radiant', 'Psychic', 'Force', 'Necrotic']) {
      assert.equal(autoMitigationForType(t, mods), 'resist', t);
    }
  });
  test('is immune to poison damage', () => {
    assert.equal(autoMitigationForType('Poison', damageModsOf(p())), 'immune');
  });
  test('is immune to poison and disease as conditions', () => {
    const imm = conditionImmunitiesOf(p());
    assert.equal(imm.has('Poisoned'), true);
    assert.equal(imm.has('Diseased'), true);
  });
  test('an existing Poisoned condition is suppressed while petrified', () => {
    const both = withCond('Petrified', 'Poisoned');
    assert.equal(conditionSet(both).has('Poisoned'), false);
    // and so its attack disadvantage does not apply
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: both }).advMode, 'normal');
  });
  test('vulnerability cancels the blanket resistance rather than stacking', () => {
    const p2 = withCond('Petrified');
    p2.vulnerable = 'fire';
    assert.equal(autoMitigationForType('Fire', damageModsOf(p2)), 'normal');
  });
});

// ============================================================================
describe('Poisoned', () => {
  claim('Poisoned', 'attack', 'checks');

  test('disadvantage on attack rolls', () => {
    assert.equal(attackAdv(arena({ conditions: ['Poisoned'] })), 'disadvantage');
  });
  test('disadvantage on ability checks', () => {
    assert.equal(conditionRollContext({}, { kind: 'check', actor: withCond('Poisoned') }).advMode, 'disadvantage');
  });
  test('saving throws are unaffected', () => {
    const c = conditionRollContext({}, { kind: 'save', actor: withCond('Poisoned'), ability: 'con' });
    assert.equal(c.advMode, 'normal');
    assert.equal(c.autoFail, false);
  });
  test('attacks against a poisoned creature are unaffected', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Poisoned'] })), 'normal');
  });
});

// ============================================================================
describe('Prone', () => {
  claim('Prone', 'attack', 'movement');

  test('its only movement option is to crawl, at double cost', () => {
    assert.equal(conditionSpeedProfile(withCond('Prone')).mustCrawl, true);
    assert.equal(moveBudget(withCond('Prone'), mv()).remainingFt, 15); // 30 ft speed, 2 ft per foot
  });
  test('standing up costs half the creature’s speed', () => {
    assert.equal(conditionSpeedProfile(withCond('Prone')).standUpCostFraction, 0.5);
  });
  test('disadvantage on its own attack rolls', () => {
    assert.equal(attackAdv(arena({ conditions: ['Prone'] })), 'disadvantage');
  });
  test('attacks against it have ADVANTAGE from within 5 ft', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Prone'] }, 5)), 'advantage');
  });
  test('attacks against it have DISADVANTAGE from beyond 5 ft', () => {
    // through the live transaction, with a bow at 30 ft
    assert.equal(attackAdv(arena({}, { conditions: ['Prone'] }, 30), { weaponId: 'w2' }), 'disadvantage');
    // and directly from the service, independently of any weapon
    const s = arena({}, { conditions: ['Prone'] }, 30);
    assert.equal(conditionRollContext(s, { kind: 'attack', targetId: 'def', distFt: 30 }).advMode, 'disadvantage');
  });
  test('with no known distance the range-dependent clause contributes nothing', () => {
    assert.equal(conditionRollContext({}, { kind: 'attack', target: withCond('Prone') }).advMode, 'normal');
  });
  test('a flying creature knocked prone falls', () => {
    assert.equal(conditionDeprivesMovement('Prone'), true);
  });
});

// ============================================================================
describe('Restrained', () => {
  claim('Restrained', 'movement', 'attack', 'saves');

  test('speed becomes 0', () => {
    assert.equal(conditionSpeedProfile(withCond('Restrained')).speedOverride, 0);
    assert.equal(moveBudget(withCond('Restrained'), mv()).remainingFt, 0);
  });
  test('cannot benefit from any bonus to its speed', () => {
    assert.equal(conditionSpeedProfile(withCond('Restrained')).ignoreSpeedBonuses, true);
    assert.equal(moveBudget(withCond('Restrained'), mv({ dashCount: 3 })).remainingFt, 0);
  });
  test('disadvantage on its own attack rolls', () => {
    assert.equal(attackAdv(arena({ conditions: ['Restrained'] })), 'disadvantage');
  });
  test('attack rolls against it have advantage', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Restrained'] })), 'advantage');
  });
  test('disadvantage on Dexterity saving throws', () => {
    const c = conditionRollContext({}, { kind: 'save', actor: withCond('Restrained'), ability: 'dex' });
    assert.equal(c.advMode, 'disadvantage');
    assert.equal(c.autoFail, false, 'disadvantage, not automatic failure');
  });
  test('other saving throws are unaffected', () => {
    for (const ab of ['str', 'con', 'int', 'wis', 'cha']) {
      assert.equal(conditionRollContext({}, { kind: 'save', actor: withCond('Restrained'), ability: ab }).advMode, 'normal', ab);
    }
  });
  test('it can still act - Restrained is not Incapacitated', () => {
    assert.equal(canAct(withCond('Restrained')), true);
    assert.equal(canTakeReaction(withCond('Restrained')), true);
  });
});

// ============================================================================
describe('Stunned', () => {
  claim('Stunned', 'implies', 'speech', 'movement', 'saves', 'attack');

  const s = () => withCond('Stunned');

  test('is incapacitated', () => {
    assert.equal(conditionSet(s()).has('Incapacitated'), true);
    assert.equal(canAct(s()), false);
    assert.equal(canTakeReaction(s()), false);
  });
  test('cannot move', () => {
    assert.equal(canMove(s()), false);
    assert.equal(moveBudget(s(), mv()).remainingFt, 0);
  });
  test('can speak only falteringly', () => {
    const e = conditionEconomyProfile(s());
    assert.equal(e.speechFaltering, true);
    assert.equal(e.canSpeak, true, 'faltering speech is still speech');
  });
  test('automatically fails Strength and Dexterity saving throws', () => {
    assert.equal(conditionRollContext({}, { kind: 'save', actor: s(), ability: 'str' }).autoFail, true);
    assert.equal(conditionRollContext({}, { kind: 'save', actor: s(), ability: 'dex' }).autoFail, true);
  });
  test('attack rolls against it have advantage', () => {
    assert.equal(attackAdv(arena({}, { conditions: ['Stunned'] })), 'advantage');
  });
  test('is NOT automatically critically hit from within 5 ft', () => {
    const st = arena({}, { conditions: ['Stunned'], ac: 1 }, 5);
    const r = prepareWeaponAttack(st, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 10, d20b: 10 });
    assert.equal(r.plan.criticalHit, false);
  });
});

// ============================================================================
describe('Unconscious', () => {
  claim('Unconscious', 'implies', 'speech', 'aware', 'movement', 'saves', 'attack', 'crit', 'onApply');

  const u = () => withCond('Unconscious');

  test('is incapacitated, cannot move and cannot speak', () => {
    assert.equal(canAct(u()), false);
    assert.equal(canTakeReaction(u()), false);
    assert.equal(canMove(u()), false);
    assert.equal(conditionEconomyProfile(u()).canSpeak, false);
  });
  test('is unaware of its surroundings', () => {
    assert.equal(conditionEconomyProfile(u()).aware, false);
  });
  test('it drops whatever it is holding', () => {
    const holder = ent({ inventory: [
      { id: 'i1', name: 'Longsword', equipped: true },
      { id: 'i2', name: 'Chain Mail', equipped: true, slot: 'worn' },
      { id: 'i3', name: 'Rations', equipped: false },
    ] });
    const r = applyConditionOnset(holder, 'Unconscious');
    assert.deepEqual(r.dropped, ['Longsword']);
    assert.equal(r.entity.inventory.find(i => i.id === 'i1').equipped, false);
    assert.equal(r.entity.inventory.find(i => i.id === 'i2').equipped, true, 'worn armour is not dropped');
    assert.equal(r.entity.inventory.find(i => i.id === 'i3').equipped, false);
  });
  test('it falls prone', () => {
    const r = applyConditionOnset(ent(), 'Unconscious');
    assert.equal(r.added.includes('Prone'), true);
    assert.equal(r.entity.conditions.includes('Prone'), true);
  });
  test('the live reducer applies both onset effects', () => {
    const st = { entities: { a: ent({ inventory: [{ id: 'i1', name: 'Dagger', equipped: true }] }) }, chat: [] };
    const out = reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'a', condition: 'Unconscious' });
    assert.equal(out.entities.a.conditions.includes('Prone'), true);
    assert.equal(out.entities.a.inventory[0].equipped, false);
    assert.equal(out.chat.some(m => /drops Dagger/.test(m.text)), true);
    assert.equal(out.chat.some(m => /falls prone/.test(m.text)), true);
  });
  test('automatically fails Strength and Dexterity saving throws', () => {
    assert.equal(conditionRollContext({}, { kind: 'save', actor: u(), ability: 'str' }).autoFail, true);
    assert.equal(conditionRollContext({}, { kind: 'save', actor: u(), ability: 'dex' }).autoFail, true);
  });
  test('any attack that hits from within 5 ft is a critical hit', () => {
    const st = arena({}, { conditions: ['Unconscious'], ac: 1 }, 5);
    const r = prepareWeaponAttack(st, { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 10, d20b: 10 });
    assert.equal(r.plan.criticalHit, true);
  });
  test('attack rolls against it have advantage from within 5 ft', () => {
    // Unconscious grants advantage; the implied Prone also grants advantage inside 5 ft
    assert.equal(attackAdv(arena({}, { conditions: ['Unconscious'] }, 5)), 'advantage');
  });
  test('beyond 5 ft the implied Prone disadvantage cancels the advantage', () => {
    const st = arena({}, { conditions: ['Unconscious'] }, 30);
    assert.equal(conditionRollContext(st, { kind: 'attack', targetId: 'def', distFt: 30 }).advMode, 'normal');
  });
});

// ============================================================================
// Not book conditions, but terminal states that must behave like one. These
// live in CONDITION_RULES so the derived helpers (canAct / canMove /
// isIncapacitated) see them; before v8.91 'Dead' was special-cased in code and
// `canAct` on a corpse returned true.
// v26.30: Turn Undead's effect (CONTRACT 11jy). Not a book condition.
describe('Turned', () => {
  claim('Turned', 'nonCore', 'tracksSource', 'economy', 'movement');
  const turned = () => arena({ conditions: ['Turned'], conditionSources: { Turned: 'def' } });
  test('is not counted among the fourteen core conditions', () => {
    assert.equal(CORE_CONDITIONS.includes('Turned'), false);
  });
  test('cannot take reactions, but may still act', () => {
    assert.equal(canTakeReaction(withCond('Turned')), false);
    assert.equal(canAct(withCond('Turned')), true);
  });
  test('cannot willingly move closer to the one who turned it', () => {
    const s = turned();
    assert.equal(conditionApproachRestriction(s, 'atk', { x: 0, y: 0 }, { x: 20, y: 0 }).blocked, true);
    assert.equal(conditionApproachRestriction(s, 'atk', { x: 0, y: 0 }, { x: -20, y: 0 }).blocked, false);
  });
});

// v26.49: Abjure Enemy's effects (CONTRACT 11kr). Not book conditions.
describe('Abjured / Abjured (slowed)', () => {
  claim('Abjured', 'nonCore', 'tracksSource', 'movement');
  claim('Abjured (slowed)', 'nonCore', 'tracksSource', 'movement');
  test('are not counted among the fourteen core conditions', () => {
    assert.equal(CORE_CONDITIONS.includes('Abjured'), false);
    assert.equal(CORE_CONDITIONS.includes('Abjured (slowed)'), false);
  });
  test('a failed save holds it in place; a success halves its speed', () => {
    assert.equal(conditionSpeedProfile(withCond('Abjured')).speedOverride, 0);
    assert.equal(conditionSpeedProfile(withCond('Abjured (slowed)')).speedMultiplier, 0.5);
    assert.equal(canAct(withCond('Abjured')), true);
  });
});

describe('Terminal states (Dead / Broken)', () => {
  claim('Dead', 'implies', 'speech', 'aware', 'movement', 'terminal');
  claim('Broken', 'implies', 'speech', 'aware', 'movement', 'terminal');

  for (const name of ['Dead', 'Broken']) {
    test(`${name}: is incapacitated`, () => {
      assert.equal(conditionSet(withCond(name)).has('Incapacitated'), true);
      assert.equal(isIncapacitated(withCond(name)), true);
      assert.equal(canAct(withCond(name)), false);
      assert.equal(canTakeReaction(withCond(name)), false);
    });
    test(`${name}: cannot move, speak, or perceive`, () => {
      assert.equal(canMove(withCond(name)), false);
      assert.equal(moveBudget(withCond(name), mv()).remainingFt, 0);
      assert.equal(conditionEconomyProfile(withCond(name)).canSpeak, false);
      assert.equal(conditionEconomyProfile(withCond(name)).aware, false);
    });
    test(`${name}: ends concentration and grapples like any incapacitating state`, () => {
      assert.equal(conditionIsIncapacitating(name), true);
    });
  }

  test('terminal states are excluded from the fourteen core conditions', () => {
    assert.equal(CORE_CONDITIONS.includes('Dead'), false);
    assert.equal(CORE_CONDITIONS.includes('Broken'), false);
    assert.equal(CORE_CONDITIONS.length, 14);
  });
});

// ============================================================================
describe('Cross-cutting behaviour', () => {
  test('implication closure is transitive and deduplicated', () => {
    const c = conditionClosure(['Unconscious']);
    assert.equal(c.has('Unconscious'), true);
    assert.equal(c.has('Incapacitated'), true);
    assert.equal(c.has('Prone'), true);
    assert.equal(conditionClosure(['Paralyzed']).has('Incapacitated'), true);
  });
  test('a declared condition immunity prevents the condition entirely', () => {
    const e = withCond('Poisoned');
    e.conditionImmunities = ['Poisoned'];
    assert.equal(conditionSet(e).has('Poisoned'), false);
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: e }).advMode, 'normal');
  });
  test('the reducer refuses to apply a condition the creature is immune to', () => {
    const st = { entities: { a: ent({ conditionImmunities: ['Charmed'] }) }, chat: [] };
    const out = reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'a', condition: 'Charmed' });
    assert.equal(out.entities.a.conditions.includes('Charmed'), false);
  });
  test('advantage and disadvantage from different conditions cancel', () => {
    // attacker Invisible (advantage) vs target Invisible (disadvantage)
    assert.equal(attackAdv(arena({ conditions: ['Invisible'] }, { conditions: ['Invisible'] })), 'normal');
  });
  test('multiple sources of disadvantage still count only once', () => {
    assert.equal(attackAdv(arena({ conditions: ['Poisoned', 'Prone', 'Restrained'] })), 'disadvantage');
  });
  test('non-core statuses contribute no mechanics', () => {
    for (const c of ['On Fire', 'Blessed', 'Hidden', 'Marked', 'Cursed']) {
      const p = conditionProfile(withCond(c));
      assert.equal(p.economy.action, true, c);
      assert.equal(p.attackSelf.length, 0, c);
      assert.equal(p.saves.autoFail.size, 0, c);
    }
  });
  test('every core condition is a member of the pickable CONDITIONS list', () => {
    for (const c of CORE_CONDITIONS) assert.equal(CONDITIONS.includes(c), true, c);
  });
  test('condition effects reach the roll pipeline as ordinary modifier records', () => {
    // the point of the design: attacks, saves and checks consume conditions
    // through the SAME framework as spells, not a parallel code path
    const c = conditionRollContext({}, { kind: 'attack', actor: withCond('Poisoned') });
    assert.equal(c.modifiers.length, 1);
    assert.equal(c.modifiers[0].effect.type, 'disadv');
    assert.equal(c.modifiers[0].sourceName, 'Poisoned');
  });
  test('a save auto-failure survives every bonus in the pipeline', () => {
    const st = { entities: { a: withCond('Paralyzed') }, rollModifiers: [] };
    const r = resolveSaveWithConditions(st, 'a', { ability: 'dex', dc: 1, d20a: 20, flatMod: 100 });
    assert.equal(r.success, false);
  });
});

// ============================================================================
describe('Matrix completeness', () => {
  // Keys that describe the clause rather than adding a mechanic.
  const META = new Set(['label', 'endsWhen']);

  test('every core 2014 condition has a table entry and a test block', () => {
    const expected = [
      'Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Incapacitated',
      'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained',
      'Stunned', 'Unconscious',
    ];
    assert.deepEqual([...CORE_CONDITIONS].sort(), [...expected].sort());
    for (const c of expected) {
      assert.ok(covered[c], `${c} has no test block in the matrix`);
    }
  });

  test('every clause of every condition is claimed by a test', () => {
    const gaps = [];
    for (const [name, rule] of Object.entries(CONDITION_RULES)) {
      for (const key of Object.keys(rule)) {
        if (META.has(key)) continue;
        if (!covered[name] || !covered[name].has(key)) gaps.push(`${name}.${key}`);
      }
    }
    assert.deepEqual(gaps, [], `uncovered condition clauses: ${gaps.join(', ')}`);
  });

  test('no condition mechanic is expressed outside the table', () => {
    // Every mechanical field the profile can produce must originate in
    // CONDITION_RULES. A creature with no conditions has a null profile.
    const p = conditionProfile(ent());
    assert.equal(p.names.length, 0);
    assert.equal(p.economy.action, true);
    assert.equal(p.economy.bonus, true);
    assert.equal(p.economy.reaction, true);
    assert.equal(p.movement.canMove, true);
    assert.equal(p.movement.speed, null);
    assert.equal(p.saves.autoFail.size, 0);
    assert.equal(p.saves.disadvantage.size, 0);
    assert.equal(p.attackSelf.length, 0);
    assert.equal(p.attackAgainst.length, 0);
    assert.equal(p.crit, null);
    assert.equal(p.damage.resistAll, false);
    assert.equal(p.visibility.unseen, false);
    assert.equal(p.weightMultiplier, 1);
  });
});
