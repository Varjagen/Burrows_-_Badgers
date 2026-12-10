'use strict';
// ============================================================================
// THE RESOURCES TAB (v26.123, CONTRACT 11no)
// ----------------------------------------------------------------------------
// Sheet step 2b. A character's sheet opens on Resources: the attacks the
// attack workflow offers, every limited-use pool with Use, and the rests with
// hit dice. The GM rests the character; a player asks. Four live controls
// that never worked are fixed on the way: the GM's Use, Spend and Drop had no
// handler; a player's Spend sent `die` where the host reads `sides`; the
// host's empty-pool check read `used` where pools count `spent`; and a
// player's Drop concentration added a "Concentrating" condition instead of
// ending the spell.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const FIGHTER = (o = {}) => {
  const e = A.applyLevelUp({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 2, class: 'Fighter',
    classes: [{ class: 'Fighter', level: 2 }], race: 'Human', stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
    hp: { current: 10, max: 20 }, items: [], spellbook: [], money: {},
    weaponProfs: { simple: true, martial: true, specific: [] },
    weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, equipped: true,
      attacks: [{ id: 'a', name: 'Slash', range: 5 }], damage: { count: 1, sides: 8, type: 'Slashing' } }] }, { level: 2 });
  // pools as a loaded save has them (migrateState runs migrateHitDice)
  return { ...A.migrateHitDice(e), ...o };
};
const WIZARD = () => A.applyLevelUp({ id: 'wiz', name: 'Ilse', type: 'PC', conditions: [], level: 3, class: 'Wizard',
  classes: [{ class: 'Wizard', level: 3 }], stats: { str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 },
  hp: { current: 14, max: 14 }, items: [], weapons: [], spellbook: [], spellSlotsUsed: { 1: 1 } }, { level: 3 });

const world = (e) => ({ ...A.migrateState(A.makeDefaultState()), currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { [e.id]: e }, tokens: {} });
const text = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(text).join(' '));

function sheet(entity, props = {}) {
  const calls = [];
  const rec = (k) => (...a) => calls.push([k, ...a]);
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: false, sheetMode: 'play',
    campaignState: world(entity), onField: rec('field'), onUseFeature: rec('feature'), onSpendSlot: rec('slot'),
    onSpendHitDie: rec('hd'), onRequestRest: rec('ask'), onAttackWeapon: rec('attack'), ...props });
  const all = (pred) => t.root.findAll(n => typeof n.type === 'string' && pred(n), { deep: true });
  const cls = (n, c) => String(n.props?.className || '').split(' ').includes(c);
  const btn = (label) => all(n => n.type === 'button' && text(n).trim() === label)[0];
  return { t, calls, all, cls, btn, done: () => t.unmount() };
}

describe('a character opens on Resources', () => {
  test('Resources is the first tab and the one shown when no tab is asked for', () => {
    const m = sheet(FIGHTER());
    const tabs = m.all(n => n.props?.role === 'tab');
    assert.equal(tabs[0].props['data-tab'], 'resources');
    assert.equal(tabs.filter(n => n.props['aria-selected'])[0].props['data-tab'], 'resources');
    m.done();
  });
  test('a monster has no Resources tab and still opens on Overview', () => {
    const m = sheet({ ...FIGHTER(), id: 'orc', type: 'Monster', classes: [], class: null });
    const tabs = m.all(n => n.props?.role === 'tab').map(n => n.props['data-tab']);
    assert.equal(tabs.includes('resources'), false);
    assert.equal(m.all(n => n.props?.role === 'tab' && n.props['aria-selected'])[0].props['data-tab'], 'overview');
    m.done();
  });
});

