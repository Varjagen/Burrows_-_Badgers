'use strict';
// ============================================================================
// LAY ON HANDS HEALS; BARDIC INSPIRATION COUNTS CHARISMA (v26.20)
// ----------------------------------------------------------------------------
// Lay on Hands, chosen from the drawer, spent ONE point of a pool of five per
// paladin level and printed "restore hit points from the pool". Nobody was
// healed, and nothing could spend more than a point at a time. It is now an
// action with a target and an amount (or 5 points to cure a poison), through
// the standard-action form.
//
// Bardic Inspiration's pool was the bard's LEVEL; the rule is its Charisma
// modifier, minimum one. Saved bards are re-sized on load. (CONTRACT 11jo)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const paladin = (o = {}) => A.applyLevelUp({ id: 'p', name: 'Aria', type: 'PC', class: 'Paladin', level: 4, conditions: [],
  hp: { current: 40, max: 40 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 16, dex: 10, con: 14, int: 8, wis: 10, cha: 16 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], ...o }, { level: 5 });
const E = (id, o = {}) => ({ id, name: id, type: 'PC', conditions: [], hp: { current: 5, max: 30 }, stats: {}, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });

// Bo stands beside Aria; Cy is 30 ft away; a zombie beside her too
const world = (pal = paladin()) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: pal, bo: E('bo', { name: 'Bo' }), cy: E('cy', { name: 'Cy' }), z: E('z', { name: 'Zombie', type: 'Monster', creatureType: 'Undead' }) };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, tbo: { id: 'tbo', entityId: 'bo', mapId: 'm', x: 50, y: 0 },
    tcy: { id: 'tcy', entityId: 'cy', mapId: 'm', x: 350, y: 0 }, tz: { id: 'tz', entityId: 'z', mapId: 'm', x: 0, y: 50 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'bo' }], turn: 0, round: 1 };
  return st;
};
const lay = (st, details) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId: 'layOnHands', isDM: true, details });
const pool = (st) => A.featureUsesLeft(st.entities.p, 'layOnHands');
const last = (st) => st.chat.at(-1).text;

describe('Lay on Hands', () => {
  test('the drawer option opens the form, not a one-point spend', () => {
    const wf = get('workflowForOption')(world(), { id: 'feature:layOnHands' }, { entityId: 'p' });
    assert.equal(wf.flow, 'standard');
    assert.equal(wf.props.actionId, 'layOnHands');
  });
  test('restores the chosen amount, takes it from the pool, and costs the action', () => {
    assert.equal(pool(world()), 25, 'fixture: a 5th-level paladin has 25');
    const st = lay(world(), { targetId: 'bo', mode: 'Restore hit points', amount: 10 });
    assert.equal(st.entities.bo.hp.current, 15);
    assert.equal(pool(st), 15);
    assert.equal(st.entities.p.economy.action, true);
    assert.match(last(st), /restoring 10 hit points from the pool\. \(15 left in the pool\)/);
  });
  test('it can be used on yourself', () => {
    const hurt = paladin({ hp: { current: 10, max: 40 } });
    assert.equal(lay(world(hurt), { targetId: 'p', mode: 'Restore hit points', amount: 7 }).entities.p.hp.current, 17);
  });
  test('cures a poison for 5 points', () => {
    const st = world();
    st.entities.bo = { ...st.entities.bo, conditions: ['Poisoned'] };
    const out = lay(st, { targetId: 'bo', mode: 'Cure a poison' });
    assert.ok(!out.entities.bo.conditions.includes('Poisoned'));
    assert.equal(pool(out), 20);
  });
  describe('is refused, with the reason, and spends nothing', () => {
    const refused = (st, details, why) => {
      const out = lay(st, details);
      assert.match(last(out), why);
      assert.equal(pool(out), pool(st));
      assert.equal(out.entities.p.economy.action, false);
    };
    test('out of reach', () => refused(world(), { targetId: 'cy', mode: 'Restore hit points', amount: 5 }, /Cy is out of reach/));
    test('on an undead', () => refused(world(), { targetId: 'z', mode: 'Restore hit points', amount: 5 }, /no effect on Zombie - it is undead/));
    test('more than the pool holds', () => refused(world(), { targetId: 'bo', mode: 'Restore hit points', amount: 30 }, /only 25 points are left/));
    test('no amount given', () => refused(world(), { targetId: 'bo', mode: 'Restore hit points' }, /Hit points from the pool/));
    test('curing a creature that is not poisoned', () => refused(world(), { targetId: 'bo', mode: 'Cure a poison' }, /Bo is not poisoned/));
    test('a creature without the feature', () => {
      const st = world();
      st.entities.p = { ...st.entities.p, featureUses: {} };
      refused(st, { targetId: 'bo', mode: 'Restore hit points', amount: 1 }, /does not have Lay on Hands/);
    });
  });
  test('the form offers only creatures within reach, and yourself', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const tree = H.renderTree(get('WorkflowHost'), { state: world(), entityId: 'p', peerId: 'x',
      active: { flow: 'standard', props: { actionId: 'layOnHands' } }, onSubmit: () => {}, onCancel: () => {} });
    const pick = tree.root.findAll(n => n.type === 'select', { deep: true }).find(s => s.props['aria-label'] === 'Who do you touch?');
    const names = label(pick);
    tree.unmount();
    assert.match(names, /Aria\s+\(yourself\)/);
    assert.match(names, /Bo/);
    assert.doesNotMatch(names, /Cy/);
  });
});

describe('Bardic Inspiration', () => {
  const bard = (cha) => A.applyLevelUp({ id: 'b', name: 'Lute', type: 'PC', class: 'Bard', level: 4, conditions: [],
    hp: { current: 30, max: 30 }, stats: { cha, dex: 12 }, economy: A.baseEconomy(), items: [], spellbook: [] }, { level: 5 });
  test('uses equal the Charisma modifier, not the level', () => {
    assert.equal(A.featureUsesLeft(bard(16), 'bardicInspiration'), 3);
    assert.equal(A.featureUsesLeft(bard(20), 'bardicInspiration'), 5);
  });
  test('before 5th level too (the long-rest pool that Font of Inspiration later replaces)', () => {
    const b2 = A.applyLevelUp({ id: 'b', name: 'Lute', type: 'PC', class: 'Bard', level: 1, conditions: [],
      hp: { current: 12, max: 12 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [] }, { level: 2 });
    assert.equal(A.featureUsesLeft(b2, 'bardicInspiration'), 3, 'a 2nd-level bard got its level');
  });
  test('at least one', () => {
    assert.equal(A.featureUsesLeft(bard(8), 'bardicInspiration'), 1);
  });
  test('a bard saved with the old size is re-sized on load, keeping what was spent', () => {
    const old = { ...bard(16), progressionVersion: 1,
      featureUses: { ...bard(16).featureUses, bardicInspiration: { id: 'bardicInspiration', name: 'Bardic Inspiration', max: 5, used: 4, recharge: 'short' } } };
    const out = A.migrateProgression(old);
    assert.equal(out.featureUses.bardicInspiration.max, 3);
    assert.equal(out.featureUses.bardicInspiration.used, 3, 'spent uses not capped at the new size');
    assert.equal(out.progressionVersion, 3);   // v26.26: version 3 adds missing pools (11ju)
  });
});
