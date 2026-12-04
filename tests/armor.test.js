'use strict';
// ============================================================================
// ARMOR (2014)
// ----------------------------------------------------------------------------
// Three separate rules, tested through the shared services rather than by
// reading the tables back:
//   * AC formulas are MUTUALLY EXCLUSIVE - exactly one base applies, and a
//     shield / magic items stack on top of whichever base won
//   * lacking proficiency never blocks equipping; it imposes penalties
//   * heavy armour below its Strength requirement costs 10 ft of speed
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  AC_FORMULAS, ARMOR_PRESETS, SHIELD_PRESETS,
  resolveArmorClass, computeArmorAc, armorProficiencyState, armorClauses,
  armorBlocksSpellcasting, heavyArmorStrengthCheck, ignoresHeavyArmorStrength,
  unarmoredDefenseKind, armorProfsFor,
  conditionProfile, conditionRollContext, conditionSpeedProfile, moveBudget,
  resolveSaveWithConditions, resolveCheckWithConditions, prepareWeaponAttack,
  spellRequirementsCheck,
} = loadApp();

// --- fixtures ----------------------------------------------------------------
const armorNamed = (n) => ({ ...ARMOR_PRESETS.find(a => a.name === n) });
const SHIELD = () => ({ ...SHIELD_PRESETS[0] });          // +2, no STR req
const TOWER = () => ({ ...SHIELD_PRESETS[1] });           // +3, STR 13

const E = (over = {}) => ({
  id: 'e', name: 'Subject', type: 'PC', conditions: [], exhaustion: 0,
  stats: { str: 10, dex: 16, con: 14, int: 10, wis: 16, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 },
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...over,
});
// someone proficient with nothing
const untrained = (over = {}) => E({ armorProfs: { light: false, medium: false, heavy: false, shield: false }, ...over });
const ac = (e) => resolveArmorClass(e).ac;
const formula = (e) => resolveArmorClass(e).formulaId;
const mv = (o = {}) => ({ mode: 'walk', usedFt: 0, dashCount: 0, ...o });

// ============================================================================
describe('Unarmored AC', () => {
  test('10 + Dexterity', () => {
    assert.equal(ac(E()), 13);              // dex 16 -> +3
    assert.equal(formula(E()), 'unarmored');
    assert.equal(ac(E({ stats: { str: 10, dex: 10, con: 10, wis: 10 } })), 10);
  });
  test('a negative Dexterity modifier lowers it', () => {
    assert.equal(ac(E({ stats: { str: 10, dex: 6, con: 10, wis: 10 } })), 8);
  });
  test('unarmoured is always eligible, so there is always a formula', () => {
    assert.equal(formula(E({ armor: null, shield: null })), 'unarmored');
  });
});

// ============================================================================
describe('Worn armour', () => {
  test('light armour adds the full Dexterity modifier', () => {
    const e = E({ armor: armorNamed('Leather') });        // base 11, uncapped
    assert.equal(ac(e), 14);
    assert.equal(formula(e), 'worn');
  });
  test('medium armour caps Dexterity at +2', () => {
    assert.equal(ac(E({ armor: armorNamed('Half Plate') })), 17);   // 15 + 2, not +3
    const info = resolveArmorClass(E({ armor: armorNamed('Half Plate') }));
    assert.equal(info.dexCap, 2);
  });
  test('a low Dexterity is not raised to the medium cap', () => {
    const e = E({ stats: { str: 10, dex: 12, con: 10, wis: 10 }, armor: armorNamed('Half Plate') });
    assert.equal(ac(e), 16);                                        // 15 + 1
  });
  test('heavy armour ignores Dexterity entirely', () => {
    assert.equal(ac(E({ armor: armorNamed('Plate') })), 18);
    // even with a huge Dexterity
    assert.equal(ac(E({ stats: { str: 10, dex: 20, con: 10, wis: 10 }, armor: armorNamed('Plate') })), 18);
  });
  test('heavy armour is not lowered by a Dexterity penalty either', () => {
    // "doesn't let you add your Dexterity modifier" - a negative modifier is
    // not added either, unlike medium armour which does take the penalty
    assert.equal(ac(E({ stats: { str: 10, dex: 6, con: 10, wis: 10 }, armor: armorNamed('Plate') })), 18);
    // contrast: medium armour DOES apply a negative modifier
    assert.equal(ac(E({ stats: { str: 10, dex: 6, con: 10, wis: 10 }, armor: armorNamed('Half Plate') })), 13);
  });
  test('worn armour replaces the unarmoured formula rather than adding to it', () => {
    const e = E({ armor: armorNamed('Leather') });
    assert.equal(ac(e), 14, 'not 10 + 11 + dex');
    assert.equal(resolveArmorClass(e).base, 14);
  });
});

