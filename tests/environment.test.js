'use strict';
// ============================================================================
// ADVENTURING & ENVIRONMENT (2014)
// ----------------------------------------------------------------------------
// Every hazard resolves through the universal d20 resolver and every point of
// damage through the central HP pipeline; these tests assert that, not just the
// arithmetic. Each subsystem is switchable, and the "disabled" case is tested
// alongside the enabled one.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  CAMPAIGN_RULES_DEFAULT, campaignRules, ruleEnabled,
  carryingCapacityOf, pushDragLiftOf, carriedWeightOf, sizeCarryFactor,
  ENCUMBRANCE_TIERS, encumbranceOf, encumbranceClauses,
  FALL_MAX_DICE, fallingDamageDice, rollFallingDamage,
  holdBreathSeconds, suffocationRounds, advanceSuffocation, resetBreath,
  underwaterMovementFor, underwaterAttackRule, UNDERWATER_MELEE_OK,
  extremeHeatHazard, extremeColdHazard, forcedMarchHazard,
  starvationCheck, dehydrationCheck, TRAVEL_PACES, travelPace, travelDistance,
  resolveHazardSave, applyEnvironmentalDamage,
  exhaustionLevelOf, effectiveMaxHp, reducer, moveBudget,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const E = (over = {}) => ({
  id: 'e', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 40, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  ...over,
});
const S = (e, rules = {}) => ({ entities: { e }, chat: [], rollModifiers: [], campaignRules: rules });
const mv = () => ({ mode: 'walk', usedFt: 0, dashCount: 0 });

// ============================================================================
describe('Campaign configuration', () => {
  test('every subsystem has a default', () => {
    for (const k of ['encumbrance', 'falling', 'suffocation', 'underwater', 'extremeWeather', 'forcedMarch', 'foodAndWater', 'travelPace']) {
      assert.ok(k in CAMPAIGN_RULES_DEFAULT, k);
    }
  });
  test('detailed survival tracking is off by default', () => {
    assert.equal(CAMPAIGN_RULES_DEFAULT.foodAndWater, false);
    assert.equal(CAMPAIGN_RULES_DEFAULT.extremeWeather, false);
    assert.equal(CAMPAIGN_RULES_DEFAULT.encumbrance, 'none');
  });
  test('a campaign overrides selectively', () => {
    const r = campaignRules({ campaignRules: { foodAndWater: true } });
    assert.equal(r.foodAndWater, true);
    assert.equal(r.falling, true, 'others keep their default');
  });
  test('ruleEnabled handles both booleans and modes', () => {
    assert.equal(ruleEnabled({}, 'falling'), true);
    assert.equal(ruleEnabled({}, 'encumbrance'), false);
    assert.equal(ruleEnabled({ campaignRules: { encumbrance: 'variant' } }, 'encumbrance'), true);
  });
});

// ============================================================================
describe('Carrying capacity', () => {
  test('capacity is Strength x 15', () => {
    assert.equal(carryingCapacityOf(E()), 225);
    assert.equal(carryingCapacityOf(E({ stats: { str: 10 } })), 150);
    assert.equal(carryingCapacityOf(E({ stats: { str: 20 } })), 300);
  });
  test('push, drag and lift is twice capacity', () => {
    assert.equal(pushDragLiftOf(E()), 450);
  });
  test('size doubles it per step above Medium', () => {
    assert.equal(sizeCarryFactor(E({ size: 'Medium' })), 1);
    assert.equal(sizeCarryFactor(E({ size: 'Large' })), 2);
    assert.equal(sizeCarryFactor(E({ size: 'Huge' })), 4);
    assert.equal(carryingCapacityOf(E({ size: 'Large' })), 450);
  });
  test('Tiny halves it', () => {
    assert.equal(sizeCarryFactor(E({ size: 'Tiny' })), 0.5);
    assert.equal(carryingCapacityOf(E({ size: 'Tiny' })), 112);
  });
  test('carried weight counts quantity', () => {
    const e = E({ items: [{ id: 'a', weight: 3, qty: 4 }, { id: 'b', weight: 10, qty: 1 }] });
    assert.equal(carriedWeightOf(e), 22);
  });
  test('an empty pack weighs nothing', () => {
    assert.equal(carriedWeightOf(E()), 0);
  });
  test('being over capacity is reported', () => {
    const e = E({ items: [{ id: 'a', weight: 300, qty: 1 }] });
    assert.equal(encumbranceOf(e).overCapacity, true);
    assert.equal(encumbranceOf(E()).overCapacity, false);
  });
  test('a magic item that sets Strength raises capacity', () => {
    const giant = E({ tempEffects: [{ name: 'Potion of Storm Giant Strength', magicEffects: { setStats: { str: 29 } } }] });
    assert.equal(carryingCapacityOf(giant), 435);
  });
});

