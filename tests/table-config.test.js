'use strict';
// Table-wide DM config: default theme, HP obscuring, dice mode, and creature
// worlds. These sync to every peer, so the reducer, migration, and player filter
// must all handle the `table` block correctly.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { reducer, migrateState, filterStateForPlayer, effectivePhysicalDice, presetWorld } = loadApp();

function baseState() {
  return migrateState({ currentMapId: 'A', maps: { A: { id: 'A' } }, tokens: {}, entities: {}, claims: {} });
}

test('migrateState backfills a table config with safe defaults', () => {
  const s = migrateState({ entities: {}, maps: {} });
  assert.equal(typeof s.table, 'object');
  assert.equal(s.table.diceMode, 'digital');
  assert.equal(s.table.configured, false);
  assert.ok(Array.isArray(s.table.worlds) && s.table.worlds.includes('dnd'));
  // a malformed worlds value is repaired
  const s2 = migrateState({ table: { worlds: 'nonsense', theme: 'ocean' } });
  assert.ok(Array.isArray(s2.table.worlds), 'worlds coerced to an array');
  assert.equal(s2.table.theme, 'ocean', 'valid fields preserved');
});

test('TABLE_CONFIG_SET merges patches and cleans the worlds list', () => {
  let s = baseState();
  s = reducer(s, { type: 'TABLE_CONFIG_SET', patch: { theme: 'darkcherry', obfuscateHp: true, configured: true } });
  assert.equal(s.table.theme, 'darkcherry');
  assert.equal(s.table.obfuscateHp, true);
  assert.equal(s.table.configured, true);
  s = reducer(s, { type: 'TABLE_CONFIG_SET', patch: { worlds: ['bnb', null, false, 'nightfell'] } });
  assert.deepEqual([...s.table.worlds], ['bnb', 'nightfell'], 'falsy world ids dropped');
  assert.equal(s.table.theme, 'darkcherry', 'unrelated fields untouched');
});

test('the table config (no secrets) reaches players via the filter', () => {
  let s = baseState();
  s = reducer(s, { type: 'TABLE_CONFIG_SET', patch: { theme: 'cbdark', diceMode: 'both', worlds: ['dnd'] } });
  s.claims = { P: { pc: null, familiars: [], spectator: true } };
  const pv = filterStateForPlayer(s, 'P', false);
  assert.equal(pv.table?.theme, 'cbdark', 'players learn the default theme');
  assert.equal(pv.table?.diceMode, 'both');
  assert.deepEqual([...pv.table.worlds], ['dnd']);
});

test('effectivePhysicalDice honors table mode, with "both" deferring to the person', () => {
  assert.equal(effectivePhysicalDice({ diceMode: 'digital' }, { physicalDice: true }), false, 'digital forces auto-roll');
  assert.equal(effectivePhysicalDice({ diceMode: 'physical' }, { physicalDice: false }), true, 'physical forces manual');
  assert.equal(effectivePhysicalDice({ diceMode: 'both' }, { physicalDice: true }), true, 'both -> personal choice (on)');
  assert.equal(effectivePhysicalDice({ diceMode: 'both' }, { physicalDice: false }), false, 'both -> personal choice (off)');
  assert.equal(effectivePhysicalDice(null, null), false, 'missing config -> digital');
});

test('presetWorld classifies bestiary presets by category', () => {
  assert.equal(presetWorld({ category: 'B&B: Domesticated' }), 'bnb');
  assert.equal(presetWorld({ category: 'B&B: Tameable' }), 'bnb');
  assert.equal(presetWorld({ category: 'Nightfell: Wraiths' }), 'nightfell');
  assert.equal(presetWorld({ category: 'Humanoids' }), 'dnd');
  assert.equal(presetWorld({}), 'dnd', 'untagged -> D&D');
});
