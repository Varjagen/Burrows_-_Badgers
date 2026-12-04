'use strict';
// Stabilization and knocking creatures unconscious: a DC 10 Wisdom (Medicine)
// action, automatic/GM stabilization, the melee-only nonlethal "knock out"
// choice, and stable-state handling - all through the HP pipeline and action
// economy.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { stabilizeCreature, attackAllowsNonlethal, applyHpTransaction, reducer } = loadApp();

// v24.8: the spend goes through `prepareAction` + `commitAction` now, like every
// other action (CONTRACT 11ii). These two asserted the action was spent with NO
// initiative in the fixture, which `commitAction` has skipped since v11.0: out
// of combat there are no turns, so there is no per-turn slot to spend. That rule
// was made for the whole engine and this case was the outlier, so it is the case
// that changed, not the rule. Both halves are asserted below.
const COMBAT = { active: true, entries: [{ entityId: 'med' }], turn: 0, round: 1 };
const medicOf = (over = {}) => ({ id: 'med', type: 'PC', name: 'Cleric',
  stats: { wis: 16 }, skillProfs: { Medicine: 'proficient' }, proficiencyBonus: 2,
  level: 3, conditions: [],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false }, ...over });
const patientOf = () => ({ id: 'pat', type: 'PC', name: 'Fighter',
  hp: { current: 0, max: 20 }, conditions: ['Unconscious'],
  deathSaves: { successes: 0, failures: 1 } });
const stabilize = (over = {}, d20 = 15, initiative = COMBAT) => reducer(
  { entities: { med: medicOf(over.medic || {}), pat: patientOf() }, chat: [], initiative },
  { type: 'MEDICINE_STABILIZE', medicId: 'med', targetId: 'pat', d20, isDM: true });

test('a successful Medicine check (DC 10) stabilizes the target and spends the action', () => {
  // WIS +3 + prof +2 = +5; a 15 -> 20 vs DC 10 succeeds
  const s = stabilize();
  assert.ok(s.entities.pat.conditions.includes('Stable'));
  assert.equal(s.entities.med.economy.action, true, 'action economy consumed');
  assert.equal(s.entities.med.economy.actionTaken, 'Stabilize', 'it should say what was taken');
  assert.ok(s.chat.length >= 1, 'logged');
});

test('a failed Medicine check does not stabilize but still spends the action', () => {
  const s = stabilize({}, 3);   // WIS +3 + prof +2, a 3 -> 8 vs DC 10 fails
  assert.ok(!s.entities.pat.conditions.includes('Stable'));
  assert.equal(s.entities.med.economy.action, true, 'action still spent on a failed attempt');
});

test('OUT of combat it still works, and spends no slot', () => {
  const s = stabilize({}, 15, { active: false });
  assert.ok(s.entities.pat.conditions.includes('Stable'), 'stabilising after a fight should work');
  assert.equal(s.entities.med.economy.action, false,
    'a turn slot was spent with no turn to spend it in');
});

test('a medic who already acted is REFUSED, and told why', () => {
  const spent = { action: true, actionTaken: 'Attack', bonus: false, reaction: false,
    freeInteraction: false, attacksMade: 1, disengaged: false };
  const s = stabilize({ medic: { economy: spent } });
  assert.ok(!s.entities.pat.conditions.includes('Stable'),
    'the medic stabilised for free after attacking');
  assert.match(s.chat.map(m => m.text || '').join(' '), /cannot stabilize/);
  assert.match(s.chat.map(m => m.text || '').join(' '), /already used its action/);
});

test('and so is a surprised one - the gate the hand-rolled spend never had', () => {
  const s = stabilize({ medic: { surprised: true } });
  assert.ok(!s.entities.pat.conditions.includes('Stable'));
  assert.match(s.chat.map(m => m.text || '').join(' '), /surprised/i);
});

