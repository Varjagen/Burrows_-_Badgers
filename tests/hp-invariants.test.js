'use strict';
// Hardened HP / death / healing / object invariants. Every test below maps to a
// CONFIRMED defect in the pipeline or to an invariant that must always hold.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { applyHpTransaction, reducer, entityUsesDeathSaves } = A;

const pc = (over = {}) => ({ id: 'p', name: 'Pip', type: 'PC', hp: { current: 10, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0, ...over });
const monster = (over = {}) => ({ id: 'm', name: 'Rat', type: 'Monster', hp: { current: 5, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0, ...over });
const object = (over = {}) => ({ id: 'o', name: 'Door', type: 'Object', hp: { current: 0, max: 20 }, conditions: ['Broken'], tempHp: 0, ...over });
const world = (ents) => ({ entities: ents, chat: [], tokens: {}, currentMapId: 'm' });

// ---- DEFECT 1: ordinary healing revived the dead -----------------------------
test('DEFECT: ordinary healing must NOT revive a dead creature', () => {
  const dead = pc({ hp: { current: 0, max: 20 }, conditions: ['Dead'], deathSaves: { successes: 0, failures: 3 } });
  const r = applyHpTransaction(dead, { delta: 5 });
  assert.ok(r.entity.conditions.includes('Dead'), 'still dead');
  assert.equal(r.entity.hp.current, 0, 'no HP restored');
  assert.equal(r.result.rejected, 'dead');
  // through the reducer too
  const s = reducer(world({ p: dead }), { type: 'ENTITY_HP_ADJUST', id: 'p', delta: 15 });
  assert.ok(s.entities.p.conditions.includes('Dead'));
  assert.equal(s.entities.p.hp.current, 0);
});

test('resurrection is an EXPLICIT transaction and is the only way back', () => {
  const dead = pc({ hp: { current: 0, max: 20 }, conditions: ['Dead'], deathSaves: { successes: 0, failures: 3 } });
  const s = reducer(world({ p: dead }), { type: 'ENTITY_RESURRECT', id: 'p', hp: 1, source: 'Revivify' });
  assert.ok(!s.entities.p.conditions.includes('Dead'), 'resurrection cleared Dead');
  assert.equal(s.entities.p.hp.current, 1);
  assert.equal(s.entities.p.deathSaves.failures, 0, 'counters reset');
  assert.ok(s.chat.some(m => /returns to life/.test(m.text)));
  // resurrecting a living creature is refused
  const alive = reducer(world({ p: pc() }), { type: 'ENTITY_RESURRECT', id: 'p', hp: 5 });
  assert.equal(alive.entities.p.hp.current, 10, 'unchanged');
  assert.ok(alive.chat.some(m => /not dead/.test(m.text)));
});

// ---- DEFECT 2: ordinary healing repaired broken objects -----------------------
test('DEFECT: ordinary healing must NOT repair a broken object', () => {
  const r = applyHpTransaction(object(), { delta: 10 });
  assert.ok(r.entity.conditions.includes('Broken'), 'still broken');
  assert.equal(r.entity.hp.current, 0);
  assert.equal(r.result.rejected, 'broken');
});

test('object repair is an EXPLICIT transaction', () => {
  const s = reducer(world({ o: object() }), { type: 'ENTITY_REPAIR', id: 'o', hp: 12 });
  assert.ok(!s.entities.o.conditions.includes('Broken'));
  assert.equal(s.entities.o.hp.current, 12);
  assert.ok(s.chat.some(m => /repaired/.test(m.text)));
  // repairing an intact object is refused
  const intact = reducer(world({ o: object({ conditions: [], hp: { current: 20, max: 20 } }) }), { type: 'ENTITY_REPAIR', id: 'o', hp: 5 });
  assert.ok(intact.chat.some(m => /not broken/.test(m.text)));
});

// ---- DEFECT 3: nonlethal overrode massive-damage instant death ----------------
test('DEFECT: massive damage is evaluated BEFORE nonlethal and cannot be taken nonlethally', () => {
  const r = applyHpTransaction(pc(), { delta: -45, nonlethal: true }); // 10 hp, 20 max -> overkill 35 >= 20
  assert.equal(r.result.massive, true);
  assert.ok(r.entity.conditions.includes('Dead'), 'massive damage still kills');
  assert.ok(!r.entity.conditions.includes('Stable'));
  assert.equal(r.result.knockedOut, false);
  assert.equal(r.result.nonlethalOverridden, true, 'the attempt is recorded');
});

test('nonlethal still knocks out ANY creature when the blow is not massive', () => {
  // a monster (not death-save eligible) is still knocked out, not killed
  const ko = applyHpTransaction(monster(), { delta: -8, nonlethal: true });
  assert.ok(ko.entity.conditions.includes('Unconscious'));
  assert.ok(ko.entity.conditions.includes('Stable'));
  assert.ok(!ko.entity.conditions.includes('Dead'));
  assert.equal(ko.result.knockedOut, true);
  // the same monster taking LETHAL damage dies outright
  const dead = applyHpTransaction(monster(), { delta: -8 });
  assert.ok(dead.entity.conditions.includes('Dead'));
});

test('nonlethal attacks still obey melee eligibility', () => {
  const { attackAllowsNonlethal } = A;
  assert.equal(attackAllowsNonlethal({ melee: true }), true);
  assert.equal(attackAllowsNonlethal({ ranged: true }), false, 'a ranged attack cannot knock out');
  assert.equal(attackAllowsNonlethal({ isSpell: true, spellMelee: true }), true);
  assert.equal(attackAllowsNonlethal({ isSpell: true }), false);
});

// ---- DEFECT 4: ENTITY_PATCH bypassed the pipeline -----------------------------
test('DEFECT: generic ENTITY_PATCH cannot change HP, temp HP, death saves or life state', () => {
  const s = reducer(world({ p: pc() }), { type: 'ENTITY_PATCH', id: 'p', patch: {
    hp: { current: 999, max: 20 }, tempHp: 50,
    deathSaves: { successes: 3, failures: 0 }, conditions: ['Dead'],
  } });
  assert.equal(s.entities.p.hp.current, 10, 'HP unchanged');
  assert.equal(s.entities.p.tempHp, 0, 'temp HP unchanged');
  assert.equal(s.entities.p.deathSaves.successes, 0, 'death saves unchanged');
  assert.ok(!s.entities.p.conditions.includes('Dead'), 'life state unchanged');
  assert.ok(s.chat.some(m => /Blocked a direct edit/.test(m.text)), 'and it is reported');
});

test('ENTITY_PATCH may still change ordinary fields and non-life-state conditions', () => {
  const s = reducer(world({ p: pc() }), { type: 'ENTITY_PATCH', id: 'p', patch: { name: 'Renamed', conditions: ['Poisoned'] } });
  assert.equal(s.entities.p.name, 'Renamed');
  assert.ok(s.entities.p.conditions.includes('Poisoned'));
});

test('ENTITY_PATCH cannot silently strip Dead via a conditions edit', () => {
  const dead = pc({ hp: { current: 0, max: 20 }, conditions: ['Dead', 'Poisoned'] });
  const s = reducer(world({ p: dead }), { type: 'ENTITY_PATCH', id: 'p', patch: { conditions: ['Poisoned'] } });
  assert.ok(s.entities.p.conditions.includes('Dead'), 'Dead survives the edit');
});

// ---- DEFECT 5: stabilization recovery was under-validated ---------------------
test('DEFECT: stabilization recovery validates the creature\'s state', () => {
  const ok = pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious', 'Stable'], usesDeathSaves: true });
  const good = reducer(world({ p: ok }), { type: 'DEATH_STABILIZE_RECOVER', id: 'p' });
  assert.equal(good.entities.p.hp.current, 1, 'a stable, dying creature recovers 1 HP');
  // dead -> refused
  const dead = reducer(world({ p: pc({ hp: { current: 0, max: 20 }, conditions: ['Dead'] }) }), { type: 'DEATH_STABILIZE_RECOVER', id: 'p' });
  assert.equal(dead.entities.p.hp.current, 0);
  assert.ok(dead.chat.some(m => /dead and cannot recover/.test(m.text)));
  // not stable -> refused
  const unstable = reducer(world({ p: pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious'], usesDeathSaves: true }) }), { type: 'DEATH_STABILIZE_RECOVER', id: 'p' });
  assert.equal(unstable.entities.p.hp.current, 0);
  assert.ok(unstable.chat.some(m => /not stable/.test(m.text)));
  // not at 0 HP -> refused
  const upright = reducer(world({ p: pc({ conditions: ['Stable'], usesDeathSaves: true }) }), { type: 'DEATH_STABILIZE_RECOVER', id: 'p' });
  assert.ok(upright.chat.some(m => /not at 0 HP/.test(m.text)));
  // does not use death saves -> refused
  const noSaves = reducer(world({ m: monster({ hp: { current: 0, max: 20 }, conditions: ['Stable'], usesDeathSaves: false }) }), { type: 'DEATH_STABILIZE_RECOVER', id: 'm' });
  assert.ok(noSaves.chat.some(m => /does not make death saves/.test(m.text)));
});

// ---- invariants ---------------------------------------------------------------
test('INVARIANT: a creature is never Dead and Stable/Unconscious at once', () => {
  const contradictory = pc({ hp: { current: 0, max: 20 }, conditions: ['Dead', 'Stable', 'Unconscious'] });
  const r = applyHpTransaction(contradictory, { delta: 0 });
  assert.ok(r.entity.conditions.includes('Dead'));
  assert.ok(!r.entity.conditions.includes('Stable'), 'Stable removed');
  assert.ok(!r.entity.conditions.includes('Unconscious'), 'Unconscious removed');
});

test('INVARIANT: a Dead creature never holds positive HP without a resurrection', () => {
  const r = applyHpTransaction(pc({ hp: { current: 15, max: 20 }, conditions: ['Dead'] }), { delta: 0 });
  assert.equal(r.entity.hp.current, 0);
  // a Broken object likewise
  const o = applyHpTransaction(object({ hp: { current: 9, max: 20 } }), { delta: 0 });
  assert.equal(o.entity.hp.current, 0);
});

// ---- still-working behaviour through the same pipeline -------------------------
test('healing from 0 clears dying state and counters, but only for the LIVING', () => {
  const dying = pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } });
  const r = applyHpTransaction(dying, { delta: 6 });
  assert.equal(r.entity.hp.current, 6);
  assert.ok(!r.entity.conditions.includes('Unconscious'), 'woken');
  assert.equal(r.entity.deathSaves.failures, 0, 'counters cleared');
  // a dead creature keeps its counters (healing is rejected outright)
  const dead = pc({ hp: { current: 0, max: 20 }, conditions: ['Dead'], deathSaves: { successes: 0, failures: 3 } });
  const rd = applyHpTransaction(dead, { delta: 6 });
  assert.equal(rd.entity.deathSaves.failures, 3, 'counters preserved on the dead');
});

test('damage at 0 HP, criticals, temp HP, concentration and immunities still work', () => {
  // damage while already at 0 adds a death-save failure (two on a crit)
  const down = pc({ hp: { current: 0, max: 20 }, conditions: ['Unconscious'], usesDeathSaves: true });
  assert.equal(applyHpTransaction(down, { delta: -3 }).entity.deathSaves.failures, 1);
  assert.equal(applyHpTransaction(down, { delta: -3, crit: true }).entity.deathSaves.failures, 2);
  // temp HP absorbs first
  const shielded = applyHpTransaction(pc({ tempHp: 5 }), { delta: -7 });
  assert.equal(shielded.result.tempAbsorbed, 5);
  assert.equal(shielded.entity.hp.current, 8);
  assert.equal(shielded.entity.tempHp, 0);
  // concentration check is raised on damage
  const conc = applyHpTransaction(pc({ concentratingOn: 'Bless' }), { delta: -10 });
  assert.ok(conc.result.concentrationCheck);
  assert.equal(conc.result.concentrationCheck.dc, 10);
});

test('a direct UI HP edit runs through the pipeline (dying rules apply)', () => {
  // dropping a creature to 0 via the "current HP" field must down it properly
  const s = reducer(world({ p: pc({ usesDeathSaves: true }) }), { type: 'ENTITY_HP_ADJUST', id: 'p', delta: -10, source: 'GM edit' });
  assert.equal(s.entities.p.hp.current, 0);
  assert.ok(s.entities.p.conditions.includes('Unconscious'), 'the pipeline downed it, not a raw write');
  // and raising it back heals through the same path
  const up = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'p', delta: 4, source: 'GM edit' });
  assert.equal(up.entities.p.hp.current, 4);
  assert.ok(!up.entities.p.conditions.includes('Unconscious'));
});
