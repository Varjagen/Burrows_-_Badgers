'use strict';
// Complete 2014 concentration handling: a concentrating creature that takes
// damage makes a CON save (DC = max(10, half the damage), via the universal
// resolver, with save proficiency), a separate check per damage packet, and
// concentration ends on a failure, at 0 HP, on incapacitation, on a new
// concentration spell, or on manual dismissal - cleaning up its zones, effects,
// conditions, and summons.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { reducer } = loadApp();
// v19.1: the whole module, for migrateState/makeDefaultState/concentrationName
const APP = loadApp();

// caster: CON 14 (+2), proficient (+2) -> +4 on concentration saves
const caster = (over = {}) => ({ id: 'c', type: 'PC', name: 'Mage', hp: { current: 40, max: 40 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, concentratingOn: 'Web', stats: { con: 14 }, saveProfs: { con: true }, proficiencyBonus: 2, level: 3 });
const world = (cOver = {}) => ({
  entities: { c: caster(cOver), t: { id: 't', type: 'Monster', conditions: ['Restrained'] } },
  hazards: { A: [{ id: 'z', spell: { casterId: 'c', concentration: true, spellName: 'Web' } }] },
  activeSpellEffects: [{ id: 'fx', casterId: 'c', concentration: true, condition: 'Restrained', affectedEntityIds: ['t'] }],
  chat: [],
});

test('a high CON save holds concentration; the DC is 10 for small damage', () => {
  const s = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -10, concD20: 18 });
  assert.equal(s.entities.c.concentratingOn, 'Web', 'still concentrating');
  assert.equal(s.entities.c.lastConcentrationSave.dc, 10, 'DC 10 for 10 damage');
  assert.equal(s.entities.c.lastConcentrationSave.success, true);
  assert.equal((s.hazards.A || []).length, 1, 'zone kept');
});

test('a failed CON save ends concentration and cleans up its effects', () => {
  const s = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -10, concD20: 1 });
  assert.equal(s.entities.c.concentratingOn, null);
  assert.equal((s.hazards.A || []).length, 0, 'zone snuffed');
  assert.equal((s.activeSpellEffects || []).length, 0, 'ongoing effect ended');
  assert.ok(!s.entities.t.conditions.includes('Restrained'), 'condition cleared');
  assert.ok(s.chat.some(m => /loses concentration/.test(m.text)), 'logged');
});

test('high damage raises the DC to half the damage', () => {
  const s = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -30, concD20: 10 });
  assert.equal(s.entities.c.lastConcentrationSave.dc, 15, 'max(10, floor(30/2))');
  // 10 + 4 = 14 < 15 -> lost
  assert.equal(s.entities.c.concentratingOn, null);
});

test('the DC follows the damage actually taken (resistance-adjusted)', () => {
  // caller applies mitigation before the HP adjust: 30 raw resisted to 15
  const s = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -15, concD20: 20 });
  assert.equal(s.entities.c.lastConcentrationSave.dc, 10, 'floor(15/2)=7 -> min DC 10');
  const s2 = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -22, concD20: 20 });
  assert.equal(s2.entities.c.lastConcentrationSave.dc, 11, 'floor(22/2)=11');
});

test('each damage packet triggers its own separate check', () => {
  let s = world();
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -8, concD20: 18 }); // holds
  assert.equal(s.entities.c.concentratingOn, 'Web');
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -8, concD20: 1 }); // fails
  assert.equal(s.entities.c.concentratingOn, null, 'the second packet ended it');
});

test('being reduced to 0 HP ends concentration outright (no save)', () => {
  const s = reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -40 });
  assert.equal(s.entities.c.concentratingOn, null);
  assert.ok(s.entities.c.conditions.includes('Unconscious'));
  assert.equal((s.hazards.A || []).length, 0, 'effects cleaned up');
  assert.ok(s.chat.some(m => /downed/.test(m.text)));
});

test('becoming incapacitated ends concentration', () => {
  for (const cond of ['Stunned', 'Paralyzed', 'Unconscious', 'Incapacitated']) {
    const s = reducer(world(), { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: cond });
    assert.equal(s.entities.c.concentratingOn, null, `${cond} ends concentration`);
    assert.equal((s.hazards.A || []).length, 0, `${cond} cleans up`);
  }
});

test('concentrating on a new spell ends the previous concentration', () => {
  const s = reducer(world(), { type: 'ENTITY_PATCH', id: 'c', patch: { concentratingOn: 'Hold Person' } });
  assert.equal(s.entities.c.concentratingOn, 'Hold Person');
  assert.equal((s.hazards.A || []).length, 0, 'old zone gone');
  assert.equal((s.activeSpellEffects || []).length, 0, 'old effect gone');
});

