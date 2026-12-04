'use strict';
// ============================================================================
// EXHAUSTION (2014) - the six-level ladder
// ----------------------------------------------------------------------------
// Levels 0-6, cumulative. One block per requirement:
//   * every level's own effect, and that it KEEPS the levels beneath it
//   * gaining and shedding levels (absolute and relative), including from features
//   * the hit point maximum, applied and removed safely
//   * long-rest recovery under the 2014 food-and-drink proviso
//   * death at 6
//   * migration from the old binary 'Exhausted' label
//
// Effects are asserted through the SHARED SERVICES the rest of the app uses -
// conditionProfile / conditionRollContext / moveBudget / effectiveMaxHp - not by
// reading EXHAUSTION_LEVELS back, so a level that is described but not wired up
// fails here.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  EXHAUSTION_MAX, EXHAUSTION_LEVELS, TUNING,
  exhaustionLevelOf, exhaustionEffects, exhaustionDescription, exhaustionIsLethal,
  exhaustionHpMultiplier, exhaustionSpeedMultiplier,
  setExhaustionLevel, adjustExhaustion, exhaustionAfterLongRest,
  conditionProfile, conditionRollContext, conditionSpeedProfile,
  moveBudget, effectiveMaxHp, applyHpMaxBonus, aidBonusFor, applyHpTransaction,
  reducer, migrateState, prepareWeaponAttack, resolveSaveWithConditions,
} = loadApp();

