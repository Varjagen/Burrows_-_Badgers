'use strict';
// Bless / Bane / Faerie Fire / Guiding Bolt, corrected to 2014 behaviour and
// built ENTIRELY on the generic modifier framework - Bless and Bane use dice
// modifiers, never advantage/disadvantage as a substitute.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, STANDARD_SPELLS, spellModifierSpecs, collectRollModifiers,
  applyRollModifiers, benefitSuppressed, prepareWeaponAttack, scaleSpell, spellDamageLabel,
  makeRollModifier } = A;

const lib = (name) => {
  const s = STANDARD_SPELLS.find(x => x.name === name);
  assert.ok(s, `${name} missing from the library`);
  return s;
};
const club = { id: 'w', name: 'Club', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4 }, properties: { reach: 100 } };
const actor = (id, over = {}) => ({
  id, name: id, type: 'PC', conditions: [], stats: { str: 14, dex: 12, con: 12, wis: 10, cha: 10 },
  proficiencyBonus: 2, weaponProfs: { simple: true }, handsTotal: 2, weapons: [club], items: [],
  hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  economy: baseEconomy(), sizeCategory: 'Medium', ac: 12, speeds: { walk: 30 }, ...over,
});
const world = (over = {}) => ({
  entities: { caster: actor('caster'), a: actor('a'), b: actor('b'), c: actor('c'), foe: actor('foe', { type: 'Monster', ac: 12 }) },
  tokens: {
    t_caster: { id: 't_caster', entityId: 'caster', mapId: 'm', x: 0, y: 0, scale: 1 },
    t_a: { id: 't_a', entityId: 'a', mapId: 'm', x: 40, y: 0, scale: 1 },
    t_foe: { id: 't_foe', entityId: 'foe', mapId: 'm', x: 60, y: 0, scale: 1 },
  },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, rollModifiers: [], blockZones: {},
  initiative: { active: true, entries: [{ entityId: 'caster' }, { entityId: 'foe' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, table: {}, ...over,
});
const apply = (s, name, targetIds, savedIds = []) => reducer(s, {
  type: 'SPELL_APPLY_MODIFIERS', casterId: 'caster', spell: lib(name), targetIds, savedIds,
});

// ---------------------------------------------------------------- BLESS ------
test('BLESS: up to three targets at base level, one more per higher slot', () => {
  const bless = lib('Bless');
  assert.equal(bless.targets, 3, 'three targets at 1st level');
  assert.equal(bless.concentration, true);
  assert.equal(bless.scaling.targetsPerSlot, 1);
  assert.equal(scaleSpell(bless, { slotLevel: 1 }).targets, 3);
  assert.equal(scaleSpell(bless, { slotLevel: 3 }).targets, 5, '+2 slot levels = +2 targets');
});

test('BLESS: adds 1d4 to attack rolls AND saving throws (dice, not advantage)', () => {
  const bless = lib('Bless');
  const kinds = bless.modifiers.map(m => `${m.applies.kind}:${m.effect.type}`).sort();
  assert.equal(kinds.join(','), 'attack:die,save:die', 'a die on attacks and on saves');
  for (const m of bless.modifiers) {
    assert.equal(m.effect.dice.count, 1);
    assert.equal(m.effect.dice.sides, 4);
    assert.notEqual(m.effect.type, 'adv', 'Bless must NOT be modelled as advantage');
  }
  // applied to three targets it creates six records (attack + save each)
  let s = apply(world(), 'Bless', ['a', 'b', 'c']);
  assert.equal(s.rollModifiers.length, 6);
  // and it reaches a real attack roll as a die
  const res = prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 10, rng: () => 0.99 });
  assert.equal(res.plan.attack.advMode, 'normal', 'no advantage is granted');
  assert.equal(res.plan.attack.total, 10 + 4 + 4, 'd20 10 + STR/prof 4 + a maximum d4');
  assert.ok(res.plan.attack.audit.some(x => x.label === 'Bless' && x.dice === '1d4'), 'attributed to Bless');
});

test('BLESS: is concentration, and ends with it', () => {
  const w = world();
  w.entities.caster = actor('caster', { concentratingOn: 'Bless' });
  let s = apply(w, 'Bless', ['a', 'b']);
  assert.equal(s.rollModifiers.length, 4);
  assert.ok(s.rollModifiers.every(m => m.concentration === true));
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'caster', condition: 'Unconscious' });
  assert.equal(s.rollModifiers.length, 0, 'losing concentration removed every Bless modifier');
});

