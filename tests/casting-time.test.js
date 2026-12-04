'use strict';
// Spell casting-time enforcement: action / bonus action / reaction / long casts
// / rituals / readied spells, the correct action-economy resource consumed, the
// 2014 bonus-action spell rule applied in BOTH directions, reaction triggers,
// clear rejection reasons, and a GM override.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { spellCastingTime, castingTimeSlot, castingTimeMinutes, isActionCantrip,
  bonusActionSpellRule, canCastByTime, castingTimeEconomyPatch, baseEconomy, reducer } = A;

const caster = (over = {}) => ({ id: 'c', name: 'Mage', type: 'PC', conditions: [], economy: baseEconomy(), ...over });
const actionSpell = (over = {}) => ({ name: 'Fireball', level: 3, ...over });
const bonusSpell = (over = {}) => ({ name: 'Misty Step', level: 2, castingTime: { type: 'bonus' }, ...over });
const reactionSpell = (over = {}) => ({ name: 'Shield', level: 1, castingTime: { type: 'reaction' }, ...over });
const cantrip = (over = {}) => ({ name: 'Firebolt', level: 0, ...over });

test('casting times parse into types and consume the right economy resource', () => {
  assert.equal(spellCastingTime(actionSpell()).type, 'action');
  assert.equal(spellCastingTime(bonusSpell()).type, 'bonus');
  assert.equal(spellCastingTime(reactionSpell()).type, 'reaction');
  assert.equal(spellCastingTime({ castingTime: '10 minutes' }).type, 'time');
  assert.equal(spellCastingTime({ castingTime: { type: 'ritual' } }).type, 'ritual');
  assert.equal(castingTimeSlot(actionSpell()), 'action');
  assert.equal(castingTimeSlot(bonusSpell()), 'bonus');
  assert.equal(castingTimeSlot(reactionSpell()), 'reaction');
  assert.equal(castingTimeSlot({ castingTime: '10 minutes' }), null, 'a long cast uses no turn resource');
  assert.equal(castingTimeMinutes({ castingTime: '1 hour' }), 60);
  assert.equal(castingTimeMinutes({ castingTime: { type: 'ritual' }, ritualBaseMinutes: 1 }), 11, 'ritual adds 10 minutes');
});


// ============================================================================
// v24.4: the tests below drove `ECONOMY_CAST_SPELL`, deleted as superseded
// (CONTRACT 11ie). They are retargeted onto SPELL_CAST - the real casting path -
// rather than onto `canCastByTime` + `castingTimeEconomyPatch` directly, because
// a test that applies the two helpers itself cannot tell you whether anything
// applies them. That is the failure mode this retarget exists to avoid.
// ============================================================================
const SPELL_BASE = { school: 'evocation', components: { verbal: true, somatic: true, material: false },
  range: { type: 'ranged', normal: 150 }, duration: { type: 'instant' }, concentration: false,
  target: { type: 'creature', count: 1 }, schemaVersion: 2 };
const book = (...spells) => spells.map((sp, i) => ({ ...SPELL_BASE,
  castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' },
  ...sp, id: sp.id || `sp${i}`, prepared: true }));
const BONUS_TIME = { type: 'bonus', amount: 1, unit: 'bonus action', trigger: '' };
const liveWorld = (spells, over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { c: { id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 9,
    conditions: [], hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 },
    tempHp: 0, stats: { int: 16, dex: 10, con: 12, wis: 10 }, economy: baseEconomy(),
    sizeCategory: 'Medium', spellSlotsUsed: {}, spellbook: spells,
    items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }],
    ...over } };
  st.initiative = { active: true, entries: [{ entityId: 'c' }], turn: 0, round: 1 };
  return st;
};
const castLive = (st, spellId) => reducer(st, { type: 'SPELL_CAST',
  request: { casterId: 'c', spellId, isDM: true } });
const lastLine = (st) => ((st.chat || []).slice(-1)[0] || {}).text || '';

test('an action spell spends the action and is rejected once the action is gone', () => {
  const two = book({ name: 'Fireball', level: 3, id: 'a' }, { name: 'Fireball II', level: 3, id: 'b' });
  const s = castLive(liveWorld(two), 'a');
  assert.equal(s.entities.c.economy.action, true);
  assert.equal(s.entities.c.economy.actionTaken, 'Cast a Spell');
  const again = castLive(s, 'b');
  assert.equal(again.entities.c.economy.action, true);
  assert.match(lastLine(again), /action is already used/);
});

test('and the cast is reported, which only the deleted case used to do', () => {
  const s = castLive(liveWorld(book({ name: 'Fireball', level: 3, id: 'a' })), 'a');
  assert.match(lastLine(s), /Mage casts Fireball as an action/);
});

test('a bonus action spell spends the bonus action', () => {
  const s = castLive(liveWorld(book({ name: 'Misty Step', level: 2, id: 'm', castingTime: BONUS_TIME })), 'm');
  assert.equal(s.entities.c.economy.bonus, true);
  assert.equal(s.entities.c.economy.bonusSpellThisTurn, true);
  assert.equal(s.entities.c.economy.action, false, 'the action is untouched');
  assert.match(lastLine(s), /as a bonus action/);
});

