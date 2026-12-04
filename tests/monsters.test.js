'use strict';
// ============================================================================
// MONSTERS & NPCs (2014)
// ----------------------------------------------------------------------------
// Representative fixtures - an ancient dragon (legendary actions, resistances,
// lair, recharge, magic resistance), a hag (innate spellcasting), a golem
// (immunities), a knight NPC (named, death saves) - and one block per
// mechanic, asserted through the shared services.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  monsterSaveBonus, monsterSkillBonus, creatureSpaceFt, creatureReachFt,
  usesDeathSavesFor, parseRecharge, rechargeAbilitiesOf, rollRechargeAbilities,
  spendRechargeAbility, multiattackOf, monsterAttacksPerAction,
  legendaryActionsOf, canUseLegendaryAction, spendLegendaryAction, resetLegendaryActions,
  legendaryResistancesOf, useLegendaryResistance,
  LAIR_ACTION_INITIATIVE, lairActionsOf, lairActionsDue, regionalEffectsOf, reactionsOf,
  monsterSpellSaveDc, monsterSpellAttackBonus, innateSpellsOf, castInnateSpell, resetInnateSpells,
  monsterProfile, savingThrowMod, skillCheckMod, sizeCategoryOf,
  damageModsOf, autoMitigationForType, conditionImmunitiesOf,
  attacksPerAction, resolveSaveWithConditions, reducer, isIncapacitated,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

// --- fixtures ------------------------------------------------------------------
const DRAGON = () => ({
  id: 'dragon', name: 'Ancient Red Dragon', type: 'Monster', conditions: [],
  size: 'Gargantuan', reach: 15,
  stats: { str: 30, dex: 10, con: 29, int: 18, wis: 15, cha: 23 },
  hp: { current: 546, max: 546 }, ac: 22, level: 20,
  saveBonuses: { dex: 7, con: 16, wis: 9, cha: 13 },
  skillBonuses: { Perception: 16, Stealth: 7 },
  immune: 'fire', resist: '', vulnerable: '',
  conditionImmunities: ['Frightened'],
  magicResistance: true,
  rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: true, desc: '90-foot cone, DC 24 DEX, 91 fire damage.' }],
  multiattack: { desc: 'One bite and two claws.', routine: [{ name: 'Bite', count: 1 }, { name: 'Claw', count: 2 }] },
  legendaryActions: { max: 3, used: 0, options: [
    { name: 'Detect', cost: 1, desc: 'A Wisdom (Perception) check.' },
    { name: 'Tail Attack', cost: 1, desc: 'One tail attack.' },
    { name: 'Wing Attack', cost: 2, desc: 'Beat its wings; creatures within 15 ft save or fall prone.' },
  ] },
  legendaryResistances: { max: 3, used: 0 },
  lairActions: { initiative: 20, options: [
    { name: 'Magma Erupts', desc: 'Magma erupts from a point on the ground.' },
    { name: 'Tremor', desc: 'A tremor shakes the lair.' },
  ] },
  regionalEffects: [{ name: 'Volcanic Tremors', desc: 'Small earthquakes are common within 6 miles.', radiusFt: 31680 }],
  reactions: [],
  traits: [{ name: 'Legendary Resistance', desc: 'If it fails a saving throw it can choose to succeed instead.' }],
});
const HAG = () => ({
  id: 'hag', name: 'Green Hag', type: 'Monster', conditions: [],
  size: 'Medium', stats: { str: 18, dex: 12, con: 16, int: 13, wis: 14, cha: 14 },
  hp: { current: 82, max: 82 }, ac: 17, level: 3,
  innateSpellcasting: { ability: 'cha', saveDc: 12, atWill: ['Dancing Lights', 'Minor Illusion', 'Vicious Mockery'], perDay: {} },
  reactions: [{ name: 'Illusory Appearance', trigger: 'when observed', desc: 'Covers itself in a magical illusion.' }],
});
const GOLEM = () => ({
  id: 'golem', name: 'Iron Golem', type: 'Monster', conditions: [],
  size: 'Large', stats: { str: 24, dex: 9, con: 20, int: 3, wis: 11, cha: 1 },
  hp: { current: 210, max: 210 }, ac: 20,
  immune: 'fire, poison, psychic',
  conditionImmunities: ['Charmed', 'Frightened', 'Paralyzed', 'Petrified', 'Poisoned'],
  magicResistance: true,
});
const KNIGHT = () => ({
  id: 'knight', name: 'Ser Aldric', type: 'NPC', conditions: [], namedNpc: true,
  size: 'Medium', stats: { str: 16, dex: 11, con: 14, int: 11, wis: 11, cha: 15 },
  hp: { current: 52, max: 52 }, ac: 18, level: 3,
  saveBonuses: { con: 4, wis: 2 },
  reactions: [{ name: 'Parry', trigger: 'when hit by a melee attack', desc: 'Add 2 to AC against one melee attack.' }],
});
const GOBLIN = () => ({ id: 'gob', name: 'Goblin', type: 'Monster', conditions: [], size: 'Small', hp: { current: 7, max: 7 }, ac: 15, stats: { dex: 14 } });
const S = (e) => ({ entities: { [e.id]: e }, chat: [], rollModifiers: [] });

