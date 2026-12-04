'use strict';
// ============================================================================
// BONUS-ACTION ATTACKS: OFF-HAND, MARTIAL ARTS, FLURRY OF BLOWS (v26.22)
// ----------------------------------------------------------------------------
// The engine took an off-hand attack and nothing in the app could ask for
// one: the attack flow sent a weapon and a target, and the two-weapon option
// was read by no screen. The Martial Arts bonus strike and Flurry of Blows did
// not exist. All three now go through the attack flow and the drawer, with one
// rule check shared by the engine and the picker.
//
// Found on the way: the attack picker and preview dropped the damage modifier
// (a +3 longsword read "1d8"), and weapons that declare their properties in
// `properties` listed none and never counted as light. (CONTRACT 11jq)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const W = {
  shortsword: { id: 'ss', name: 'Shortsword', category: 'martial', kind: 'melee', reach: 5, properties: { finesse: true, light: true }, damage: { count: 1, sides: 6, type: 'Piercing' } },
  dagger: { id: 'dg', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, properties: { finesse: true, light: true, thrown: true }, damage: { count: 1, sides: 4, type: 'Piercing' } },
  longsword: { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } },
  greataxe: { id: 'ga', name: 'Greataxe', category: 'martial', kind: 'melee', reach: 5, properties: { twoHanded: true, heavy: true }, damage: { count: 1, sides: 12, type: 'Slashing' } },
};
const pc = (cls, level, o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 40, max: 40 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 16, con: 14, int: 10, wis: 14, cha: 10 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], weaponProfs: { simple: true, martial: true },
  weapons: Object.values(W), ...o }, { level });
const fighter = (o) => pc('Fighter', 1, o);
const monk = (o) => pc('Monk', 2, o);