// ============================================================================
describe('Variant encumbrance (behind a campaign setting)', () => {
  const heavy = (lb) => E({ items: [{ id: 'a', weight: lb, qty: 1 }] });
  const VAR = { encumbrance: 'variant' };

  test('it does nothing unless the campaign enables it', () => {
    const e = heavy(100);                       // STR 15: over 75, under 150
    assert.equal(encumbranceOf(e, { campaignRules: {} }).tier, null);
    assert.equal(encumbranceOf(e, { campaignRules: VAR }).tier, 'light');
  });
  test('encumbered above 5 x Strength', () => {
    // STR 15 -> encumbered above 75 lb
    assert.equal(encumbranceOf(heavy(70), { campaignRules: VAR }).tier, null);
    const enc = encumbranceOf(heavy(80), { campaignRules: VAR });
    assert.equal(enc.tier, 'light');
    assert.equal(enc.speedPenaltyFt, 10);
  });
  test('heavily encumbered above 10 x Strength', () => {
    const enc = encumbranceOf(heavy(200), { campaignRules: VAR });
    assert.equal(enc.tier, 'heavy');
    assert.equal(enc.speedPenaltyFt, 20);
  });
  test('the tiers are ordered so the heavier one wins', () => {
    assert.equal(ENCUMBRANCE_TIERS[0].id, 'heavy');
  });
  test('encumbrance is emitted as clauses', () => {
    const c = encumbranceClauses(heavy(200), { campaignRules: VAR });
    assert.equal(c.length, 1);
    assert.equal(c[0].rule.movement.speedPenaltyFt, 20);
    assert.ok(c[0].rule.saves.disadvantage.includes('str'));
  });
  test('no clauses when the rule is off', () => {
    isEmpty(encumbranceClauses(heavy(200), { campaignRules: {} }));
  });
  test('size raises the thresholds too', () => {
    const large = { ...heavy(120), size: 'Large' };
    assert.equal(encumbranceOf(large, { campaignRules: VAR }).tier, null, 'a Large creature carries more');
  });
});

// ============================================================================
describe('Falling', () => {
  test('1d6 per 10 feet', () => {
    assert.equal(fallingDamageDice(10), 1);
    assert.equal(fallingDamageDice(50), 5);
    assert.equal(fallingDamageDice(100), 10);
  });
  test('a fall under 10 feet does nothing', () => {
    assert.equal(fallingDamageDice(9), 0);
    assert.equal(rollFallingDamage(9).total, 0);
  });
  test('capped at 20d6', () => {
    assert.equal(FALL_MAX_DICE, 20);
    assert.equal(fallingDamageDice(200), 20);
    assert.equal(fallingDamageDice(1000), 20);
  });
  test('partial distances round down', () => {
    assert.equal(fallingDamageDice(35), 3);
  });
  test('the roll is deterministic with an injected rng', () => {
    const r = rollFallingDamage(30, { rng: () => 0.99 });
    assert.equal(r.dice, 3);
    assert.equal(r.total, 18, 'three sixes');
  });
  test('damage runs through the central HP pipeline', () => {
    const st = S(E());
    const out = reducer(st, { type: 'FALL', id: 'e', distanceFt: 30, rng: () => 0.99 });
    assert.equal(out.entities.e.hp.current, 22, '40 - 18');
  });
  test('the faller lands prone', () => {
    const out = reducer(S(E()), { type: 'FALL', id: 'e', distanceFt: 30, rng: () => 0.5 });
    assert.equal(out.entities.e.conditions.includes('Prone'), true);
  });
  test('resistance to bludgeoning halves it', () => {
    const tough = E({ resist: 'bludgeoning' });
    const out = reducer(S(tough), { type: 'FALL', id: 'e', distanceFt: 30, rng: () => 0.99 });
    assert.equal(out.entities.e.hp.current, 31, '40 - 9');
  });
  test('the fall is logged with the dice and the total', () => {
    const out = reducer(S(E()), { type: 'FALL', id: 'e', distanceFt: 30, rng: () => 0.99 });
    assert.equal(out.chat.some(m => /3d6/.test(m.text) && /lands prone/.test(m.text)), true);
  });
  test('a campaign may disable falling damage', () => {
    const out = reducer(S(E(), { falling: false }), { type: 'FALL', id: 'e', distanceFt: 100 });
    assert.equal(out.entities.e.hp.current, 40);
  });
});