// ============================================================================
describe('Saving throw and skill bonuses', () => {
  test('a printed saving throw REPLACES the derived one', () => {
    assert.equal(monsterSaveBonus(DRAGON(), 'con'), 16);
    assert.equal(savingThrowMod(DRAGON(), 'con'), 16);
  });
  test('an ability with no printed save falls back to the derived value', () => {
    assert.equal(monsterSaveBonus(DRAGON(), 'str'), null);
    assert.equal(savingThrowMod(DRAGON(), 'str'), savingThrowMod({ ...DRAGON(), saveBonuses: {} }, 'str'));
  });
  test('a printed skill bonus REPLACES the derived one', () => {
    assert.equal(monsterSkillBonus(DRAGON(), 'Perception'), 16);
    assert.equal(skillCheckMod(DRAGON(), 'Perception'), 16);
  });
  test('an unlisted skill falls back', () => {
    assert.equal(monsterSkillBonus(DRAGON(), 'Athletics'), null);
    assert.equal(skillCheckMod(DRAGON(), 'Athletics'), skillCheckMod({ ...DRAGON(), skillBonuses: {} }, 'Athletics'));
  });
  test('the printed bonus reaches a live saving throw', () => {
    const r = resolveSaveWithConditions(S(DRAGON()), 'dragon', { ability: 'con', dc: 20, d20a: 5 });
    assert.equal(r.total, 5 + 16);
  });
  test('a monster with no bonuses behaves exactly as before', () => {
    const g = GOBLIN();
    assert.equal(monsterSaveBonus(g, 'dex'), null);
    assert.equal(monsterSkillBonus(g, 'Stealth'), null);
  });
});

// ============================================================================
describe('Damage vulnerabilities, resistances and immunities', () => {
  test('immunities apply', () => {
    const mods = damageModsOf(GOLEM());
    for (const t of ['Fire', 'Poison', 'Psychic']) assert.equal(autoMitigationForType(t, mods), 'immune', t);
  });
  test('unlisted types are normal', () => {
    assert.equal(autoMitigationForType('Slashing', damageModsOf(GOLEM())), 'normal');
  });
  test('resistances apply', () => {
    const troll = { ...GOBLIN(), resist: 'cold, lightning' };
    assert.equal(autoMitigationForType('Cold', damageModsOf(troll)), 'resist');
  });
  test('vulnerabilities apply', () => {
    const troll = { ...GOBLIN(), vulnerable: 'fire' };
    assert.equal(autoMitigationForType('Fire', damageModsOf(troll)), 'weak', 'the engine calls this "weak"');
  });
  test('resistance and vulnerability cancel', () => {
    const odd = { ...GOBLIN(), resist: 'fire', vulnerable: 'fire' };
    assert.equal(autoMitigationForType('Fire', damageModsOf(odd)), 'normal');
  });
  test('immunity beats vulnerability', () => {
    const odd = { ...GOBLIN(), immune: 'fire', vulnerable: 'fire' };
    assert.equal(autoMitigationForType('Fire', damageModsOf(odd)), 'immune');
  });
});

