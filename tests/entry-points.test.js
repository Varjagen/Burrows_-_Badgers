'use strict';
// ============================================================================
// ENTRY POINTS (v9.35)
// ----------------------------------------------------------------------------
// Two gaps remained after v9.34: an area placement could not be positioned by
// pointer, and the radial menu still used the older paths. Both are closed
// here, and the point of these tests is that the two entry points reach the
// SAME flows - a second mapping is how they would drift apart.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => { const s = A.STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return s; };

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD], spellbook: [S('Magic Missile'), S('Fireball')], spellSlotsUsed: {},
  handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (caster = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: caster, orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], spellbook: [] }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
function textOf(node) {
  const out = [];
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.children) walk(x.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}
function mount(name, props) {
  const tree = H.renderTree(get(name), props);
  const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
  return { tree, buttons, byText: (s) => buttons().find(b => textOf(b).includes(s)),
    find: (p) => tree.root.findAll(p, { deep: true }),
    text: () => textOf(tree), done: () => tree.unmount() };
}
const radial = (key, s = world()) => get('workflowForRadialCategory')(s, key, { entityId: 'pc' });
const drawerOpt = (label, s = world()) =>
  get('selectActionDrawer')(s, { entityId: 'pc' }).sections.flatMap(x => x.options).find(o => o.label === label);

// ============================================================================
describe('The radial reaches the same flows as the drawer', () => {
  test('every category with a drawer option routes somewhere', () => {
    for (const key of get('RADIAL_CATEGORY_KEYS')) {
      const cat = get('RADIAL_CATEGORIES')[key];
      if (!cat.drawerOption) continue;
      assert.ok(radial(key), `"${key}" names "${cat.drawerOption}" but routes nowhere`);
    }
  });
  test('a category with no drawer option routes nowhere, deliberately', () => {
    for (const key of ['hp', 'conditions', 'endTurn']) {
      assert.equal(radial(key), null, `${key} should have no flow`);
    }
  });
  test('Attack from the radial equals Attack from the drawer', () => {
    const viaRadial = radial('attack');
    const viaDrawer = get('workflowForOption')(world(), drawerOpt('Attack'), { entityId: 'pc' });
    assert.equal(viaRadial.flow, viaDrawer.flow);
    assert.equal(viaRadial.props.attackerId, viaDrawer.props.attackerId);
  });
  test('Move from the radial reaches the movement flow', () => {
    assert.equal(radial('move').flow, 'movement');
  });
  test('Cast opens the picker, since it names no spell', () => {
    assert.equal(radial('cast').flow, 'spellPicker');
  });
  test('Interact reaches the standard-action form', () => {
    assert.equal(radial('interact').flow, 'standard');
  });
  test('the routing is a LOOKUP, not a second mapping', () => {
    // every category resolves through the drawer's own option, so the two
    // entry points cannot drift apart
    for (const key of get('RADIAL_CATEGORY_KEYS')) {
      const cat = get('RADIAL_CATEGORIES')[key];
      if (!cat.drawerOption) continue;
      const opt = drawerOpt(null) || { id: cat.drawerOption };
      const direct = get('workflowForOption')(world(), { id: cat.drawerOption }, { entityId: 'pc' });
      const viaRadial = radial(key);
      assert.equal(viaRadial?.flow, direct?.flow, `${key} diverged`);
    }
  });
  test('an unknown category routes nowhere rather than throwing', () => {
    assert.equal(radial('nonsense'), null);
  });
  test('a caster with no weapons still gets an Attack flow that explains itself', () => {
    const unarmed = world(E({ weapons: [] }));
    const wf = get('workflowForRadialCategory')(unarmed, 'attack', { entityId: 'pc' });
    assert.ok(wf, 'the flow opens rather than the button doing nothing');
  });
});