test('stabilizeCreature (automatic feature / GM override) makes the creature stable', () => {
  const out = stabilizeCreature({ type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } });
  assert.ok(out.conditions.includes('Stable'));
  assert.ok(out.conditions.includes('Unconscious'), 'still unconscious at 0 HP');
  assert.deepEqual(JSON.parse(JSON.stringify(out.deathSaves)), { successes: 0, failures: 0 }, 'death saves reset');
});

test('ENTITY_STABILIZE only affects a dying creature at 0 HP', () => {
  const dying = { id: 'd', type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Unconscious'], deathSaves: { successes: 0, failures: 2 } };
  assert.ok(reducer({ entities: { d: dying } }, { type: 'ENTITY_STABILIZE', id: 'd' }).entities.d.conditions.includes('Stable'));
  const healthy = { id: 'h', type: 'PC', hp: { current: 10, max: 20 }, conditions: [] };
  assert.ok(!reducer({ entities: { h: healthy } }, { type: 'ENTITY_STABILIZE', id: 'h' }).entities.h.conditions.includes('Stable'));
  const dead = { id: 'x', type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Dead'] };
  assert.ok(!reducer({ entities: { x: dead } }, { type: 'ENTITY_STABILIZE', id: 'x' }).entities.x.conditions.includes('Stable'));
});

test('nonlethal eligibility: melee yes, ranged no, melee spell yes, ranged/save spell no', () => {
  assert.equal(attackAllowsNonlethal({ melee: true }), true, 'melee weapon');
  assert.equal(attackAllowsNonlethal({ ranged: true, melee: false }), false, 'ranged weapon');
  assert.equal(attackAllowsNonlethal({ isSpell: true, spellMelee: true }), true, 'melee/touch spell attack');
  assert.equal(attackAllowsNonlethal({ isSpell: true, spellMelee: false }), false, 'ranged spell attack');
  assert.equal(attackAllowsNonlethal({ isSpell: true }), false, 'save/area spell');
  assert.equal(attackAllowsNonlethal(null), false);
});

test('a nonlethal hit that drops a creature to 0 knocks it out (unconscious + stable), not dead', () => {
  const ko = applyHpTransaction({ id: 'm', type: 'Monster', hp: { current: 5, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 } }, { delta: -8, nonlethal: true });
  assert.ok(ko.entity.conditions.includes('Unconscious'));
  assert.ok(ko.entity.conditions.includes('Stable'));
  assert.ok(!ko.entity.conditions.includes('Dead'));
  assert.equal(ko.result.knockedOut, true);
  // same for a PC
  const koPc = applyHpTransaction({ id: 'p', type: 'PC', hp: { current: 5, max: 20 }, conditions: [] }, { delta: -8, nonlethal: true });
  assert.ok(koPc.entity.conditions.includes('Stable'));
});

test('a LETHAL (default) hit still kills a monster / downs a PC', () => {
  assert.ok(applyHpTransaction({ id: 'm', type: 'Monster', hp: { current: 5, max: 20 }, conditions: [] }, { delta: -8 }).entity.conditions.includes('Dead'));
  const pc = applyHpTransaction({ id: 'p', type: 'PC', hp: { current: 5, max: 20 }, conditions: [] }, { delta: -8 }).entity.conditions;
  assert.ok(pc.includes('Unconscious') && !pc.includes('Stable'), 'lethal PC is dying, not stable');
});

test('nonlethal flows through ENTITY_HP_ADJUST', () => {
  let s = { entities: { m: { id: 'm', type: 'Monster', hp: { current: 4, max: 20 }, conditions: [], deathSaves: { successes: 0, failures: 0 } } } };
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'm', delta: -4, nonlethal: true });
  assert.ok(s.entities.m.conditions.includes('Unconscious') && s.entities.m.conditions.includes('Stable'));
  assert.ok(!s.entities.m.conditions.includes('Dead'));
});

