'use strict';
// ============================================================================
// A CASTING TIME YOU COULD READ BUT NOT CHANGE (v9.88)
// ----------------------------------------------------------------------------
// The whole action economy already keys off `castingTime.type`: which slot a
// cast spends, the 2014 bonus-action rule, whether a spell can be readied. The
// field was written once - at creation or on import from the library - and no
// control ever wrote to it again. A homebrew cantrip meant to be a bonus
// action, or a spell re-timed by a subclass feature, could not be represented.
//
// The wiring already existed, so the risk here is not "does the select work"
// but "does changing the value reach the rules". These tests assert the
// consequences: the slot spent, the bonus-action interaction, and the readying
// restriction.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const ctPatch = get('spellCastingTimePatch');
const castingTime = get('spellCastingTime');
const castingTimeSlot = get('castingTimeSlot');
const label = get('spellCastingTimeLabel');
const hint = get('castingTimeEditorHint');
const card = get('spellReferenceCard');

const SPELL = (o = {}) => ({
  id: 'sp1', name: 'Produce Flame', level: 0, school: 'Conjuration',
  castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' },
  reactionTrigger: '', range: 30, targetType: 'creature', targets: 1,
  classes: [], subclasses: [], requiresSight: true, requiresLineOfEffect: true,
  components: { verbal: true, somatic: true, material: false },
  ritual: false, concentration: false, schemaVersion: 2, rulesVersion: '2014',
  ...o,
});
const apply = (spell, type) => ({ ...spell, ...ctPatch(spell, type) });

// ============================================================================
describe('The casting time can be changed', () => {
  test('a cantrip can be made a bonus action', () => {
    const s = apply(SPELL(), 'bonus');
    assert.equal(castingTime(s).type, 'bonus');
    assert.equal(label(s), '1 bonus action');
  });

  test('the patch writes a COMPLETE record, not half of one', () => {
    const ct = ctPatch(SPELL(), 'bonus').castingTime;
    for (const k of ['type', 'amount', 'unit', 'trigger']) {
      assert.ok(k in ct, `${k} is missing; validateSpell would reject the spell`);
    }
    assert.equal(ct.unit, 'bonus action', 'the unit still says "action"');
  });

  test('and the result still passes the spell schema', () => {
    const validate = get('validateSpellSchema');
    for (const type of ['action', 'bonus', 'reaction']) {
      const s = apply(SPELL({ reactionTrigger: 'when you are hit' }), type);
      const r = validate(s);
      assert.equal(r.ok, true, `${type}: ${[...(r.errors || [])].join(', ')}`);
    }
  });

  test('an unknown value falls back to action rather than corrupting the field', () => {
    const s = apply(SPELL(), 'whenever-i-feel-like-it');
    assert.equal(castingTime(s).type, 'action');
  });
});

// ============================================================================
describe('Changing it reaches the rules, which is the point', () => {
  test('a bonus-action spell spends the BONUS slot', () => {
    assert.equal(castingTimeSlot(apply(SPELL(), 'bonus')), 'bonus');
  });

  test('an action spell still spends the action slot', () => {
    assert.equal(castingTimeSlot(apply(SPELL(), 'action')), 'action');
  });

  test('a reaction spell spends the reaction', () => {
    assert.equal(castingTimeSlot(apply(SPELL(), 'reaction')), 'reaction');
  });

  test('a cantrip made a bonus action is no longer an "action cantrip"', () => {
    // isActionCantrip gates the one thing the bonus-action rule still allows
    // later in the turn; a bonus-action cantrip must not qualify
    const isActionCantrip = get('isActionCantrip');
    assert.equal(isActionCantrip(SPELL()), true);
    assert.equal(isActionCantrip(apply(SPELL(), 'bonus')), false);
  });

  test('the reference card reports the new time', () => {
    const rows = Object.fromEntries(card(apply(SPELL(), 'bonus')).rows);
    assert.equal(rows['Casting time'], '1 bonus action');
  });
});