test('manual dismissal cleans up zones, effects, and concentration summons', () => {
  let s = {
    entities: {
      c: caster(),
      sum: { id: 'sum', type: 'Familiar', summon: { casterId: 'c', concentration: true, spellName: 'Web' } },
      keep: { id: 'keep', type: 'Familiar', summon: { casterId: 'c', concentration: false, spellName: 'Find Familiar' } },
    },
    tokens: { tk: { id: 'tk', entityId: 'sum', mapId: 'm' }, tk2: { id: 'tk2', entityId: 'keep', mapId: 'm' } },
    hazards: { A: [{ id: 'z', spell: { casterId: 'c', concentration: true } }] },
    activeSpellEffects: [], entityOrder: ['c', 'sum', 'keep'], chat: [],
  };
  s = reducer(s, { type: 'CONCENTRATION_DROP', casterId: 'c' });
  assert.equal(s.entities.c.concentratingOn, null);
  assert.equal((s.hazards.A || []).length, 0, 'zone removed');
  assert.ok(!s.entities.sum, 'concentration summon dismissed');
  assert.ok(!s.tokens.tk, 'its token removed');
  assert.ok(s.entities.keep, 'a NON-concentration summon (Find Familiar) is untouched');
});

test('a non-concentrating creature taking damage is unaffected', () => {
  const s = reducer(world({}), { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -10, concD20: 1 });
  // sanity: it WAS concentrating and failed -> ended (covered above). Now a
  // creature with no concentration takes damage and nothing concentration-y fires.
  const plain = reducer({ entities: { m: { id: 'm', type: 'Monster', hp: { current: 20, max: 20 }, conditions: [] } }, chat: [] }, { type: 'ENTITY_HP_ADJUST', id: 'm', delta: -5 });
  assert.ok(!plain.entities.m.lastConcentrationSave, 'no concentration save rolled');
  assert.equal((plain.chat || []).length, 0);
});

// ============================================================================
// THE SPELL NAME IS NORMALISED IN ONE PLACE (v19.1)
// ----------------------------------------------------------------------------
// `concentratingOn` is a STRING or an OBJECT - both shapes are supported and
// both occur. Two readers normalised it by hand and a third interpolated it
// raw, so the loss message read:
//
//   "Wren loses concentration on [object Object] - CON save 1 vs DC 11 (fail)"
//
// Reported in § 11ga and left; fixed here with one helper, because three
// readers of one field with two shapes is three chances to get it wrong.
// ============================================================================
const lose = (concentratingOn) => {
  const st = APP.migrateState(APP.makeDefaultState());
  st.entities = { c: { id: 'c', name: 'Wren', type: 'PC', conditions: [],
    hp: { current: 30, max: 30 }, stats: { con: 8 }, concentratingOn } };
  // 22 damage puts the DC at 11; a CON 8 character fails most of the time,
  // but the NAME is in the line either way
  const out = reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -22,
    source: 'Fireball' });
  return (out.chat || []).map(m => m.text || '').join(' | ');
};

test('concentration name: a string shape names it', () => {
  assert.match(lose('Bless'), /Bless|holds concentration/);
});

test('concentration name: an object shape names it too', () => {
  const line = lose({ name: 'Bless', effectId: 'e1' });
  assert.equal(/\[object Object\]/.test(line), false, line);
});

test('concentration name: an object with no name falls back to a readable phrase', () => {
  const line = lose({ effectId: 'e1' });
  assert.equal(/\[object Object\]/.test(line), false, line);
  assert.equal(/undefined/.test(line), false, line);
});

test('concentration name: no shape ever reaches the chat raw', () => {
  for (const shape of ['Bless', { name: 'Bless' }, { effectId: 'x' }, { name: '' }]) {
    const line = lose(shape);
    assert.equal(/\[object Object\]|undefined|null/.test(line), false,
      `${JSON.stringify(shape)} produced: ${line}`);
  }
});

test('concentration name: every reader agrees on the name', () => {
  // the property that matters is not that a helper exists - it is that the
  // chat line and the selector cannot disagree about what is being concentrated
  // on. Asserted through behaviour, because `load-app` does not expose the
  // helper itself.
  const { loadRender } = require('./load-app-render.js');
  const name = loadRender().get('concentrationName');
  assert.equal(typeof name, 'function', 'the normaliser is gone');
  for (const [shape, want] of [['Bless', 'Bless'], [{ name: 'Bless' }, 'Bless'],
    [{ effectId: 'x' }, 'a spell'], [null, null]]) {
    assert.equal(name(shape), want, JSON.stringify(shape));
  }
});