// ----------------------------------------------------------------- BANE ------
test('BANE: three targets, Charisma save, subtracts 1d4 from attacks and saves', () => {
  const bane = lib('Bane');
  assert.equal(bane.targets, 3);
  assert.equal(bane.concentration, true);
  assert.equal(bane.effect.ability, 'cha', 'a Charisma saving throw');
  assert.equal(bane.scaling.targetsPerSlot, 1);
  const kinds = bane.modifiers.map(m => `${m.applies.kind}:${m.effect.type}`).sort();
  assert.equal(kinds.join(','), 'attack:negDie,save:negDie', 'a SUBTRACTED die on attacks and saves');
  for (const m of bane.modifiers) {
    assert.notEqual(m.effect.type, 'disadv', 'Bane must NOT be modelled as disadvantage');
  }
});

test('BANE: the subtraction reaches a real attack roll', () => {
  let s = apply(world(), 'Bane', ['a']);
  const res = prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 10, rng: () => 0.99 });
  assert.equal(res.plan.attack.advMode, 'normal', 'no disadvantage is imposed');
  assert.equal(res.plan.attack.total, 10 + 4 - 4, 'the d4 is subtracted');
  assert.ok(res.plan.attack.audit.some(x => x.label === 'Bane' && x.value < 0), 'attributed and negative');
});

test('BANE: a creature that SAVES is unaffected', () => {
  const s = apply(world(), 'Bane', ['a', 'b'], ['b']); // b succeeded on its Charisma save
  const targets = new Set(s.rollModifiers.map(m => m.targetId));
  assert.ok(targets.has('a'));
  assert.ok(!targets.has('b'), 'a successful save means no modifier at all');
});

test('BLESS and BANE cancel arithmetically, not as advantage', () => {
  let s = apply(world(), 'Bless', ['a']);
  s = apply(s, 'Bane', ['a']);
  const mods = collectRollModifiers(s, { kind: 'attack', actorId: 'a', targetId: 'foe' });
  assert.equal(mods.length, 2, 'both apply at once');
  const applied = applyRollModifiers(mods, { rng: () => 0.99 });
  assert.equal(applied.advMode, 'normal', 'neither is advantage/disadvantage');
  assert.equal(applied.diceMods.length, 2, 'two dice are rolled, one added and one subtracted');
  assert.equal(applied.diceMods.filter(d => d.sign === '+').length, 1);
  assert.equal(applied.diceMods.filter(d => d.sign === '-').length, 1);
});

// ---------------------------------------------------------- FAERIE FIRE ------
test('FAERIE FIRE: Dexterity save, concentration, and two generic effects', () => {
  const ff = lib('Faerie Fire');
  assert.equal(ff.effect.ability, 'dex', 'a Dexterity saving throw');
  assert.equal(ff.concentration, true);
  const kinds = ff.modifiers.map(m => `${m.applies.kind}:${m.effect.type}`).sort();
  assert.equal(kinds.join(','), 'attackedBy:adv,attackedBy:suppress');
});

test('FAERIE FIRE: attacks against an affected creature have advantage', () => {
  const s = apply(world(), 'Faerie Fire', ['foe']);
  const mods = collectRollModifiers(s, { kind: 'attackedBy', actorId: 'a', targetId: 'foe', attackerCanSeeTarget: true });
  assert.equal(applyRollModifiers(mods).advMode, 'advantage');
  // and it reaches a real attack
  const res = prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 4, d20b: 17 });
  assert.equal(res.plan.attack.advMode, 'advantage');
  assert.equal(res.plan.attack.nat, 17, 'the better die was used');
});

test('FAERIE FIRE: the advantage requires the attacker to SEE the target', () => {
  const s = apply(world(), 'Faerie Fire', ['foe']);
  const blind = collectRollModifiers(s, { kind: 'attackedBy', actorId: 'a', targetId: 'foe', attackerCanSeeTarget: false });
  assert.equal(applyRollModifiers(blind).advMode, 'normal', 'no advantage when it cannot be seen');
  // the invisibility suppression still applies regardless of sight
  assert.equal(blind.length, 1);
  assert.equal(benefitSuppressed(applyRollModifiers(blind), 'invisibility'), true);
});

test('FAERIE FIRE: an affected creature cannot benefit from invisibility', () => {
  const s = apply(world(), 'Faerie Fire', ['foe']);
  const mods = collectRollModifiers(s, { kind: 'attackedBy', actorId: 'a', targetId: 'foe', attackerCanSeeTarget: true });
  const applied = applyRollModifiers(mods);
  assert.equal(benefitSuppressed(applied, 'invisibility'), true);
  assert.ok(applied.breakdown.some(b => /suppresses invisibility/.test(b.effect)));
  // a creature that saved is unaffected
  const saved = apply(world(), 'Faerie Fire', ['foe'], ['foe']);
  assert.equal(saved.rollModifiers.length, 0);
});

