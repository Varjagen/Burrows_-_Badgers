'use strict';
// ============================================================================
// THE WORKFLOW ROUTER (v9.33)
// ----------------------------------------------------------------------------
// The flows existed and the drawer listed the actions, but nothing connected
// them: choosing "Attack" entered a bare targeting mode and `AttackFlow` was
// unreachable. This tests that connection.
//
// The mapping is pure, so a drawer option with NO flow is explicit rather than
// silently doing nothing - and the test that matters most walks EVERY option
// the drawer offers and asserts each either routes somewhere or is deliberate.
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

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const FIREBALL = A.STANDARD_SPELLS.find(s => s.name === 'Fireball');
const MISSILE = A.STANDARD_SPELLS.find(s => s.name === 'Magic Missile');

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD], spellbook: [FIREBALL, MISSILE], spellSlotsUsed: {}, handsTotal: 2,
  armorProfs: { light: true, medium: true, heavy: true, shield: true }, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: entity, ally: E({ id: 'ally', name: 'Brann', spellbook: [] }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], spellbook: [] }) },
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
const route = (opt, s = world()) => get('workflowForOption')(s, opt, { entityId: 'pc' });
const drawerOptions = (s = world()) =>
  get('selectActionDrawer')(s, { entityId: 'pc' }).sections.flatMap(x => x.options);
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

// ============================================================================
describe('Every drawer option is accounted for', () => {
  test('the drawer offers options to route', () => {
    assert.ok(drawerOptions().length > 8);
  });
  test('each option either routes to a flow or is a deliberate no-flow', () => {
    // the no-flow set is EXPLICIT: these are self-resolving or informational,
    // so a new option that routes nowhere shows up here as a failure rather
    // than as a dead button
    const noFlow = new Set(['dodge', 'help', 'hide', 'ready', 'search', 'standUp',
      'castAction', 'freeInteraction', 'useObject']);
    for (const opt of drawerOptions()) {
      const wf = route(opt);
      if (wf) continue;
      const base = String(opt.id).split(':')[0];
      assert.ok(noFlow.has(opt.id) || noFlow.has(base) || opt.id.startsWith('feature:')
        || opt.id.startsWith('item:') || opt.id.startsWith('cunning:'),
        `"${opt.id}" (${opt.label}) routes nowhere and is not a known no-flow option`);
    }
  });
  test('Attack routes to the attack flow', () => {
    const wf = route(drawerOptions().find(o => o.label === 'Attack'));
    assert.equal(wf.flow, 'attack');
    assert.equal(wf.props.attackerId, 'pc');
  });
  test('Grapple and Shove route to the contest flow', () => {
    assert.equal(route({ id: 'grapple' }).flow, 'contest');
    assert.equal(route({ id: 'grapple' }).props.kind, 'grapple');
    assert.equal(route({ id: 'shove' }).props.kind, 'shove');
  });
  test('Escape routes to the escape contest', () => {
    assert.equal(route({ id: 'escapeGrapple' }).props.kind, 'escape');
  });
  // v26.7: this asserted that Dash and Disengage open the movement flow - and
  // they did, without ever TAKING the action: the move was walked at normal
  // speed and the action stayed unspent. They now go to the standard-action
  // form first and continue to movement once the action is taken; plain Move
  // is its own option. (CONTRACT 11jb, tests in `dash-disengage-cunning`)
  test('Dash and Disengage take the action first, then move', () => {
    for (const id of ['dash', 'disengage']) {
      const wf = route({ id, section: 'movement' });
      assert.equal(wf.flow, 'standard', `${id} skipped the action`);
      assert.equal(wf.props.actionId, id);
      assert.equal(wf.props.then, 'movement');
    }
  });
  test('Move goes straight to the movement flow', () => {
    assert.equal(route({ id: 'move', section: 'movement' }).flow, 'movement');
  });
  test('an unknown option routes nowhere rather than guessing', () => {
    assert.equal(route({ id: 'nonsense' }), null);
    assert.equal(route(null), null);
  });
});

// ============================================================================
describe('Spells route by their targeting shape', () => {
  test('an AREA spell goes to placement, not the cast flow', () => {
    const opt = drawerOptions().find(o => o.label === 'Fireball');
    assert.ok(opt, 'the spell is offered');
    const wf = route(opt);
    assert.equal(wf.flow, 'area');
    assert.equal(wf.props.shape, 'sphere');
    assert.ok(wf.props.sizeFt > 0);
  });
  test('a targeted spell goes to the cast flow', () => {
    const wf = route(drawerOptions().find(o => o.label === 'Magic Missile'));
    assert.equal(wf.flow, 'cast');
    assert.equal(wf.props.spell.name, 'Magic Missile');
  });
  test('the routing follows the MODEL, not a hardcoded list', () => {
    for (const opt of drawerOptions().filter(o => o.spellId)) {
      const spell = get('spellById')(world(), 'pc', opt.spellId);
      const t = get('spellTargeting')(spell, opt.spellLevel ?? spell.level);
      const expected = (t.kind === 'area' || t.kind === 'summon') ? 'area' : 'cast';
      assert.equal(route(opt).flow, expected, `${opt.label} routed wrongly`);
    }
  });
  test('a spell the caster does not know routes nowhere', () => {
    assert.equal(route({ id: 'spell:ghost', spellId: 'ghost' }), null);
  });
});

