'use strict';
// Concentration: 5e allows only ONE concentration spell at a time, and ending it
// (by casting another, or dropping) must stop the ongoing effect. Plus the
// standard spell library merges into full, valid spells.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { reducer, endConcentration, spellFromLibrary } = loadApp();

function concState() {
  return {
    entities: {
      c: { id: 'c', name: 'Mage', concentratingOn: 'Web', conditions: [] },
      t: { id: 't', name: 'Orc', conditions: ['Restrained'] },
    },
    hazards: { A: [{ id: 'z1', spell: { casterId: 'c', concentration: true, spellName: 'Web' }, damage: { onEntry: true } }] },
    activeSpellEffects: [{ id: 'fx1', casterId: 'c', concentration: true, condition: 'Restrained', affectedEntityIds: ['t'] }],
  };
}

test('casting a new concentration spell ends the previous one', () => {
  let s = concState();
  s = reducer(s, { type: 'ENTITY_PATCH', id: 'c', patch: { concentratingOn: 'Hold Person' } });
  assert.equal(s.entities.c.concentratingOn, 'Hold Person', 'marker updated');
  assert.equal((s.hazards.A || []).length, 0, 'old zone snuffed');
  assert.equal((s.activeSpellEffects || []).length, 0, 'old ongoing effect ended');
  assert.ok(!s.entities.t.conditions.includes('Restrained'), 'old condition cleared');
});

test('manually dropping concentration (to null) also ends the effect', () => {
  let s = concState();
  s = reducer(s, { type: 'ENTITY_PATCH', id: 'c', patch: { concentratingOn: null } });
  assert.equal(s.entities.c.concentratingOn, null);
  assert.equal((s.hazards.A || []).length, 0, 'zone snuffed on manual drop');
  assert.ok(!s.entities.t.conditions.includes('Restrained'));
});

test('re-setting the SAME concentration marker does not wipe the effect', () => {
  let s = concState();
  s = reducer(s, { type: 'ENTITY_PATCH', id: 'c', patch: { concentratingOn: 'Web' } });
  assert.equal((s.hazards.A || []).length, 1, 'same-spell patch leaves the zone alone');
});

test('CONCENTRATION_SET drops the old and sets the new marker atomically', () => {
  let s = concState();
  s = reducer(s, { type: 'CONCENTRATION_SET', casterId: 'c', spellName: 'Bane' });
  assert.equal(s.entities.c.concentratingOn, 'Bane');
  assert.equal((s.hazards.A || []).length, 0);
  assert.equal((s.activeSpellEffects || []).length, 0);
});

test('endConcentration only touches the given caster', () => {
  const s = {
    entities: { c1: { id: 'c1', concentratingOn: 'A' }, c2: { id: 'c2', concentratingOn: 'B' } },
    hazards: { M: [{ id: 'z2', spell: { casterId: 'c2', concentration: true } }] },
    activeSpellEffects: [{ id: 'fx', casterId: 'c2', concentration: true }],
  };
  const out = endConcentration(s, 'c1');
  assert.equal(out.entities.c1.concentratingOn, null);
  assert.equal(out.entities.c2.concentratingOn, 'B', "another caster's concentration untouched");
  assert.equal((out.hazards.M || []).length, 1, "another caster's zone untouched");
});

test('spellFromLibrary merges a library entry into a full spell', () => {
  const lib = { name: 'Fireball', level: 3, school: 'Evocation', range: 150, dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], toHit: false, save: { on: true, ability: 'dex', dc: 0, half: true } }, area: { shape: 'sphere', size: 20 } };
  const s = spellFromLibrary(lib);
  assert.ok(s.id && s.id.startsWith('spl_'), 'fresh id');
  assert.equal(s.name, 'Fireball');
  assert.equal(s.dmg.save.on, true);
  assert.equal(s.dmg.parts[0].count, 8);
  assert.equal(s.area.shape, 'sphere');
  // defaults filled in from newSpell()
  assert.equal(typeof s.effect, 'object');
  assert.equal(typeof s.heal, 'object');
  assert.equal(typeof s.summon, 'object');
  assert.equal(s.prepared, true);
});

test('two library adds get distinct ids and independent damage parts', () => {
  const lib = { name: 'Bolt', level: 0, dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }] } };
  const a = spellFromLibrary(lib);
  const b = spellFromLibrary(lib);
  assert.notEqual(a.id, b.id);
  a.dmg.parts[0].count = 99;
  assert.equal(b.dmg.parts[0].count, 1, 'parts are deep-copied, not shared');
});