const world = (p, { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, o: { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 200, max: 200 }, stats: {}, ac: 5, economy: A.baseEconomy() } };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.claims = { peer1: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const atk = (st, weaponId, extra = {}) => A.reducer({ ...st, activeAttack: null }, { type: 'WEAPON_ATTACK',
  request: { attackerId: 'p', targetId: 'o', weaponId, isDM: true, d20a: 15, d20b: 15, ...extra } });
const ok = (st) => st.lastAttackResult?.ok !== false && !!st.activeAttack;
const why = (st) => st.lastAttackResult?.reason;
const econ = (st) => st.entities.p.economy;
const ki = (st) => A.featureUsesLeft(st.entities.p, 'ki');
const U = '__unarmed';

describe('The off-hand attack', () => {
  test('needs the Attack action first', () => {
    assert.equal(why(atk(world(fighter()), 'dg', { bonusAttack: 'offhand' })), 'no-attack-action');
  });
  test('after a shortsword attack: the dagger attacks for the bonus action, without the ability modifier', () => {
    const st = atk(atk(world(fighter()), 'ss'), 'dg', { bonusAttack: 'offhand' });
    assert.ok(ok(st), st.lastAttackResult?.explanation);
    assert.equal(econ(st).bonus, true);
    assert.equal(st.activeAttack.components[0].modifier, 0);
    assert.equal(why(atk(st, 'dg', { bonusAttack: 'offhand' })), 'no-bonus', 'a second off-hand attack');
  });
  test('not after an attack with a weapon that is not light', () => {
    assert.equal(why(atk(atk(world(fighter()), 'ls'), 'dg', { bonusAttack: 'offhand' })), 'twf-invalid');
  });
  test('not with the same weapon the Attack action used', () => {
    assert.equal(why(atk(atk(world(fighter()), 'dg'), 'dg', { bonusAttack: 'offhand' })), 'twf-invalid');
  });
  test('not with a weapon that is not light', () => {
    assert.equal(why(atk(atk(world(fighter()), 'ss'), 'ls', { bonusAttack: 'offhand' })), 'twf-invalid');
  });
});

describe('The Martial Arts strike', () => {
  test('after an unarmed Attack: one unarmed strike for the bonus action, with the full modifier', () => {
    const st = atk(atk(world(monk()), U), U, { bonusAttack: 'martialArts' });
    assert.ok(ok(st), st.lastAttackResult?.explanation);
    assert.equal(econ(st).bonus, true);
    assert.equal(st.activeAttack.components[0].modifier, 3, 'DEX 16');
    assert.equal(ki(st), 2, 'it costs no ki');
  });
  test('after an Attack with a monk weapon (a dagger) too, but not a greataxe', () => {
    assert.ok(ok(atk(atk(world(monk()), 'dg'), U, { bonusAttack: 'martialArts' })));
    assert.equal(why(atk(atk(world(monk()), 'ga'), U, { bonusAttack: 'martialArts' })), 'not-monk-weapon');
  });
  test('refused: before the Attack action, with a weapon, in armour, without the feature', () => {
    assert.equal(why(atk(world(monk()), U, { bonusAttack: 'martialArts' })), 'no-attack-action');
    assert.equal(why(atk(atk(world(monk()), U), 'dg', { bonusAttack: 'martialArts' })), 'not-unarmed');
    assert.equal(why(atk(atk(world(monk({ armor: { name: 'Leather', baseAc: 11, category: 'light' } })), U), U, { bonusAttack: 'martialArts' })), 'armoured');
    assert.equal(why(atk(atk(world(fighter()), U), U, { bonusAttack: 'martialArts' })), 'no-feature');
  });
});

describe('Flurry of Blows', () => {
  test('two unarmed strikes for the bonus action and 1 ki; a third is refused', () => {
    let st = atk(world(monk()), U);
    st = atk(st, U, { bonusAttack: 'flurry' });
    assert.ok(ok(st), st.lastAttackResult?.explanation);
    assert.equal(econ(st).bonus, true);
    assert.equal(ki(st), 1);
    st = atk(st, U, { bonusAttack: 'flurry' });
    assert.ok(ok(st), 'the second strike was refused');
    assert.equal(ki(st), 1, 'the second strike spent more ki');
    assert.equal(why(atk(st, U, { bonusAttack: 'flurry' })), 'no-bonus');
  });
  test('refused with no ki, before the Attack action, without the feature, or with a weapon', () => {
    const dry = monk();
    const out = { ...dry, featureUses: { ...dry.featureUses, ki: { ...dry.featureUses.ki, used: 2 } } };
    const st = atk(world(out), U, { bonusAttack: 'flurry' });
    assert.equal(why(st), 'no-attack-action');
    assert.equal(why(atk(atk(world(out), U), U, { bonusAttack: 'flurry' })), 'no-ki');
    assert.equal(why(atk(atk(world(fighter()), U), U, { bonusAttack: 'flurry' })), 'no-feature');
    assert.equal(why(atk(atk(world(monk()), U), 'dg', { bonusAttack: 'flurry' })), 'not-unarmed');
  });
  test('an unmade second strike is lost when the turn ends, not saved for the enemy\'s turn', () => {
    let st = atk(atk(world(monk()), U), U, { bonusAttack: 'flurry' });
    st = A.reducer({ ...st, activeAttack: null }, { type: 'INIT_ADVANCE' });   // the orc's turn
    assert.equal(Number(econ(st).flurryLeft) || 0, 0);
    assert.equal(ok(atk(st, U, { bonusAttack: 'flurry' })), false, 'the leftover strike was made on the orc\'s turn');
  });
});

describe('Reachable from the app', () => {
  const drawerOpts = (st) => A.selectActionDrawer(st, { entityId: 'p' }).sections.flatMap(s => s.options);
  test('the drawer lists each bonus attack the creature has, available only when it can be made', () => {
    let st = world(monk());
    const before = drawerOpts(st);
    assert.ok(before.find(o => o.id === 'bonusAttack:flurry'), 'no Flurry option');
    assert.equal(before.find(o => o.id === 'bonusAttack:martialArts').available, false);
    assert.match(before.find(o => o.id === 'bonusAttack:martialArts').detail, /Attack action first/);
    assert.equal(before.some(o => o.id === 'bonusAttack:offhand'), true, 'the monk carries two light weapons');
    st = atk(st, U);
    assert.equal(drawerOpts(st).find(o => o.id === 'bonusAttack:flurry').available, true);
    st = atk(st, U, { bonusAttack: 'flurry' });
    const f = drawerOpts({ ...st, activeAttack: null }).find(o => o.id === 'bonusAttack:flurry');
    assert.equal(f.available, true, 'the paid-for second strike reads as unavailable');
    assert.match(f.label, /1 strike left/);
    assert.equal(drawerOpts(world(fighter({ weapons: [W.longsword] }))).some(o => o.id.startsWith('bonusAttack:')), false);
  });
  test('the router opens the attack flow in that mode', () => {
    const wf = get('workflowForOption')(world(monk()), { id: 'bonusAttack:flurry' }, { entityId: 'p' });
    assert.equal(wf.flow, 'attack');
    assert.equal(wf.props.bonusAttack, 'flurry');
  });
  test('the attack flow, in Flurry mode: unarmed only, the cost, and a payload that says which', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const st = atk(world(monk()), U);
    const sent = [];
    const tree = H.renderTree(get('WorkflowHost'), { state: { ...st, activeAttack: null }, entityId: 'p', peerId: 'peer1',
      active: { flow: 'attack', props: { bonusAttack: 'flurry' } }, onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(label(b)));
    const text = () => label(tree.toJSON ? { children: [tree.toJSON()].flat() } : tree);
    assert.match(text(), /Flurry of Blows/);
    assert.ok(btn(/Unarmed strike/), 'no unarmed strike offered');
    assert.equal(btn(/Longsword/), undefined, 'a weapon was offered for a Flurry');
    H.act(() => btn(/Unarmed strike/).props.onClick());
    H.act(() => btn(/Orc/).props.onClick());
    assert.match(text(), /your bonus action,\s*1 ki/);
    H.act(() => btn(/^\s*Attack\s*$/).props.onClick());
    tree.unmount();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].bonusAttack, 'flurry');
    assert.equal(sent[0].weaponId, U);
  });
  test('the intent carries it to the host, which spends the ki', () => {
    const st = atk(world(monk()), U);
    const r = get('adjudicateIntent')({ ...st, activeAttack: null }, get('makePlayerIntent')({ actorId: 'p', userId: 'peer1', action: 'attack',
      options: { kind: 'attack', weaponId: U, targetId: 'o', bonusAttack: 'flurry' } }), { isDM: false });
    assert.equal(r.result.status === 'rejected', false, r.result.explanation);
    let out = { ...st, activeAttack: null };
    for (const a of r.apply) out = A.reducer(out, a);
    assert.equal(ki(out), 1);
    assert.equal(out.entities.p.economy.bonus, true);
  });
});

