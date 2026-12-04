'use strict';
// ============================================================================
// LEVEL-UP FLOW & NEWLY WIRED FEATURES (v8.98)
// ----------------------------------------------------------------------------
// The level-up panel is a rendering of `resolveProgression().pending` and the
// helpers it calls, so this suite tests THOSE - a UI test would assert React,
// these assert the behaviour the UI drives. Plus the two features that were
// recorded but inert: Sneak Attack and Reliable Talent.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  applyLevelUp, resolveProgression, classLevelOf, featPrereqMet, FEAT_NAMES,
  featureUsesLeft, featureResource, spendFeatureUse, proficientSkills,
  sneakAttackFor, prepareWeaponAttack, resolveCheckWithConditions, resolveD20,
  skillProfLevel, reducer,
} = loadApp();

const PX = 10;
const PC = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 1,
  stats: { str: 10, dex: 16, con: 12, int: 12, wis: 12, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
const DAGGER = { id: 'w', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, finesse: true, damage: { count: 1, sides: 4, type: 'Piercing' } };
const CLUB = { id: 'c', name: 'Club', category: 'simple', kind: 'melee', reach: 5, damage: { count: 1, sides: 4, type: 'Bludgeoning' } };

function arena(rogue, { ally = true, targetOver = {} } = {}) {
  const tokens = {
    t1: { id: 't1', entityId: 'p', mapId: 'm1', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'd', mapId: 'm1', x: 5 * PX, y: 0 },
  };
  if (ally) tokens.t3 = { id: 't3', entityId: 'ally', mapId: 'm1', x: 6 * PX, y: 0 };
  return {
    currentMapId: 'm1',
    entities: {
      p: { ...rogue, id: 'p', weapons: [DAGGER, CLUB], weaponProfs: { simple: true, martial: true, specific: [] } },
      d: PC({ id: 'd', name: 'Target', type: 'Monster', ac: 10, ...targetOver }),
      ally: PC({ id: 'ally', name: 'Ally', type: 'PC' }),
    },
    tokens, maps: { m1: { id: 'm1' } }, blockZones: {}, rollModifiers: [], claims: {},
  };
}
const rogueAt = (level, choices) => applyLevelUp(PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] }), { level, choices });