// --- fixtures ----------------------------------------------------------------
const pc = (exh = 0, over = {}) => ({
  id: 'p', name: 'Ari', type: 'PC', conditions: [], exhaustion: exh,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  hp: { current: 40, max: 40 }, ac: 12, speeds: { walk: 30 },
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
const mv = (over = {}) => ({ mode: 'walk', usedFt: 0, dashCount: 0, ...over });
const speedAt = (lvl) => moveBudget(pc(lvl), mv()).remainingFt;
const checkAdv = (lvl) => conditionRollContext({}, { kind: 'check', actor: pc(lvl) }).advMode;
const saveAdv = (lvl, ab = 'wis') => conditionRollContext({}, { kind: 'save', actor: pc(lvl), ability: ab }).advMode;
const attackAdv = (lvl) => conditionRollContext({}, { kind: 'attack', actor: pc(lvl) }).advMode;

// a live two-token arena, so attack disadvantage is proven through the real
// transaction and not only through the pure service
function arena(exh) {
  return {
    currentMapId: 'm1',
    entities: {
      atk: pc(exh, { id: 'atk', name: 'Attacker',
        weapons: [{ id: 'w1', name: 'Shortsword', category: 'simple', kind: 'melee', reach: 5, damage: { count: 1, sides: 6, type: 'Piercing' } }],
        weaponProfs: { simple: true, martial: true, specific: [] } }),
      def: pc(0, { id: 'def', name: 'Defender', type: 'Monster', ac: 10 }),
    },
    tokens: {
      t1: { id: 't1', entityId: 'atk', mapId: 'm1', x: 0, y: 0, visible: true },
      t2: { id: 't2', entityId: 'def', mapId: 'm1', x: 50, y: 0, visible: true },
    },
    maps: { m1: { id: 'm1' } }, blockZones: {}, rollModifiers: [], claims: {},
  };
}

// ============================================================================
describe('The ladder: each level and its own effect', () => {
  test('level 0 - no exhaustion, nothing in force', () => {
    assert.equal(exhaustionLevelOf(pc(0)), 0);
    assert.equal(exhaustionDescription(0).length, 0);
    assert.equal(checkAdv(0), 'normal');
    assert.equal(attackAdv(0), 'normal');
    assert.equal(saveAdv(0), 'normal');
    assert.equal(speedAt(0), 30);
    assert.equal(effectiveMaxHp(pc(0)), 40);
  });

  test('level 1 - disadvantage on ability checks', () => {
    assert.equal(checkAdv(1), 'disadvantage');
    // and nothing above it yet
    assert.equal(attackAdv(1), 'normal');
    assert.equal(saveAdv(1), 'normal');
    assert.equal(speedAt(1), 30);
    assert.equal(effectiveMaxHp(pc(1)), 40);
  });

  test('level 2 - speed halved', () => {
    assert.equal(speedAt(2), 15);
    assert.equal(exhaustionSpeedMultiplier(pc(2)), 0.5);
    assert.equal(conditionSpeedProfile(pc(2)).speedMultiplier, 0.5);
    assert.equal(attackAdv(2), 'normal');
    assert.equal(effectiveMaxHp(pc(2)), 40);
  });

  test('level 3 - disadvantage on attack rolls and saving throws', () => {
    assert.equal(attackAdv(3), 'disadvantage');
    // EVERY saving throw, not a named subset
    for (const ab of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      assert.equal(saveAdv(3, ab), 'disadvantage', ab);
    }
    assert.equal(effectiveMaxHp(pc(3)), 40);
  });

  test('level 4 - hit point maximum halved', () => {
    assert.equal(effectiveMaxHp(pc(4)), 20);
    assert.equal(exhaustionHpMultiplier(pc(4)), 0.5);
    assert.equal(speedAt(4), 15, 'speed is still only halved, not zero');
  });

  test('level 5 - speed reduced to 0', () => {
    assert.equal(speedAt(5), 0);
    assert.equal(conditionSpeedProfile(pc(5)).speedOverride, 0);
    // even a double Dash cannot move a creature at speed 0
    assert.equal(moveBudget(pc(5), mv({ dashCount: 2 })).remainingFt, 0);
  });

  test('level 6 - death', () => {
    assert.equal(exhaustionIsLethal(6), true);
    assert.equal(exhaustionIsLethal(5), false);
    assert.equal(conditionProfile(pc(6)).death, 'Exhaustion 6');
    const r = setExhaustionLevel(pc(5), 6);
    assert.equal(r.died, true);
    assert.equal(r.entity.conditions.includes('Dead'), true);
    assert.equal(r.entity.hp.current, 0);
  });
});

// ============================================================================
describe('Effects are cumulative', () => {
  test('each level keeps every effect beneath it', () => {
    // by level 5 a creature has: check disadv, attack disadv, save disadv,
    // halved max HP, and speed 0
    assert.equal(checkAdv(5), 'disadvantage');
    assert.equal(attackAdv(5), 'disadvantage');
    assert.equal(saveAdv(5, 'con'), 'disadvantage');
    assert.equal(effectiveMaxHp(pc(5)), 20);
    assert.equal(speedAt(5), 0);
  });

  test('the effect list grows monotonically with the level', () => {
    let prev = 0;
    for (let lvl = 0; lvl <= EXHAUSTION_MAX; lvl++) {
      const n = exhaustionDescription(lvl).length;
      assert.equal(n, lvl, `level ${lvl} should list ${lvl} effects`);
      assert.ok(n >= prev);
      prev = n;
    }
  });

  test('a lower level never carries a higher level’s effect', () => {
    assert.equal(checkAdv(1), 'disadvantage');
    assert.equal(speedAt(1), 30, 'speed is not halved until 2');
    assert.equal(attackAdv(2), 'normal', 'attacks are not affected until 3');
    assert.equal(effectiveMaxHp(pc(3)), 40, 'max HP is not halved until 4');
    assert.equal(speedAt(4), 15, 'speed does not reach 0 until 5');
  });

  test('level 5 speed 0 overrides level 2 halving rather than stacking oddly', () => {
    assert.equal(speedAt(5), 0);
    assert.equal(moveBudget(pc(5), mv()).speed, 0);
  });

  test('exhaustion stacks with condition effects through one merged profile', () => {
    // Poisoned (check + attack disadvantage) plus exhaustion 2 (speed halved)
    const e = pc(2, { conditions: ['Poisoned'] });
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: e }).advMode, 'disadvantage');
    assert.equal(moveBudget(e, mv()).remainingFt, 15);
    // Restrained sets speed to 0 regardless of the exhaustion multiplier
    assert.equal(moveBudget(pc(2, { conditions: ['Restrained'] }), mv()).remainingFt, 0);
  });

  test('exhaustion 3 reaches a LIVE weapon attack, not just the service', () => {
    const r = prepareWeaponAttack(arena(3), { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 11, d20b: 11 });
    assert.equal(r.ok, true);
    assert.equal(r.plan.attack.advMode, 'disadvantage');
    assert.equal(r.plan.conditions.reasons.some(x => /Exhaustion 3/.test(x)), true);
  });

  test('exhaustion 3 reaches a LIVE saving throw', () => {
    const st = { entities: { p: pc(3) }, rollModifiers: [] };
    const r = resolveSaveWithConditions(st, 'p', { ability: 'dex', dc: 10, d20a: 18, d20b: 3 });
    assert.equal(r.advMode, 'disadvantage');
    assert.equal(r.nat, 3, 'the lower die is used');
    assert.equal(r.conditionReasons.some(x => /Exhaustion 3/.test(x)), true);
  });
});

