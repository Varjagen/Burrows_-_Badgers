'use strict';
// ============================================================================
// DASH, DISENGAGE AND CUNNING ACTION FROM THE DRAWER (v26.7)
// ----------------------------------------------------------------------------
// The player's action drawer routed Dash and Disengage straight to the
// movement flow, which never took either action. Measured in v26.6: a 30 ft
// creature that chose Dash and moved 50 ft was stopped at 30 with its action
// unspent, and one that chose Disengage still provoked an opportunity attack.
// The drawer's three Cunning Action options (Rogue 2: Dash, Disengage or Hide
// as a bonus action) routed to no flow at all, and no part of the engine could
// spend a bonus action on them.
//
// Now: Dash and Disengage open the standard-action form, which takes the
// action through `STANDARD_ACTION`, and the movement flow follows once it is
// accepted. `via: 'cunningAction'` takes the same three as a bonus action, for
// a creature with the feature only. Plain Move is its own option. (CONTRACT 11jb)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = 10;

const being = (id, over = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 12, dex: 16, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], weapons: [], spellbook: [], ...over });
const rogue = (level = 5) => being('r', { class: 'Rogue', level });

// the rogue at the origin; an orc 5 ft away unless `orc: false`
const world = (hero = rogue(), { orc = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: hero, ...(orc ? { orc: being('orc', { type: 'Monster', faction: 'orcs' }) } : {}) };
  st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 0, y: 0, scale: 1 },
    ...(orc ? { to: { id: 'to', entityId: 'orc', mapId: 'm', x: 0, y: 5 * PX, scale: 1 } } : {}) };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'r', init: 15 }, ...(orc ? [{ entityId: 'orc', init: 5 }] : [])], turn: 0, round: 1 };
  st.movement = { entityId: 'r', mode: 'walk', usedFt: 0, dashCount: 0 };
  st.claims = { p1: { pc: 'r', familiars: [], playerName: 'P' } };
  return st;
};
// a player's intent through the host, applied as the host applies it
const intent = (st, action, options) => {
  const o = get('adjudicateIntent')(st, get('makePlayerIntent')({ actorId: 'r', userId: 'p1', action, options }), { isDM: false });
  let s = st;
  for (const a of o.apply) s = A.reducer(s, a);
  return { s, result: o.result };
};
const standard = (st, actionId, via) => intent(st, 'standard', { kind: 'standard', actionId, details: {}, ...(via ? { via } : {}) });
const move = (st, feet) => intent(st, 'move', { kind: 'move', tokenId: 'tr', toX: feet * PX, toY: 0, moveKind: 'walk' }).s;
const econ = (st) => st.entities.r.economy;

// --------------------------------------------------------------- Dash ------
describe('Dash from the drawer', () => {
  test('it routes to the action first, then to movement', () => {
    const wf = get('workflowForOption')(world(), { id: 'dash', section: 'movement' }, { entityId: 'r' });
    assert.equal(wf.flow, 'standard');
    assert.deepEqual({ ...wf.props }, { actionId: 'dash', then: 'movement' });
  });
  test('taking it doubles the move and spends the action', () => {
    const { s, result } = standard(world(undefined, { orc: false }), 'dash');
    assert.equal(result.status, 'accepted');
    assert.equal(econ(s).action, true);
    assert.equal(move(s, 50).tokens.tr.x, 50 * PX, 'the Dash did not raise the movement');
  });
  test('a plain move stops at the speed', () => {
    // the negative control: the budget is the Dash's doing
    assert.equal(move(world(undefined, { orc: false }), 50).tokens.tr.x, 30 * PX);
  });
});

// ---------------------------------------------------------- Disengage ------
describe('Disengage from the drawer', () => {
  test('leaving the orc\'s reach after Disengage provokes nothing', () => {
    const { s } = standard(world(), 'disengage');
    assert.equal(econ(s).disengaged, true);
    assert.ok(!move(s, 25).pendingOpportunity, 'Disengage did not stop the opportunity attack');
  });
  test('without it, the orc gets its attack', () => {
    assert.ok(move(world(), 25).pendingOpportunity);
  });
});