// ============================================================================
describe('Shield', () => {
  test('a shield adds its bonus on top of the base formula', () => {
    assert.equal(ac(E({ shield: SHIELD() })), 15);                       // 13 + 2
    assert.equal(ac(E({ armor: armorNamed('Plate'), shield: SHIELD() })), 20);
  });
  test('the shield bonus is reported separately from the base', () => {
    const info = resolveArmorClass(E({ armor: armorNamed('Plate'), shield: SHIELD() }));
    assert.equal(info.base, 18);
    assert.equal(info.shieldBonus, 2);
    assert.equal(info.ac, 20);
  });
  test('a tower shield adds more', () => {
    assert.equal(ac(E({ shield: TOWER() })), 16);                        // 13 + 3
  });
  test('a shield stacks with every formula that permits one', () => {
    for (const e of [E({ shield: SHIELD() }),
                     E({ mageArmor: true, shield: SHIELD() }),
                     E({ naturalArmor: 3, shield: SHIELD() }),
                     E({ class: 'Barbarian', shield: SHIELD() })]) {
      assert.equal(resolveArmorClass(e).shieldBonus, 2, formula(e));
    }
  });
});

// ============================================================================
describe('Natural armour', () => {
  test('10 + Dexterity + the natural bonus', () => {
    const e = E({ naturalArmor: 4, type: 'Monster' });
    assert.equal(ac(e), 17);                                             // 10 + 3 + 4
    assert.equal(formula(e), 'natural');
  });
  test('worn armour supersedes natural armour - they never stack', () => {
    const e = E({ naturalArmor: 4, armor: armorNamed('Plate') });
    assert.equal(formula(e), 'worn');
    assert.equal(ac(e), 18, 'not 18 + 4');
  });
  test('a stat-block AC overrides every derived formula', () => {
    const e = E({ acOverride: 22, naturalArmor: 4, armor: armorNamed('Leather') });
    assert.equal(formula(e), 'explicit');
    assert.equal(ac(e), 22);
  });
  test('an explicit AC still takes a shield bonus', () => {
    assert.equal(ac(E({ acOverride: 15, shield: SHIELD() })), 17);
  });
});

// ============================================================================
describe('Mage Armor', () => {
  test('13 + Dexterity while wearing no armour', () => {
    const e = E({ mageArmor: true });
    assert.equal(ac(e), 16);
    assert.equal(formula(e), 'mageArmor');
  });
  test('it does nothing while armour is worn', () => {
    const e = E({ mageArmor: true, armor: armorNamed('Plate') });
    assert.equal(formula(e), 'worn');
    assert.equal(ac(e), 18, 'not 18 + 13');
  });
  test('it loses to better worn armour and wins against worse', () => {
    // Leather (11 + 3 = 14) is worse than Mage Armor (13 + 3 = 16), but armour
    // is worn, so Mage Armor is not eligible at all
    assert.equal(ac(E({ mageArmor: true, armor: armorNamed('Leather') })), 14);
  });
  test('it stacks with a shield', () => {
    assert.equal(ac(E({ mageArmor: true, shield: SHIELD() })), 18);
  });
  test('it beats plain unarmoured AC', () => {
    assert.ok(ac(E({ mageArmor: true })) > ac(E()));
  });
});