// ============================================================================
describe('Level-up flow: what the panel drives', () => {
  test('levelling reports the features gained', () => {
    const e = applyLevelUp(PC({ class: 'Fighter' }), { level: 5 });
    const gained = resolveProgression(e).features.filter(f => f.level === 5).map(f => f.name);
    assert.deepEqual([...gained], ['Extra Attack']);
  });
  test('the panel can preview the NEXT level without applying it', () => {
    const e = PC({ class: 'Fighter', level: 4 });
    const next = (resolveProgression(e).table.levels[5] || []).map(f => f.name);
    assert.deepEqual([...next], ['Extra Attack']);
    assert.equal(classLevelOf(e), 4, 'the character has not levelled');
  });
  test('an ASI level is announced', () => {
    const table = resolveProgression(PC({ class: 'Fighter', level: 3 })).table;
    assert.equal(table.asiLevels.includes(4), true);
  });
  test('a step-by-step level-up resolves every prompt', () => {
    let e = PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] });
    e = applyLevelUp(e, { level: 1, choices: { expertise1: ['Stealth', 'Perception'] } });
    assert.equal(resolveProgression(e).pending.length, 0);
    e = applyLevelUp(e, { level: 3, subclass: 'Thief' });
    assert.equal(resolveProgression(e).pending.length, 0);
    e = applyLevelUp(e, { level: 4, asi: { level: 4, abilities: { dex: 2 } } });
    assert.equal(resolveProgression(e).pending.length, 0);
    assert.equal(e.stats.dex, 18);
  });
  test('skipping a choice leaves it pending, and levelling again does not lose it', () => {
    let e = applyLevelUp(PC({ class: 'Rogue', classSkills: ['Stealth'] }), { level: 1 });
    assert.equal(resolveProgression(e).pending.length, 1);
    e = applyLevelUp(e, { level: 4 });
    const pend = resolveProgression(e).pending;
    assert.equal(pend.some(p => p.id === 'expertise1'), true, 'still owed');
    assert.equal(pend.some(p => p.kind === 'asi'), true, 'and the new one');
  });
  test('the expertise pool is what the character is actually proficient in', () => {
    const e = PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'], background: 'Urchin' });
    const pool = proficientSkills(e);
    assert.equal(pool.includes('Stealth'), true);
    assert.equal(pool.includes('Arcana'), false);
  });
  test('feat options report why an illegal one is illegal', () => {
    const e = PC({ class: 'Fighter', armorProfs: { light: true, medium: false, heavy: false, shield: true } });
    const bad = featPrereqMet(e, 'Heavy Armor Master');
    assert.equal(bad.ok, false);
    assert.match(bad.reason, /heavy armour proficiency/);
    assert.equal(featPrereqMet(e, 'Alert').ok, true);
  });
  test('every listed feat can be evaluated without throwing', () => {
    for (const f of FEAT_NAMES) assert.equal(typeof featPrereqMet(PC(), f).ok, 'boolean', f);
  });
  test('a class with no table is reported, not crashed on', () => {
    const p = resolveProgression(PC({ class: 'Artificer', level: 5 }));
    assert.equal(p.table, null);
    assert.equal(p.pending.length, 0);
  });
  test('resource Use and Reset are reachable from the panel’s helpers', () => {
    let e = applyLevelUp(PC({ class: 'Fighter' }), { level: 2 });
    e = spendFeatureUse(e, 'actionSurge').entity;
    assert.equal(featureUsesLeft(e, 'actionSurge'), 0);
    e = { ...e, featureUses: { ...e.featureUses, actionSurge: { ...featureResource(e, 'actionSurge'), used: 0 } } };
    assert.equal(featureUsesLeft(e, 'actionSurge'), 1);
  });
  test('levelling to 20 stops there', () => {
    assert.equal(classLevelOf(applyLevelUp(PC({ class: 'Fighter', level: 20 }), { level: 21 })), 20);
  });
});

// ============================================================================
describe('Sneak Attack is applied, not merely recorded', () => {
  test('an adjacent ally qualifies it', () => {
    const r = prepareWeaponAttack(arena(rogueAt(5)), { attackerId: 'p', targetId: 'd', weaponId: 'w', isDM: true, d20a: 15 });
    assert.equal(r.plan.sneakAttack.eligible, true);
    assert.equal(r.plan.sneakAttack.dice, 3, '3d6 at level 5');
    assert.match(r.plan.sneakAttack.reason, /ally is adjacent/);
  });
  test('without an ally or advantage it does not apply', () => {
    const r = prepareWeaponAttack(arena(rogueAt(5), { ally: false }), { attackerId: 'p', targetId: 'd', weaponId: 'w', isDM: true, d20a: 15 });
    assert.equal(r.plan.sneakAttack, null);
  });
  test('advantage qualifies it on its own', () => {
    const s = arena(rogueAt(5), { ally: false, targetOver: { conditions: ['Blinded'] } });
    const r = prepareWeaponAttack(s, { attackerId: 'p', targetId: 'd', weaponId: 'w', isDM: true, d20a: 15, d20b: 15 });
    assert.equal(r.plan.attack.advMode, 'advantage');
    assert.equal(r.plan.sneakAttack.eligible, true);
  });
  test('disadvantage denies it even with an adjacent ally', () => {
    const rogue = { ...rogueAt(5), conditions: ['Poisoned'] };
    const out = sneakAttackFor(arena(rogue), { attackerId: 'p', targetId: 'd', weapon: DAGGER, advMode: 'disadvantage' });
    assert.equal(out.eligible, false);
    assert.match(out.reason, /disadvantage/);
  });
  test('it needs a finesse or ranged weapon', () => {
    const out = sneakAttackFor(arena(rogueAt(5)), { attackerId: 'p', targetId: 'd', weapon: CLUB });
    assert.equal(out.eligible, false);
    assert.match(out.reason, /finesse or ranged/);
  });
  test('it can only be used once per turn', () => {
    const out = sneakAttackFor(arena(rogueAt(5)), { attackerId: 'p', targetId: 'd', weapon: DAGGER, alreadyUsed: true });
    assert.equal(out.eligible, false);
    assert.match(out.reason, /already used/);
  });
  test('an incapacitated ally does not qualify it', () => {
    const s = arena(rogueAt(5));
    s.entities.ally = { ...s.entities.ally, conditions: ['Unconscious'] };
    assert.equal(sneakAttackFor(s, { attackerId: 'p', targetId: 'd', weapon: DAGGER }).eligible, false);
  });
  test('a non-Rogue never gets it', () => {
    const s = arena(applyLevelUp(PC({ class: 'Fighter' }), { level: 5 }));
    assert.equal(sneakAttackFor(s, { attackerId: 'p', targetId: 'd', weapon: DAGGER }).eligible, false);
  });
  test('the dice scale with rogue level through the live attack', () => {
    for (const [lvl, dice] of [[1, 1], [5, 3], [11, 6], [20, 10]]) {
      const r = prepareWeaponAttack(arena(rogueAt(lvl)), { attackerId: 'p', targetId: 'd', weaponId: 'w', isDM: true, d20a: 15 });
      assert.equal(r.plan.sneakAttack.dice, dice, `level ${lvl}`);
    }
  });
});