// ============================================================================
describe('Holding breath and suffocation', () => {
  test('hold breath for 1 + CON modifier minutes', () => {
    assert.equal(holdBreathSeconds(E()), 180, 'CON 14 -> 3 minutes');
    assert.equal(holdBreathSeconds(E({ stats: { con: 20 } })), 360);
  });
  test('a minimum of 30 seconds', () => {
    assert.equal(holdBreathSeconds(E({ stats: { con: 6 } })), 30, 'CON 6 -> -2, floored at 30s');
  });
  test('grace is CON modifier rounds, minimum 1', () => {
    assert.equal(suffocationRounds(E()), 2);
    assert.equal(suffocationRounds(E({ stats: { con: 8 } })), 1);
  });
  test('within the limit it is merely holding', () => {
    const r = advanceSuffocation(E(), 120);
    assert.equal(r.status, 'holding');
    assert.equal(r.remainingSeconds, 60);
  });
  test('past the limit it begins suffocating', () => {
    const r = advanceSuffocation(E(), 186);      // 180 + one round
    assert.equal(r.status, 'suffocating');
    assert.equal(r.roundsGone, 1);
    assert.equal(r.remainingRounds, 1);
  });
  test('past the grace rounds it is out of air', () => {
    const r = advanceSuffocation(E(), 180 + 12);  // two rounds past
    assert.equal(r.status, 'out-of-air');
    assert.equal(r.remainingRounds, 0);
  });
  test('the clock accumulates across calls', () => {
    // 180 s limit, then two grace rounds (12 s). 100 + 86 = 186 is one round in.
    let e = E();
    e = advanceSuffocation(e, 100).entity;
    const r = advanceSuffocation(e, 86);
    assert.equal(r.status, 'suffocating');
    assert.equal(r.roundsGone, 1);
    // a further 100 seconds is well past the grace
    assert.equal(advanceSuffocation(r.entity, 100).status, 'out-of-air');
  });
  test('breathing again resets it', () => {
    const e = advanceSuffocation(E(), 200).entity;
    assert.equal(resetBreath(e).breath ?? null, null);
  });
  test('a campaign may disable it', () => {
    const r = advanceSuffocation(E(), 999, { campaignRules: { suffocation: false } });
    assert.equal(r.status, 'disabled');
  });
});

// ============================================================================
describe('Underwater', () => {
  test('without a swimming speed every foot costs an extra foot', () => {
    const m = underwaterMovementFor(E());
    assert.equal(m.mode, 'walk');
    assert.equal(m.extraCostPerFoot, 1);
  });
  test('a swimming speed removes the cost', () => {
    const m = underwaterMovementFor(E({ speeds: { walk: 30, swim: 30 } }));
    assert.equal(m.mode, 'swim');
    assert.equal(m.extraCostPerFoot, 0);
  });
  test('the listed melee weapons work', () => {
    for (const w of ['Dagger', 'Javelin', 'Shortsword', 'Spear', 'Trident']) {
      assert.equal(underwaterAttackRule(E(), { name: w, kind: 'melee' }).mode, 'normal', w);
    }
  });
  test('others have disadvantage', () => {
    for (const w of ['Greatsword', 'Warhammer', 'Battleaxe']) {
      assert.equal(underwaterAttackRule(E(), { name: w, kind: 'melee' }).mode, 'disadvantage', w);
    }
  });
  test('a swimming speed removes the melee penalty entirely', () => {
    const swimmer = E({ speeds: { walk: 30, swim: 30 } });
    assert.equal(underwaterAttackRule(swimmer, { name: 'Greatsword', kind: 'melee' }).mode, 'normal');
  });
  test('a ranged attack beyond normal range automatically misses', () => {
    const r = underwaterAttackRule(E(), { name: 'Longbow', kind: 'ranged', range: { normal: 150 } }, { distFt: 200 });
    assert.equal(r.autoMiss, true);
  });
  test('and has disadvantage within it', () => {
    const r = underwaterAttackRule(E(), { name: 'Longbow', kind: 'ranged', range: { normal: 150 } }, { distFt: 100 });
    assert.equal(r.autoMiss, false);
    assert.equal(r.mode, 'disadvantage');
  });
  test('the listed ranged weapons are exempt', () => {
    const r = underwaterAttackRule(E(), { name: 'Light Crossbow', kind: 'ranged', range: { normal: 80 } }, { distFt: 200 });
    assert.equal(r.autoMiss, false);
    assert.equal(r.mode, 'normal');
  });
  test('the melee list is the five from the rules', () => {
    assert.equal(UNDERWATER_MELEE_OK.length, 5);
  });
});

