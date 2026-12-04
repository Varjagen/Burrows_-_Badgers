'use strict';
// ============================================================================
// THE CAST BUTTON DEAD END (v9.66)
// ----------------------------------------------------------------------------
// A player picked Magic Missile, picked a slot, reached the review screen - and
// Cast was permanently grey.
//
// Two faults:
//
//   1. The REVIEW screen showed the final Cast button, while `canConfirm`
//      required valid targets that could only be chosen at the NEXT stage.
//      There was no way forward: the button that would advance was the button
//      that was disabled.
//
//   2. CastFlow held TWO targeting contexts. The target list read
//      `targetingCtx || ctx`; validation and the submitted payload read `ctx`.
//      So a target clicked on the map appeared in the list, was ignored by the
//      Cast button, and never reached the payload.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => ({ ...A.STANDARD_SPELLS.find(x => x.name === n), prepared: true });

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellbook: [S('Magic Missile'), S('Fireball'), S('Bless')],
  spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(),
    a: E({ id: 'a', name: 'Goblin A', type: 'Monster', spellbook: [] }),
    b: E({ id: 'b', name: 'Goblin B', type: 'Monster', spellbook: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tA: { id: 'tA', entityId: 'a', mapId: 'm', x: ft(20), y: 0 },
    tB: { id: 'tB', entityId: 'b', mapId: 'm', x: ft(30), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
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
// Drive CastFlow the way a player does.
function flow(spell, over = {}) {
  const sent = [];
  const tree = H.renderTree(get('CastFlow'), {
    state: world(), casterId: 'pc', spell, onSubmit: (p) => sent.push(p),
    onCancel: () => {}, ...over });
  const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
  const byText = (s) => buttons().find(b => textOf(b).includes(s));
  return { tree, sent, buttons, byText, text: () => textOf(tree),
    primary: () => buttons().find(b => /Cast|Choose targets/.test(textOf(b))),
    click: (s) => { const b = byText(s); assert.ok(b, `no "${s}" control`); b.props.onClick(); },
    done: () => tree.unmount() };
}
const ctxFor = (spell, selected = [], castLevel = null) => ({
  ...A.targetingContextForSpell(world(), { casterId: 'pc', spell, castLevel: castLevel ?? spell.level }),
  selected,
});

// ============================================================================
describe('THE DEAD END: review offered Cast before targets existed', () => {
  test('the stage order really does put targeting after review', () => {
    assert.deepEqual(A.castStagesFor(S('Magic Missile')).join(' '),
      'pickSpell pickSlot review target confirm');
  });
  test('at review, the primary action ADVANCES rather than casting', () => {
    const f = flow(S('Magic Missile'));
    // the flow opens on `pickSlot` already; `click` asserts, so it must not be
    // used for a control that may legitimately be absent
    const slot = f.buttons().find(b => /Level 1/.test(textOf(b)));
    if (slot) slot.props.onClick();
    const p = f.primary();
    assert.ok(p, 'no primary action at all');
    assert.match(textOf(p), /Choose targets/,
      'review still shows Cast, which cannot be enabled from this stage');
    f.done();
  });
  test('and it is ENABLED, so the player can proceed', () => {
    const f = flow(S('Magic Missile'));
    const slot = f.buttons().find(b => /Level 1/.test(textOf(b)));
    if (slot) slot.props.onClick();
    assert.equal(f.primary().props.disabled, false,
      'the button that would advance is the button that is disabled - the dead end');
    f.done();
  });
  test('advancing reaches the target stage', () => {
    const f = flow(S('Magic Missile'));
    const slot = f.buttons().find(b => /Level 1/.test(textOf(b)));
    if (slot) slot.props.onClick();
    f.primary().props.onClick();
    assert.match(f.text(), /Goblin A/, 'the target stage never appeared');
    f.done();
  });
  test('a spell needing NO targets still shows Cast at review', () => {
    const selfSpell = A.STANDARD_SPELLS.find(s => A.spellTargeting(s, s.level).kind === 'self');
    assert.ok(selfSpell);
    const f = flow({ ...selfSpell, prepared: true });
    const p = f.primary();
    if (p) assert.match(textOf(p), /Cast/, 'a targetless spell was sent to a targeting dead end');
    f.done();
  });
  test('and can be cast without entering targeting', () => {
    const selfSpell = { ...A.STANDARD_SPELLS.find(s => A.spellTargeting(s, s.level).kind === 'self'), prepared: true };
    assert.equal(A.castStagesFor(selfSpell).includes('target'), false);
  });
});

// ============================================================================
describe('ONE authoritative targeting context', () => {
  test('the context is hoisted, not read twice', () => {
    assert.match(SRC, /const activeCtx = targetingCtx \|\| ctx;/);
  });
  test('validation reads it', () => {
    assert.match(SRC, /const status = targetingStatus\(state, activeCtx\);/,
      'the Cast button validates a context the UI is not showing');
  });
  test('the target list reads it', () => {
    assert.match(SRC, /<TargetList state=\{state\} ctx=\{activeCtx\}/);
  });
  test('and the payload sends it', () => {
    assert.match(SRC, /targets: \[\.\.\.\(activeCtx\?\.selected \|\| \[\]\)\]/,
      'the cast submits targets the player never chose');
  });
  test('no consumer reads the stale local context directly', () => {
    const i = SRC.indexOf('function CastFlow');
    const block = SRC.slice(i, i + 6000);
    const code = block.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    isEmpty([...code.matchAll(/targetingStatus\(state, ctx\)/g)], 'validation still uses the local ctx');
    isEmpty([...code.matchAll(/targets: ctx\.selected/g)], 'submission still uses the local ctx');
  });
});

// ============================================================================
describe('Targets reach the payload', () => {
  const atTarget = (spell, ctx) => {
    const f = flow(spell, { targetingCtx: ctx, onAddTarget: () => {}, onRemoveTarget: () => {} });
    const slot = f.buttons().find(b => /Level/.test(textOf(b)));
    if (slot) slot.props.onClick();
    const p = f.primary();
    if (p && /Choose targets/.test(textOf(p))) p.props.onClick();
    return f;
  };

  test('with no target chosen, Cast is disabled', () => {
    const f = atTarget(S('Magic Missile'), ctxFor(S('Magic Missile'), []));
    const p = f.primary();
    assert.match(textOf(p), /Cast/);
    assert.equal(p.props.disabled, true, 'a cast with no target was allowed');
    f.done();
  });
  test('one target enables it', () => {
    const f = atTarget(S('Magic Missile'), ctxFor(S('Magic Missile'), ['tA']));
    assert.equal(f.primary().props.disabled, false, 'a valid target did not enable Cast');
    f.done();
  });
  test('and casting submits EXACTLY the targets shown', () => {
    const f = atTarget(S('Magic Missile'), ctxFor(S('Magic Missile'), ['tA', 'tB']));
    f.primary().props.onClick();
    assert.equal(f.sent.length, 1, 'nothing was submitted');
    assert.deepEqual([...f.sent[0].targets].sort().join(','), 'tA,tB');
    f.done();
  });
  test('a repeat target is carried through', () => {
    // Magic Missile allows several darts at one creature (v9.57)
    const f = atTarget(S('Magic Missile'), ctxFor(S('Magic Missile'), ['tA', 'tA', 'tA']));
    f.primary().props.onClick();
    assert.equal(f.sent[0].targets.length, 3, 'duplicate darts were collapsed');
    f.done();
  });
  test('the payload carries the spell and the chosen level', () => {
    const f = atTarget(S('Magic Missile'), ctxFor(S('Magic Missile'), ['tA']));
    f.primary().props.onClick();
    assert.equal(f.sent[0].spellId, 'Magic Missile');
    assert.ok(f.sent[0].castLevel >= 1);
  });
  test('removing a target updates Cast at once', () => {
    const has = flow(S('Magic Missile'), { targetingCtx: ctxFor(S('Magic Missile'), ['tA']) });
    const none = flow(S('Magic Missile'), { targetingCtx: ctxFor(S('Magic Missile'), []) });
    for (const f of [has, none]) {
      const slot = f.buttons().find(b => /Level/.test(textOf(b)));
      if (slot) slot.props.onClick();
      const p = f.primary();
      if (p && /Choose targets/.test(textOf(p))) p.props.onClick();
    }
    assert.equal(has.primary().props.disabled, false);
    assert.equal(none.primary().props.disabled, true, 'Cast stayed enabled after the last target went');
    has.done(); none.done();
  });
});

// ============================================================================
describe('Validation is not weakened', () => {
  test('a caster with no slots left cannot cast', () => {
    const s = world();
    const max = A.spellSlotsMaxFor(E());
    s.entities.pc = { ...s.entities.pc,
      spellSlotsUsed: Object.fromEntries(Object.entries(max).map(([k, v]) => [k, v])) };
    const f = flow(S('Magic Missile'), { state: s, targetingCtx: ctxFor(S('Magic Missile'), ['tA']) });
    const p = f.primary();
    if (p) assert.equal(p.props.disabled, true, 'a slotless cast was permitted');
    f.done();
  });
  test('an out-of-range target is not valid', () => {
    const s = world();
    s.tokens.tA = { ...s.tokens.tA, x: ft(900) };
    const ctx = A.targetingContextForSpell(s, { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 });
    assert.equal(A.evaluateTarget(s, ctx, 'tA').valid, false);
  });
  test('more targets than the spell allows is refused', () => {
    const ctx = ctxFor(S('Bless'), ['tA', 'tB', 't1']);
    assert.equal(A.evaluateTarget(world(), ctx, 'tA').valid, false, 'a fourth Bless target was allowed');
  });
  test('the status hint explains a blocked cast', () => {
    const st = A.targetingStatus(world(), ctxFor(S('Magic Missile'), []));
    assert.equal(st.canConfirm, false);
    assert.ok(st.hint || st.label, 'nothing tells the player what is missing');
  });
});

// ============================================================================
describe('Stale state', () => {
  test('changing the level rebuilds the local context', () => {
    const i = SRC.indexOf('function CastFlow');
    const block = SRC.slice(i, i + 3000);
    assert.match(block, /\}, \[slotId, mode\]\)/,
      'an upcast keeps a selection the new level may not permit');
  });
  test('upcasting changes how many targets are allowed', () => {
    const low = A.targetingContextForSpell(world(), { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 });
    const high = A.targetingContextForSpell(world(), { casterId: 'pc', spell: S('Magic Missile'), castLevel: 3 });
    assert.ok(high.maxTargets > low.maxTargets, 'upcasting adds no darts');
  });
  test('a fresh workflow starts with no targets', () => {
    const R = A.playerUiReducer;
    let ui = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spell: S('Magic Missile') } });
    isEmpty(ui.workflow.targets, 'a reopened cast kept the last selection');
  });
  test('closing and reopening clears the selection', () => {
    const R = A.playerUiReducer;
    let ui = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spell: S('Magic Missile') } });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 'tA' });
    ui = R(ui, { type: 'UI_CLOSE_WORKFLOW' });
    ui = R(ui, { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spell: S('Magic Missile') } });
    isEmpty(ui.workflow.targets, 'stale targets survived a close');
  });
});

