'use strict';
// ============================================================================
// LEVEL PROGRESSION (2014)
// ----------------------------------------------------------------------------
// The framework, then one block per representative feature proving it reaches
// the live rules through the shared services (attacksPerAction,
// resolveArmorClass, moveBudget, skillProfLevel, passivePerception,
// resolveSaveWithConditions) rather than by reading CLASS_PROGRESSION back.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  CLASS_PROGRESSION, PROGRESSION_CLASSES, FEATS, FEAT_NAMES,
  SNEAK_ATTACK_DICE, RAGE_USES, RAGE_DAMAGE, ASI_FIGHTER,
  classLevelOf, resolveProgression, applyLevelUp, migrateProgression,
  serializeProgression, applyProgressionState,
  featureResource, featureUsesLeft, spendFeatureUse, restoreFeatureUses,
  featsOf, hasFeat, featPassiveBonus, featHpMaxBonus, featPrereqMet,
  attacksPerAction, resolveArmorClass, moveBudget, skillProfLevel,
  passivePerception, effectiveMaxHp, resolveSaveWithConditions, reducer,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const PC = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 1,
  stats: { str: 14, dex: 16, con: 14, int: 12, wis: 14, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  hitDicePools: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
const at = (cls, level, opts = {}) => applyLevelUp(PC({ class: cls, ...opts.entity }), { level, ...opts });
const S = (e) => ({ entities: { p: e }, chat: [] });
const mv = () => ({ mode: 'walk', usedFt: 0, dashCount: 0 });

// ============================================================================
describe('Framework: the progression table', () => {
  test('every class table is well formed', () => {
    for (const c of PROGRESSION_CLASSES) {
      const t = CLASS_PROGRESSION[c];
      assert.ok(t.levels, `${c} has levels`);
      assert.ok(Array.isArray(t.asiLevels) && t.asiLevels.length, `${c} has ASI levels`);
      for (const [L, feats] of Object.entries(t.levels)) {
        assert.ok(Number(L) >= 1 && Number(L) <= 20, `${c} level ${L}`);
        for (const f of feats) {
          assert.ok(f.id && f.name, `${c} ${L}: id and name`);
          if (f.resource) assert.ok(f.resource.id && f.resource.recharge, `${c} ${f.id}: resource shape`);
        }
      }
    }
  });
  test('feature ids are unique across a class and its subclasses', () => {
    for (const c of PROGRESSION_CLASSES) {
      const seen = new Set();
      const walk = (t) => { for (const fs of Object.values(t.levels || {})) for (const f of fs) {
        assert.equal(seen.has(f.id), false, `duplicate ${f.id}`); seen.add(f.id);
      } };
      walk(CLASS_PROGRESSION[c]);
      for (const s of Object.values(CLASS_PROGRESSION[c].subclasses || {})) walk(s);
    }
  });
  test('features are collected up to the character level, not beyond', () => {
    const p = resolveProgression(PC({ class: 'Fighter', level: 4 }));
    assert.equal(p.featureIds.has('fighter:action-surge'), true);
    assert.equal(p.featureIds.has('fighter:extra-attack'), false, 'level 5 not yet reached');
  });
  test('a feature that replaces another removes it', () => {
    const p = resolveProgression(PC({ class: 'Fighter', level: 11 }));
    assert.equal(p.featureIds.has('fighter:extra-attack-2'), true);
    assert.equal(p.featureIds.has('fighter:extra-attack'), false, 'superseded');
  });
  test('an unknown class has no progression but does not throw', () => {
    const p = resolveProgression(PC({ class: 'Beastmaster', level: 5 }));
    isEmpty(p.features);
    assert.equal(p.table, null);
  });
  test('level clamps to 1..20', () => {
    assert.equal(classLevelOf({ level: 0 }), 1);
    assert.equal(classLevelOf({ level: 99 }), 20);
    assert.equal(classLevelOf({}), 1);
  });
});

// ============================================================================
describe('Framework: subclass selection', () => {
  test('a subclass is pending at the class’s subclass level', () => {
    const p = resolveProgression(PC({ class: 'Fighter', level: 3 }));
    const pend = p.pending.find(x => x.kind === 'subclass');
    assert.ok(pend);
    assert.equal(pend.level, 3);
    assert.ok(pend.from.includes('Eldritch Knight'));
  });
  test('it is not pending before that level', () => {
    assert.equal(resolveProgression(PC({ class: 'Fighter', level: 2 })).pending.some(x => x.kind === 'subclass'), false);
  });
  test('choosing one clears the prompt and adds its features', () => {
    const e = at('Fighter', 3, { subclass: 'Champion' });
    const p = resolveProgression(e);
    assert.equal(p.pending.some(x => x.kind === 'subclass'), false);
    assert.equal(p.featureIds.has('champion:improved-critical'), true);
  });
  test('subclass features respect level too', () => {
    assert.equal(resolveProgression(at('Fighter', 3, { subclass: 'Champion' })).featureIds.has('champion:remarkable-athlete'), false);
    assert.equal(resolveProgression(at('Fighter', 7, { subclass: 'Champion' })).featureIds.has('champion:remarkable-athlete'), true);
  });
  test('a subclass feature reaches the live rules', () => {
    // Champion 7 grants Remarkable Athlete, a half-proficiency feature
    const e = at('Fighter', 7, { subclass: 'Champion' });
    assert.equal(e.halfProficiency, 'remarkableAthlete');
  });
});

// ============================================================================
describe('Framework: ASIs, feats and prerequisites', () => {
  test('an ASI is pending at each of the class’s ASI levels', () => {
    const p = resolveProgression(PC({ class: 'Fighter', level: 6 }));
    const asis = p.pending.filter(x => x.kind === 'asi');
    assert.equal(asis.length, 2, 'levels 4 and 6');
    assert.equal(p.asiCount, 2);
  });
  test('Fighter gets more ASIs than the standard progression', () => {
    assert.ok(ASI_FIGHTER.includes(6));
    assert.equal(resolveProgression(PC({ class: 'Barbarian', level: 6 })).asiCount, 1);
  });
  test('taking ability bumps raises the scores and clears the prompt', () => {
    const e = at('Fighter', 4, { asi: { level: 4, abilities: { str: 2 } } });
    assert.equal(e.stats.str, 16);
    assert.equal(resolveProgression(e).pending.some(x => x.kind === 'asi'), false);
  });
  test('ability scores cap at 20', () => {
    const e = applyLevelUp(PC({ class: 'Fighter', stats: { str: 19, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } }),
      { level: 4, asi: { level: 4, abilities: { str: 2 } } });
    assert.equal(e.stats.str, 20);
  });
  test('taking a feat instead is recorded', () => {
    const e = at('Fighter', 4, { asi: { level: 4, feat: 'Alert' } });
    assert.equal(hasFeat(e, 'Alert'), true);
    assert.equal(featsOf(e)[0].level, 4);
  });
  test('prerequisites are enforced', () => {
    const plain = PC({ class: 'Fighter', armorProfs: { light: true, medium: false, heavy: false, shield: true } });
    assert.equal(featPrereqMet(plain, 'Heavy Armor Master').ok, false);
    const heavy = PC({ class: 'Fighter', armorProfs: { light: true, medium: true, heavy: true, shield: true } });
    assert.equal(featPrereqMet(heavy, 'Heavy Armor Master').ok, true);
  });
  test('an unknown feat is refused', () => {
    assert.equal(featPrereqMet(PC(), 'Nonsense').ok, false);
  });
  test('every feat is well formed', () => {
    for (const n of FEAT_NAMES) {
      assert.ok(FEATS[n].desc, `${n} has a description`);
      assert.ok(FEATS[n].effects || FEATS[n].grants, `${n} does something`);
    }
  });
});

// ============================================================================
describe('Framework: feature resources and recharge', () => {
  test('a resource pool is created at the right size', () => {
    const e = at('Fighter', 2);
    assert.equal(featureResource(e, 'actionSurge').max, 1);
    assert.equal(featureUsesLeft(e, 'actionSurge'), 1);
  });
  test('a scaling resource sizes to level', () => {
    assert.equal(featureUsesLeft(at('Monk', 5), 'ki'), 5);
    assert.equal(featureUsesLeft(at('Monk', 9), 'ki'), 9);
    assert.equal(featureUsesLeft(at('Barbarian', 3), 'rage'), 3);
    assert.equal(featureUsesLeft(at('Barbarian', 20), 'rage'), 99);
  });
  test('a replacing feature resizes the pool', () => {
    assert.equal(featureUsesLeft(at('Fighter', 17), 'actionSurge'), 2);
  });
  test('spending reduces the pool', () => {
    const e = at('Fighter', 2);
    const r = spendFeatureUse(e, 'actionSurge');
    assert.equal(r.ok, true);
    assert.equal(featureUsesLeft(r.entity, 'actionSurge'), 0);
  });
  test('spending past empty is refused', () => {
    let e = at('Fighter', 2);
    e = spendFeatureUse(e, 'actionSurge').entity;
    const r = spendFeatureUse(e, 'actionSurge');
    assert.equal(r.ok, false);
    assert.match(r.reason, /no uses left/);
  });
  test('a short rest restores short-rest resources', () => {
    let e = at('Fighter', 2);
    e = spendFeatureUse(e, 'actionSurge').entity;
    const out = reducer(S(e), { type: 'SHORT_REST', entityIds: ['p'] });
    assert.equal(featureUsesLeft(out.entities.p, 'actionSurge'), 1);
  });
  test('a short rest does NOT restore long-rest resources', () => {
    let e = at('Barbarian', 3);
    e = spendFeatureUse(e, 'rage').entity;
    const out = reducer(S(e), { type: 'SHORT_REST', entityIds: ['p'] });
    assert.equal(featureUsesLeft(out.entities.p, 'rage'), 2);
  });
  test('a long rest restores both', () => {
    let e = at('Barbarian', 3);
    e = spendFeatureUse(e, 'rage', 3).entity;
    const out = reducer(S(e), { type: 'LONG_REST', entityIds: ['p'] });
    assert.equal(featureUsesLeft(out.entities.p, 'rage'), 3);
  });
  test('the reducer spends a use and logs it', () => {
    const out = reducer(S(at('Fighter', 2)), { type: 'FEATURE_USE', id: 'p', featureId: 'actionSurge' });
    assert.equal(featureUsesLeft(out.entities.p, 'actionSurge'), 0);
    assert.equal(out.chat.some(m => /Action Surge \(0 of 1 left\)/.test(m.text)), true);
  });
  test('resizing a pool preserves what was spent', () => {
    let e = at('Monk', 5);
    e = spendFeatureUse(e, 'ki', 3).entity;
    const up = applyLevelUp(e, { level: 9 });
    assert.equal(featureResource(up, 'ki').max, 9);
    assert.equal(featureUsesLeft(up, 'ki'), 6, '3 still spent');
  });
});

// ============================================================================
describe('Fighter: Extra Attack', () => {
  test('one attack before level 5', () => assert.equal(attacksPerAction(at('Fighter', 4)), 1));
  test('two at level 5', () => assert.equal(attacksPerAction(at('Fighter', 5)), 2));
  test('three at 11, four at 20', () => {
    assert.equal(attacksPerAction(at('Fighter', 11)), 3);
    assert.equal(attacksPerAction(at('Fighter', 20)), 4);
  });
  test('it does not stack with the replaced feature', () => {
    assert.equal(attacksPerAction(at('Fighter', 11)), 3, 'not 1 + 1 + 2');
  });
  test('an explicit monster override still wins', () => {
    assert.equal(attacksPerAction({ ...at('Fighter', 20), attacksPerAction: 2 }), 2);
  });
  test('Barbarian and Monk get it at 5 too', () => {
    assert.equal(attacksPerAction(at('Barbarian', 5)), 2);
    assert.equal(attacksPerAction(at('Monk', 5)), 2);
  });
});

// ============================================================================
describe('Fighter: Action Surge', () => {
  test('gained at level 2 with one short-rest use', () => {
    const e = at('Fighter', 2);
    assert.equal(resolveProgression(e).featureIds.has('fighter:action-surge'), true);
    assert.equal(featureResource(e, 'actionSurge').recharge, 'short');
  });
  test('not present at level 1', () => {
    assert.equal(featureResource(at('Fighter', 1), 'actionSurge'), null);
  });
  test('two uses from level 17', () => assert.equal(featureUsesLeft(at('Fighter', 17), 'actionSurge'), 2));
});

// ============================================================================
describe('Rogue: Expertise', () => {
  const rogue = (level, picks) => applyLevelUp(
    PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception', 'Acrobatics', 'Investigation'] }),
    { level, choices: picks });

  test('two picks are pending at level 1', () => {
    const p = resolveProgression(PC({ class: 'Rogue', level: 1 }));
    const pend = p.pending.find(x => x.kind === 'expertise');
    assert.ok(pend);
    assert.equal(pend.needed, 2);
  });
  test('choosing them grants expertise', () => {
    const e = rogue(1, { expertise1: ['Stealth', 'Perception'] });
    assert.equal(skillProfLevel(e, 'Stealth'), 'expertise');
    assert.equal(skillProfLevel(e, 'Perception'), 'expertise');
    assert.equal(skillProfLevel(e, 'Acrobatics'), 'proficient');
  });
  test('a second pair is offered at level 6', () => {
    const e = rogue(6, { expertise1: ['Stealth', 'Perception'] });
    assert.equal(resolveProgression(e).pending.some(x => x.id === 'expertise2'), true);
  });
  test('both pairs apply', () => {
    const e = rogue(6, { expertise1: ['Stealth', 'Perception'], expertise2: ['Acrobatics', 'Investigation'] });
    for (const s of ['Stealth', 'Perception', 'Acrobatics', 'Investigation']) {
      assert.equal(skillProfLevel(e, s), 'expertise', s);
    }
  });
  test('a partial choice is still pending', () => {
    const e = rogue(1, { expertise1: ['Stealth'] });
    const pend = resolveProgression(e).pending.find(x => x.id === 'expertise1');
    assert.equal(pend.made, 1);
    assert.equal(pend.needed, 2);
  });
});

// ============================================================================
describe('Rogue: Sneak Attack', () => {
  test('the dice scale with level', () => {
    const expect = { 1: 1, 2: 1, 3: 2, 5: 3, 9: 5, 11: 6, 19: 10, 20: 10 };
    for (const [lvl, dice] of Object.entries(expect)) {
      assert.equal(resolveProgression(PC({ class: 'Rogue', level: Number(lvl) })).grants.sneakAttackDice, dice, `level ${lvl}`);
    }
  });
  test('the helper matches the table', () => {
    for (let l = 1; l <= 20; l++) assert.equal(SNEAK_ATTACK_DICE(l), Math.ceil(l / 2));
  });
  test('a non-Rogue has none', () => {
    assert.equal(resolveProgression(PC({ class: 'Fighter', level: 10 })).grants.sneakAttackDice, undefined);
  });
  test('Thieves’ Cant is granted as a language', () => {
    assert.match(at('Rogue', 1).languages, /Thieves/);
  });
});

// ============================================================================
describe('Barbarian: Rage', () => {
  test('uses scale with level', () => {
    assert.equal(featureUsesLeft(at('Barbarian', 1), 'rage'), 2);
    assert.equal(featureUsesLeft(at('Barbarian', 3), 'rage'), 3);
    assert.equal(featureUsesLeft(at('Barbarian', 6), 'rage'), 4);
    assert.equal(featureUsesLeft(at('Barbarian', 12), 'rage'), 5);
    assert.equal(featureUsesLeft(at('Barbarian', 17), 'rage'), 6);
    assert.equal(featureUsesLeft(at('Barbarian', 20), 'rage'), 99, 'unlimited at 20');
  });
  test('rage damage scales', () => {
    assert.equal(RAGE_DAMAGE(1), 2);
    assert.equal(RAGE_DAMAGE(9), 3);
    assert.equal(RAGE_DAMAGE(16), 4);
    assert.equal(resolveProgression(PC({ class: 'Barbarian', level: 16 })).grants.rageDamage, 4);
  });
  test('it recharges on a long rest only', () => {
    assert.equal(featureResource(at('Barbarian', 1), 'rage').recharge, 'long');
  });
  test('Unarmored Defense gives the barbarian AC formula', () => {
    const e = at('Barbarian', 1);
    assert.equal(e.unarmoredDefense, 'barbarian');
    assert.equal(resolveArmorClass(e).formulaId, 'barbarianUnarmored');
  });
  test('Danger Sense grants advantage on Dexterity saves', () => {
    const e = at('Barbarian', 2);
    const r = resolveSaveWithConditions({ entities: { p: e }, rollModifiers: [] }, 'p', { ability: 'dex', dc: 12, d20a: 4, d20b: 17 });
    assert.equal(r.advMode, 'advantage');
    assert.equal(r.nat, 17);
  });
  test('other saves are unaffected', () => {
    const e = at('Barbarian', 2);
    assert.equal(resolveSaveWithConditions({ entities: { p: e }, rollModifiers: [] }, 'p', { ability: 'wis', dc: 12 }).advMode, 'normal');
  });
  test('Fast Movement adds 10 feet at level 5', () => {
    assert.equal(moveBudget(at('Barbarian', 4), mv()).remainingFt, 30);
    assert.equal(moveBudget(at('Barbarian', 5), mv()).remainingFt, 40);
  });
  test('a condition that denies speed bonuses suppresses it', () => {
    const e = { ...at('Barbarian', 5), conditions: ['Grappled'] };
    assert.equal(moveBudget(e, mv()).remainingFt, 0);
  });
});

// ============================================================================
describe('Monk: Unarmored Defense', () => {
  test('it gives the monk AC formula', () => {
    const e = at('Monk', 1);
    assert.equal(e.unarmoredDefense, 'monk');
    assert.equal(resolveArmorClass(e).formulaId, 'monkUnarmored');
    assert.equal(resolveArmorClass(e).ac, 10 + 3 + 2);      // dex +3, wis +2
  });
  test('a shield still forfeits it', () => {
    const e = { ...at('Monk', 1), shield: { name: 'Shield', acBonus: 2 } };
    assert.notEqual(resolveArmorClass(e).formulaId, 'monkUnarmored');
  });
  test('Unarmored Movement adds speed at level 2', () => {
    assert.equal(moveBudget(at('Monk', 1), mv()).remainingFt, 30);
    assert.equal(moveBudget(at('Monk', 2), mv()).remainingFt, 40);
  });
});

// ============================================================================
describe('Eldritch Knight: a subclass with spellcasting', () => {
  test('it grants third-caster progression', () => {
    const e = at('Fighter', 3, { subclass: 'Eldritch Knight' });
    assert.equal(e.casterProgression, 'third');
    assert.equal(resolveProgression(e).grants.spellcastingAbility, 'int');
  });
  test('a Champion gets no spellcasting', () => {
    assert.equal(at('Fighter', 3, { subclass: 'Champion' }).casterProgression ?? null, null);
  });
  test('higher subclass features arrive on schedule', () => {
    assert.equal(resolveProgression(at('Fighter', 7, { subclass: 'Eldritch Knight' })).featureIds.has('ek:war-magic'), true);
    assert.equal(resolveProgression(at('Fighter', 6, { subclass: 'Eldritch Knight' })).featureIds.has('ek:war-magic'), false);
  });
  test('Arcane Trickster is the Rogue equivalent', () => {
    assert.equal(at('Rogue', 3, { subclass: 'Arcane Trickster' }).casterProgression, 'third');
  });
});

// ============================================================================
describe('Observant: a feat that modifies an existing calculation', () => {
  const observant = () => applyLevelUp(PC({ class: 'Fighter', level: 3 }),
    { level: 4, asi: { level: 4, feat: 'Observant', abilities: { wis: 1 } } });

  test('+5 to passive Perception', () => {
    const plain = at('Fighter', 4);
    assert.equal(featPassiveBonus(observant(), 'Perception'), 5);
    // +5 from the feat, +1 WIS bump is +0 to the modifier at 14→15
    assert.equal(passivePerception(observant()) - passivePerception(plain), 5);
  });
  test('it does not raise other passives it does not name', () => {
    assert.equal(featPassiveBonus(observant(), 'Insight'), 0);
  });
  test('Tough raises the hit point maximum by 2 per level', () => {
    const e = applyLevelUp(PC({ class: 'Fighter', level: 3 }), { level: 4, asi: { level: 4, feat: 'Tough' } });
    assert.equal(featHpMaxBonus(e), 8);
    assert.equal(effectiveMaxHp(e) - effectiveMaxHp(at('Fighter', 4)), 8);
  });
  test('a feat with no ability bump leaves the scores alone', () => {
    const e = applyLevelUp(PC({ class: 'Fighter', level: 3 }), { level: 4, asi: { level: 4, feat: 'Alert' } });
    assert.equal(e.stats.dex, 16);
  });
});

// ============================================================================
describe('Migration', () => {
  test('a pre-framework Fighter gains its progression state', () => {
    const old = { id: 'p', type: 'PC', class: 'Fighter', level: 5, conditions: [], stats: { str: 14, dex: 12 }, hp: { current: 20, max: 20 } };
    const out = migrateProgression(old);
    // v26.20: version 2 (pool sizes re-checked, CONTRACT 11jo) - a fresh
    // migration lands on the current version directly
    assert.equal(out.progressionVersion, 3);   // v26.26: version 3 (CONTRACT 11ju)
    assert.equal(out.extraAttacks, 1);
    assert.equal(featureUsesLeft(out, 'actionSurge'), 1);
  });
  test('it does not overwrite an existing value', () => {
    const old = { id: 'p', type: 'PC', class: 'Fighter', level: 5, extraAttacks: 3, conditions: [], hp: { current: 1, max: 1 } };
    assert.equal(migrateProgression(old).extraAttacks, 3);
  });
  test('it is idempotent', () => {
    const once = migrateProgression({ id: 'p', type: 'PC', class: 'Monk', level: 5, conditions: [], hp: { current: 1, max: 1 } });
    const twice = migrateProgression(once);
    assert.equal(twice.unarmoredDefense, 'monk');
    assert.equal(featureResource(twice, 'ki').max, 5);
  });
  test('spent uses survive migration', () => {
    const old = { id: 'p', type: 'PC', class: 'Monk', level: 5, conditions: [], hp: { current: 1, max: 1 },
      featureUses: { ki: { id: 'ki', name: 'Ki', max: 5, recharge: 'short', used: 2 } } };
    assert.equal(featureUsesLeft(migrateProgression(old), 'ki'), 3);
  });
  test('a monster is left alone', () => {
    const m = { id: 'm', type: 'Monster', class: 'Fighter', level: 5, conditions: [] };
    assert.equal(migrateProgression(m), m);
  });
  test('migrateState runs it for every entity', () => {
    const { migrateState } = loadApp();
    const out = migrateState({ entities: { p: { id: 'p', type: 'PC', class: 'Fighter', level: 5, conditions: [], hp: { current: 5, max: 5 } } } });
    assert.equal(out.entities.p.extraAttacks, 1);
  });
});

// ============================================================================
describe('Serialization', () => {
  const built = () => applyLevelUp(
    PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] }),
    { level: 6, subclass: 'Arcane Trickster', choices: { expertise1: ['Stealth', 'Perception'] }, asi: { level: 4, feat: 'Observant' } });

  test('progression state round-trips exactly', () => {
    const sel = serializeProgression(built());
    assert.deepEqual(serializeProgression(applyProgressionState(PC(), sel)), sel);
  });
  test('the restored character resolves identically', () => {
    const before = resolveProgression(built());
    const after = resolveProgression(applyProgressionState(PC(), serializeProgression(built())));
    assert.equal(after.featureIds.size, before.featureIds.size);
    assert.equal(after.pending.length, before.pending.length);
  });
  test('it survives a JSON round trip', () => {
    const sel = JSON.parse(JSON.stringify(serializeProgression(built())));
    // restored onto a character with the same class skills - expertise cannot
    // create a proficiency, so the base grants must be present too
    const e = applyProgressionState(PC({ class: 'Rogue', classSkills: ['Stealth', 'Perception'] }), sel);
    assert.equal(skillProfLevel(e, 'Stealth'), 'expertise');
    assert.equal(hasFeat(e, 'Observant'), true);
    assert.equal(featureUsesLeft(e, 'actionSurge'), 0, 'a Rogue has none');
  });
  test('it does not mutate the source', () => {
    const e = built();
    const snap = JSON.stringify(e);
    applyProgressionState(e, serializeProgression(e));
    assert.equal(JSON.stringify(e), snap);
  });
  test('a blank character serializes to empty collections', () => {
    const sel = serializeProgression(PC());
    assert.equal(Object.keys(sel.featureChoices).length, 0);
    assert.equal(Object.keys(sel.asiChoices).length, 0);
    assert.equal(sel.level, 1);
  });
});