// ============================================================================
describe('Barbarian Unarmored Defense', () => {
  test('10 + Dexterity + Constitution while unarmoured', () => {
    const e = E({ class: 'Barbarian' });                                 // dex+3 con+2
    assert.equal(ac(e), 15);
    assert.equal(formula(e), 'barbarianUnarmored');
  });
  test('a shield is explicitly allowed', () => {
    const e = E({ class: 'Barbarian', shield: SHIELD() });
    assert.equal(formula(e), 'barbarianUnarmored');
    assert.equal(ac(e), 17);
  });
  test('wearing armour disables it', () => {
    const e = E({ class: 'Barbarian', armor: armorNamed('Chain Shirt') });
    assert.equal(formula(e), 'worn');
    assert.equal(ac(e), 15, 'not 15 + con');
  });
  test('it can be declared explicitly on a non-Barbarian', () => {
    assert.equal(formula(E({ unarmoredDefense: 'barbarian' })), 'barbarianUnarmored');
  });
  test('it can be switched off explicitly on a Barbarian', () => {
    assert.equal(unarmoredDefenseKind(E({ class: 'Barbarian', unarmoredDefense: null })), null);
    assert.equal(formula(E({ class: 'Barbarian', unarmoredDefense: null })), 'unarmored');
  });
});

// ============================================================================
describe('Monk Unarmored Defense', () => {
  test('10 + Dexterity + Wisdom while unarmoured and shieldless', () => {
    const e = E({ class: 'Monk' });                                      // dex+3 wis+3
    assert.equal(ac(e), 16);
    assert.equal(formula(e), 'monkUnarmored');
  });
  test('taking up a shield LOSES the formula', () => {
    const e = E({ class: 'Monk', shield: SHIELD() });
    assert.equal(formula(e), 'unarmored', 'monk defense is forfeited');
    assert.equal(ac(e), 15, '10 + dex + shield, not 16 + 2');
  });
  test('wearing armour disables it', () => {
    assert.equal(formula(E({ class: 'Monk', armor: armorNamed('Leather') })), 'worn');
  });
  test('a monk never gets both its formula and a shield bonus', () => {
    const withShield = resolveArmorClass(E({ class: 'Monk', shield: SHIELD() }));
    assert.notEqual(withShield.formulaId, 'monkUnarmored');
    assert.ok(withShield.ac < 18, 'never 16 + 2');
  });
});

// ============================================================================
describe('Formulas are mutually exclusive', () => {
  test('exactly one base formula is ever chosen', () => {
    const messy = E({ class: 'Barbarian', mageArmor: true, naturalArmor: 3 });
    const info = resolveArmorClass(messy);
    assert.ok(info.candidates.length > 1, 'several were eligible');
    assert.equal(typeof info.formulaId, 'string');
    assert.equal(info.base, info.candidates.find(c => c.id === info.formulaId).value);
  });
  test('the best eligible formula wins', () => {
    // barbarian 10+3+2=15, mage armor 13+3=16, natural 10+3+3=16
    const info = resolveArmorClass(E({ class: 'Barbarian', mageArmor: true, naturalArmor: 3 }));
    assert.equal(info.base, 16);
  });
  test('the total is never the sum of two base formulas', () => {
    const info = resolveArmorClass(E({ class: 'Monk', mageArmor: true, naturalArmor: 5 }));
    // monk 16, mage 16, natural 18 -> 18, never 50
    assert.equal(info.ac, 18);
  });
  test('a GM may force a specific formula', () => {
    const e = E({ class: 'Barbarian', mageArmor: true });
    assert.equal(resolveArmorClass(e, { formulaId: 'barbarianUnarmored' }).formulaId, 'barbarianUnarmored');
    assert.equal(resolveArmorClass(E({ ...e, acFormula: 'unarmored' })).formulaId, 'unarmored');
  });
  test('every registry entry declares whether it permits a shield', () => {
    for (const f of AC_FORMULAS) {
      assert.equal(typeof f.allowsShield, 'boolean', f.id);
      assert.equal(typeof f.appliesTo, 'function', f.id);
      assert.equal(typeof f.compute, 'function', f.id);
    }
  });
  test('computeArmorAc agrees with the resolver', () => {
    for (const e of [E(), E({ armor: armorNamed('Plate') }), E({ class: 'Monk' }), E({ mageArmor: true, shield: SHIELD() })]) {
      assert.equal(computeArmorAc(e), resolveArmorClass(e).ac);
    }
  });
});