describe('Found on the way', () => {
  test('Martial Arts: a monk strikes with Dexterity, unarmed or with a monk weapon, but not in armour', () => {
    const ab = (e, w) => get('weaponAttackAbility')(e, w);
    const m = monk();
    assert.equal(ab(m, A.unarmedStrikeFor(m)), 'dex', 'the monk punched with Strength');
    assert.equal(ab(m, { id: 'qs', name: 'Quarterstaff', category: 'simple', kind: 'melee', properties: { versatile: '1d8' } }), 'dex');
    assert.equal(ab(m, W.greataxe), 'str', 'not a monk weapon');
    const armoured = monk({ armor: { name: 'Leather', baseAc: 11, category: 'light' } });
    assert.equal(ab(armoured, A.unarmedStrikeFor(armoured)), 'str');
    assert.equal(ab(fighter(), A.unarmedStrikeFor(fighter())), 'str');
  });
  test('the attack picker shows the damage modifier', () => {
    const o = get('attackOptionsFor')(world(fighter({ stats: { str: 16, dex: 10 } })), { attackerId: 'p' }).find(x => x.id === 'ls');
    assert.equal(o.damage, '1d8 + 3');
  });
  test('properties declared in `properties` are listed, and count as light for two-weapon fighting', () => {
    assert.deepEqual([...get('weaponPropertyList')(W.dagger)].sort(), ['finesse', 'light', 'thrown']);
    assert.equal(get('twoWeaponOption')(world(fighter()), { attackerId: 'p' }).weapons.length, 2);
  });
});
