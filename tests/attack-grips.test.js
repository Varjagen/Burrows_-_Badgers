'use strict';
// ============================================================================
// TWO HANDS, OR A THROW: THE ATTACK FLOW OFFERS THE GRIP (v26.44)
// ----------------------------------------------------------------------------
// The attack flow sent the weapon and the target and nothing else, so a
// longsword was always swung one-handed and a dagger or javelin could never be
// thrown. `weaponModesFor` was written for this in v9.47 and called nowhere.
// The target list and the preview read the raw weapon, so after v26.42 a bow
// from the sheet showed every target "out of range" while the attack itself
// allowed the shot. The grip now travels from the flow to the host, which
// checks the weapon has it and the hands are free. (CONTRACT 11km)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const preset = (name) => get('allWeaponPresets')().find(p => p.name === name);
const PC = (o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: 'Fighter', level: 0, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, dex: 16, con: 14 }, economy: A.baseEconomy(), items: [], spellbook: [],
  sizeCategory: 'Medium', faction: 'party', handsTotal: 2, ...o }, { level: 1 });
const armoury = (name, who = PC()) => get('weaponFromPreset')(preset(name), who);
const SHIELD = { name: 'Shield', acBonus: 2 };
const world = (attacker, { distFt = 5 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: attacker, o: { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 40, max: 40 }, ac: 5,
    stats: {}, economy: A.baseEconomy(), sizeCategory: 'Medium' } };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: distFt * 10, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const prep = (st, weaponId, o = {}) => A.prepareWeaponAttack(st, { attackerId: 'p', targetId: 'o', weaponId, isDM: true, rng: () => 0.5, ...o });
const dmg = (r) => `${r.plan.damage.count}d${r.plan.damage.sides}+${r.plan.damage.modifier}`;
const grips = (w, who) => [...get('weaponModesFor')(w, who)].map(g => plain(g));

describe('The grips a weapon offers', () => {
  test('an Armoury longsword: each printed attack, two hands only with a hand free', () => {
    const sw = armoury('Longsword');
    assert.deepEqual(grips(sw, PC({ weapons: [sw] })).map(g => [g.label, g.twoHanded, g.available]),
      [['Slash', false, true], ['Slash (two-handed)', true, true]]);
    const shielded = grips(sw, PC({ weapons: [{ ...sw, equipped: true }], shield: SHIELD }));
    assert.equal(shielded[1].available, false);
    assert.match(shielded[1].reason, /free hand/);
  });
  test('a data-driven weapon: two-handed if versatile, thrown if it throws', () => {
    const SPEAR = { id: 's', name: 'Spear', kind: 'melee', versatile: { count: 1, sides: 8 }, thrown: true, thrownRange: { normal: 20, long: 60 },
      damage: { count: 1, sides: 6, type: 'Piercing' } };
    assert.deepEqual(grips(SPEAR, PC()).map(g => g.id), ['oneHanded', 'versatile', 'thrown']);
    assert.equal(grips(SPEAR, PC()).find(g => g.thrown).note, '20/60 ft');
    const held = { ...SPEAR, equipped: true, hands: 1 };
    assert.equal(grips(held, PC({ weapons: [held], shield: SHIELD })).find(g => g.twoHanded).available, false, 'two hands with a shield');
  });
});

describe('The attack takes the grip', () => {
  test('two hands: the larger die', () => {
    const sw = armoury('Longsword');
    const st = world(PC({ weapons: [sw] }));
    assert.equal(dmg(prep(st, sw.id)), '1d8+3');
    assert.equal(dmg(prep(st, sw.id, { twoHanded: true })), '1d10+3');
  });
  test('a data-driven versatile weapon too', () => {
    const SW = { id: 'w', name: 'Longsword', category: 'martial', kind: 'melee', versatile: { count: 1, sides: 10, type: 'Slashing' },
      damage: { count: 1, sides: 8, type: 'Slashing' } };
    assert.equal(prep(world(PC({ weapons: [SW], weaponProfs: { martial: true } })), 'w', { twoHanded: true }).plan.damage.sides, 10);
  });
  test('refused: two hands with a shield, or throwing a sword', () => {
    const sw = armoury('Longsword');
    const shielded = prep(world(PC({ weapons: [{ ...sw, equipped: true }], shield: SHIELD })), sw.id, { twoHanded: true });
    assert.equal(shielded.reason, 'no-grip');
    assert.match(shielded.explanation, /free hand/);
    assert.match(prep(world(PC({ weapons: [sw] })), sw.id, { thrown: true }).explanation, /cannot be thrown/);
  });
  test('a two-handed weapon needs no grip to be two-handed', () => {
    const ga = armoury('Greataxe');
    assert.equal(prep(world(PC({ weapons: [ga] })), ga.id, { twoHanded: true }).ok, true);
  });
});

