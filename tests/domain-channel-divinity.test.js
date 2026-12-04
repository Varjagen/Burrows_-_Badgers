'use strict';
// ============================================================================
// PRESERVE LIFE AND GUIDED STRIKE (v26.50)
// ----------------------------------------------------------------------------
// The Life Domain's Preserve Life was listed and did nothing; the War Domain's
// Guided Strike was not in the class table. Preserve Life divides five times
// the cleric level among creatures within 30 ft, none past half its maximum;
// Guided Strike adds +10 to an attack roll that missed. (CONTRACT 11ks)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const cleric = (domain, level = 2, o = {}) => A.applyLevelUp({ id: 'c', name: 'Cora', type: 'PC', class: 'Cleric', level: level - 1, subclass: domain,
  conditions: [], hp: { current: 20, max: 20 }, stats: { str: 14, wis: 16 }, economy: A.baseEconomy(), items: [], spellbook: [],
  sizeCategory: 'Medium', faction: 'party', ...o }, { level });
const C = (id, x, o = {}) => ({ id, name: id, type: 'PC', faction: 'party', conditions: [], hp: { current: 2, max: 20 }, stats: {},
  economy: A.baseEconomy(), sizeCategory: 'Medium', _x: x, ...o });
const world = (c, others) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { c, ...Object.fromEntries(others.map(f => [f.id, f])) };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(others.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'c' }, ...others.map(f => ({ entityId: f.id }))], turn: 0, round: 1 };
  return st;
};
const preserve = (st, allot) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'c', actionId: 'preserveLife', isDM: true, details: { allot } });
const hp = (st, id) => st.entities[id].hp.current;
const cd = (st) => A.featureUsesLeft(st.entities.c, 'channelDivinity');
const last = (st) => st.chat.at(-1).text;

describe('Preserve Life (Life Domain)', () => {
  const party = () => [C('Ash', 50), C('Bo', 100), C('Far', 500), C('Bones', 60, { creatureType: 'Undead' })];
  test('divides the pool among creatures within 30 ft, for the action and a use', () => {
    const st = preserve(world(cleric('Life Domain', 2), party()), { Ash: 6, Bo: 4 });
    assert.deepEqual([hp(st, 'Ash'), hp(st, 'Bo')], [8, 6]);
    assert.equal(cd(st), 0);
    assert.equal(st.entities.c.economy.action, true);
    assert.match(last(st), /preserve life: Ash 6, Bo 4/);
  });
  test('no creature past half its maximum', () => {
    const st = preserve(world(cleric('Life Domain', 2), party()), { Ash: 9 });
    assert.equal(hp(st, 'Ash'), 2);
    assert.match(last(st), /Ash can take at most 8/);
    assert.equal(cd(st), 1);
  });
  test('the pool is five times the cleric level', () => {
    const st = preserve(world(cleric('Life Domain', 2), [C('Ash', 50, { hp: { current: 1, max: 40 } }), C('Bo', 60, { hp: { current: 1, max: 40 } })]), { Ash: 6, Bo: 5 });
    assert.match(last(st), /that is 11 hit points; the pool is 10/);
    assert.equal(get('preserveLifePool')(cleric('Life Domain', 6)), 30);
  });
  test('not beyond 30 ft, not undead, not without the domain', () => {
    assert.match(last(preserve(world(cleric('Life Domain', 2), party()), { Far: 1 })), /Far is not within 30 ft/);
    assert.match(last(preserve(world(cleric('Life Domain', 2), party()), { Bones: 1 })), /no effect on Bones/);
    assert.match(last(preserve(world(cleric('War Domain', 2), party()), { Ash: 1 })), /does not have Preserve Life/);
    assert.match(last(preserve(world(cleric('Life Domain', 2), party()), {})), /give some hit points/);
  });
  test('the form lists the creatures in range with their caps', () => {
    const tree = H.renderTree(get('StandardActionForm'), { state: world(cleric('Life Domain', 2), party()), entityId: 'c', actionId: 'preserveLife', onSubmit: () => {}, onCancel: () => {} });
    const inputs = tree.root.findAll(n => n.type === 'input', { deep: true }).map(n => n.props['aria-label']);
    tree.unmount();
    assert.ok(inputs.includes('Hit points to Ash') && inputs.includes('Hit points to Bo'));
    assert.equal(inputs.includes('Hit points to Far'), false);
    assert.equal(inputs.includes('Hit points to Bones'), false);
  });
  test('the drawer offers it beside Turn Undead', () => {
    const ids = A.selectActionDrawer(world(cleric('Life Domain', 2), party()), { entityId: 'c' }).sections.flatMap(s => s.options).map(o => o.id);
    assert.ok(ids.includes('channel:preserveLife') && ids.includes('channel:turnUndead'));
  });
});