// ============================================================================
describe('Regression: progression does not disturb existing rules', () => {
  test('a monster with no class is unaffected', () => {
    const m = { id: 'm', type: 'Monster', conditions: [], stats: { dex: 14 }, ac: 13, hp: { current: 10, max: 10 } };
    assert.equal(attacksPerAction(m), 1);
    assert.equal(resolveArmorClass(m).ac, 13);
  });
  test('a level-1 character of a covered class gains only level-1 features', () => {
    const e = at('Fighter', 1);
    assert.equal(attacksPerAction(e), 1);
    assert.equal(featureResource(e, 'actionSurge'), null);
    assert.equal(featureUsesLeft(e, 'secondWind'), 1);
  });
  test('exhaustion still halves a feature-boosted speed', () => {
    const e = { ...at('Barbarian', 5), exhaustion: 2 };
    assert.equal(moveBudget(e, mv()).remainingFt, 20);   // (30 + 10) / 2
  });
  test('the LEVEL_UP reducer applies and logs', () => {
    const out = reducer(S(PC({ class: 'Fighter' })), { type: 'LEVEL_UP', id: 'p', level: 5 });
    assert.equal(attacksPerAction(out.entities.p), 2);
    assert.equal(out.chat.some(m => /Extra Attack/.test(m.text)), true);
  });
  test('it warns about outstanding choices', () => {
    const out = reducer(S(PC({ class: 'Rogue' })), { type: 'LEVEL_UP', id: 'p', level: 4 });
    assert.equal(out.chat.some(m => /choices? still to make/.test(m.text)), true);
  });
});