test('a stabilized creature that takes damage starts dying again', () => {
  const stable = { id: 's', type: 'PC', hp: { current: 0, max: 20 }, conditions: ['Unconscious', 'Stable'], deathSaves: { successes: 0, failures: 0 } };
  const hit = applyHpTransaction(stable, { delta: -4 });
  assert.ok(!hit.entity.conditions.includes('Stable'), 'no longer stable');
  assert.equal(hit.entity.deathSaves.failures, 1, 'the hit is a death-save failure');
});

// ============================================================================
// AND A WAY TO DO IT (v24.8)
// ----------------------------------------------------------------------------
// Everything above was true before this pass and none of it was reachable:
// `MEDICINE_STABILIZE` had no dispatcher, so a dying creature could not be
// stabilised by anyone. RULES-MATRIX row 6 listed stabilising under
// "Implemented" and cited this case - the same overclaim as row 7's
// concentration entry, which described code that did not exist.
//
// The medic is the OTHER creature, so the control follows the Mount pattern:
// select the medic, right-click the patient. (CONTRACT 11ii)
// ============================================================================
const { describe } = require('node:test');
const { loadRender } = require('./load-app-render.js');
const H2 = loadRender();

describe('The token menu offers to stabilize a dying creature', () => {
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const dying = (over = {}) => ({ id: 'pat', name: 'Bram', type: 'PC',
    hp: { current: 0, max: 20 }, conditions: ['Unconscious'],
    deathSaves: { successes: 0, failures: 1 }, tempHp: 0,
    stats: { str: 10, dex: 10, con: 10 }, economy: H2.get('baseEconomy')(),
    sizeCategory: 'Medium', ...over });
  const menu = (entity, selectedTokens = []) => {
    const sent = [];
    const tree = H2.renderTree(H2.get('TokenContextMenu'), {
      token: { id: 'tp', entityId: 'pat', visible: true },
      entity, x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {},
      selectedTokens });
    const btn = tree.root.findAll(n => n.type === 'button'
      && /Stabilize/.test(text(n)), { deep: true })[0];
    return { sent, tree, btn };
  };
  const MEDIC = [{ id: 'tm', entityId: 'med' }];

  test('with a medic selected it dispatches MEDICINE_STABILIZE', () => {
    const m = menu(dying(), MEDIC);
    assert.ok(m.btn, 'a dying creature cannot be stabilised by anyone');
    assert.equal(!!m.btn.props.disabled, false);
    H2.act(() => { m.btn.props.onClick(); });
    m.tree.unmount();
    assert.deepEqual(m.sent.map(a => a.type), ['MEDICINE_STABILIZE']);
    assert.equal(m.sent[0].medicId, 'med');
    assert.equal(m.sent[0].targetId, 'pat');
  });

  test('with nobody selected it is disabled and says what to select', () => {
    const m = menu(dying(), []);
    assert.ok(m.btn, 'the control vanishes instead of explaining itself');
    assert.equal(m.btn.props.disabled, true);
    assert.match(String(m.btn.props.title), /Select exactly one other creature/);
    assert.match(String(m.btn.props['aria-label']), /Select exactly one other creature/);
    m.tree.unmount();
  });

  test('the patient cannot be its own medic', () => {
    const m = menu(dying(), [{ id: 'tp', entityId: 'pat' }]);
    assert.equal(m.btn.props.disabled, true, 'a creature at 0 HP stabilised itself');
    m.tree.unmount();
  });

  test('and it is not offered to a creature that is not dying', () => {
    assert.equal(menu(dying({ hp: { current: 5, max: 20 }, conditions: [] }), MEDIC).btn, undefined);
    assert.equal(menu(dying({ conditions: ['Unconscious', 'Stable'] }), MEDIC).btn, undefined,
      'offered to an already-stable creature');
    assert.equal(menu(dying({ conditions: ['Dead'] }), MEDIC).btn, undefined,
      'offered to a corpse');
  });
});