// ============================================================================
describe('The spell picker seeds targeting', () => {
  test('`pickSpell` dispatches UI_WORKFLOW_TARGETING like every other route', () => {
    const i = SRC.indexOf("if (payload.kind === 'pickSpell')");
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 900);
    assert.match(block, /UI_WORKFLOW_TARGETING/,
      'a spell chosen from the picker has no shared context - map clicks go nowhere');
  });
  test('and names the actor, so the context can be built', () => {
    const i = SRC.indexOf("if (payload.kind === 'pickSpell')");
    const block = SRC.slice(i, i + 900);
    assert.match(block, /actorId: claimedEntity\.id/);
  });
  test('the context it builds is the one CastFlow receives', () => {
    const ctx = A.targetingContextForWorkflow(world(),
      { flow: 'cast', props: { spell: S('Magic Missile') }, targets: [] }, { actorId: 'pc' });
    assert.ok(ctx, 'no context is produced for a cast workflow');
    assert.equal(ctx.maxTargets, 3);
  });
});

// ============================================================================
describe('End to end: the target reaches the host', () => {
  test('a cast submitted from the flow is accepted and spends one slot', () => {
    const f = flow(S('Magic Missile'), { targetingCtx: ctxFor(S('Magic Missile'), ['tA', 'tA', 'tB']) });
    const slot = f.buttons().find(b => /Level/.test(textOf(b)));
    if (slot) slot.props.onClick();
    const p = f.primary();
    if (p && /Choose targets/.test(textOf(p))) p.props.onClick();
    f.primary().props.onClick();
    const payload = f.sent[0];
    f.done();

    const s = world();
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'spell', options: { kind: 'cast', ...payload } }), { isDM: true });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.entities.pc.spellSlotsUsed[payload.castLevel], 1);
    assert.equal(out.entities.pc.economy.action, true);
  });
  test('and the host sees the same targets the player chose', () => {
    const f = flow(S('Magic Missile'), { targetingCtx: ctxFor(S('Magic Missile'), ['tB']) });
    const slot = f.buttons().find(b => /Level/.test(textOf(b)));
    if (slot) slot.props.onClick();
    const p = f.primary();
    if (p && /Choose targets/.test(textOf(p))) p.props.onClick();
    f.primary().props.onClick();
    assert.deepEqual([...f.sent[0].targets], ['tB'],
      'the payload disagreed with the selection on screen');
    f.done();
  });
});
