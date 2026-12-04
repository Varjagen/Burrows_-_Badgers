'use strict';
// ============================================================================
// AN ARMOURY WEAPON'S NUMBERS FOLLOW THE CHARACTER (v26.48)
// ----------------------------------------------------------------------------
// The Armoury folded the proficiency bonus and the ability modifier into the
// printed to-hit and damage when the weapon was added, and since v26.42 the
// printed numbers are the ones rolled. A fighter's longsword stayed +5 at 5th
// level, a Strength increase changed nothing, and the off-hand attack kept its
// modifier. An Armoury attack now keeps its dice without the ability and works
// its numbers out from the character; editing a number on the sheet makes it
// the sheet's own. (CONTRACT 11kq)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const preset = (name) => get('allWeaponPresets')().find(p => p.name === name);
const PC = (cls, level, o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, dex: 12, con: 14 }, economy: A.baseEconomy(), items: [], spellbook: [],
  sizeCategory: 'Medium', faction: 'party', ...o }, { level });
const armoury = (name, who) => get('weaponFromPreset')(preset(name), who);
const world = (attacker) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: attacker, o: { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 40, max: 40 }, ac: 5,
    stats: {}, economy: A.baseEconomy(), sizeCategory: 'Medium' } };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const plan = (e, weaponId, o = {}) => A.prepareWeaponAttack(world(e), { attackerId: 'p', targetId: 'o', weaponId, isDM: true, distFt: 5, ...o }).plan;

describe('The numbers follow the character', () => {
  test('a longsword added at 1st level is +6 at 5th, and +7 with Strength 18', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    assert.equal(plan({ ...PC('Fighter', 1), weapons: [sw] }, sw.id).bonus, 5);
    assert.equal(plan({ ...PC('Fighter', 5), weapons: [sw] }, sw.id).bonus, 6);
    const strong = plan({ ...PC('Fighter', 5, { stats: { str: 18, dex: 12 } }), weapons: [sw] }, sw.id);
    assert.equal(strong.bonus, 7);
    assert.equal(strong.damage.modifier, 4);
    assert.equal(strong.damage.sides, 8);
  });
  test('a finesse weapon takes the better of Strength and Dexterity as it stands', () => {
    const rapier = armoury('Rapier', PC('Rogue', 1));
    assert.equal(plan({ ...PC('Rogue', 1, { stats: { str: 8, dex: 18 } }), weapons: [rapier] }, rapier.id).bonus, 2 + 4);
  });
  test('a weapon the character is not trained with gets no proficiency', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    assert.equal(plan({ ...PC('Wizard', 1), weaponProfs: { simple: true, martial: false, specific: [] }, weapons: [sw] }, sw.id).bonus, 3);
  });
  test('the off-hand attack leaves the modifier out', () => {
    const f = PC('Fighter', 1, { stats: { str: 16, dex: 12 } });
    const a = armoury('Shortsword', f), b = { ...armoury('Shortsword', f), id: 'w2' };
    let st = world({ ...f, weapons: [a, b] });
    st = A.reducer(st, { type: 'WEAPON_ATTACK', request: { attackerId: 'p', targetId: 'o', weaponId: a.id, isDM: true, d20a: 15 }, rng: () => 0.5, cinematic: false });
    const off = A.prepareWeaponAttack(st, { attackerId: 'p', targetId: 'o', weaponId: 'w2', isDM: true, distFt: 5, bonusAttack: 'offhand', mainWeaponId: a.id });
    assert.equal(off.ok, true, off.explanation);
    assert.equal(off.plan.damage.modifier, 0);
  });
  test('the two-handed grip follows too', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    const p = plan({ ...PC('Fighter', 5), weapons: [sw] }, sw.id, { twoHanded: true });
    assert.deepEqual([p.bonus, p.damage.sides, p.damage.modifier], [6, 10, 3]);
  });
});