// ============================================================================
describe('Non-proficient armour', () => {
  const inPlate = () => untrained({ armor: armorNamed('Plate'), stats: { str: 15, dex: 16, con: 14, wis: 16 } });

  test('equipping is NOT prevented - the armour still works', () => {
    const e = inPlate();
    assert.equal(ac(e), 18, 'the AC is exactly what the armour gives');
    assert.equal(formula(e), 'worn');
  });
  test('the penalty state is reported, not the block', () => {
    const s = armorProficiencyState(inPlate());
    assert.equal(s.penalized, true);
    assert.equal(s.armorProficient, false);
    assert.match(s.reasons.join(' '), /heavy armour/);
  });
  test('disadvantage on Strength and Dexterity ability checks', () => {
    for (const abil of ['str', 'dex']) {
      assert.equal(conditionRollContext({}, { kind: 'check', actor: inPlate(), ability: abil }).advMode, 'disadvantage', abil);
    }
  });
  test('other ability checks are unaffected', () => {
    for (const abil of ['con', 'int', 'wis', 'cha']) {
      assert.equal(conditionRollContext({}, { kind: 'check', actor: inPlate(), ability: abil }).advMode, 'normal', abil);
    }
  });
  test('the penalty follows the skill’s governing ability', () => {
    const st = { entities: { e: inPlate() }, rollModifiers: [] };
    // Athletics is Strength; Perception is Wisdom
    assert.equal(resolveCheckWithConditions(st, 'e', { skill: 'Athletics', dc: 10, d20a: 18, d20b: 4 }).advMode, 'disadvantage');
    assert.equal(resolveCheckWithConditions(st, 'e', { skill: 'Perception', dc: 10, d20a: 18, d20b: 4 }).advMode, 'normal');
  });
  test('disadvantage on Strength and Dexterity saving throws', () => {
    const st = { entities: { e: inPlate() }, rollModifiers: [] };
    for (const abil of ['str', 'dex']) {
      assert.equal(resolveSaveWithConditions(st, 'e', { ability: abil, dc: 10, d20a: 19, d20b: 2 }).advMode, 'disadvantage', abil);
    }
  });
  test('other saving throws are unaffected', () => {
    const st = { entities: { e: inPlate() }, rollModifiers: [] };
    for (const abil of ['con', 'int', 'wis', 'cha']) {
      assert.equal(resolveSaveWithConditions(st, 'e', { ability: abil, dc: 10 }).advMode, 'normal', abil);
    }
  });
  test('disadvantage on attack rolls that use Strength or Dexterity', () => {
    const arena = (attacker) => ({
      currentMapId: 'm1',
      entities: { atk: attacker, def: E({ id: 'def', type: 'Monster', ac: 10 }) },
      tokens: {
        t1: { id: 't1', entityId: 'atk', mapId: 'm1', x: 0, y: 0 },
        t2: { id: 't2', entityId: 'def', mapId: 'm1', x: 50, y: 0 },
      },
      maps: { m1: { id: 'm1' } }, blockZones: {}, rollModifiers: [], claims: {},
    });
    const sword = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
    const attacker = { ...inPlate(), id: 'atk', weapons: [sword], weaponProfs: { simple: true, martial: true, specific: [] } };
    const r = prepareWeaponAttack(arena(attacker), { attackerId: 'atk', targetId: 'def', weaponId: 'w1', isDM: true, d20a: 18, d20b: 3 });
    assert.equal(r.ok, true, 'the attack is allowed');
    assert.equal(r.plan.attack.advMode, 'disadvantage');
    assert.equal(r.plan.attack.nat, 3, 'the lower die is used');
  });
  test('spellcasting is prevented', () => {
    const block = armorBlocksSpellcasting(inPlate());
    assert.equal(block.blocked, true);
    assert.match(block.reason, /cannot cast spells/i);
    assert.equal(conditionProfile(inPlate()).spellcasting.blocked, true);
  });
  test('the live spell requirements check refuses the cast', () => {
    const spell = { id: 's1', name: 'Firebolt', level: 0, components: { v: true, s: true, m: false } };
    const r = spellRequirementsCheck(inPlate(), spell);
    assert.equal(r.ok, false);
    assert.equal(r.failures.some(f => f.reason === 'armor-nonproficient'), true);
  });
  test('a proficient wearer takes none of it', () => {
    // STR 15 as well, so the heavy-armour requirement contributes no clause either
    const good = E({ stats: { str: 15, dex: 16, con: 14, wis: 16 }, armor: armorNamed('Plate') });
    assert.equal(armorProficiencyState(good).penalized, false);
    assert.equal(conditionRollContext({}, { kind: 'check', actor: good, ability: 'str' }).advMode, 'normal');
    assert.equal(armorBlocksSpellcasting(good).blocked, false);
    assert.equal(armorClauses(good).length, 0);
  });
  test('a non-proficient SHIELD triggers the same penalties', () => {
    const e = E({ armorProfs: { light: true, medium: true, heavy: true, shield: false }, shield: SHIELD() });
    const s = armorProficiencyState(e);
    assert.equal(s.penalized, true);
    assert.equal(s.shieldProficient, false);
    assert.equal(armorBlocksSpellcasting(e).blocked, true);
    // and the shield still gives its AC
    assert.equal(ac(e), 15);
  });
  test('wearing nothing is never a penalty', () => {
    assert.equal(armorProficiencyState(untrained()).penalized, false);
    assert.equal(armorBlocksSpellcasting(untrained()).blocked, false);
  });
});