// ============================================================================
describe('Extreme heat and cold', () => {
  test('heat is a DC 5 Constitution save, rising with each hour', () => {
    assert.equal(extremeHeatHazard(E()).dc, 5);
    assert.equal(extremeHeatHazard(E(), { previousSaves: 3 }).dc, 8);
    assert.equal(extremeHeatHazard(E()).ability, 'con');
  });
  test('fire resistance exempts a creature from heat', () => {
    assert.equal(extremeHeatHazard(E({ immune: 'fire' })).exempt, true);
    assert.equal(extremeHeatHazard(E()).exempt, false);
  });
  test('cold is a DC 10 Constitution save', () => {
    assert.equal(extremeColdHazard(E()).dc, 10);
    assert.equal(extremeColdHazard(E({ immune: 'cold' })).exempt, true);
  });
  test('a failed save costs a level of exhaustion', () => {
    assert.equal(extremeColdHazard(E()).onFail.exhaustion, 1);
  });
  test('a Petrified creature is exempt through its blanket resistance', () => {
    assert.equal(extremeHeatHazard(E({ conditions: ['Petrified'] })).exempt, true);
  });
});

// ============================================================================
describe('Forced march', () => {
  test('eight hours or fewer is free', () => {
    assert.equal(forcedMarchHazard(E(), 8).exempt, true);
    assert.equal(forcedMarchHazard(E(), 4).exempt, true);
  });
  test('beyond eight it is DC 10 + 1 per extra hour', () => {
    assert.equal(forcedMarchHazard(E(), 9).dc, 11);
    assert.equal(forcedMarchHazard(E(), 12).dc, 14);
    assert.equal(forcedMarchHazard(E(), 9).exempt, false);
  });
  test('a failure costs a level of exhaustion', () => {
    const out = reducer(S(E()), { type: 'HAZARD_SAVE', id: 'e', hazard: forcedMarchHazard(E(), 10), d20: 1 });
    assert.equal(exhaustionLevelOf(out.entities.e), 1);
  });
  test('a success costs nothing', () => {
    const out = reducer(S(E()), { type: 'HAZARD_SAVE', id: 'e', hazard: forcedMarchHazard(E(), 10), d20: 20 });
    assert.equal(exhaustionLevelOf(out.entities.e), 0);
  });
  test('repeated failures accumulate exhaustion', () => {
    let st = S(E());
    for (let h = 9; h <= 12; h++) st = reducer(st, { type: 'HAZARD_SAVE', id: 'e', hazard: forcedMarchHazard(st.entities.e, h), d20: 1 });
    assert.equal(exhaustionLevelOf(st.entities.e), 4);
    assert.equal(effectiveMaxHp(st.entities.e), 20, 'level 4 halves the maximum');
  });
  test('exhaustion from the march slows the marcher', () => {
    let st = S(E());
    for (let h = 9; h <= 10; h++) st = reducer(st, { type: 'HAZARD_SAVE', id: 'e', hazard: forcedMarchHazard(st.entities.e, h), d20: 1 });
    assert.equal(exhaustionLevelOf(st.entities.e), 2);
    assert.equal(moveBudget(st.entities.e, mv()).remainingFt, 15);
  });
});