// ============================================================================
describe('Reliable Talent is applied', () => {
  const rt = (level) => applyLevelUp(PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] }), { level });
  const st = (e) => ({ entities: { p: e }, rollModifiers: [] });

  test('a proficient check treats a low roll as 10', () => {
    const r = resolveCheckWithConditions(st(rt(11)), 'p', { skill: 'Stealth', dc: 15, d20a: 3 });
    assert.equal(r.nat, 10);
    assert.equal(r.rawNat, 3);
    assert.equal(r.floored, true);
  });
  test('a roll above the floor is untouched', () => {
    const r = resolveCheckWithConditions(st(rt(11)), 'p', { skill: 'Stealth', dc: 15, d20a: 14 });
    assert.equal(r.nat, 14);
    assert.equal(r.floored, false);
  });
  test('an unproficient check is NOT floored', () => {
    assert.equal(resolveCheckWithConditions(st(rt(11)), 'p', { skill: 'Arcana', dc: 15, d20a: 3 }).nat, 3);
  });
  test('it does not apply before level 11', () => {
    assert.equal(resolveCheckWithConditions(st(rt(10)), 'p', { skill: 'Stealth', dc: 15, d20a: 3 }).nat, 3);
  });
  test('it applies after advantage, not before', () => {
    const e = { ...rt(11), conditions: ['Poisoned'] };   // disadvantage
    const r = resolveCheckWithConditions(st(e), 'p', { skill: 'Stealth', dc: 15, d20a: 18, d20b: 2 });
    assert.equal(r.advMode, 'disadvantage');
    assert.equal(r.rawNat, 2, 'the lower die was taken');
    assert.equal(r.nat, 10, 'then floored');
  });
  test('the floor never lowers a roll', () => {
    const r = resolveD20(rt(11), { kind: 'skill', skill: 'Stealth', d20a: 19, d20Floor: 10 });
    assert.equal(r.nat, 19);
  });
  test('saving throws are not floored', () => {
    const { resolveSaveWithConditions } = loadApp();
    assert.equal(resolveSaveWithConditions(st(rt(11)), 'p', { ability: 'dex', dc: 15, d20a: 3 }).nat, 3);
  });
  test('expertise and the floor compose', () => {
    const e = applyLevelUp(PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] }),
      { level: 11, choices: { expertise1: ['Stealth', 'Perception'] } });
    assert.equal(skillProfLevel(e, 'Stealth'), 'expertise');
    const r = resolveCheckWithConditions(st(e), 'p', { skill: 'Stealth', dc: 15, d20a: 1 });
    assert.equal(r.nat, 10);
    assert.equal(r.total, 10 + 3 + 4 * 2, 'dex +3, expertise 2 × prof 4');
  });
});

