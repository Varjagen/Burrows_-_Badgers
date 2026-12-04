'use strict';
// Explicit caster progressions: full, half, Artificer (its own table - NOT the
// third-caster table), third casters (Eldritch Knight / Arcane Trickster), Pact
// Magic (separate), and 2014 multiclass slot combination.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { spellSlotsMaxFor, casterKind, casterLevelContribution, pactMagicFor } = A;

// compact "L1/L2/.." highest-nonzero string for a slot map
const sig = (entity) => {
  const m = spellSlotsMaxFor(entity);
  const out = [];
  for (let l = 1; l <= 9; l++) out.push(m[l] || 0);
  while (out.length && out[out.length - 1] === 0) out.pop();
  return out.join('/');
};

test('full caster progression (Wizard) is correct at every level 1-20', () => {
  const rows = ['2', '3', '4/2', '4/3', '4/3/2', '4/3/3', '4/3/3/1', '4/3/3/2', '4/3/3/3/1', '4/3/3/3/2',
    '4/3/3/3/2/1', '4/3/3/3/2/1', '4/3/3/3/2/1/1', '4/3/3/3/2/1/1', '4/3/3/3/2/1/1/1', '4/3/3/3/2/1/1/1',
    '4/3/3/3/2/1/1/1/1', '4/3/3/3/3/1/1/1/1', '4/3/3/3/3/2/1/1/1', '4/3/3/3/3/2/2/1/1'];
  for (let l = 1; l <= 20; l++) assert.equal(sig({ class: 'Wizard', level: l }), rows[l - 1], `Wizard ${l}`);
});

test('half caster progression (Paladin) is correct at every level 1-20', () => {
  const rows = ['', '2', '3', '3', '4/2', '4/2', '4/3', '4/3', '4/3/2', '4/3/2', '4/3/3', '4/3/3',
    '4/3/3/1', '4/3/3/1', '4/3/3/2', '4/3/3/2', '4/3/3/3/1', '4/3/3/3/1', '4/3/3/3/2', '4/3/3/3/2'];
  for (let l = 1; l <= 20; l++) assert.equal(sig({ class: 'Paladin', level: l }), rows[l - 1], `Paladin ${l}`);
});

test('Artificer has its OWN progression (slots from level 1), not the third-caster table', () => {
  const rows = ['2', '2', '3', '3', '4/2', '4/2', '4/3', '4/3', '4/3/2', '4/3/2', '4/3/3', '4/3/3',
    '4/3/3/1', '4/3/3/1', '4/3/3/2', '4/3/3/2', '4/3/3/3/1', '4/3/3/3/1', '4/3/3/3/2', '4/3/3/3/2'];
  for (let l = 1; l <= 20; l++) assert.equal(sig({ class: 'Artificer', level: l }), rows[l - 1], `Artificer ${l}`);
  assert.equal(casterKind('Artificer'), 'artificer');
  assert.notEqual(sig({ class: 'Artificer', level: 1 }), '', 'Artificer has slots at level 1');
});

test('third-caster progression (Eldritch Knight / Arcane Trickster) is correct 1-20', () => {
  const rows = ['', '', '2', '3', '3', '3', '4/2', '4/2', '4/2', '4/3', '4/3', '4/3',
    '4/3/2', '4/3/2', '4/3/2', '4/3/3', '4/3/3', '4/3/3', '4/3/3/1', '4/3/3/1'];
  for (let l = 1; l <= 20; l++) assert.equal(sig({ class: 'Fighter', level: l, casterProgression: 'third' }), rows[l - 1], `EK ${l}`);
});

test('Pact Magic is a distinct progression and yields no standard slots', () => {
  assert.equal(casterKind('Warlock'), 'pact');
  for (let l = 1; l <= 20; l++) assert.equal(sig({ class: 'Warlock', level: l }), '', `Warlock ${l} standard slots`);
  // pact slots come from the pact table instead
  assert.equal(pactMagicFor({ class: 'Warlock', level: 5 }).slots, 2);
});

test('multiclass caster-level contributions follow the 2014 rounding rules', () => {
  assert.equal(casterLevelContribution('full', 5), 5);
  assert.equal(casterLevelContribution('half', 5), 2, 'half rounds down');
  assert.equal(casterLevelContribution('artificer', 5), 3, 'Artificer rounds UP');
  assert.equal(casterLevelContribution('third', 7), 2, 'third rounds down');
  assert.equal(casterLevelContribution('pact', 20), 0, 'Warlock contributes nothing');
});

test('representative multiclass combinations use the combined (full) slot table', () => {
  // Paladin 6 / Cleric 1 -> floor(6/2)+1 = 4 -> full table L4
  assert.equal(sig({ classes: [{ class: 'Paladin', level: 6 }, { class: 'Cleric', level: 1 }] }), '4/3');
  // Wizard 2 / Sorcerer 3 -> 5 -> full L5
  assert.equal(sig({ classes: [{ class: 'Wizard', level: 2 }, { class: 'Sorcerer', level: 3 }] }), '4/3/2');
  // Eldritch Knight (Fighter) 3 / Wizard 2 -> floor(3/3)+2 = 3 -> full L3
  assert.equal(sig({ classes: [{ class: 'Fighter', level: 3, progression: 'third' }, { class: 'Wizard', level: 2 }] }), '4/2');
  // Artificer 2 / Wizard 1 -> ceil(2/2)+1 = 2 -> full L2 (Artificer rounds up)
  assert.equal(sig({ classes: [{ class: 'Artificer', level: 2 }, { class: 'Wizard', level: 1 }] }), '3');
  // Cleric 1 / Wizard 1 -> 2 -> full L2
  assert.equal(sig({ classes: [{ class: 'Cleric', level: 1 }, { class: 'Wizard', level: 1 }] }), '3');
});

test('multiclassing with a Warlock keeps Pact Magic separate from combined slots', () => {
  const wlWiz = { classes: [{ class: 'Warlock', level: 3 }, { class: 'Wizard', level: 2 }] };
  // standard slots come only from the Wizard 2 (combined caster level 2)
  assert.equal(sig(wlWiz), '3');
  // pact magic is still tracked on its own (Warlock 3 -> 2 slots @ level 2)
  assert.equal(pactMagicFor(wlWiz).slots, 2);
  assert.equal(pactMagicFor(wlWiz).level, 2);
});

test('a manual per-level override still wins', () => {
  assert.equal(sig({ class: 'Wizard', level: 1, spellSlotsMax: { 5: 1 } }), '2/0/0/0/1');
});