// ============================================================================
describe('Food and water', () => {
  test('a creature can go CON-modifier days without food', () => {
    const c = starvationCheck(E(), 2);
    assert.equal(c.grace, 2);
    assert.equal(c.exhaustionGained, 0);
  });
  test('beyond that it gains exhaustion', () => {
    assert.equal(starvationCheck(E(), 3).exhaustionGained, 1);
  });
  test('a low Constitution has no grace at all', () => {
    assert.equal(starvationCheck(E({ stats: { con: 8 } }), 1).exhaustionGained, 1);
  });
  test('a day without water causes exhaustion automatically', () => {
    const d = dehydrationCheck(E());
    assert.equal(d.automatic, true);
    assert.equal(d.exhaustionGained, 1);
  });
  test('and two levels if already exhausted', () => {
    assert.equal(dehydrationCheck(E({ exhaustion: 1 })).exhaustionGained, 2);
  });
  test('half enough water is a DC 15 Constitution save', () => {
    const d = dehydrationCheck(E(), { halfWater: true });
    assert.equal(d.dc, 15);
    assert.equal(d.ability, 'con');
  });
});

// ============================================================================
describe('Travel pace', () => {
  test('the three paces have the right rates', () => {
    assert.equal(TRAVEL_PACES.fast.perHourMiles, 4);
    assert.equal(TRAVEL_PACES.normal.perHourMiles, 3);
    assert.equal(TRAVEL_PACES.slow.perHourMiles, 2);
    assert.equal(TRAVEL_PACES.fast.perDayMiles, 30);
  });
  test('a fast pace costs 5 passive Perception', () => {
    assert.equal(travelPace('fast').passivePenalty, 5);
    assert.equal(travelPace('normal').passivePenalty, 0);
  });
  test('only a slow pace allows stealth', () => {
    assert.equal(travelPace('slow').stealth, true);
    assert.equal(travelPace('normal').stealth, false);
  });
  test('distance is rate times hours', () => {
    assert.equal(travelDistance('fast', 8).miles, 32);
    assert.equal(travelDistance('slow', 8).miles, 16);
  });
  test('an unknown pace falls back to normal', () => {
    assert.equal(travelPace('sprint').id, 'normal');
  });
});

// ============================================================================
describe('Hazards use the universal resolver and HP pipeline', () => {
  test('a hazard save is a real saving throw', () => {
    const out = resolveHazardSave(S(E()), 'e', extremeColdHazard(E()), { d20a: 12 });
    assert.equal(out.ok, true);
    assert.ok(out.roll.total >= 12, 'the CON modifier was applied');
  });
  test('an exempt creature is skipped, not rolled for', () => {
    const out = resolveHazardSave(S(E({ immune: 'cold' })), 'e', extremeColdHazard(E({ immune: 'cold' })));
    assert.equal(out.skipped, true);
    assert.equal(out.success, true);
  });
  test('exhaustion imposes disadvantage on the hazard save', () => {
    const tired = E({ exhaustion: 3 });
    const out = resolveHazardSave(S(tired), 'e', extremeColdHazard(tired), { d20a: 18, d20b: 3 });
    assert.equal(out.roll.advMode, 'disadvantage');
    assert.equal(out.roll.nat, 3);
  });
  test('a Ring of Protection helps against a hazard', () => {
    const ringed = E({ items: [{ id: 'r', name: 'Ring of Protection', equipped: true, attuned: true }] });
    const bare = resolveHazardSave(S(E()), 'e', extremeColdHazard(E()), { d20a: 10 });
    const with_ = resolveHazardSave(S(ringed), 'e', extremeColdHazard(ringed), { d20a: 10 });
    assert.equal(with_.roll.total - bare.roll.total, 1);
  });
  test('environmental damage goes through applyHpTransaction', () => {
    const { entity } = applyEnvironmentalDamage(E(), 12, { type: 'Fire', source: 'lava' });
    assert.equal(entity.hp.current, 28);
  });
  test('and respects resistance', () => {
    const { entity } = applyEnvironmentalDamage(E({ resist: 'fire' }), 12, { type: 'Fire' });
    assert.equal(entity.hp.current, 34);
  });
  test('and immunity', () => {
    const { entity } = applyEnvironmentalDamage(E({ immune: 'fire' }), 12, { type: 'Fire' });
    assert.equal(entity.hp.current, 40);
  });
  test('lethal environmental damage still drops the creature properly', () => {
    const { entity } = applyEnvironmentalDamage(E({ hp: { current: 5, max: 40 } }), 20, { type: 'Bludgeoning' });
    assert.equal(entity.hp.current, 0);
    assert.equal(entity.conditions.includes('Unconscious'), true);
  });
  test('a hazard with damage applies it through the reducer', () => {
    const hazard = { ...extremeColdHazard(E()), onFail: { exhaustion: 0, damage: 8, damageType: 'Cold' } };
    const out = reducer(S(E()), { type: 'HAZARD_SAVE', id: 'e', hazard, d20: 1 });
    assert.equal(out.entities.e.hp.current, 32);
  });
  test('the roll and its outcome are logged', () => {
    const out = reducer(S(E()), { type: 'HAZARD_SAVE', id: 'e', hazard: extremeColdHazard(E()), d20: 1 });
    assert.equal(out.chat.some(m => /extreme cold: DC 10 CON/.test(m.text) && /FAILURE/.test(m.text)), true);
  });
});