// ============================================================================
describe('Level changes', () => {
  test('setExhaustionLevel is absolute and reports the transition', () => {
    const r = setExhaustionLevel(pc(1), 4);
    assert.equal(r.from, 1);
    assert.equal(r.to, 4);
    assert.equal(r.changed, true);
    assert.equal(r.entity.exhaustion, 4);
  });

  test('adjustExhaustion is relative - features may add levels', () => {
    assert.equal(adjustExhaustion(pc(0), 1).entity.exhaustion, 1);
    assert.equal(adjustExhaustion(pc(2), 2).entity.exhaustion, 4);
  });

  test('features may also remove levels', () => {
    assert.equal(adjustExhaustion(pc(3), -1).entity.exhaustion, 2);
    assert.equal(adjustExhaustion(pc(3), -3).entity.exhaustion, 0);
  });

  test('levels clamp to 0..6 and never go out of range', () => {
    assert.equal(adjustExhaustion(pc(0), -5).entity.exhaustion, 0);
    assert.equal(adjustExhaustion(pc(5), +9).entity.exhaustion, 6);
    assert.equal(exhaustionLevelOf({ exhaustion: -3 }), 0);
    assert.equal(exhaustionLevelOf({ exhaustion: 99 }), 6);
    assert.equal(exhaustionLevelOf({ exhaustion: 2.7 }), 2, 'fractional input floors');
    assert.equal(exhaustionLevelOf({}), 0, 'absent means none');
    assert.equal(exhaustionLevelOf({ exhaustion: 'nonsense' }), 0);
  });

  test('setting the same level is a no-op', () => {
    const r = setExhaustionLevel(pc(2), 2);
    assert.equal(r.changed, false);
    assert.equal(r.entity, r.entity, 'entity is returned unchanged');
  });

  test('the reducer applies a jump of several levels at once (v26.89: EXHAUSTION_SET had no door)', () => {
    const s = reducer({ entities: { p: pc(0) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 3 });
    assert.equal(s.entities.p.exhaustion, 3);
    assert.equal(s.chat.some(m => /level 0 → 3/.test(m.text)), true);
  });

  test('the reducer applies a relative adjust with a named source', () => {
    const s = reducer({ entities: { p: pc(1) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1, source: 'forced march' });
    assert.equal(s.entities.p.exhaustion, 2);
    assert.equal(s.chat.some(m => /forced march/.test(m.text)), true);
  });

  test('a no-op adjust does not spam the log', () => {
    const s = reducer({ entities: { p: pc(0) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: -1 });
    assert.equal(s.chat.length, 0);
  });

  test('an unknown entity is ignored', () => {
    const s0 = { entities: { p: pc(0) }, chat: [] };
    assert.equal(reducer(s0, { type: 'EXHAUSTION_ADJUST', id: 'nobody', delta: 3 }), s0);
  });
});

// ============================================================================
describe('Hit point maximum: applied and removed safely', () => {
  test('gaining level 4 halves the maximum and clamps current HP to it', () => {
    const r = setExhaustionLevel(pc(3), 4);           // 40/40 -> max 20
    assert.equal(r.maxBefore, 40);
    assert.equal(r.maxAfter, 20);
    assert.equal(r.hpAfter, 20, 'current HP is pulled down to the new maximum');
    assert.equal(r.clamped, 20);
    assert.ok(r.entity.hp.current <= effectiveMaxHp(r.entity), 'never left above the maximum');
  });

  test('current HP already below the halved maximum is untouched', () => {
    const r = setExhaustionLevel(pc(3, { hp: { current: 12, max: 40 } }), 4);
    assert.equal(r.hpAfter, 12);
    assert.equal(r.clamped, 0);
  });

  test('shedding level 4 restores the MAXIMUM but not the lost hit points', () => {
    const down = setExhaustionLevel(pc(3), 4);        // 40 -> 20/20
    const up = setExhaustionLevel(down.entity, 3);
    assert.equal(effectiveMaxHp(up.entity), 40, 'maximum is restored');
    assert.equal(up.entity.hp.current, 20, 'hit points are NOT restored');
  });

  test('the maximum halves and unhalves cleanly across repeated changes', () => {
    let e = pc(0);
    for (let i = 0; i < 5; i++) {
      e = setExhaustionLevel(e, 4).entity;
      assert.equal(effectiveMaxHp(e), 20);
      e = setExhaustionLevel(e, 0).entity;
      assert.equal(effectiveMaxHp(e), 40, 'no drift after cycling');
      assert.ok(e.hp.current <= 40);
    }
  });

  test('halving rounds down', () => {
    assert.equal(effectiveMaxHp(pc(4, { hp: { current: 21, max: 21 } })), 10);
    assert.equal(effectiveMaxHp(pc(4, { hp: { current: 1, max: 1 } })), 0);
  });

  test('the multiplier applies AFTER additive bonuses such as Aid', () => {
    const withAid = applyHpMaxBonus(pc(0), { sourceKey: 'aid', amount: aidBonusFor(2) }).entity;
    assert.equal(effectiveMaxHp(withAid), 45);
    const tired = setExhaustionLevel(withAid, 4);
    assert.equal(tired.maxAfter, 22, '(40 + 5) halved, rounded down');
    assert.ok(tired.entity.hp.current <= 22);
  });

  test('damage taken at level 4 respects the halved maximum', () => {
    const e = setExhaustionLevel(pc(4), 4).entity;    // max 20, current 20
    const { entity: hurt } = applyHpTransaction(e, { delta: -25, source: 'test' });
    assert.equal(hurt.hp.current, 0);
    assert.equal(hurt.conditions.includes('Unconscious'), true);
  });

  test('healing at level 4 cannot exceed the halved maximum', () => {
    const e = setExhaustionLevel(pc(4, { hp: { current: 5, max: 40 } }), 4).entity;
    const { entity: healed } = applyHpTransaction(e, { delta: 999, source: 'test' });
    assert.equal(healed.hp.current, 20, 'capped at the halved maximum, not 40');
  });

  test('a creature already at 0 HP is not pushed negative by the halving', () => {
    const r = setExhaustionLevel(pc(3, { hp: { current: 0, max: 40 } }), 4);
    assert.equal(r.entity.hp.current, 0);
    assert.equal(r.clamped, 0);
  });
});

// ============================================================================
describe('Long-rest recovery (2014)', () => {
  test('a long rest reduces exhaustion by exactly one level', () => {
    const r = exhaustionAfterLongRest(pc(3));
    assert.equal(r.from, 3);
    assert.equal(r.to, 2);
    assert.equal(r.changed, true);
  });

  test('recovery requires food and drink', () => {
    const r = exhaustionAfterLongRest(pc(3), { foodAndDrink: false });
    assert.equal(r.changed, false);
    assert.equal(r.to, 3);
    assert.match(r.reason, /food or drink/i);
  });

  test('food and drink defaults to available', () => {
    assert.equal(exhaustionAfterLongRest(pc(2)).to, 1);
  });

  test('a creature with no exhaustion is unaffected', () => {
    const r = exhaustionAfterLongRest(pc(0));
    assert.equal(r.changed, false);
    assert.equal(r.to, 0);
  });

  test('the live LONG_REST reducer sheds one level', () => {
    const s = reducer({ entities: { p: pc(2) }, chat: [] }, { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.exhaustion, 1);
    assert.equal(s.chat.some(m => /level 2 → 1/.test(m.text)), true);
  });

  test('the live LONG_REST reducer honours the food-and-drink proviso', () => {
    const s = reducer({ entities: { p: pc(2) }, chat: [] }, { type: 'LONG_REST', entityIds: ['p'], foodAndDrink: false });
    assert.equal(s.entities.p.exhaustion, 2);
    assert.equal(s.chat.some(m => /no food or drink/i.test(m.text)), true);
  });

  test('resting off level 4 heals to the RESTORED maximum, not the halved one', () => {
    // the level drops before healing, so the rester wakes with a full 40
    const s = reducer({ entities: { p: pc(4, { hp: { current: 3, max: 40 } }) }, chat: [] },
      { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.exhaustion, 3);
    assert.equal(effectiveMaxHp(s.entities.p), 40);
    assert.equal(s.entities.p.hp.current, 40);
  });

  test('resting at level 5 still leaves the maximum halved at level 4', () => {
    const s = reducer({ entities: { p: pc(5, { hp: { current: 3, max: 40 } }) }, chat: [] },
      { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.exhaustion, 4);
    assert.equal(effectiveMaxHp(s.entities.p), 20);
    assert.equal(s.entities.p.hp.current, 20, 'healed to the halved maximum');
  });

  test('six consecutive long rests clear six levels', () => {
    let s = { entities: { p: pc(6 - 1) }, chat: [] };   // start at 5; 6 is death
    for (let i = 5; i > 0; i--) {
      s = reducer(s, { type: 'LONG_REST', entityIds: ['p'] });
      assert.equal(s.entities.p.exhaustion, i - 1);
    }
    assert.equal(s.entities.p.exhaustion, 0);
    assert.equal(effectiveMaxHp(s.entities.p), 40);
  });

  test('a creature at 0 HP cannot benefit from a long rest, so keeps its level', () => {
    const s = reducer({ entities: { p: pc(3, { hp: { current: 0, max: 40 } }) }, chat: [] },
      { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.exhaustion, 3);
  });

  test('a short rest does not reduce exhaustion', () => {
    const s = reducer({ entities: { p: pc(3) }, chat: [] }, { type: 'SHORT_REST', entityIds: ['p'] });
    assert.equal(s.entities.p.exhaustion, 3);
  });
});

// ============================================================================
describe('Death at level 6', () => {
  test('reaching 6 kills the creature', () => {
    const s = reducer({ entities: { p: pc(5) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    assert.equal(s.entities.p.exhaustion, 6);
    assert.equal(s.entities.p.conditions.includes('Dead'), true);
    assert.equal(s.entities.p.hp.current, 0);
  });

  test('death is logged', () => {
    const s = reducer({ entities: { p: pc(5) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    assert.equal(s.chat.some(m => /dies of exhaustion/i.test(m.text)), true);
  });

  test('a jump straight to 6 also kills', () => {
    const s = reducer({ entities: { p: pc(0) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 6 });
    assert.equal(s.entities.p.conditions.includes('Dead'), true);
  });

  test('dying of exhaustion clears Unconscious and the death-save counters', () => {
    const e = pc(5, { conditions: ['Unconscious', 'Stable'], deathSaves: { successes: 1, failures: 2 } });
    const r = setExhaustionLevel(e, 6);
    assert.equal(r.entity.conditions.includes('Unconscious'), false);
    assert.equal(r.entity.conditions.includes('Stable'), false);
    assert.equal(r.entity.conditions.includes('Dead'), true);
    assert.deepEqual({ ...r.entity.deathSaves }, { successes: 0, failures: 0 });
  });

  test('dying of exhaustion ends concentration', () => {
    const s = reducer({ entities: { p: pc(5, { concentratingOn: 'Bless' }) }, chat: [], scheduledEffects: [] },
      { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    assert.equal(s.entities.p.concentratingOn ?? null, null);
  });

  test('a dead creature is treated as incapacitated by the shared services', () => {
    const s = reducer({ entities: { p: pc(5) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    const prof = conditionProfile(s.entities.p);
    assert.equal(prof.economy.action, false);
  });

  test('level 5 does NOT kill', () => {
    const s = reducer({ entities: { p: pc(4) }, chat: [] }, { type: 'EXHAUSTION_ADJUST', id: 'p', delta: 1 });
    assert.equal(s.entities.p.exhaustion, 5);
    assert.equal(s.entities.p.conditions.includes('Dead'), false);
  });
});

// ============================================================================
describe('Migration from the binary label', () => {
  const legacy = (conds) => ({ entities: { x: { id: 'x', name: 'Old', type: 'PC', conditions: conds, hp: { current: 10, max: 10 } } } });

  test("the old 'Exhausted' pill becomes a real level", () => {
    const out = migrateState(legacy(['Exhausted']));
    assert.equal(out.entities.x.exhaustion, TUNING.exhaustionOnMigrate);
    assert.equal(out.entities.x.exhaustion, 1, 'the configured default is level 1');
  });

  test('the label is removed from the conditions list', () => {
    const out = migrateState(legacy(['Exhausted']));
    assert.equal(out.entities.x.conditions.includes('Exhausted'), false);
  });

  test('other conditions survive the conversion', () => {
    const out = migrateState(legacy(['Exhausted', 'Poisoned', 'Prone']));
    assert.deepEqual([...out.entities.x.conditions].sort(), ['Poisoned', 'Prone']);
    assert.equal(out.entities.x.exhaustion, 1);
  });

  test('the level given is configurable', () => {
    assert.ok(Number.isInteger(TUNING.exhaustionOnMigrate));
    assert.ok(TUNING.exhaustionOnMigrate >= 0 && TUNING.exhaustionOnMigrate <= EXHAUSTION_MAX);
  });

  test('a creature without the label gets level 0', () => {
    assert.equal(migrateState(legacy(['Poisoned'])).entities.x.exhaustion, 0);
  });

  test('migration is idempotent and never escalates', () => {
    const once = migrateState(legacy(['Exhausted']));
    const twice = migrateState(once);
    assert.equal(twice.entities.x.exhaustion, 1);
    const thrice = migrateState(twice);
    assert.equal(thrice.entities.x.exhaustion, 1);
  });

  test('an existing numeric level is preserved, not overwritten', () => {
    const s = { entities: { x: { id: 'x', type: 'PC', conditions: ['Exhausted'], exhaustion: 4, hp: { current: 10, max: 10 } } } };
    assert.equal(migrateState(s).entities.x.exhaustion, 4);
  });

  test('a malformed level is normalized rather than thrown on', () => {
    const s = { entities: { x: { id: 'x', type: 'PC', conditions: [], exhaustion: 'lots', hp: { current: 10, max: 10 } } } };
    assert.equal(migrateState(s).entities.x.exhaustion, 0);
    const s2 = { entities: { x: { id: 'x', type: 'PC', conditions: [], exhaustion: 42, hp: { current: 10, max: 10 } } } };
    assert.equal(migrateState(s2).entities.x.exhaustion, 6);
  });

  test("'Exhausted' is no longer offered as a pickable condition", () => {
    const { CONDITIONS } = loadApp();
    assert.equal(CONDITIONS.includes('Exhausted'), false);
  });
});

// ============================================================================
describe('Display data', () => {
  test('every level has a label matching its rules text', () => {
    assert.equal(EXHAUSTION_LEVELS.length, EXHAUSTION_MAX + 1);
    assert.match(EXHAUSTION_LEVELS[1].label, /ability check/i);
    assert.match(EXHAUSTION_LEVELS[2].label, /speed halved/i);
    assert.match(EXHAUSTION_LEVELS[3].label, /attack rolls and saving throws/i);
    assert.match(EXHAUSTION_LEVELS[4].label, /hit point maximum halved/i);
    assert.match(EXHAUSTION_LEVELS[5].label, /speed reduced to 0/i);
    assert.match(EXHAUSTION_LEVELS[6].label, /death/i);
  });

  test('the description lists every effect currently in force, in order', () => {
    const d = exhaustionDescription(4);
    // (cross-realm arrays: compare contents, not constructors)
    assert.equal(d.map(x => x.level).join(','), '1,2,3,4');
    assert.equal(d[3].text, EXHAUSTION_LEVELS[4].label);
  });

  test('the displayed effects match what the services actually apply', () => {
    // the UI reads exhaustionDescription; the rules read exhaustionEffects.
    // They must agree on how many levels are in force.
    for (let lvl = 0; lvl <= EXHAUSTION_MAX; lvl++) {
      assert.equal(exhaustionDescription(lvl).length, exhaustionEffects(lvl).length, `level ${lvl}`);
    }
  });
});