// ============================================================================
describe('The host renders the routed flow', () => {
  const host = (active, extra = {}) => mount('WorkflowHost', {
    state: world(), entityId: 'pc', peerId: 'p1', active,
    onSubmit: () => {}, onCancel: () => {}, ...extra });

  test('no active workflow renders nothing', () => {
    const m = host(null);
    assert.equal(m.text(), '');
    m.done();
  });
  test('the attack route renders the attack flow', () => {
    const m = host(route(drawerOptions().find(o => o.label === 'Attack')));
    assert.match(m.text(), /Longsword/);
    m.done();
  });
  test('the cast route renders the casting flow', () => {
    const m = host(route(drawerOptions().find(o => o.label === 'Magic Missile')));
    assert.match(m.text(), /Magic Missile/);
    m.done();
  });
  test('the area route renders the placement panel', () => {
    const m = host(route(drawerOptions().find(o => o.label === 'Fireball')));
    assert.match(m.text(), /Sphere|radius/);
    m.done();
  });
  test('the contest route renders the contest', () => {
    const m = host({ flow: 'contest', props: { kind: 'grapple', targetId: 'orc' } });
    assert.match(m.text(), /Grapple/);
    m.done();
  });
  test('the movement route renders the movement panel', () => {
    const m = host({ flow: 'movement', props: { mode: 'dash' } });
    assert.match(m.text(), /Move/);
    m.done();
  });
  test('every flow offers Cancel, so nothing is a trap', () => {
    for (const active of [
      route(drawerOptions().find(o => o.label === 'Attack')),
      route(drawerOptions().find(o => o.label === 'Magic Missile')),
      route(drawerOptions().find(o => o.label === 'Fireball')),
      { flow: 'contest', props: { kind: 'grapple', targetId: 'orc' } },
      { flow: 'movement', props: {} },
    ]) {
      const m = host(active);
      assert.ok(m.byText('Cancel'), `${active.flow} has no way out`);
      m.done();
    }
  });
  test('cancelling is reported to the caller', () => {
    const cancels = [];
    const m = host({ flow: 'movement', props: {} }, { onCancel: () => cancels.push(1) });
    m.byText('Cancel').props.onClick();
    assert.equal(cancels.length, 1);
    m.done();
  });
  test('an unknown flow renders nothing rather than throwing', () => {
    const m = host({ flow: 'nonsense', props: {} });
    assert.equal(m.text(), '');
    m.done();
  });
});

// ============================================================================
describe('The standard-action form', () => {
  const form = (actionId, extra = {}) => mount('StandardActionForm', {
    state: world(), entityId: 'pc', actionId,
    onSubmit: () => {}, onCancel: () => {}, ...extra });

  test('it renders a field for each detail the action declares', () => {
    const m = form('ready');
    const spec = get('STANDARD_ACTION_DEFS').ready;
    for (const d of spec.details) assert.ok(m.text().includes(d.label), `missing ${d.label}`);
    m.done();
  });
  test('required fields are marked', () => {
    assert.match(form('ready').text(), /required/);
  });
  test('Confirm is disabled until the details are supplied', () => {
    const m = form('ready');
    assert.equal(m.byText('Ready').props.disabled, true);
    m.done();
  });
  test('and says what is still needed', () => {
    assert.match(form('ready').text(), /Still needed/);
  });
  test('Search offers only its real choices', () => {
    const m = form('search');
    const opts = m.find(n => n.type === 'option').map(o => textOf(o));
    assert.ok(opts.includes('Perception'));
    assert.ok(opts.includes('Investigation'));
    assert.equal(opts.includes('Vibes'), false);
    m.done();
  });
  test('Help offers allies, not enemies', () => {
    const m = form('help');
    const opts = m.find(n => n.type === 'option').map(o => textOf(o));
    assert.ok(opts.includes('Brann'), 'the ally');
    assert.equal(opts.includes('Orc'), false, 'not the monster');
    assert.equal(opts.includes('Wren'), false, 'not yourself');
    m.done();
  });
  test('filling the details enables Confirm', () => {
    const m = form('search');
    const select = m.find(n => n.type === 'select')[0];
    select.props.onChange({ target: { value: 'Perception' } });
    assert.equal(m.byText('Search').props.disabled, false);
    m.done();
  });
  test('an action with no details confirms straight away', () => {
    const m = form('dodge');
    assert.equal(m.byText('Dodge').props.disabled, false);
    m.done();
  });
  test('and previews its confirmation text', () => {
    assert.match(form('dodge').text(), /disadvantage/);
  });
  test('submitting reports the action and its details', () => {
    const sent = [];
    const m = form('search', { onSubmit: (x) => sent.push(x) });
    m.find(n => n.type === 'select')[0].props.onChange({ target: { value: 'Investigation' } });
    m.byText('Search').props.onClick();
    assert.equal(sent[0].actionId, 'search');
    assert.equal(sent[0].details.skill, 'Investigation');
    m.done();
  });
  test('the form is driven by the DATA, so every standard action renders', () => {
    for (const id of get('STANDARD_ACTION_KEYS')) {
      const m = form(id);
      assert.ok(m.text().length > 0, `${id} rendered nothing`);
      assert.ok(m.byText('Cancel'), `${id} has no way out`);
      m.done();
    }
  });
});