// ============================================================================
describe('Heavy armour Strength requirement', () => {
  const plateStr = (str) => E({ stats: { str, dex: 16, con: 14, wis: 16 }, armor: armorNamed('Plate') });  // needs 15

  test('meeting the requirement costs nothing', () => {
    const c = heavyArmorStrengthCheck(plateStr(15));
    assert.equal(c.applies, false);
    assert.equal(c.penaltyFt, 0);
    assert.equal(moveBudget(plateStr(15), mv()).remainingFt, 30);
  });
  test('falling short reduces speed by 10 feet', () => {
    const c = heavyArmorStrengthCheck(plateStr(10));
    assert.equal(c.applies, true);
    assert.equal(c.required, 15);
    assert.equal(c.shortfall, 5);
    assert.equal(c.penaltyFt, 10);
    assert.equal(moveBudget(plateStr(10), mv()).remainingFt, 20);
  });
  test('the penalty is a flat 10 ft regardless of how far short you are', () => {
    assert.equal(heavyArmorStrengthCheck(plateStr(3)).penaltyFt, 10);
    assert.equal(moveBudget(plateStr(3), mv()).remainingFt, 20);
  });
  test('armour with no requirement never penalizes', () => {
    const e = E({ stats: { str: 3, dex: 16, con: 14, wis: 16 }, armor: armorNamed('Ring Mail') });
    assert.equal(heavyArmorStrengthCheck(e).applies, false);
    assert.equal(moveBudget(e, mv()).remainingFt, 30);
  });
  test('Chain Mail requires 13, Splint and Plate require 15', () => {
    assert.equal(heavyArmorStrengthCheck(E({ stats: { str: 12, dex: 10 }, armor: armorNamed('Chain Mail') })).penaltyFt, 10);
    assert.equal(heavyArmorStrengthCheck(E({ stats: { str: 13, dex: 10 }, armor: armorNamed('Chain Mail') })).penaltyFt, 0);
    assert.equal(heavyArmorStrengthCheck(E({ stats: { str: 14, dex: 10 }, armor: armorNamed('Splint') })).penaltyFt, 10);
  });
  test('a tower shield’s Strength requirement counts too', () => {
    const e = E({ stats: { str: 10, dex: 16, con: 14, wis: 16 }, shield: TOWER() });
    assert.equal(heavyArmorStrengthCheck(e).penaltyFt, 10);
    assert.equal(moveBudget(e, mv()).remainingFt, 20);
  });

  describe('feature exceptions', () => {
    test('an explicit flag exempts the wearer', () => {
      const e = { ...plateStr(10), ignoreArmorStrengthReq: true };
      const c = heavyArmorStrengthCheck(e);
      assert.equal(c.applies, true, 'the shortfall is still reported');
      assert.equal(c.exempt, true);
      assert.equal(c.penaltyFt, 0);
      assert.equal(moveBudget(e, mv()).remainingFt, 30);
    });
    test('a racial feature in free text exempts the wearer', () => {
      const e = { ...plateStr(10), features: 'Darkvision. Your speed is not reduced by wearing heavy armor.' };
      assert.equal(ignoresHeavyArmorStrength(e), true);
      assert.equal(heavyArmorStrengthCheck(e).penaltyFt, 0);
      assert.equal(moveBudget(e, mv()).remainingFt, 30);
    });
    test('an unrelated feature does not exempt', () => {
      const e = { ...plateStr(10), features: 'Darkvision. Stonecunning.' };
      assert.equal(ignoresHeavyArmorStrength(e), false);
      assert.equal(heavyArmorStrengthCheck(e).penaltyFt, 10);
    });
    test('the exemption does not remove the proficiency penalty', () => {
      const e = { ...untrained({ stats: { str: 10, dex: 16, con: 14, wis: 16 }, armor: armorNamed('Plate') }), ignoreArmorStrengthReq: true };
      assert.equal(moveBudget(e, mv()).remainingFt, 30);
      assert.equal(armorBlocksSpellcasting(e).blocked, true, 'still cannot cast');
    });
  });

  test('the flat penalty is applied before exhaustion halves the speed', () => {
    const e = { ...plateStr(10), exhaustion: 2 };
    // (30 - 10) / 2 = 10
    assert.equal(moveBudget(e, mv()).remainingFt, 10);
    assert.equal(conditionSpeedProfile(e).speedPenaltyFt, 10);
  });
  test('speed never goes below zero', () => {
    const e = { ...plateStr(10), speeds: { walk: 5 } };
    assert.equal(moveBudget(e, mv()).remainingFt, 0);
  });
});

