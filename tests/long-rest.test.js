'use strict';
// 2014 long rest: restore all HP, recover up to half the Hit Dice (min 1, with a
// chosen distribution for multiclass), require >= 1 HP to benefit, an optional
// one-per-24h limit with a GM override, restore only long-rest resources, keep
// conditions and unrelated effects/summons (DM-managed), and end effects only
// when their explicit hours duration is within the rester's sleep length.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { reducer, applyHitDiceRecovery } = loadApp();

const pc = (over = {}) => ({ id: 'pc', type: 'PC', hp: { current: 10, max: 40 }, conditions: ['Poisoned', 'Prone'], deathSaves: { successes: 0, failures: 0 }, hitDicePools: [{ sides: 8, max: 6, spent: 6 }], spellSlotsUsed: { 1: 2 }, pactSlots: { max: 2, used: 2 }, longRestHours: 8, tempHp: 4, tempEffects: [], ...over });

test('a long rest restores all HP and long-rest resources but keeps conditions', () => {
  const s = reducer({ entities: { pc: pc() } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 });
  const e = s.entities.pc;
  assert.equal(e.hp.current, 40, 'full HP');
  assert.equal(Object.keys(e.spellSlotsUsed).length, 0, 'spell slots restored');
  assert.equal(e.pactSlots.used, 0, 'pact slots restored');
  assert.equal(e.tempHp, 0, 'temp HP lapses');
  assert.deepEqual([...e.conditions], ['Poisoned', 'Prone'], 'conditions are NOT auto-cleared');
  assert.equal(e.lastLongRestAt, 1000, 'records the rest');
});

test('recovers up to half the total Hit Dice (min 1)', () => {
  const s = reducer({ entities: { pc: pc() } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1 });
  assert.equal(6 - s.entities.pc.hitDicePools[0].spent, 3, 'half of 6');
  const s2 = reducer({ entities: { pc: pc({ hitDicePools: [{ sides: 10, max: 1, spent: 1 }] }) } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1 });
  assert.equal(s2.entities.pc.hitDicePools[0].spent, 0, 'min 1 recovered');
});

test('the user chooses which pools recover (multiclass)', () => {
  const multi = pc({ hitDicePools: [{ sides: 8, max: 4, spent: 4 }, { sides: 10, max: 4, spent: 4 }] });
  const s = reducer({ entities: { pc: multi } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1, hitDiceRecovery: { pc: { 10: 4 } } });
  assert.equal(s.entities.pc.hitDicePools.find(p => p.sides === 10).spent, 0, 'all 4 recovered into d10');
  assert.equal(s.entities.pc.hitDicePools.find(p => p.sides === 8).spent, 4, 'd8 untouched');
  // the chooser can't exceed the budget or a pool's spent
  const capped = applyHitDiceRecovery({ hitDicePools: [{ sides: 8, max: 8, spent: 8 }] }, { 8: 99 });
  assert.equal(capped[0].spent, 8 - 4, 'clamped to half the total (4)');
});

test('a creature must begin the rest with at least 1 HP', () => {
  const s = reducer({ entities: { pc: pc({ hp: { current: 0, max: 40 } }) } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 });
  assert.equal(s.entities.pc.hp.current, 0, 'no benefit at 0 HP');
  assert.equal(s.entities.pc.hitDicePools[0].spent, 6, 'no Hit Dice recovered');
  assert.equal(s.entities.pc.lastLongRestAt ?? null, null, 'no rest recorded');
});

test('the 24h limit (DM option) blocks a second rest, with a GM override', () => {
  const base = { entities: { pc: pc({ lastLongRestAt: 1000 }) } };
  const within = reducer(base, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 + 3600 * 1000, enforceLimit: true });
  assert.equal(within.entities.pc.hp.current, 10, 'blocked within 24h');
  const later = reducer(base, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 + 25 * 3600 * 1000, enforceLimit: true });
  assert.equal(later.entities.pc.hp.current, 40, 'allowed after 24h');
  const forced = reducer(base, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 + 3600 * 1000, enforceLimit: true, force: true });
  assert.equal(forced.entities.pc.hp.current, 40, 'GM override forces it');
  const noLimit = reducer(base, { type: 'LONG_REST', entityIds: ['pc'], at: 1000 + 3600 * 1000 });
  assert.equal(noLimit.entities.pc.hp.current, 40, 'no limit when the option is off');
});

test('effects end only when their hours duration is within the sleep length', () => {
  const human = { id: 'h', type: 'PC', hp: { current: 10, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, hitDicePools: [], longRestHours: 8, concentratingOn: 'Spell', tempEffects: [] };
  const elf = { id: 'el', type: 'PC', hp: { current: 10, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, hitDicePools: [], longRestHours: 4, concentratingOn: 'Spell', tempEffects: [] };
  let s = { entities: { h: human, el: elf }, activeSpellEffects: [{ id: 'a', casterId: 'h', name: 'Spell', durationHours: 5 }, { id: 'b', casterId: 'el', name: 'Spell', durationHours: 5 }] };
  s = reducer(s, { type: 'LONG_REST', entityIds: ['h', 'el'], at: 1 });
  assert.equal(s.entities.h.concentratingOn, null, 'human 8h rest ends the 5h spell');
  assert.ok(!s.activeSpellEffects.some(f => f.casterId === 'h'), 'human effect removed');
  assert.equal(s.entities.el.concentratingOn, 'Spell', 'elf 4h trance does NOT end the 5h spell');
  assert.ok(s.activeSpellEffects.some(f => f.casterId === 'el'), 'elf effect kept');
});

test('effects and summons WITHOUT an hours duration are not auto-dismissed', () => {
  let s = {
    entities: { pc: pc({ concentratingOn: 'Bless' }), sum: { id: 'sum', type: 'Familiar', summon: { casterId: 'pc', mode: 'turns' } } },
    activeSpellEffects: [{ id: 'fx', casterId: 'pc', name: 'Bless' }],
    tokens: { tk: { id: 'tk', entityId: 'sum' } },
  };
  s = reducer(s, { type: 'LONG_REST', entityIds: ['pc'], at: 1 });
  assert.ok(s.entities.sum, 'summon kept (no duration)');
  assert.equal(s.activeSpellEffects.length, 1, 'ongoing effect kept');
  assert.equal(s.entities.pc.concentratingOn, 'Bless', 'concentration not auto-dropped');
});

test('temp effects on the rester end only if their hours duration fits the rest', () => {
  const withTe = pc({ longRestHours: 8, tempEffects: [{ id: 't1', name: 'Short buff', durationHours: 2 }, { id: 't2', name: 'Long curse', durationHours: 30 }, { id: 't3', name: 'Untimed' }] });
  const s = reducer({ entities: { pc: withTe } }, { type: 'LONG_REST', entityIds: ['pc'], at: 1 });
  const names = s.entities.pc.tempEffects.map(t => t.name);
  assert.ok(!names.includes('Short buff'), '2h effect ended by 8h rest');
  assert.ok(names.includes('Long curse'), '30h effect persists');
  assert.ok(names.includes('Untimed'), 'effect without a duration persists (DM-managed)');
});