// ============================================================================
// v9.04: the Environment tab. The panel is a rendering of these actions and
// services; these tests assert the behaviour it drives.
describe('The Environment tab', () => {
  const { campaignRules: cr, encumbranceOf: enc } = loadApp();

  test('rule switches persist on the state', () => {
    const out = reducer(S(E()), { type: 'CAMPAIGN_RULES_SET', patch: { extremeWeather: true } });
    assert.equal(cr(out).extremeWeather, true);
    assert.equal(cr(out).falling, true, 'others keep their value');
  });
  test('changing a rule is logged', () => {
    const out = reducer(S(E()), { type: 'CAMPAIGN_RULES_SET', patch: { foodAndWater: true } });
    assert.equal(out.chat.some(m => /foodAndWater: on/.test(m.text)), true);
  });
  test('turning variant encumbrance on actually slows an overloaded character', () => {
    const heavy = E({ items: [{ id: 'i', weight: 200, qty: 1 }] });
    let st = S(heavy);
    assert.equal(moveBudget(st.entities.e, mv()).remainingFt, 30, 'off by default');
    st = reducer(st, { type: 'CAMPAIGN_RULES_SET', patch: { encumbrance: 'variant' } });
    assert.equal(moveBudget(st.entities.e, mv()).remainingFt, 10, '30 - 20');
  });
  test('and turning it off again restores the speed', () => {
    const heavy = E({ items: [{ id: 'i', weight: 200, qty: 1 }] });
    let st = reducer(S(heavy), { type: 'CAMPAIGN_RULES_SET', patch: { encumbrance: 'variant' } });
    st = reducer(st, { type: 'CAMPAIGN_RULES_SET', patch: { encumbrance: 'none' } });
    assert.equal(moveBudget(st.entities.e, mv()).remainingFt, 30);
  });
  test('a lightly loaded character is unaffected either way', () => {
    const light = E({ items: [{ id: 'i', weight: 20, qty: 1 }] });
    const st = reducer(S(light), { type: 'CAMPAIGN_RULES_SET', patch: { encumbrance: 'variant' } });
    assert.equal(moveBudget(st.entities.e, mv()).remainingFt, 30);
  });
  test('the light control writes the map’s ambient level', () => {
    const st = { entities: { e: E() }, maps: { m: { id: 'm', name: 'Cave' } }, currentMapId: 'm', chat: [] };
    const out = reducer(st, { type: 'MAP_UPSERT', map: { ...st.maps.m, ambientLight: 'darkness' } });
    const { ambientLightOf } = loadApp();
    assert.equal(ambientLightOf(out, 'm'), 'darkness');
  });
  test('the panel’s fall button drives the same reducer the rules use', () => {
    const out = reducer(S(E()), { type: 'FALL', id: 'e', distanceFt: 20, rng: () => 0.99 });
    assert.equal(out.entities.e.hp.current, 28, '2d6 of sixes');
    assert.equal(out.entities.e.conditions.includes('Prone'), true);
  });
  test('encumbrance stamped on an entity survives migration', () => {
    const { migrateState } = loadApp();
    const out = migrateState({ campaignRules: { encumbrance: 'variant' },
      entities: { e: { id: 'e', type: 'PC', conditions: [], stats: { str: 15 }, speeds: { walk: 30 },
        items: [{ id: 'i', weight: 200, qty: 1 }], hp: { current: 10, max: 10 } } } });
    assert.equal(moveBudget(out.entities.e, mv()).remainingFt, 10);
  });
});