describe('attacks: the attack workflow\'s own list', () => {
  test('each weapon and the unarmed strike, with the bonus the workflow will roll', () => {
    const e = FIGHTER();
    const want = A.attackOptionsFor(world(e), { attackerId: e.id });
    const m = sheet(e);
    const rows = m.all(n => n.props?.['data-attack']);
    assert.equal(JSON.stringify(rows.map(r => r.props['data-attack'])), JSON.stringify(want.map(w => w.id)));
    assert.ok(want.some(w => w.id === '__unarmed'));
    const sword = rows.find(r => r.props['data-attack'] === 'w1');
    assert.match(text(sword), new RegExp(`\\+${want.find(w => w.id === 'w1').attackBonus}\\b`));
    m.done();
  });
  test('Attack starts the attack with that weapon', () => {
    const m = sheet(FIGHTER());
    const row = m.all(n => n.props?.['data-attack'] === 'w1')[0];
    H.act(() => row.findAll(n => n.type === 'button' && /Attack/.test(text(n)))[0].props.onClick());
    assert.equal(m.calls.filter(c => c[0] === 'attack')[0][1].id, 'w1');
    m.done();
  });
  test('with no attack handler there is no Attack button, and the sheet says where attacks are made', () => {
    const m = sheet(FIGHTER(), { onAttackWeapon: null, isDM: true });
    assert.equal(m.all(n => n.type === 'button' && /Attack/.test(text(n))).length, 0);
    assert.match(text(m.t.toJSON ? { children: [m.t.toJSON()].flat() } : ''), /made from the token on the map/);
    m.done();
  });
});

describe('limited use', () => {
  test('a fighter\'s pools, each with what is left and when it comes back', () => {
    const m = sheet(FIGHTER());
    const rows = m.all(n => n.props?.['data-resource']);
    const ids = rows.map(r => r.props['data-resource']);
    assert.ok(ids.includes('secondWind'), ids.join());
    assert.ok(ids.includes('actionSurge'), ids.join());
    assert.match(text(rows.find(r => r.props['data-resource'] === 'secondWind')), /per short rest/);
    m.done();
  });
  test('Use spends that pool through onUseFeature', () => {
    const m = sheet(FIGHTER());
    H.act(() => m.all(n => n.props?.['aria-label'] === 'Use Second Wind')[0].props.onClick());
    assert.deepEqual(m.calls.filter(c => c[0] === 'feature').map(c => c[1]), ['secondWind']);
    m.done();
  });
  test('an empty pool cannot be used', () => {
    const e = FIGHTER();
    e.featureUses = { ...e.featureUses, secondWind: { ...e.featureUses.secondWind, used: 1 } };
    const m = sheet(e);
    assert.equal(m.all(n => n.props?.['aria-label'] === 'Use Second Wind')[0].props.disabled, true);
    m.done();
  });
  test('spell slots are rows too, and Use spends a slot of that level', () => {
    const m = sheet(WIZARD());
    const slot1 = m.all(n => n.props?.['data-resource'] === 'slot1')[0];
    assert.ok(slot1, 'no level 1 slot row');
    assert.match(text(slot1), /3\s*\/\s*4/);
    H.act(() => slot1.findAll(n => n.type === 'button')[0].props.onClick());
    assert.deepEqual(m.calls.filter(c => c[0] === 'slot').map(c => c[1]), [1]);
    m.done();
  });
});

describe('rests and hit dice', () => {
  test('a player asks: a short or long rest request', () => {
    const m = sheet(FIGHTER());
    H.act(() => m.btn('Ask for a short rest').props.onClick());
    H.act(() => m.btn('Ask for a long rest').props.onClick());
    assert.deepEqual(m.calls.filter(c => c[0] === 'ask').map(c => c[1]), ['short', 'long']);
    m.done();
  });
  test('an open request shows that it is waiting, not two more buttons', () => {
    const m = sheet(FIGHTER(), { ownRequests: [{ id: 'r', kind: 'build_change', status: 'pending', payload: { field: 'rest', value: 'short' } }] });
    assert.equal(m.btn('Ask for a short rest'), undefined);
    assert.match(text({ children: [m.t.toJSON()].flat() }), /Asked for a short rest; waiting for the GM/);
    m.done();
  });
  test('the GM rests the character directly', () => {
    const calls = [];
    const m = sheet(FIGHTER(), { isDM: true, onShortRest: () => calls.push('short'), onLongRest: () => calls.push('long') });
    H.act(() => m.btn('Short rest').props.onClick());
    H.act(() => m.btn('Long rest').props.onClick());
    assert.deepEqual(calls, ['short', 'long']);
    m.done();
  });
  // v26.125: a character's Overview is now Combat and Identity (11nq)
  test('hit dice are spent on Resources and are not also on Combat', () => {
    const r = sheet(FIGHTER());
    assert.equal(r.all(n => r.cls(n, 'hit-dice')).length, 1);
    r.done();
    const o = sheet(FIGHTER(), { initialTab: 'combat' });
    assert.equal(o.all(n => o.cls(n, 'hit-dice')).length, 0);
    o.done();
  });
  test('the Hit Dice box suggests the character\'s own dice, not a literal 3d8', () => {
    const o = sheet(FIGHTER(), { initialTab: 'combat', isDM: true });
    assert.equal(o.all(n => n.props?.['aria-label'] === 'Hit dice')[0].props.placeholder, '2d10');
    o.done();
  });
});

