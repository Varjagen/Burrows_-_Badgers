'use strict';
// ============================================================================
// A CONDITION KNOWS WHO IMPOSED IT, AND ONE THAT CANNOT LAND SAYS SO (v26.16)
// ----------------------------------------------------------------------------
// Following § 11jj (a lingering zone pushed its condition straight onto the
// array). The other three ways a condition reaches a creature - the attack
// cinematic, the quick pick-a-target cast and the area resolver's direct
// targets - did go through `ENTITY_TOGGLE_CONDITION`, but:
//   * none passed `sourceId`, though each had the attacker or caster in hand,
//     so a Frightened had no source to fear and a Charmed no charmer;
//   * the cinematic logged "and is Poisoned" for a creature immune to it, and
//     attached the condition's timer anyway. (CONTRACT 11jk)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Wizard', level: 9, conditions: [],
  hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 18, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [], ...o });
const world = (target = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { c: E('c', { name: 'Caster' }), t: E('t', { name: 'Target', type: 'Monster', faction: 'x', ...target }) };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 200, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
// a homebrew spell: 1d4 poison, CON save, Frightened (or Poisoned) for 3 turns on a failure
const spell = (condition) => ({ id: 'sp', name: 'Dread Bolt', level: 1, dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 0, type: 'Poison' }],
  save: { on: true, ability: 'con', half: true } }, heal: { on: false }, area: { shape: 'none', size: 0 },
  effect: { on: true, ability: 'con', condition, turns: 3 } });

describe('The quick cast and the area resolver pass the caster as the source', () => {
  test('spellConditionActions puts the source on the condition', () => {
    const st = world();
    const acts = get('spellConditionActions')(spell('Frightened'), st.entities.t, 'Frightened', { state: st, sourceId: 'c' });
    const toggle = acts.find(a => a.type === 'ENTITY_TOGGLE_CONDITION');
    assert.equal(toggle.sourceId, 'c');
    let out = st;
    for (const a of acts) out = A.reducer(out, a);
    assert.deepEqual([...get('conditionSourceIds')(out.entities.t, 'Frightened')], ['c'], 'the fear has no source');
  });
  test('a condition the target is immune to is not applied, and its timer is not attached', () => {
    const st = world({ conditionImmunities: ['Frightened'] });
    const acts = get('spellConditionActions')(spell('Frightened'), st.entities.t, 'Frightened', { state: st, sourceId: 'c' });
    assert.equal(acts.length, 0, JSON.stringify(acts));
  });
  test('a record that carries more than the condition keeps the rest', () => {
    const st = world({ conditionImmunities: ['Poisoned'] });
    const sp = { ...spell('Poisoned'), effect: { ...spell('Poisoned').effect, speedDelta: -10 } };
    const acts = get('spellConditionActions')(sp, st.entities.t, 'Poisoned', { state: st });
    assert.deepEqual(plain(acts.map(a => a.type)), ['TEMP_EFFECT_ADD']);
    assert.equal(acts[0].record.condition, '');
    assert.equal(acts[0].record.speedDelta, -10);
  });
  test('without state, callers keep the old behaviour', () => {
    const st = world({ conditionImmunities: ['Frightened'] });
    assert.equal(get('spellConditionActions')(spell('Frightened'), st.entities.t, 'Frightened').length, 2);
  });
});

describe('The attack cinematic', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  const play = (target, condition) => {
    const initial = world(target);
    const atk = get('buildSpellTargetAttack')(spell(condition), initial.entities.c, initial.entities.t, 40).attack;
    initial.activeAttack = { ...atk, id: 'a1' };
    let latest = initial;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 12; i += 1) {
        tick(1000);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
        if (apply) { H.act(() => { apply.props.onClick(); }); break; }
        const roll = buttons.find(b => /Roll .* save/.test(label(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
      }
      tree.unmount();
    });
    return latest;
  };
  test('a failed save frightens the target, with the attacker as the source', () => {
    const out = play({}, 'Frightened');
    assert.ok(out.entities.t.conditions.includes('Frightened'), 'fixture: the save did not fail');
    assert.deepEqual([...get('conditionSourceIds')(out.entities.t, 'Frightened')], ['c']);
  });
  test('an immune target is not poisoned, the log says why, and no timer is attached', () => {
    const out = play({ conditionImmunities: ['Poisoned'] }, 'Poisoned');
    assert.ok(!out.entities.t.conditions.includes('Poisoned'));
    const said = out.chat.map(m => m.text).join('\n');
    assert.match(said, /but is not Poisoned \(Target is immune to Poisoned\)/);
    assert.doesNotMatch(said, /and is Poisoned/);
    assert.ok(!plain(out.entities.t.tempEffects || []).some(r => r.condition === 'Poisoned'), 'the timer was attached');
  });
});