describe('The sheet shows them, and an edit keeps the sheet\'s number', () => {
  const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
  test('a read-only sheet shows the number now, not the one from 1st level', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    const e = { ...PC('Fighter', 5), weapons: [sw] };
    const tree = H.renderTree(get('WeaponManager'), { initial: e.weapons, canEdit: false, entity: e, onChange: () => {} });
    const text = textOf(tree.root);
    tree.unmount();
    assert.match(text, /Slash :\s+\+6 to hit/);
  });
  test('editing the to-hit fixes it: no longer live', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    const e = { ...PC('Fighter', 5, { stats: { str: 18, dex: 12 } }), weapons: [sw] };
    const changes = [];
    const tree = H.renderTree(get('WeaponManager'), { initial: e.weapons, canEdit: true, entity: e, onChange: (w) => changes.push(w) });
    H.act(() => tree.root.findAll(n => n.type === 'button' && n.props.title === 'Edit attacks', { deep: true })[0].props.onClick());
    const hit = tree.root.findAll(n => n.type === 'input' && n.props.type === 'number', { deep: true })[0];
    assert.equal(hit.props.value, 7, 'the editor showed the stale number');
    H.act(() => hit.props.onChange({ target: { value: '8' } }));
    tree.unmount();
    const saved = changes.at(-1)[0].attacks[0];
    assert.equal(saved.toHit, 8);
    assert.equal(saved.live, undefined);
    assert.equal(saved.damage[0].modifier, 4, 'the damage it showed was kept');
    assert.equal(plan({ ...PC('Fighter', 9), weapons: [changes.at(-1)[0]] }, sw.id).bonus, 8);
  });
});

describe('Editing the damage fixes it too', () => {
  test('the to-hit it showed is kept as the sheet\'s own', () => {
    const sw = armoury('Longsword', PC('Fighter', 1));
    const e = { ...PC('Fighter', 5, { stats: { str: 18, dex: 12 } }), weapons: [sw] };
    const changes = [];
    const tree = H.renderTree(get('WeaponManager'), { initial: e.weapons, canEdit: true, entity: e, onChange: (w) => changes.push(w) });
    H.act(() => tree.root.findAll(n => n.type === 'button' && n.props.title === 'Edit attacks', { deep: true })[0].props.onClick());
    const mod = tree.root.findAll(n => n.type === 'input' && n.props.className === 'wpn-c-num', { deep: true })[1];
    assert.equal(mod.props.value, 4);
    H.act(() => mod.props.onChange({ target: { value: '5' } }));
    tree.unmount();
    const saved = changes.at(-1)[0].attacks[0];
    assert.deepEqual([saved.toHit, saved.damage[0].modifier, saved.live], [7, 5, undefined]);
  });
});

describe('An Armoury weapon saved before v26.48', () => {
  const old = (e, edit = 0) => {
    const w = armoury('Longsword', e);
    return { ...w, attacks: w.attacks.map(({ live, ...a }, i) => (i === 0 ? { ...a, toHit: a.toHit + edit } : a)) };
  };
  test('becomes live when its numbers are exactly the character\'s', () => {
    const e = PC('Fighter', 1);
    const st = A.migrateState({ ...A.makeDefaultState(), entities: { p: { ...e, weapons: [old(e)] } } });
    assert.ok(st.entities.p.weapons[0].attacks[0].live, 'not marked live');
    assert.ok(st.entities.p.weapons[0].attacks[1].live, 'the two-handed attack not marked live');
  });
  test('a hand-edited +1 is left alone', () => {
    const e = PC('Fighter', 1);
    const st = A.migrateState({ ...A.makeDefaultState(), entities: { p: { ...e, weapons: [old(e, 1)] } } });
    assert.equal(st.entities.p.weapons[0].attacks[0].live, undefined);
    assert.equal(st.entities.p.weapons[0].attacks[0].toHit, 6);
  });
  test('a creature\'s printed attack is never made live', () => {
    const m = JSON.parse(JSON.stringify(require('../game-data.js').BUILTIN_TOKEN_PRESETS.find(p => p.id === 'bnb:mink').entity));
    const st = A.migrateState({ ...A.makeDefaultState(), entities: { m: { ...m, id: 'm' } } });
    assert.equal(st.entities.m.weapons[0].attacks[0].live, undefined);
  });
});