// ============================================================================
describe('Interaction with the shared condition services', () => {
  test('armour penalties arrive as ordinary condition clauses', () => {
    const clauses = armorClauses(untrained({ armor: armorNamed('Plate') }));
    assert.ok(clauses.length >= 1);
    assert.equal(typeof clauses[0].name, 'string');
    assert.equal(typeof clauses[0].rule, 'object');
  });
  test('armour and conditions stack through one merged profile', () => {
    // non-proficient armour (STR/DEX check disadvantage) plus Poisoned (all
    // checks) is still just disadvantage, not double
    const e = untrained({ armor: armorNamed('Plate'), conditions: ['Poisoned'] });
    assert.equal(conditionRollContext({}, { kind: 'check', actor: e, ability: 'str' }).advMode, 'disadvantage');
  });
  test('advantage from elsewhere cancels an armour penalty as normal', () => {
    const e = untrained({ armor: armorNamed('Plate'), conditions: ['Invisible'] });
    // Invisible grants advantage on attacks; non-proficient armour gives
    // disadvantage on DEX attacks - they cancel
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: e, attackAbility: 'dex' }).advMode, 'normal');
  });
  test('an attack with an unknown ability skips the ability-gated clause', () => {
    const e = untrained({ armor: armorNamed('Plate') });
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: e }).advMode, 'normal');
  });
  test('a Wisdom spell attack is not penalized by non-proficient armour', () => {
    const e = untrained({ armor: armorNamed('Plate') });
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: e, attackAbility: 'wis' }).advMode, 'normal');
  });
});