// ----------------------------------------------------- Cunning Action ------
describe('Cunning Action', () => {
  test('a rogue Dashes as a BONUS action and keeps the action', () => {
    const { s, result } = standard(world(rogue(2), { orc: false }), 'dash', 'cunningAction');
    assert.equal(result.status, 'accepted');
    assert.equal(econ(s).bonus, true);
    assert.equal(econ(s).action, false, 'Cunning Action spent the action');
    assert.equal(move(s, 50).tokens.tr.x, 50 * PX);
    assert.match(s.chat.map(m => m.text).join('\n'), /Cunning Action - a bonus action/);
  });
  test('Dash as an action and again with Cunning Action: triple movement', () => {
    let { s } = standard(world(rogue(2), { orc: false }), 'dash');
    ({ s } = standard(s, 'dash', 'cunningAction'));
    assert.equal(move(s, 90).tokens.tr.x, 90 * PX);
  });
  test('Disengage and Hide work the same way', () => {
    const d = standard(world(rogue(2)), 'disengage', 'cunningAction').s;
    assert.equal(econ(d).disengaged, true);
    assert.equal(econ(d).bonus, true);
    assert.ok(!move(d, 25).pendingOpportunity);
    // no orc in view: since v26.11 a creature seen clearly cannot hide (11jf)
    const h = standard(world(rogue(2), { orc: false }), 'hide', 'cunningAction').s;
    assert.ok(h.entities.r.conditions.includes('Hidden'));
    assert.equal(econ(h).bonus, true);
    assert.equal(econ(h).action, false);
  });
  test('only one bonus action a turn', () => {
    const { s } = standard(world(rogue(2)), 'dash', 'cunningAction');
    const again = standard(s, 'disengage', 'cunningAction');
    assert.equal(again.result.status, 'rejected');
    assert.match(again.result.explanation, /bonus action/);
  });
  test('a 1st-level rogue does not have it', () => {
    const { s, result } = standard(world(rogue(1)), 'dash', 'cunningAction');
    assert.equal(result.status, 'rejected');
    assert.match(result.explanation, /does not have Cunning Action/);
    assert.equal(econ(s).bonus, false);
  });
  test('nor does a fighter', () => {
    assert.equal(standard(world(being('r', { level: 10 })), 'dash', 'cunningAction').result.status, 'rejected');
  });
  test('it covers Dash, Disengage and Hide, not Dodge', () => {
    const { result } = standard(world(rogue(5)), 'dodge', 'cunningAction');
    assert.equal(result.status, 'rejected');
    assert.match(result.explanation, /Dash, Disengage and Hide/);
  });
  test('an unknown way to pay is refused rather than ignored', () => {
    assert.equal(standard(world(rogue(5)), 'dash', 'freeOfCharge').result.status, 'rejected');
  });
  test('the drawer\'s three options route to the form', () => {
    const r = (id) => get('workflowForOption')(world(rogue(2)), { id, section: 'bonus' }, { entityId: 'r' });
    assert.deepEqual({ ...r('cunning:dash').props }, { actionId: 'dash', via: 'cunningAction', then: 'movement' });
    assert.deepEqual({ ...r('cunning:disengage').props }, { actionId: 'disengage', via: 'cunningAction', then: 'movement' });
    assert.equal(r('cunning:hide').props.then, null, 'Hide is not a move');
    assert.equal(r('cunning:dodge'), null);
  });
});

// ------------------------------------------------------------ the chain ----
describe('After the action, the move', () => {
  const ui = (props) => {
    const R = get('playerUiReducer');
    let s = R(undefined, { type: 'UI_OPEN_WORKFLOW', flow: 'standard', actorId: 'r', props });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    return R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status: 'accepted', explanation: 'ok' } });
  };
  test('an accepted Dash opens the movement flow', () => {
    const s = ui({ actionId: 'dash', then: 'movement' });
    assert.equal(s.workflow?.flow, 'movement');
    assert.equal(s.workflow.actorId, 'r');
  });
  test('an accepted Hide closes', () => {
    assert.equal(ui({ actionId: 'hide', via: 'cunningAction', then: null }).workflow, null);
  });
});

// ---------------------------------------------------------- the form -------
describe('The form says what it costs', () => {
  test('Cunning Action is named and the bonus action is stated, and confirm sends `via`', () => {
    const sent = [];
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const tree = H.renderTree(get('WorkflowHost'), { state: world(rogue(2)), entityId: 'r', peerId: 'p1',
      active: { flow: 'standard', props: { actionId: 'dash', via: 'cunningAction', then: 'movement' } },
      onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const text = label(tree.toJSON());
    assert.match(text, /Dash\s+\(Cunning\s+Action\)/);
    assert.match(text, /bonus\s+action,\s+not\s+your\s+action/);
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => /Dash\s+\(Cunning\s+Action\)/.test(label(b)) && !b.props.disabled);
    assert.ok(btn, 'no enabled confirm button');
    H.act(() => { btn.props.onClick(); });
    tree.unmount();
    assert.equal(sent[0]?.kind, 'standard');
    assert.equal(sent[0]?.via, 'cunningAction');
  });
});

// ------------------------------------------------------------ plain move ---
describe('Move is its own option', () => {
  test('the drawer offers it, costing nothing, and the radial uses it', () => {
    const opts = get('selectActionDrawer')(world(), { entityId: 'r' }).sections.flatMap(x => x.options);
    const mv = opts.find(o => o.id === 'move');
    assert.ok(mv, 'no Move option');
    assert.equal(mv.slot, null);
    assert.equal(get('workflowForRadialCategory')(world(), 'move', { entityId: 'r' }).flow, 'movement');
  });
});