// ============================================================================
describe('Condition immunities', () => {
  test('listed conditions are immune', () => {
    const imm = conditionImmunitiesOf(GOLEM());
    for (const c of ['Charmed', 'Frightened', 'Paralyzed', 'Poisoned']) assert.equal(imm.has(c), true, c);
  });
  test('an immune condition has no mechanical effect', () => {
    const poisoned = { ...GOLEM(), conditions: ['Poisoned'] };
    const { conditionRollContext } = loadApp();
    assert.equal(conditionRollContext({}, { kind: 'attack', actor: poisoned }).advMode, 'normal');
  });
  test('the reducer refuses to apply an immune condition', () => {
    const out = reducer(S(GOLEM()), { type: 'ENTITY_TOGGLE_CONDITION', id: 'golem', condition: 'Charmed' });
    assert.equal(out.entities.golem.conditions.includes('Charmed'), false);
  });
  test('a non-immune condition still applies', () => {
    const out = reducer(S(GOLEM()), { type: 'ENTITY_TOGGLE_CONDITION', id: 'golem', condition: 'Restrained' });
    assert.equal(out.entities.golem.conditions.includes('Restrained'), true);
  });
});

// ============================================================================
describe('Magic Resistance', () => {
  test('advantage on a save against a spell', () => {
    const r = resolveSaveWithConditions(S(DRAGON()), 'dragon', { ability: 'wis', dc: 15, magical: true, d20a: 4, d20b: 18 });
    assert.equal(r.advMode, 'advantage');
    assert.equal(r.nat, 18);
  });
  test('no advantage on a non-magical save', () => {
    const r = resolveSaveWithConditions(S(DRAGON()), 'dragon', { ability: 'wis', dc: 15, magical: false, d20a: 4, d20b: 18 });
    assert.equal(r.advMode, 'normal');
  });
  test('a monster without the trait gets nothing', () => {
    const plain = { ...DRAGON(), magicResistance: false };
    assert.equal(resolveSaveWithConditions(S(plain), 'dragon', { ability: 'wis', dc: 15, magical: true }).advMode, 'normal');
  });
  test('the reason is reported', () => {
    const r = resolveSaveWithConditions(S(DRAGON()), 'dragon', { ability: 'wis', dc: 15, magical: true });
    assert.equal(r.conditionReasons.some(x => /Magic Resistance/.test(x)), true);
  });
});

// ============================================================================
describe('Recharge abilities', () => {
  test('the printed notation is parsed', () => {
    assert.deepEqual({ ...parseRecharge('5-6') }, { min: 5, sides: 6 });
    assert.deepEqual({ ...parseRecharge('6') }, { min: 6, sides: 6 });
    assert.equal(parseRecharge('Recharges after a Short or Long Rest').rest, 'short');
    assert.equal(parseRecharge('Recharges on a Long Rest').rest, 'long');
    assert.equal(parseRecharge(null), null);
  });
  test('an available ability is not rolled for', () => {
    const r = rollRechargeAbilities(DRAGON(), { rng: () => 0 });
    isEmpty(r.rolls, 'nothing to roll');
  });
  test('a spent ability is rolled and REPORTED on success', () => {
    const spent = { ...DRAGON(), rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] };
    const r = rollRechargeAbilities(spent, { rng: () => 0.99 });   // d6 = 6
    assert.equal(r.rolls.length, 1);
    assert.equal(r.rolls[0].roll, 6);
    assert.equal(r.rolls[0].need, 5);
    assert.equal(r.rolls[0].success, true);
    assert.equal(r.entity.rechargeAbilities[0].ready, true);
  });
  test('and REPORTED on failure, leaving it spent', () => {
    const spent = { ...DRAGON(), rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] };
    const r = rollRechargeAbilities(spent, { rng: () => 0.1 });    // d6 = 1
    assert.equal(r.rolls[0].success, false);
    assert.equal(r.entity.rechargeAbilities[0].ready, false);
    isEmpty(r.recharged);
  });
  test('spending marks it unavailable', () => {
    const r = spendRechargeAbility(DRAGON(), 'breath');
    assert.equal(r.ok, true);
    assert.equal(r.entity.rechargeAbilities[0].ready, false);
  });
  test('spending an unrecharged ability is refused', () => {
    const spent = { ...DRAGON(), rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] };
    const r = spendRechargeAbility(spent, 'breath');
    assert.equal(r.ok, false);
    assert.match(r.reason, /has not recharged/);
  });
  test('a rest-recharge ability is not rolled per turn', () => {
    const e = { ...GOBLIN(), rechargeAbilities: [{ id: 'x', name: 'Trick', recharge: 'Recharges after a Short or Long Rest', ready: false }] };
    isEmpty(rollRechargeAbilities(e, { rng: () => 0.99 }).rolls);
  });
  test('the roll happens at the start of the creature’s turn and is logged', () => {
    const spent = { ...DRAGON(), rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] };
    const st = { entities: { dragon: spent, gob: GOBLIN() }, chat: [],
      initiative: { entries: [{ entityId: 'gob' }, { entityId: 'dragon' }], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_ADVANCE', rng: () => 0.99 });
    assert.equal(out.entities.dragon.rechargeAbilities[0].ready, true);
    const msg = out.chat.find(m => /Fire Breath recharge/.test(m.text));
    assert.ok(msg, 'the roll is reported');
    assert.match(msg.text, /rolled 6 on a d6, needs 5\+/);
    assert.match(msg.text, /RECHARGED/);
  });
  test('a failed recharge is logged as still spent', () => {
    const spent = { ...DRAGON(), rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] };
    const st = { entities: { dragon: spent, gob: GOBLIN() }, chat: [],
      initiative: { entries: [{ entityId: 'gob' }, { entityId: 'dragon' }], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_ADVANCE', rng: () => 0.1 });
    assert.match(out.chat.find(m => /Fire Breath recharge/.test(m.text)).text, /still spent/);
  });
});

