'use strict';
// ============================================================================
// SACRED WEAPON AND VOW OF ENMITY (v26.31)
// ----------------------------------------------------------------------------
// A paladin's Channel Divinity spent a use and printed "choose a Channel
// Divinity option from your domain or oath". The Oath of Devotion's Sacred
// Weapon (+CHA to weapon attack rolls) and the Oath of Vengeance's Vow of
// Enmity (advantage against one creature) did nothing. Both now apply for a
// minute through the roll-modifier framework. (CONTRACT 11jz)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const paladin = (oath, o = {}) => A.applyLevelUp({ id: 'p', name: 'Aria', type: 'PC', class: 'Paladin', level: 2, subclass: oath, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium',
  weaponProfs: { simple: true, martial: true }, weapons: [SWORD], ...o }, { level: 3 });
const foe = (id, x) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, stats: {}, ac: 12, economy: A.baseEconomy(), _x: x });
const world = (p, foes = [foe('Orc', 50), foe('Ogre', 300)]) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'p' }, ...foes.map(f => ({ entityId: f.id }))], turn: 0, round: 1 };
  return st;
};
const act = (st, actionId, details = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId, isDM: true, details });
// a fresh turn, and the attack measured at 5 ft, so only the modifiers differ
const swing = (st, targetId = 'Orc') => A.prepareWeaponAttack({ ...st, entities: { ...st.entities, p: { ...st.entities.p, economy: A.baseEconomy() } } },
  { attackerId: 'p', targetId, weaponId: 'ls', isDM: true, d20a: 10, d20b: 3, distFt: 5 });
const cd = (st) => A.featureUsesLeft(st.entities.p, 'channelDivinity');
const last = (st) => st.chat.at(-1).text;

describe('Sacred Weapon (Oath of Devotion)', () => {
  test('+CHA to weapon attack rolls, for the action and a use', () => {
    const st0 = world(paladin('Oath of Devotion'));
    const st = act(st0, 'sacredWeapon');
    assert.equal(cd(st), 0);
    assert.equal(st.entities.p.economy.action, true);
    assert.equal(swing(st).plan.attack.total - swing(st0).plan.attack.total, 3);
    assert.match(last(st), /\+3 to attack rolls/);
  });
  test('at least +1', () => {
    assert.equal(get('sacredWeaponBonus')(paladin('Oath of Devotion', { stats: { str: 16, cha: 8 } })), 1);
  });
  test('lasts a minute', () => {
    const st = act(world(paladin('Oath of Devotion')), 'sacredWeapon');
    const m = st.rollModifiers.find(x => x.sourceName === 'Sacred Weapon');
    assert.equal(m.expiresAtRound, 11);
  });
  test('refused for a Vengeance paladin, or with no use left', () => {
    assert.match(last(act(world(paladin('Oath of Vengeance')), 'sacredWeapon')), /does not have Sacred Weapon/);
    const p = paladin('Oath of Devotion');
    const out = act(world({ ...p, featureUses: { ...p.featureUses, channelDivinity: { ...p.featureUses.channelDivinity, used: 1 } } }), 'sacredWeapon');
    assert.match(last(out), /no Channel Divinity left/);
  });
});

describe('Vow of Enmity (Oath of Vengeance)', () => {
  test('advantage against the sworn enemy only, for the bonus action', () => {
    const st = act(world(paladin('Oath of Vengeance')), 'vowOfEnmity', { foeId: 'Orc' });
    assert.equal(st.entities.p.economy.bonus, true);
    assert.equal(swing(st, 'Orc').plan.advMode, 'advantage');
    assert.equal(swing(st, 'Ogre').plan.advMode, 'normal');
  });
  test('the enemy must be within 10 ft', () => {
    const out = act(world(paladin('Oath of Vengeance')), 'vowOfEnmity', { foeId: 'Ogre' });
    assert.match(last(out), /Ogre is not within 10 ft/);
    assert.equal(cd(out), 1);
  });
});

describe('Reached from the app', () => {
  test('Channel Divinity opens the paladin\'s oath option', () => {
    const wf = (p) => plain(get('workflowForOption')(world(p), { id: 'feature:channelDivinity' }, { entityId: 'p' }));
    assert.deepEqual(wf(paladin('Oath of Devotion')), { flow: 'standard', props: { actionId: 'sacredWeapon' } });
    assert.deepEqual(wf(paladin('Oath of Vengeance')), { flow: 'standard', props: { actionId: 'vowOfEnmity' } });
  });
  test('the Vow form offers enemies within 10 ft', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const tree = H.renderTree(get('WorkflowHost'), { state: world(paladin('Oath of Vengeance')), entityId: 'p', peerId: 'x',
      active: { flow: 'standard', props: { actionId: 'vowOfEnmity' } }, onSubmit: () => {}, onCancel: () => {} });
    const sel = tree.root.findAll(n => n.type === 'select', { deep: true }).find(x => x.props['aria-label'] === 'Which enemy, within 10 ft?');
    const names = label(sel);
    tree.unmount();
    assert.match(names, /Orc/);
    assert.doesNotMatch(names, /Ogre/);
  });
});
