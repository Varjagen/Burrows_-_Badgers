'use strict';
// ============================================================================
// INDOMITABLE REROLLS THE FAILED SAVE (v26.28)
// ----------------------------------------------------------------------------
// Fighter 9: "you can reroll a saving throw that you fail. If you do, you must
// use the new roll." The feature spent its use and printed that sentence; the
// save it was for stayed failed. It is now offered on the failed save itself,
// beside Legendary Resistance and Bardic Inspiration. (CONTRACT 11jw)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const fighter = (level = 9, o = {}) => A.applyLevelUp({ id: 'f', name: 'Fen', type: 'PC', class: 'Fighter', level: level - 1, conditions: [],
  hp: { current: 60, max: 60 }, stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 }, economy: A.baseEconomy(),
  items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const world = (f = fighter(), sr = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { f, o: { id: 'o', name: 'Mage', type: 'Monster', conditions: [], hp: { current: 30, max: 30 }, stats: {}, economy: A.baseEconomy() } };
  st.claims = { pf: { pc: 'f', familiars: [], playerName: 'F' } };
  st.activeAttack = { id: 'a1', attackerId: 'o', targetId: 'f', attackerName: 'Mage', targetName: 'Fen', hit: true,
    effect: { save: { ability: 'WIS', dc: 15 }, condition: 'Frightened' }, components: [],
    saveResult: { ability: 'WIS', dc: 15, roll: 6, mod: 0, total: 6, success: false, ...sr } };
  return st;
};
const reroll = (st, r) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: 'a1', feature: 'indomitable', rng: () => r });
const offered = (st) => plain(get('attackFeatureOptions')(st, st.activeAttack, 'target')).map(o => o.key);
const uses = (st) => A.featureUsesLeft(st.entities.f, 'indomitable');

describe('Indomitable', () => {
  test('offered on a failed save to a 9th-level fighter, not an 8th', () => {
    assert.deepEqual(offered(world()), ['indomitable']);
    assert.deepEqual(offered(world(fighter(8))), []);
  });
  test('the reroll stands: a 19 succeeds, keeping the save\'s bonuses', () => {
    const st = reroll(world(fighter(), { roll: 6, total: 8 }), 0.9);   // a +2 save; d20 rolls 19
    const sr = st.activeAttack.saveResult;
    assert.equal(sr.roll, 19);
    assert.equal(sr.total, 21);
    assert.equal(sr.success, true);
    assert.equal(uses(st), 0);
    assert.match(st.chat.at(-1).text, /Fen rerolls the save with Indomitable: 19 \+ 2 = 21 vs DC 15, and succeeds \(0 left\)/);
  });
  test('a worse reroll still has to be used', () => {
    const st = reroll(world(fighter(), { roll: 14, total: 14 }), 0);
    assert.equal(st.activeAttack.saveResult.total, 1);
    assert.equal(st.activeAttack.saveResult.success, false);
  });
  test('not twice on one save, not on an automatic failure, not with no uses, not on a success', () => {
    assert.deepEqual(offered(reroll(world(fighter(13)), 0)), [], 'two uses, but one save');
    assert.deepEqual(offered(world(fighter(), { auto: 'fail' })), []);
    const f = fighter();
    assert.deepEqual(offered(world({ ...f, featureUses: { ...f.featureUses, indomitable: { ...f.featureUses.indomitable, used: 1 } } })), []);
    assert.deepEqual(offered(world(fighter(), { success: true, total: 16 })), []);
  });
  test('the cinematic offers it, and pressing it rescues the save', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const initial = world();
    let latest = initial;
    let pressed = false;
    const Host = () => {
      const [s, d] = React.useReducer((x, a) => A.reducer(x, a.type === 'ATTACK_FEATURE' ? { ...a, rng: () => 0.9 } : a), initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 8 && !pressed; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true }).find(x => /Indomitable/.test(label(x)));
        if (b) { H.act(() => b.props.onClick()); pressed = true; }
      }
      tree.unmount();
    });
    assert.ok(pressed, 'no Indomitable button');
    assert.equal(latest.activeAttack.saveResult.success, true);
  });
  test('the host takes it only from the fighter\'s player', () => {
    const f = get('hostAttackFeatureActionFor');
    assert.ok(f(world(), 'pf', { attackId: 'a1', feature: 'indomitable' }));
    assert.equal(f(world(), 'someone', { attackId: 'a1', feature: 'indomitable' }), null);
  });
});