// ============================================================================
describe('The reaction trigger survives a round trip', () => {
  test('switching to reaction keeps a trigger typed earlier', () => {
    let s = SPELL({ reactionTrigger: 'when you are hit by an attack' });
    s = apply(s, 'action');
    s = apply(s, 'reaction');
    assert.equal(castingTime(s).trigger, 'when you are hit by an attack',
      'the text was lost by flipping the type and back');
  });

  test('but an ACTION spell never displays a leftover trigger', () => {
    // the label used to append ct.trigger || reactionTrigger unconditionally,
    // which would have read "1 action, when you are hit by an attack"
    const s = apply(SPELL({ reactionTrigger: 'when you are hit by an attack' }), 'action');
    assert.equal(label(s), '1 action', `got "${label(s)}"`);
    const rows = Object.fromEntries(card(s).rows);
    assert.equal(rows['Casting time'], '1 action');
  });

  test('a reaction spell DOES display its trigger', () => {
    const s = apply(SPELL({ reactionTrigger: 'when you are hit by an attack' }), 'reaction');
    assert.match(label(s), /^1 reaction, when you are hit/);
  });
});

// ============================================================================
describe('The consequence is stated where the choice is made', () => {
  test('a LEVELED spell as a bonus action warns about the rest of the turn', () => {
    const h = hint(apply(SPELL({ level: 3 }), 'bonus'));
    assert.ok(h, 'no hint at all');
    assert.match(h, /cantrip/, 'the actual restriction is not named');
  });

  test('a CANTRIP as a bonus action does not - the rule does not apply to it', () => {
    assert.equal(hint(apply(SPELL({ level: 0 }), 'bonus')), null,
      'a warning that does not apply teaches players to ignore warnings');
  });

  test('a reaction with no trigger is flagged before it fails at cast time', () => {
    const h = hint(apply(SPELL({ reactionTrigger: '' }), 'reaction'));
    assert.match(h, /trigger/);
  });

  test('and the flag clears once a trigger is given', () => {
    const s = apply(SPELL({ reactionTrigger: 'when a creature you can see falls' }), 'reaction');
    assert.equal(hint(s), null);
  });

  test('a plain action spell says nothing', () => {
    assert.equal(hint(SPELL()), null);
  });
});

// ============================================================================
describe('The control exists and is wired to the patch helper', () => {
  test('the editor renders a casting-time select', () => {
    // v26.153: the spell editor reads the casting block (11os)
    assert.match(SRC, /const ct = spellCastingTime\(\{ castingTime: c\.time, reactionTrigger: c\.reactionTrigger \}\);/);
    assert.match(SRC, /Casting time<select value=\{ct\.type\}/,
      'the select is gone or no longer reads the spell');
  });

  test('it writes through the helper, not an ad-hoc object literal', () => {
    assert.match(SRC, /spellCastingTimePatch\(\{ castingTime: c\.time, reactionTrigger: c\.reactionTrigger \}, e\.target\.value\); setBlock\('casting', \{ time: p\.castingTime, reactionTrigger: p\.reactionTrigger \}\)/,
      'a hand-built patch here is how half a castingTime record gets written');
  });

  test('the trigger field appears only for a reaction', () => {
    assert.match(SRC, /\{ct\.type === 'reaction' && <label className="spell-trigger-lbl">/);
  });

  test('a non-action casting time is visible in the COLLAPSED row', () => {
    // otherwise it can only be discovered by opening the editor, which is
    // exactly the information a player needs at a glance on their turn
    assert.match(SRC, /spellCastingTime\(s\)\.type === 'bonus' \? 'bonus action'/);
  });
});

// ============================================================================
describe('The library summary distinguishes them too', () => {
  const SPELLS = get('STANDARD_SPELLS');
  test('there is at least one non-action spell in the library to distinguish', () => {
    const odd = [...SPELLS].filter(s => castingTime(s).type !== 'action');
    assert.ok(odd.length > 0, 'nothing to test against; the fixture changed');
  });
  test('and the modal summary mentions it', () => {
    assert.match(SRC, /if \(ct === 'bonus'\) parts\.push\('bonus action'\)/);
  });
});
