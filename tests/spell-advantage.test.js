'use strict';
// Spells can grant a target advantage or disadvantage on their own to-hit rolls
// and/or saves. The effect lands as a tracked temp effect, and the creature's
// net adv/disadv (advantage + disadvantage cancel, per 5e) drives the default
// roll mode for their attacks and saves.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { statusEffectRecord, entityAttackAdvMode, entitySaveAdvMode, combineAdvModes } = loadApp();

test('statusEffectRecord carries attack/save advantage and is worth tracking', () => {
  const r = statusEffectRecord('Bane', { turns: 3, attackAdv: 'disadv', saveAdv: 'disadv' });
  assert.ok(r, 'an adv-only timed effect is tracked');
  assert.equal(r.attackAdv, 'disadv');
  assert.equal(r.saveAdv, 'disadv');
  assert.equal(r.turnsLeft, 3);
});

test('an adv-only effect with no duration is not tracked', () => {
  assert.equal(statusEffectRecord('X', { turns: 0, attackAdv: 'disadv' }), null, 'needs at least one turn');
  assert.equal(statusEffectRecord('X', { turns: 3 }), null, 'no condition/speed/tick/adv -> nothing to track');
});

test('invalid adv values are dropped', () => {
  const r = statusEffectRecord('Y', { turns: 2, attackAdv: 'sideways', saveAdv: 'adv' });
  assert.ok(r, 'still tracked for the valid saveAdv');
  assert.ok(!('attackAdv' in r), 'garbage attackAdv omitted');
  assert.equal(r.saveAdv, 'adv');
});

test('combineAdvModes: advantage and disadvantage cancel to normal', () => {
  assert.equal(combineAdvModes(['adv']), 'advantage');
  assert.equal(combineAdvModes(['disadv']), 'disadvantage');
  assert.equal(combineAdvModes(['adv', 'disadv']), 'normal', 'one of each cancels');
  assert.equal(combineAdvModes(['adv', 'adv']), 'advantage');
  assert.equal(combineAdvModes([]), 'normal');
});

test('entity adv modes read from active temp effects', () => {
  const e = { tempEffects: [
    { attackAdv: 'disadv', turnsLeft: 2 },
    { saveAdv: 'adv', turnsLeft: 5 },
    { condition: 'Poisoned', turnsLeft: 3 }, // no adv fields
  ] };
  assert.equal(entityAttackAdvMode(e), 'disadvantage');
  assert.equal(entitySaveAdvMode(e), 'advantage');
});

test('stacked opposing effects cancel on the creature', () => {
  const e = { tempEffects: [{ attackAdv: 'adv' }, { attackAdv: 'disadv' }] };
  assert.equal(entityAttackAdvMode(e), 'normal');
  assert.equal(entityAttackAdvMode({ tempEffects: [] }), 'normal');
  assert.equal(entityAttackAdvMode({}), 'normal', 'no temp effects -> normal');
});