// ============================================================================
describe('Multiattack', () => {
  test('the routine is parsed', () => {
    const ma = multiattackOf(DRAGON());
    assert.equal(ma.routine.length, 2);
    assert.equal(ma.totalAttacks, 3);
    assert.match(ma.desc, /bite and two claws/i);
  });
  test('it decides how many attacks the monster makes', () => {
    assert.equal(monsterAttacksPerAction(DRAGON()), 3);
    assert.equal(attacksPerAction(DRAGON()), 3);
  });
  test('a monster without it makes one attack', () => {
    assert.equal(monsterAttacksPerAction(GOBLIN()), null);
    assert.equal(attacksPerAction(GOBLIN()), 1);
  });
  test('an explicit override still wins', () => {
    assert.equal(attacksPerAction({ ...DRAGON(), attacksPerAction: 1 }), 1);
  });
});

// ============================================================================
describe('Legendary actions', () => {
  test('the pool is reported', () => {
    const la = legendaryActionsOf(DRAGON());
    assert.equal(la.max, 3);
    assert.equal(la.remaining, 3);
    assert.equal(la.options.length, 3);
  });
  test('a one-cost action spends one', () => {
    const r = spendLegendaryAction(DRAGON(), 'Detect');
    assert.equal(r.ok, true);
    assert.equal(legendaryActionsOf(r.entity).remaining, 2);
  });
  test('a two-cost action spends two', () => {
    const r = spendLegendaryAction(DRAGON(), 'Wing Attack');
    assert.equal(r.cost, 2);
    assert.equal(legendaryActionsOf(r.entity).remaining, 1);
  });
  test('spending past the pool is refused', () => {
    let e = spendLegendaryAction(DRAGON(), 'Wing Attack').entity;
    const r = spendLegendaryAction(e, 'Wing Attack');
    assert.equal(r.ok, false);
    assert.match(r.reason, /needs 2, has 1 left/);
  });
  test('an incapacitated creature takes none', () => {
    const stunned = { ...DRAGON(), conditions: ['Stunned'] };
    assert.equal(isIncapacitated(stunned), true);
    assert.equal(canUseLegendaryAction(stunned, 'Detect').ok, false);
  });
  test('they refresh at the start of its turn', () => {
    const spent = spendLegendaryAction(DRAGON(), 'Wing Attack').entity;
    assert.equal(legendaryActionsOf(resetLegendaryActions(spent)).remaining, 3);
  });
  test('the reducer refreshes them on INIT_ADVANCE', () => {
    const spent = spendLegendaryAction(DRAGON(), 'Wing Attack').entity;
    const st = { entities: { dragon: spent, gob: GOBLIN() }, chat: [],
      initiative: { entries: [{ entityId: 'gob' }, { entityId: 'dragon' }], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_ADVANCE' });
    assert.equal(legendaryActionsOf(out.entities.dragon).remaining, 3);
  });
  test('the reducer spends and logs one', () => {
    const out = reducer(S(DRAGON()), { type: 'MONSTER_ABILITY', id: 'dragon', mode: 'legendary', option: 'Tail Attack' });
    assert.equal(legendaryActionsOf(out.entities.dragon).remaining, 2);
    assert.equal(out.chat.some(m => /Tail Attack \(1\) - 2 of 3 left/.test(m.text)), true);
  });
  test('a monster without them has none', () => {
    assert.equal(legendaryActionsOf(GOBLIN()), null);
  });
});

// ============================================================================
describe('Legendary resistances', () => {
  test('a failed save becomes a success', () => {
    const r = useLegendaryResistance(DRAGON(), { success: false, total: 9, dc: 18 });
    assert.equal(r.ok, true);
    assert.equal(r.result.success, true);
    assert.equal(r.result.legendaryResistance, true);
    assert.equal(r.remaining, 2);
  });
  test('a successful save is not wasted on', () => {
    const r = useLegendaryResistance(DRAGON(), { success: true });
    assert.equal(r.ok, false);
    assert.match(r.reason, /already succeeded/);
  });
  test('it runs out', () => {
    let e = DRAGON();
    for (let i = 0; i < 3; i++) e = useLegendaryResistance(e, { success: false }).entity;
    assert.equal(legendaryResistancesOf(e).remaining, 0);
    assert.equal(useLegendaryResistance(e, { success: false }).ok, false);
  });
  test('a monster without them cannot use one', () => {
    assert.equal(useLegendaryResistance(GOBLIN(), { success: false }).ok, false);
  });
  test('the reducer applies and logs it', () => {
    const out = reducer(S(DRAGON()), { type: 'MONSTER_ABILITY', id: 'dragon', mode: 'legendaryResistance', saveResult: { success: false } });
    assert.equal(legendaryResistancesOf(out.entities.dragon).remaining, 2);
    assert.equal(out.chat.some(m => /2 left/.test(m.text)), true);
  });
});

// ============================================================================
describe('Lair actions and regional effects', () => {
  test('the lair fires on initiative 20 by default', () => {
    assert.equal(LAIR_ACTION_INITIATIVE, 20);
    assert.equal(lairActionsOf(DRAGON()).initiative, 20);
  });
  test('a due lair action is found', () => {
    const due = lairActionsDue({ entities: { dragon: DRAGON() } }, 20);
    assert.equal(due.length, 1);
    assert.equal(due[0].options.length, 2);
  });
  test('nothing is due on another count', () => {
    isEmpty(lairActionsDue({ entities: { dragon: DRAGON() } }, 15));
  });
  test('an incapacitated creature’s lair falls silent', () => {
    const stunned = { ...DRAGON(), conditions: ['Unconscious'] };
    isEmpty(lairActionsDue({ entities: { dragon: stunned } }, 20));
  });
  test('a monster without a lair contributes none', () => {
    isEmpty(lairActionsDue({ entities: { gob: GOBLIN() } }, 20));
  });
  test('regional effects are exposed', () => {
    const re = regionalEffectsOf(DRAGON());
    assert.equal(re.length, 1);
    assert.match(re[0].name, /Volcanic/);
    isEmpty(regionalEffectsOf(GOBLIN()));
  });
});

// ============================================================================
describe('Reactions', () => {
  test('a named NPC’s reactions are structured', () => {
    const r = reactionsOf(KNIGHT());
    assert.equal(r.length, 1);
    assert.equal(r[0].name, 'Parry');
    assert.match(r[0].trigger, /melee attack/);
  });
  test('a monster with none returns an empty list', () => {
    isEmpty(reactionsOf(GOBLIN()));
  });
  test('an incapacitated creature cannot react', () => {
    const { canTakeReaction } = loadApp();
    assert.equal(canTakeReaction({ ...KNIGHT(), conditions: ['Stunned'], economy: { reaction: false } }), false);
  });
});

// ============================================================================
describe('Death-save eligibility', () => {
  test('an ordinary monster does not roll them', () => {
    assert.equal(usesDeathSavesFor(GOBLIN()), false);
  });
  test('a named NPC does', () => {
    assert.equal(usesDeathSavesFor(KNIGHT()), true);
  });
  test('a PC does', () => {
    assert.equal(usesDeathSavesFor({ type: 'PC' }), true);
  });
  test('an explicit flag overrides either way', () => {
    assert.equal(usesDeathSavesFor({ ...GOBLIN(), usesDeathSaves: true }), true);
    assert.equal(usesDeathSavesFor({ ...KNIGHT(), usesDeathSaves: false }), false);
  });
});

// ============================================================================
describe('Size, space and reach', () => {
  test('space follows the size category', () => {
    assert.equal(creatureSpaceFt({ size: 'Medium' }), 5);
    assert.equal(creatureSpaceFt({ size: 'Large' }), 10);
    assert.equal(creatureSpaceFt({ size: 'Gargantuan' }), 20);
  });
  test('a stat block’s `size` field is read', () => {
    assert.equal(sizeCategoryOf(DRAGON()), 'Gargantuan');
    assert.equal(sizeCategoryOf(GOBLIN()), 'Small');
  });
  test('reach defaults by size', () => {
    assert.equal(creatureReachFt({ size: 'Medium' }), 5);
    assert.equal(creatureReachFt({ size: 'Huge' }), 10);
  });
  test('an explicit reach wins', () => {
    assert.equal(creatureReachFt(DRAGON()), 15);
  });
});

// ============================================================================
describe('Innate spellcasting', () => {
  test('at-will spells are listed', () => {
    const inn = innateSpellsOf(HAG());
    assert.equal(inn.atWill.length, 3);
    assert.equal(inn.ability, 'cha');
  });
  test('the printed save DC is authoritative', () => {
    assert.equal(monsterSpellSaveDc(HAG()), 12);
  });
  test('an at-will spell can always be cast', () => {
    const r = castInnateSpell(HAG(), 'Vicious Mockery');
    assert.equal(r.ok, true);
    assert.equal(r.atWill, true);
  });
  test('a per-day spell is limited and tracked', () => {
    const h = { ...HAG(), innateSpellcasting: { ...HAG().innateSpellcasting, perDay: { '3': ['Invisibility'] } } };
    let e = h;
    for (let i = 0; i < 3; i++) {
      const r = castInnateSpell(e, 'Invisibility');
      assert.equal(r.ok, true, `use ${i + 1}`);
      e = r.entity;
    }
    const over = castInnateSpell(e, 'Invisibility');
    assert.equal(over.ok, false);
    assert.match(over.reason, /no uses left/);
  });
  test('an unknown spell is refused', () => {
    assert.equal(castInnateSpell(HAG(), 'Meteor Swarm').ok, false);
  });
  test('uses reset', () => {
    const used = { ...HAG(), innateUses: { Invisibility: 3 } };
    assert.equal(Object.keys(resetInnateSpells(used).innateUses).length, 0);
  });
  test('the reducer casts and logs', () => {
    const out = reducer(S(HAG()), { type: 'MONSTER_ABILITY', id: 'hag', mode: 'innate', spell: 'Minor Illusion' });
    assert.equal(out.chat.some(m => /casts Minor Illusion \(at will\)/.test(m.text)), true);
  });
  test('a monster without it returns null', () => {
    assert.equal(innateSpellsOf(GOBLIN()), null);
  });
});

// ============================================================================
describe('Spellcasting level and save DC', () => {
  test('a printed DC wins over derivation', () => {
    const lich = { ...HAG(), spellcasting: { level: 18, ability: 'int', saveDc: 20, attackBonus: 12 } };
    assert.equal(monsterSpellSaveDc(lich), 20);
    assert.equal(monsterSpellAttackBonus(lich), 12);
  });
  test('with no printed value it is derived from the ability', () => {
    const caster = { ...GOBLIN(), level: 5, stats: { int: 16 }, spellcasting: { level: 5, ability: 'int' } };
    assert.equal(monsterSpellSaveDc(caster), 8 + 3 + 3);
    assert.equal(monsterSpellAttackBonus(caster), 3 + 3);
  });
  test('a non-caster has neither', () => {
    assert.equal(monsterSpellSaveDc(GOBLIN()), null);
    assert.equal(monsterSpellAttackBonus(GOBLIN()), null);
  });
});

// ============================================================================
describe('Trait-triggered modifiers', () => {
  test('a trait carrying effects reaches the engine as a clause', () => {
    const brave = { ...GOBLIN(), traits: [{ name: 'Brave', desc: 'Advantage on saves against being frightened.', effects: { saves: { advantage: ['wis'] } } }] };
    const r = resolveSaveWithConditions(S(brave), 'gob', { ability: 'wis', dc: 12, d20a: 3, d20b: 17 });
    assert.equal(r.advMode, 'advantage');
    assert.equal(r.nat, 17);
  });
  test('a trait may confer condition immunity', () => {
    const e = { ...GOBLIN(), traits: [{ name: 'Fey Ancestry', effects: { conditionImmunities: ['Charmed'] } }] };
    const { conditionProfile } = loadApp();
    assert.equal(conditionProfile(e).grantedConditionImmunities.has('Charmed'), true);
  });
  test('a trait with no effects is inert but preserved', () => {
    const p = monsterProfile(DRAGON());
    assert.equal(p.traits.length, 1);
    assert.equal(p.traits[0].name, 'Legendary Resistance');
  });
  test('a monster with no traits is unaffected', () => {
    assert.equal(resolveSaveWithConditions(S(GOBLIN()), 'gob', { ability: 'wis', dc: 12, d20a: 3, d20b: 17 }).advMode, 'normal');
  });
});

// ============================================================================
describe('The statblock profile', () => {
  test('it summarises everything for the sheet', () => {
    const p = monsterProfile(DRAGON());
    assert.equal(p.size, 'Gargantuan');
    assert.equal(p.spaceFt, 20);
    assert.equal(p.reachFt, 15);
    assert.equal(p.magicResistance, true);
    assert.equal(p.multiattack.totalAttacks, 3);
    assert.equal(p.legendaryActions.max, 3);
    assert.equal(p.legendaryResistances.max, 3);
    assert.equal(p.lairActions.options.length, 2);
    assert.equal(p.regionalEffects.length, 1);
    assert.equal(p.recharge.length, 1);
    assert.equal(p.usesDeathSaves, false);
    assert.equal(p.conditionImmunities.includes('Frightened'), true);
  });
  test('a plain monster produces an empty profile without throwing', () => {
    const p = monsterProfile(GOBLIN());
    assert.equal(p.multiattack, null);
    assert.equal(p.legendaryActions, null);
    assert.equal(p.innate, null);
    isEmpty(p.recharge);
    isEmpty(p.reactions);
    assert.equal(p.magicResistance, false);
  });
});

// ============================================================================
// A MONSTER COULD NOT USE ITS OWN ABILITIES (v24.9)
// ----------------------------------------------------------------------------
// All four modes of `MONSTER_ABILITY` are complete, and the turn boundary
// already REFILLS what they spend: `rollRechargeAbilities` and
// `resetLegendaryActions` both run on INIT_ADVANCE. So the budget refreshed
// every round and nothing could ever draw on it. The DM could fully EDIT a
// monster's legendary actions in the traits editor and never take one.
//
// Legendary actions are taken between other creatures' turns, so the control
// belongs where it is reachable off-turn in one click. (CONTRACT 11ij)
// ============================================================================
describe('The token menu offers a monster its own abilities', () => {
  const HR = require('./load-app-render.js').loadRender();
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const dragon = (over = {}) => ({ id: 'drg', name: 'Ancient Wyrm', type: 'Monster',
    hp: { current: 100, max: 100 }, conditions: [], deathSaves: { successes: 0, failures: 0 },
    tempHp: 0, stats: { str: 20, dex: 10, con: 20, cha: 18, wis: 14, int: 14 },
    economy: HR.get('baseEconomy')(), sizeCategory: 'Huge',
    legendaryActions: { max: 3, used: 0, options: [{ name: 'Tail Attack', cost: 1 }, { name: 'Wing Buffet', cost: 2 }] },
    rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: true }],
    innateSpellcasting: { ability: 'cha', atWill: ['Detect Magic'], perDay: { 3: ['Fear'] } },
    ...over });
  const menu = (entity) => {
    const sent = [];
    const tree = HR.renderTree(HR.get('TokenContextMenu'), {
      token: { id: 'td', entityId: 'drg', visible: true },
      entity, x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button' && re.test(text(n)), { deep: true })[0];
    return { sent, tree, btn };
  };

  test('a legendary action can be taken, and spends from the budget', () => {
    const m = menu(dragon());
    const b = m.btn(/Tail Attack/);
    assert.ok(b, 'a monster with legendary actions cannot take one');
    HR.act(() => { b.props.onClick(); });
    m.tree.unmount();
    assert.deepEqual(m.sent.map(a => a.type), ['MONSTER_ABILITY']);
    assert.equal(m.sent[0].mode, 'legendary');
    assert.equal(m.sent[0].option, 'Tail Attack');
  });

  test('one that costs more than is left is disabled, with the arithmetic', () => {
    const m = menu(dragon({ legendaryActions: { max: 3, used: 2,
      options: [{ name: 'Tail Attack', cost: 1 }, { name: 'Wing Buffet', cost: 2 }] } }));
    assert.equal(!!m.btn(/Tail Attack/).props.disabled, false, 'one is still affordable');
    const wing = m.btn(/Wing Buffet/);
    assert.equal(wing.props.disabled, true, 'a 2-cost action was offered with 1 left');
    assert.match(String(wing.props.title), /needs 2, has 1 left/);
    m.tree.unmount();
  });

  test('and an incapacitated monster takes none of them', () => {
    const m = menu(dragon({ conditions: ['Stunned'] }));
    assert.equal(m.btn(/Tail Attack/).props.disabled, true);
    assert.match(String(m.btn(/Tail Attack/).props.title), /incapacitated/);
    m.tree.unmount();
  });

  test('a recharge ability can be used, and is disabled once spent', () => {
    const ready = menu(dragon());
    const b = ready.btn(/Fire Breath/);
    assert.equal(!!b.props.disabled, false);
    HR.act(() => { b.props.onClick(); });
    ready.tree.unmount();
    assert.equal(ready.sent[0].mode, 'recharge');
    assert.equal(ready.sent[0].abilityId, 'breath');

    const spent = menu(dragon({ rechargeAbilities: [{ id: 'breath', name: 'Fire Breath', recharge: '5-6', ready: false }] }));
    assert.equal(spent.btn(/Fire Breath/).props.disabled, true);
    assert.match(String(spent.btn(/Fire Breath/).props.title), /has not recharged/);
    spent.tree.unmount();
  });

  test('innate spells show at-will and per-day separately', () => {
    const m = menu(dragon());
    assert.match(text(m.btn(/Detect Magic/)), /at will/);
    assert.match(text(m.btn(/Fear/)).replace(/\s+/g, ''), /3\/3/);
    HR.act(() => { m.btn(/Fear/).props.onClick(); });
    m.tree.unmount();
    assert.equal(m.sent[0].mode, 'innate');
    assert.equal(m.sent[0].spell, 'Fear');
  });

  test('a per-day spell with nothing left is disabled and says a rest restores it', () => {
    const m = menu(dragon({ innateUses: { Fear: 3 } }));
    const b = m.btn(/Fear/);
    assert.equal(b.props.disabled, true, 'a spent innate spell was offered again');
    assert.match(String(b.props.title), /no uses left today/);
    assert.match(String(b.props.title), /long rest/);
    m.tree.unmount();
  });

  test('a plain monster with none of these gets no section at all', () => {
    const m = menu({ id: 'drg', name: 'Rat', type: 'Monster', hp: { current: 4, max: 4 },
      conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
      stats: { str: 4, dex: 10, con: 8 }, economy: HR.get('baseEconomy')(), sizeCategory: 'Tiny' });
    assert.equal(m.btn(/Legendary|Recharge|Innate/), undefined,
      'an empty section is offered to a creature with no abilities');
    m.tree.unmount();
  });

  test('the whole chain: taking one actually spends it in the reducer', () => {
    const { reducer, migrateState, makeDefaultState } = loadApp();
    const st = migrateState(makeDefaultState());
    st.entities = { drg: dragon() };
    st.initiative = { active: true, entries: [{ entityId: 'drg' }], turn: 0, round: 1 };
    const out = reducer(st, { type: 'MONSTER_ABILITY', id: 'drg', mode: 'legendary', option: 'Wing Buffet' });
    assert.equal(out.entities.drg.legendaryActions.used, 2, 'the cost was not charged');
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /Wing Buffet/);
    // and the turn boundary refills it, which was already wired
    const next = reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(next.entities.drg.legendaryActions.used, 0, 'the round did not refill the budget');
  });
});