describe('Targets and preview agree with the attack', () => {
  test('a sheet bow reaches the target 60 ft away', () => {
    const bow = armoury('Shortbow');
    const t = A.attackTargetsFor(world(PC({ weapons: [bow] }), { distFt: 60 }), { attackerId: 'p', weaponId: bow.id, isDM: true })[0];
    assert.equal(t.valid, true, t.reason);
    assert.equal(t.band, 'normal');
  });
  test('a dagger reaches 15 ft only when thrown', () => {
    const d = armoury('Dagger');
    const st = world(PC({ weapons: [d] }), { distFt: 15 });
    const thrownGrip = grips(d, st.entities.p).find(g => g.thrown);
    assert.equal(A.attackTargetsFor(st, { attackerId: 'p', weaponId: d.id, isDM: true })[0].valid, false);
    assert.equal(A.attackTargetsFor(st, { attackerId: 'p', weaponId: d.id, isDM: true, grip: thrownGrip })[0].valid, true);
  });
  test('the preview shows the two-handed damage and its type', () => {
    const sw = armoury('Longsword');
    const pv = A.attackPreview(world(PC({ weapons: [sw] })), { attackerId: 'p', targetId: 'o', weaponId: sw.id, isDM: true, grip: { twoHanded: true } });
    assert.equal(pv.ok, true, pv.explanation);
    assert.equal(pv.preview.damage, '1d10 + 3');
    assert.equal(pv.preview.damageType, 'Slashing');
  });
});

describe('From the player to the host', () => {
  const intent = (st, options) => A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'attack', options: { targetId: 'o', ...options } }), { isDM: false });
  test('the chosen grip reaches the attack', () => {
    const sw = armoury('Longsword');
    const r = intent(world(PC({ weapons: [sw] })), { weaponId: sw.id, twoHanded: true });
    assert.equal(r.apply[0]?.type, 'WEAPON_ATTACK', r.result.explanation);
    assert.equal(r.apply[0].plan.damage.sides, 10);
    assert.equal(r.apply[0].request.twoHanded, true);
  });
  test('a grip the weapon lacks is refused by the host', () => {
    const sw = armoury('Longsword');
    assert.equal(intent(world(PC({ weapons: [sw] })), { weaponId: sw.id, thrown: true }).apply.length, 0);
    assert.equal(intent(world(PC({ weapons: [{ ...sw, equipped: true }], shield: SHIELD })), { weaponId: sw.id, twoHanded: true }).apply.length, 0);
  });
});

describe('The attack flow offers it', () => {
  const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
  test('choose two hands, a target, and confirm', () => {
    const sw = armoury('Longsword');
    const sent = [];
    const tree = H.renderTree(get('AttackFlow'), { state: world(PC({ weapons: [sw] })), attackerId: 'p', peerId: 'pp', isDM: true,
      onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b)));
    H.act(() => btn(/^Longsword/).props.onClick());
    assert.ok(btn(/Slash \(two-handed\)/), 'no grip offered');
    H.act(() => btn(/Slash \(two-handed\)/).props.onClick());
    H.act(() => btn(/^Orc/).props.onClick());
    assert.match(textOf(tree.root), /1d10 \+ 3/);
    H.act(() => btn(/^Attack$/).props.onClick());
    tree.unmount();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].twoHanded, true);
    assert.equal(sent[0].attackId, sw.attacks[1].id);
  });
  test('a weapon with one grip shows no chooser', () => {
    const tree = H.renderTree(get('AttackFlow'), { state: world(PC({ weapons: [armoury('Greataxe')] })), attackerId: 'p', isDM: true,
      onSubmit: () => {}, onCancel: () => {} });
    H.act(() => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => /^Greataxe/.test(textOf(b))).props.onClick());
    assert.equal(tree.root.findAll(n => n.props?.role === 'radiogroup', { deep: true }).length, 0);
    tree.unmount();
  });
});