// --------------------------------------------------------- GUIDING BOLT ------
test('GUIDING BOLT: spell attack, radiant damage, and correct higher-slot scaling', () => {
  const gb = lib('Guiding Bolt');
  assert.equal(gb.level, 1);
  assert.equal(gb.dmg.parts[0].type, 'Radiant');
  assert.equal(gb.dmg.parts[0].count, 4, '4d6 at 1st level');
  assert.equal(gb.dmg.toHit, true, 'it is a spell attack');
  assert.equal(gb.concentration, false);
  assert.equal(spellDamageLabel(scaleSpell(gb, { slotLevel: 1 }).dmg), '4d6 Radiant');
  assert.equal(spellDamageLabel(scaleSpell(gb, { slotLevel: 3 }).dmg), '6d6 Radiant', '+1d6 per slot above 1st');
  assert.equal(spellDamageLabel(scaleSpell(gb, { slotLevel: 6 }).dmg), '9d6 Radiant');
});

test('GUIDING BOLT: the next attack against the target has advantage', () => {
  const s = apply(world(), 'Guiding Bolt', ['foe']);
  assert.equal(s.rollModifiers.length, 1);
  const m = s.rollModifiers[0];
  assert.equal(m.applies.kind, 'attackedBy');
  assert.equal(m.effect.type, 'adv');
  assert.equal(m.concentration, false, 'Guiding Bolt does not concentrate');
  const res = prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 3, d20b: 19 });
  assert.equal(res.plan.attack.advMode, 'advantage');
});

test('GUIDING BOLT: the advantage is consumed after ONE qualifying attack', () => {
  let s = apply(world(), 'Guiding Bolt', ['foe']);
  assert.equal(s.rollModifiers[0].consume, 'nextQualifying');
  // the first attack uses it
  s = reducer(s, { type: 'WEAPON_ATTACK', request: { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 3, d20b: 19 } });
  assert.equal(s.lastAttackResult.plan.attack.advMode, 'advantage');
  assert.equal(s.rollModifiers.length, 0, 'consumed');
  // a later attack is an ordinary roll
  const again = reducer({ ...s, entities: { ...s.entities, a: { ...s.entities.a, economy: baseEconomy() } } },
    { type: 'WEAPON_ATTACK', request: { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 3, d20b: 19 } });
  assert.equal(again.lastAttackResult.plan.attack.advMode, 'normal');
});

test('GUIDING BOLT: the effect expires by the end of the caster\'s next turn', () => {
  const s = apply(world(), 'Guiding Bolt', ['foe']);
  const m = s.rollModifiers[0];
  assert.equal(m.expiresAtRound, 2, 'cast in round 1, expires after round 2');
  const later = A.tickRollModifiers(s, 3);
  assert.equal(later.rollModifiers.length, 0, 'gone once that window passes');
});

test('GUIDING BOLT: a preview does not consume the advantage', () => {
  const s = apply(world(), 'Guiding Bolt', ['foe']);
  prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 3, d20b: 19 });
  prepareWeaponAttack(s, { attackerId: 'a', targetId: 'foe', weaponId: 'w', isDM: true, d20a: 3, d20b: 19 });
  assert.equal(s.rollModifiers.length, 1, 'still there after two previews');
});

// ---------------------------------------------------------------- generic ----
test('all four spells are implemented as DATA on the generic framework', () => {
  for (const name of ['Bless', 'Bane', 'Faerie Fire', 'Guiding Bolt']) {
    const sp = lib(name);
    assert.ok(Array.isArray(sp.modifiers) && sp.modifiers.length, `${name} declares modifiers`);
    for (const m of sp.modifiers) {
      assert.ok(A.MODIFIER_KINDS.includes(m.applies.kind), `${name}: valid kind`);
      assert.ok(A.MODIFIER_TYPES.includes(m.effect.type), `${name}: valid type`);
    }
    // and they instantiate into real records without any spell-specific code
    const recs = spellModifierSpecs(sp, { casterId: 'caster', targetIds: ['a'], round: 1 });
    assert.ok(recs.length >= 1, `${name} instantiates`);
    assert.equal(recs[0].sourceName, name, 'source attribution');
  }
});