// ============================================================================
describe('Regression', () => {
  test('a non-rogue attack plan carries no sneak attack', () => {
    const s = arena(applyLevelUp(PC({ class: 'Fighter' }), { level: 5 }));
    assert.equal(prepareWeaponAttack(s, { attackerId: 'p', targetId: 'd', weaponId: 'w', isDM: true }).plan.sneakAttack, null);
  });
  test('the d20 floor is off by default', () => {
    assert.equal(resolveD20(PC(), { kind: 'skill', skill: 'Stealth', d20a: 2 }).nat, 2);
    assert.equal(resolveD20(PC(), { kind: 'skill', skill: 'Stealth', d20a: 2 }).floored, false);
  });
  test('LEVEL_UP through the reducer still works end to end', () => {
    const out = reducer({ entities: { p: PC({ class: 'Rogue', classSkills: ['Stealth'] }) }, chat: [] },
      { type: 'LEVEL_UP', id: 'p', level: 11 });
    assert.equal(classLevelOf(out.entities.p), 11);
    assert.equal(resolveProgression(out.entities.p).grants.reliableTalentFloor, 10);
  });
});

// ============================================================================
// THE REDUCER KEEPS THE ASI (v19.5)
// ----------------------------------------------------------------------------
// v19.4 rewrote `LEVEL_UP` to use `addClassLevel` and silently dropped
// `action.asi`. Levelling into an ASI level through the Build tab lost the
// ability increase and the feat, and nothing failed - the suite exercised the
// ASI path only through `applyLevelUp`, the builder, never through the reducer.
//
// The rule lives in `applyAsiChoice` now, shared by both.
// ============================================================================
const asiArena = (over = {}) => {
  const st = { entities: { e: { id: 'e', name: 'Wren', type: 'PC', conditions: [],
    hp: { current: 10, max: 10 },
    stats: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    class: 'Fighter', level: 3, classes: [{ class: 'Fighter', level: 3 }], ...over } },
    chat: [] };
  return st;
};
const levelWith = (action) => reducer(asiArena(),
  { type: 'LEVEL_UP', id: 'e', className: 'Fighter', ...action }).entities.e;

test('ASI: an ability bump reaches the entity', () => {
  const e = levelWith({ asi: { level: 4, abilities: { str: 2 } } });
  assert.equal(e.stats.str, 16, 'the ability increase was dropped');
});

test('ASI: the choice is recorded against its level', () => {
  const e = levelWith({ asi: { level: 4, abilities: { str: 2 } } });
  assert.deepEqual({ ...(e.asiChoices || {})[4] }, { level: 4, abilities: { str: 2 } });
});

test('ASI: a feat is recorded too', () => {
  const e = levelWith({ asi: { level: 4, feat: 'Observant' } });
  assert.equal((e.asiChoices || {})[4].feat, 'Observant');
});

test('ASI: a bump is capped at 20', () => {
  const e = reducer(asiArena({ stats: { str: 19, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } }),
    { type: 'LEVEL_UP', id: 'e', className: 'Fighter', asi: { level: 4, abilities: { str: 2 } } })
    .entities.e;
  assert.equal(e.stats.str, 20);
});

test('ASI: levelling without one changes no ability', () => {
  const e = levelWith({});
  assert.equal(e.stats.str, 14);
  assert.deepEqual({ ...(e.asiChoices || {}) }, {});
});

test('ASI: the builder and the reducer agree', () => {
  // one rule: applyLevelUp and the reducer both go through applyAsiChoice
  const viaReducer = levelWith({ asi: { level: 4, abilities: { dex: 2 } } });
  const viaBuilder = applyLevelUp(asiArena().entities.e,
    { level: 4, asi: { level: 4, abilities: { dex: 2 } } });
  assert.equal(viaReducer.stats.dex, viaBuilder.stats.dex);
  assert.deepEqual({ ...viaReducer.asiChoices[4] }, { ...viaBuilder.asiChoices[4] });
});