describe('the host accepts a player\'s hit die', () => {
  test('the sheet sends `sides`, the field the host reads', () => {
    const i = SRC.indexOf("op: 'player_spend_hit_die'");
    assert.match(SRC.slice(i, i + 80), /sides: Number\(die\)/);
    assert.match(SRC, /dispatch\(\{ type: 'SPEND_HIT_DIE', id: targetId, sides: Number\(action\.payload\.sides\) \}\)/);
  });
  test('a die with dice left is accepted', () => {
    const e = FIGHTER();
    assert.equal(A.validateLiveAction(e, 'player_spend_hit_die', { sides: 10 }).ok, true);
  });
  test('an empty pool, counted in `spent`, is refused', () => {
    const e = FIGHTER({ hitDicePools: [{ sides: 10, max: 2, spent: 2 }] });
    assert.match(A.validateLiveAction(e, 'player_spend_hit_die', { sides: 10 }).reason, /no d10 Hit Dice left/);
  });
});

describe('the GM\'s sheet: Use, Spend, Drop and rest now do something', () => {
  const live = (e) => {
    let s = world(e);
    const dispatch = (a) => { s = A.reducer(s, a); };
    const t = H.renderTree(get('DMSheetModal'), { state: s, entityId: e.id, dispatch, onClose: () => {} });
    const find = (pred) => t.root.findAll(n => typeof n.type === 'string' && pred(n), { deep: true });
    return { t, find, get: () => s };
  };
  test('Use Second Wind spends it', () => {
    const m = live(FIGHTER());
    H.act(() => m.find(n => n.props?.['aria-label'] === 'Use Second Wind')[0].props.onClick());
    m.t.unmount();
    assert.ok(A.featureUsesLeft(m.get().entities.pc, 'secondWind') < 1);
  });
  test('spending a hit die spends it and heals', () => {
    const m = live(FIGHTER());
    H.act(() => m.find(n => n.type === 'button' && /^Spend a d10/.test(n.props?.['aria-label'] || ''))[0].props.onClick());
    m.t.unmount();
    const after = m.get().entities.pc;
    assert.equal(after.hitDicePools.find(p => p.sides === 10).spent, 1);
    assert.ok(after.hp.current >= 10);
  });
  test('Short rest refreshes a short-rest pool', () => {
    const e = FIGHTER();
    e.featureUses = { ...e.featureUses, secondWind: { ...e.featureUses.secondWind, used: 1 } };
    const m = live(e);
    H.act(() => m.find(n => n.type === 'button' && text(n).trim() === 'Short rest')[0].props.onClick());
    m.t.unmount();
    assert.equal(A.featureUsesLeft(m.get().entities.pc, 'secondWind'), 1);
  });
  test('Drop concentration ends it', () => {
    const m = live(FIGHTER({ concentratingOn: 'Bless' }));
    H.act(() => m.find(n => n.props?.['aria-label'] === 'Drop concentration on Bless')[0].props.onClick());
    m.t.unmount();
    assert.equal(m.get().entities.pc.concentratingOn || null, null);
  });
});