test('bonus-action spell rule, direction A: after a bonus spell only a 1-action cantrip may follow', () => {
  const after = caster({ economy: { ...baseEconomy(), bonus: true, bonusSpellThisTurn: true } });
  const blocked = bonusActionSpellRule(after, actionSpell());
  assert.equal(blocked.ok, false);
  assert.match(blocked.explanation, /cantrip with a casting time of 1 action/);
  assert.equal(bonusActionSpellRule(after, cantrip()).ok, true, 'a 1-action cantrip is allowed');
  // a cantrip with a bonus casting time is NOT the exception
  assert.equal(bonusActionSpellRule(after, cantrip({ castingTime: { type: 'bonus' } })).ok, false);
  assert.equal(isActionCantrip(cantrip()), true);
  assert.equal(isActionCantrip(actionSpell()), false);
});

test('bonus-action spell rule, direction B: after another spell no bonus spell may follow', () => {
  const after = caster({ economy: { ...baseEconomy(), action: true, otherSpellThisTurn: true } });
  const blocked = bonusActionSpellRule(after, bonusSpell());
  assert.equal(blocked.ok, false);
  assert.match(blocked.explanation, /already cast a spell this turn/);
  // but a 1-action cantrip earlier does not set the flag, so a bonus spell is fine
  const mixed = book({ name: 'Firebolt', level: 0, id: 'ct' },
    { name: 'Misty Step', level: 2, id: 'm', castingTime: BONUS_TIME });
  let s = castLive(liveWorld(mixed), 'ct');
  assert.equal(s.entities.c.economy.otherSpellThisTurn, false);
  s = castLive(s, 'm');
  assert.equal(s.entities.c.economy.bonus, true, 'cantrip then bonus spell is legal');
});

test('Action Surge does not bypass the bonus-action spell rule', () => {
  // a second action from Action Surge still cannot cast a leveled spell after a
  // bonus action spell
  const surgeBook = book({ name: 'Misty Step', level: 2, id: 'm', castingTime: BONUS_TIME },
    { name: 'Fireball', level: 3, id: 'a' });
  let s = castLive(liveWorld(surgeBook, { extraActions: 1 }), 'm');
  const blocked = castLive(s, 'a');
  assert.equal(blocked.entities.c.economy.action, false);
  assert.match(lastLine(blocked), /bonus action spell/);
  // without a bonus spell, Action Surge does allow a second action spell
  const s2 = castLive(liveWorld(surgeBook, { extraActions: 1 }), 'a');
  assert.equal(canCastByTime(s2.entities.c, actionSpell({ name: 'Second' })).ok, true);
});

test('reaction spells need their trigger and a free reaction', () => {
  assert.equal(canCastByTime(caster(), reactionSpell()).reason, 'no-trigger');
  assert.equal(canCastByTime(caster(), reactionSpell(), { trigger: 'hit by an attack' }).ok, true);
  assert.equal(canCastByTime(caster(), reactionSpell({ reactionTrigger: 'hit by an attack' })).ok, true, 'a spell-defined trigger counts');
  const spent = caster({ economy: { ...baseEconomy(), reaction: true } });
  assert.equal(canCastByTime(spent, reactionSpell({ reactionTrigger: 'hit' })).reason, 'no-reaction');
  // casting it spends the reaction
  const econ = castingTimeEconomyPatch(caster(), reactionSpell());
  assert.equal(econ.reaction, true);
});

test('long casts and rituals cannot be cast during a turn', () => {
  const long = { name: 'Ritual', level: 1, castingTime: '10 minutes' };
  const inCombat = canCastByTime(caster(), long, { inCombat: true });
  assert.equal(inCombat.ok, false);
  assert.equal(inCombat.reason, 'too-long');
  assert.match(inCombat.explanation, /10 minutes/);
  assert.equal(canCastByTime(caster(), long, { inCombat: false }).ok, true, 'fine outside combat');
});

test('a readied spell must have a casting time of 1 action and uses the reaction', () => {
  const ok = canCastByTime(caster(), cantrip(), { readied: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.slot, 'reaction', 'the readied release spends the reaction');
  const bad = canCastByTime(caster(), bonusSpell(), { readied: true });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'ready-casting-time');
  assert.match(bad.explanation, /casting time of 1 action/);
  // no reaction left -> cannot release
  const spent = caster({ economy: { ...baseEconomy(), reaction: true } });
  assert.equal(canCastByTime(spent, cantrip(), { readied: true }).reason, 'no-reaction');
});

test('the GM override bypasses every casting-time restriction', () => {
  const stuck = caster({ economy: { ...baseEconomy(), action: true, bonus: true, bonusSpellThisTurn: true } });
  assert.equal(canCastByTime(stuck, actionSpell()).ok, false, 'normally blocked');
  const forced = canCastByTime(stuck, actionSpell(), { override: true });
  assert.equal(forced.ok, true);
  assert.equal(forced.explanation, 'GM override');
});