// ============================================================================
describe('The spell picker', () => {
  const host = (extra = {}) => mount('WorkflowHost', {
    state: world(), entityId: 'pc', peerId: 'p1',
    active: { flow: 'spellPicker', props: {} },
    onSubmit: () => {}, onCancel: () => {}, ...extra });

  test('it lists the caster\u2019s spells', () => {
    const m = host();
    assert.match(m.text(), /Magic Missile/);
    assert.match(m.text(), /Fireball/);
    m.done();
  });
  test('each shows its level', () => {
    assert.match(host().text(), /level 1|cantrip/);
  });
  test('a caster with no spells is told so', () => {
    const m = mount('WorkflowHost', { state: world(E({ spellbook: [] })), entityId: 'pc', peerId: 'p1',
      active: { flow: 'spellPicker', props: {} }, onSubmit: () => {}, onCancel: () => {} });
    assert.match(m.text(), /know no spells/);
    m.done();
  });
  test('picking one reports it for re-routing rather than casting', () => {
    const sent = [];
    const m = host({ onSubmit: (x) => sent.push(x) });
    m.byText('Magic Missile').props.onClick();
    assert.equal(sent[0].kind, 'pickSpell');
    assert.equal(sent[0].spellId, 'Magic Missile');
    m.done();
  });
  test('and that id routes onward to the right flow', () => {
    const wf = get('workflowForOption')(world(),
      { id: 'spell:Magic Missile', spellId: 'Magic Missile' }, { entityId: 'pc' });
    assert.equal(wf.flow, 'cast');
    const area = get('workflowForOption')(world(),
      { id: 'spell:Fireball', spellId: 'Fireball' }, { entityId: 'pc' });
    assert.equal(area.flow, 'area');
  });
  test('it offers a way out', () => {
    assert.ok(host().byText('Cancel'));
  });
});

// ============================================================================
describe('A map click positions an area preview', () => {
  const active = { flow: 'area', props: { shape: 'sphere', sizeFt: 20, spell: S('Fireball') } };
  const host = (areaPoint, extra = {}) => mount('WorkflowHost', {
    state: world(), entityId: 'pc', peerId: 'p1', active, areaPoint,
    onSubmit: () => {}, onCancel: () => {}, ...extra });

  test('with no click, nothing is placed', () => {
    const m = host(null);
    assert.match(m.text(), /Choose where/);
    assert.equal(m.byText('Cast here').props.disabled, true);
    m.done();
  });
  test('a click places it and enables Confirm', () => {
    const m = host({ x: ft(20), y: 0 });
    assert.equal(m.byText('Cast here').props.disabled, false);
    m.done();
  });
  test('the placement reflects WHERE the click was', () => {
    const near = host({ x: ft(10), y: 0 });
    const far = host({ x: ft(90), y: 0 });
    assert.notEqual(near.text(), far.text(), 'the two placements differ');
    near.done(); far.done();
  });
  test('clicking again MOVES the preview rather than committing', () => {
    const m = host({ x: ft(10), y: 0 });
    const first = m.text();
    m.tree.update(H.React.createElement(get('WorkflowHost'), {
      state: world(), entityId: 'pc', peerId: 'p1', active, areaPoint: { x: ft(40), y: 0 },
      onSubmit: () => {}, onCancel: () => {} }));
    assert.notEqual(m.text(), first, 'the preview followed the second click');
    m.done();
  });
  test('an out-of-range click cannot be confirmed', () => {
    const m = host({ x: ft(900), y: 0 });
    assert.equal(m.byText('Cast here').props.disabled, true);
    assert.match(m.text(), /range/);
    m.done();
  });
  test('confirming submits the placement', () => {
    const sent = [];
    const m = host({ x: ft(20), y: 0 }, { onSubmit: (x) => sent.push(x) });
    m.byText('Cast here').props.onClick();
    assert.equal(sent[0].kind, 'area');
    assert.ok(sent[0].placement.origin, 'the origin travelled with it');
    m.done();
  });
  test('the submitted placement is adjudicable', () => {
    const sent = [];
    const m = host({ x: ft(20), y: 0 }, { onSubmit: (x) => sent.push(x) });
    m.byText('Cast here').props.onClick();
    const r = A.adjudicateIntent(world(), A.makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'spell',
      options: { spellId: 'Fireball', placement: sent[0].placement, clientAffected: [] } }));
    assert.notEqual(r.result.status, A.INTENT_STATE.REJECTED,
      `the host refused a placement the flow accepted: ${r.result.explanation}`);
    m.done();
  });
});