describe('Guided Strike (War Domain)', () => {
  const MACE = { id: 'mace', name: 'Mace', category: 'simple', kind: 'melee', reach: 5, damage: { count: 1, sides: 6, type: 'Bludgeoning' } };
  const orc = { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 30, max: 30 }, ac: 15, stats: {}, economy: A.baseEconomy(), _x: 50 };
  const swing = (c, d20) => A.reducer(world({ ...c, weapons: [MACE], weaponProfs: { simple: true } }, [orc]), { type: 'WEAPON_ATTACK', rng: () => 0.5,
    request: { attackerId: 'c', targetId: 'o', weaponId: 'mace', isDM: true, d20a: d20, d20b: d20 } });
  const use = (st) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'guidedStrike' });
  const offered = (st) => plain(get('attackFeatureOptions')(st, st.activeAttack, 'attacker')).map(o => o.key);
  test('offered on a miss; +10 turns it into a hit, for a use', () => {
    const st = swing(cleric('War Domain', 2), 8);   // 8 + 4 = 12 vs AC 15
    assert.equal(st.activeAttack.hit, false, 'fixture');
    assert.ok(offered(st).includes('guidedStrike'));
    const after = use(st);
    assert.equal(after.activeAttack.hit, true);
    assert.equal(after.activeAttack.toHitTotal, 22);
    assert.equal(A.featureUsesLeft(after.entities.c, 'channelDivinity'), 0);
    assert.match(last(after), /\+10, 22 vs AC 15 - it hits/);
  });
  test('not on a hit, not twice, not without the domain or a use', () => {
    assert.equal(offered(swing(cleric('War Domain', 2), 15)).includes('guidedStrike'), false);
    const once = use(swing(cleric('War Domain', 6), 1));
    assert.equal(offered(once).includes('guidedStrike'), false, 'offered twice');
    assert.equal(offered(swing(cleric('Life Domain', 2), 8)).includes('guidedStrike'), false);
    const spent = cleric('War Domain', 2);
    const none = { ...spent, featureUses: { ...spent.featureUses, channelDivinity: { ...spent.featureUses.channelDivinity, used: 1 } } };
    assert.equal(offered(swing(none, 8)).includes('guidedStrike'), false);
  });
});

describe('War God\'s Blessing (War Domain 6) (v26.57)', () => {
  // A War cleric's reaction: +10 to the attack roll of a creature within 30
  // ft, for a Channel Divinity use. A THIRD creature's choice on the attack
  // screen, offered to the DM and the cleric's own player. (CONTRACT 11kz)
  const MACE = { id: 'mace', name: 'Mace', category: 'simple', kind: 'melee', reach: 5, damage: { count: 1, sides: 6, type: 'Bludgeoning' } };
  const orc = { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 30, max: 30 }, ac: 15, stats: {}, economy: A.baseEconomy(), _x: 400 };
  const ally = (x) => C('Ash', x, { stats: { str: 14 }, weapons: [MACE], weaponProfs: { simple: true }, hp: { current: 20, max: 20 } });
  const scene = (c, allyX = 50, d20 = 8) => {
    const st = world(c, [ally(allyX), { ...orc, _x: allyX + 50 }]);
    return A.reducer(st, { type: 'WEAPON_ATTACK', rng: () => 0.5, request: { attackerId: 'Ash', targetId: 'o', weaponId: 'mace', isDM: true, d20a: d20, d20b: d20 } });
  };
  const allies = (st) => plain(get('attackFeatureOptions')(st, st.activeAttack, 'ally'));
  test('offered for the cleric within 30 ft when an ally misses; +10, a use and the reaction', () => {
    const st = scene(cleric('War Domain', 6));
    assert.equal(st.activeAttack.hit, false, 'fixture');
    const opts = allies(st);
    assert.deepEqual(opts.map(o => [o.key, o.userId]), [['warGodsBlessing', 'c']]);
    const after = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'warGodsBlessing', userId: 'c' });
    assert.equal(after.activeAttack.hit, true);
    assert.equal(A.featureUsesLeft(after.entities.c, 'channelDivinity'), 1);
    assert.equal(after.entities.c.economy.reaction, true);
    assert.match(last(after), /Cora blesses Ash's attack: \+10/);
  });
  test('not beyond 30 ft, not below 6th level, not on a hit, not on the cleric\'s own roll', () => {
    assert.deepEqual(allies(scene(cleric('War Domain', 6), 400)), []);
    assert.deepEqual(allies(scene(cleric('War Domain', 5))), []);
    assert.deepEqual(allies(scene(cleric('War Domain', 6), 50, 18)), []);
    const own = scene(cleric('War Domain', 6, { weapons: [MACE], weaponProfs: { simple: true } }));
    const self = A.reducer({ ...own, activeAttack: null }, { type: 'WEAPON_ATTACK', rng: () => 0.5,
      request: { attackerId: 'c', targetId: 'Ash', weaponId: 'mace', isDM: true, d20a: 2, d20b: 2 } });
    assert.equal(get('attackFeatureCheck')(self, self.activeAttack, 'warGodsBlessing', { userId: 'c' }).ok, false);
  });
  test('once per attack: a blessed roll that still misses is not offered again', () => {
    let st = scene(cleric('War Domain', 6), 50, 1);
    st = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'warGodsBlessing', userId: 'c' });
    assert.equal(st.activeAttack.hit, false, 'fixture: a 1 misses whatever is added');
    st = { ...st, entities: { ...st.entities, c: { ...st.entities.c, economy: A.baseEconomy() } } };
    assert.deepEqual(allies(st), []);
  });
  test('not with the reaction spent', () => {
    const c = cleric('War Domain', 6, { economy: { ...A.baseEconomy(), reaction: true } });
    assert.deepEqual(allies(scene(c)), []);
  });
  test('a player may use only a cleric they control', () => {
    const st = scene(cleric('War Domain', 6));
    st.claims = { pc: { pc: 'c', familiars: [], playerName: 'P' }, other: { pc: 'Ash', familiars: [], playerName: 'Q' } };
    const f = get('hostAttackFeatureActionFor');
    assert.deepEqual(plain(f(st, 'pc', { attackId: st.activeAttack.id, feature: 'warGodsBlessing', userId: 'c' })),
      { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'warGodsBlessing', userId: 'c' });
    assert.equal(f(st, 'other', { attackId: st.activeAttack.id, feature: 'warGodsBlessing', userId: 'c' }), null);
  });
});
