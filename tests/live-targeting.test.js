'use strict';
// ============================================================================
// LIVE MAP TARGETING (v9.46)
// ----------------------------------------------------------------------------
// The unified targeting model (v9.29) existed and the map ignored it:
//
//   * `CastFlow` kept its selection in LOCAL component state, so a map click
//     could never reach it
//   * attack targets were confined to a panel list
//   * grapple and shove began with no target at all
//   * map tokens showed no valid/invalid state from the active workflow
//
// The context now lives in the workflow, so the map, the panel and the keyboard
// all edit ONE selection.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  playerUiReducer: R, initialPlayerUiState: init,
  targetingContextForWorkflow, evaluateTarget, evaluateAllTargets,
  tokenVisualStates, targetingNavigate, targetingStatus, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => { const s = A.STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return { ...s, prepared: true }; };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
    damage: { count: 1, sides: 8, type: 'Slashing' } }],
  spellbook: [S('Magic Missile')], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
// pc at 0; ally adjacent; an adjacent orc; a far orc at 90 ft.
// ADJACENT matters: a 5 ft reach cannot reach 10 ft, so a fixture at 10 ft
// would make every melee target invalid and the test meaningless.
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: E(), ally: E({ id: 'ally', name: 'Brann', spellbook: [] }),
    orcA: E({ id: 'orcA', name: 'Orc', type: 'Monster', weapons: [], spellbook: [] }),
    orcB: E({ id: 'orcB', name: 'Far Orc', type: 'Monster', weapons: [], spellbook: [] }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tAlly: { id: 'tAlly', entityId: 'ally', mapId: 'm', x: 0, y: ft(5) },
    t2: { id: 't2', entityId: 'orcA', mapId: 'm', x: ft(5), y: 0 },
    t3: { id: 't3', entityId: 'orcB', mapId: 'm', x: ft(90), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const wf = (flow, props = {}, targets = []) => ({ flow, props, targets, targeting: null });
const ctxFor = (flow, props = {}, targets = [], s = world()) =>
  targetingContextForWorkflow(s, wf(flow, props, targets), { actorId: 'pc' });
// open a workflow WITH its context, the way the drawer does
const opened = (flow, props = {}, s = world()) => {
  let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow, actorId: 'pc', props });
  const ctx = targetingContextForWorkflow(s, ui.workflow, { actorId: 'pc' });
  return ctx ? R(ui, { type: 'UI_WORKFLOW_TARGETING', ctx }) : ui;
};

// ============================================================================
describe('Every targeting workflow produces a context', () => {
  test('attack', () => {
    const c = ctxFor('attack', { weaponId: 'w1' });
    assert.ok(c);
    assert.equal(c.sourceKind, 'weapon');
    assert.equal(c.reachFt, 5);
  });
  test('a spell', () => {
    const c = ctxFor('cast', { spell: S('Magic Missile') });
    assert.ok(c);
    assert.equal(c.maxTargets, 3, 'the spell\u2019s own count');
  });
  test('grapple', () => {
    const c = ctxFor('contest', { kind: 'grapple' });
    assert.ok(c, 'grapple began with no target at all');
    assert.equal(c.maxTargets, 1);
    assert.equal(c.allowSelf, false);
  });
  test('shove', () => {
    const c = ctxFor('contest', { kind: 'shove' });
    assert.ok(c);
    assert.equal(c.reachFt, 5);
  });
  test('Help', () => {
    const c = ctxFor('standard', { actionId: 'help' });
    assert.ok(c);
    assert.equal(c.allyOnly, true);
    assert.equal(c.rangeFt, 5);
  });
  test('a feature', () => {
    const c = ctxFor('feature', { name: 'Channel Divinity', rangeFt: 30 });
    assert.ok(c);
    assert.equal(c.rangeFt, 30);
  });
  test('an item', () => {
    const c = ctxFor('item', { name: 'Wand', rangeFt: 60, maxTargets: 2 });
    assert.ok(c);
    assert.equal(c.maxTargets, 2);
  });
  test('a self-resolving standard action produces none', () => {
    assert.equal(ctxFor('standard', { actionId: 'dodge' }), null);
  });
  test('an area workflow produces none - it places a point', () => {
    assert.equal(ctxFor('area', {}), null);
  });
  test('every context carries the current selection', () => {
    const c = ctxFor('cast', { spell: S('Magic Missile') }, ['t2']);
    assert.deepEqual([...c.selected], ['t2']);
  });
});

// ============================================================================
describe('The context lives in the workflow', () => {
  test('opening a targeting workflow attaches one', () => {
    const ui = opened('attack', { weaponId: 'w1' });
    assert.ok(ui.workflow.targeting, 'the map has nothing to highlight');
  });
  test('adding a target updates BOTH the list and the context', () => {
    let ui = opened('cast', { spell: S('Magic Missile') });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    assert.deepEqual([...ui.workflow.targets], ['t2']);
    assert.deepEqual([...ui.workflow.targeting.selected], ['t2'],
      'the context and the list disagree');
  });
  test('removing updates both too', () => {
    let ui = opened('cast', { spell: S('Magic Missile') });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    ui = R(ui, { type: 'UI_WORKFLOW_REMOVE_TARGET', tokenId: 't2' });
    isEmpty(ui.workflow.targets);
    isEmpty(ui.workflow.targeting.selected);
  });
  test('closing the workflow discards the context', () => {
    let ui = opened('attack', { weaponId: 'w1' });
    ui = R(ui, { type: 'UI_CLOSE_WORKFLOW' });
    assert.equal(ui.workflow, null);
  });
});

// ============================================================================
describe('The map shows the workflow\u2019s target states', () => {
  const statesFor = (ui, tokenId, s = world()) =>
    tokenVisualStates(s, { tokenId, peerId: 'p1', ui });

  test('a reachable creature is a VALID target', () => {
    const ui = opened('attack', { weaponId: 'w1' });
    assert.ok(statesFor(ui, 't2').includes('validTarget'), 'the orc is within reach');
  });
  test('a distant one is INVALID', () => {
    const ui = opened('attack', { weaponId: 'w1' });
    assert.ok(statesFor(ui, 't3').includes('invalidTarget'), '90 ft with a 5 ft reach');
  });
  test('a chosen target is marked as one', () => {
    let ui = opened('cast', { spell: S('Magic Missile') });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    assert.ok(statesFor(ui, 't2').includes('target'));
  });
  test('the actor is neither valid nor invalid', () => {
    const ui = opened('attack', { weaponId: 'w1' });
    const st = statesFor(ui, 't1');
    assert.equal(st.includes('validTarget'), false);
    assert.equal(st.includes('invalidTarget'), false);
  });
  test('with no workflow, nothing is marked', () => {
    const st = statesFor(init(), 't2');
    assert.equal(st.includes('validTarget'), false);
    assert.equal(st.includes('invalidTarget'), false);
  });
  test('Help marks an ally valid and an enemy invalid', () => {
    const ui = opened('standard', { actionId: 'help' });
    assert.ok(statesFor(ui, 'tAlly').includes('validTarget'));
    assert.ok(statesFor(ui, 't2').includes('invalidTarget'), 'an orc is not an ally');
  });
  test('the states come from `evaluateTarget`, not a second implementation', () => {
    assert.match(SRC, /const wfCtx = ui\?\.workflow\?\.targeting \|\| null;[\s\S]{0,300}evaluateTarget\(state, wfCtx, tokenId\)/);
  });
});

// ============================================================================
describe('Clicking the map edits the workflow', () => {
  test('a valid click ADDS', () => {
    const i = SRC.indexOf('const wfCtx = ui.workflow?.targeting;');
    const block = SRC.slice(i, i + 900);
    assert.match(block, /UI_WORKFLOW_ADD_TARGET/);
  });
  test('an already-chosen click REMOVES', () => {
    const i = SRC.indexOf('const wfCtx = ui.workflow?.targeting;');
    const block = SRC.slice(i, i + 900);
    assert.match(block, /already && !wfCtx\.allowDuplicates/);
    assert.match(block, /UI_WORKFLOW_REMOVE_TARGET/);
  });
  test('an invalid click explains and changes nothing else', () => {
    const i = SRC.indexOf('const wfCtx = ui.workflow?.targeting;');
    const block = SRC.slice(i, i + 900);
    assert.match(block, /if \(!v\.valid\)/);
    assert.match(block, /toast\(/, 'the player is not told why');
    assert.equal(/UI_SELECT_OWNED/.test(block), false,
      'an invalid click changed the acting token');
  });
  test('duplicates are refused unless permitted', () => {
    // v9.57: Magic Missile now ALLOWS repeats - each dart is its own
    // projectile - so a spell whose targets must differ is used here instead
    const separate = { ...S('Magic Missile'), allowRepeatTargets: false };
    const c = ctxFor('cast', { spell: separate }, ['t2']);
    assert.equal(c.allowDuplicates, false);
    assert.equal(evaluateTarget(world(), c, 't2').valid, false, 'a duplicate was accepted');
  });
  test('and permitted when the spell says so', () => {
    // the real Magic Missile: three darts may all strike one creature
    const c = ctxFor('cast', { spell: S('Magic Missile') }, ['t2']);
    assert.equal(c.allowDuplicates, true, 'Magic Missile refused a second dart at one target');
    assert.equal(evaluateTarget(world(), c, 't2').valid, true);
  });
});

// ============================================================================
describe('The panel and the map edit ONE selection', () => {
  test('CastFlow uses the workflow context when there is one', () => {
    // v9.66: hoisted into ONE `activeCtx`, so the list, the validator and the
    // payload cannot read different contexts
    assert.match(SRC, /const activeCtx = targetingCtx \|\| ctx;/,
      'the flow still keeps its own local selection');
    assert.match(SRC, /<TargetList state=\{state\} ctx=\{activeCtx\}/,
      'the target list reads a context of its own');
  });
  test('its add and remove route to the workflow', () => {
    assert.match(SRC, /onAddTarget \? onAddTarget\(tokenId\)/);
    assert.match(SRC, /onRemoveTarget \? onRemoveTarget\(tokenId\)/);
  });
  test('the host translates those into reducer actions, not intents', () => {
    const i = SRC.indexOf("if (payload.kind === '__addTarget')");
    assert.ok(i > 0, 'target edits have no local path');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /UI_WORKFLOW_ADD_TARGET/);
    assert.equal(/sendIntent/.test(block), false,
      'adjusting a target sent an intent to the host');
  });
});

// ============================================================================
describe('Range, cover, sight and count are all reported', () => {
  const c = () => ctxFor('cast', { spell: S('Magic Missile') });

  test('every candidate carries its distance', () => {
    for (const t of evaluateAllTargets(world(), c())) {
      assert.equal(typeof t.distFt, 'number', `${t.name} has no distance`);
    }
  });
  test('and its cover', () => {
    for (const t of evaluateAllTargets(world(), c())) assert.ok(t.cover, t.name);
  });
  test('sight is enforced', () => {
    const dark = world({ maps: { m: { id: 'm', ambientLight: 'darkness' } } });
    const v = evaluateTarget(dark, ctxFor('cast', { spell: S('Magic Missile') }, [], dark), 't2');
    assert.equal(v.valid, false);
    assert.match(v.reason, /cannot see/);
  });
  test('line of effect is enforced', () => {
    assert.equal(c().requiresLineOfEffect, true);
  });
  test('the count and remaining are reported', () => {
    const st = targetingStatus(world(), { ...c(), selected: ['t2'] });
    assert.equal(st.chosen, 1);
    assert.equal(st.remaining, 2);
    assert.match(st.label, /1 of 3/);
  });
  test('selection ORDER is preserved', () => {
    let ui = opened('cast', { spell: S('Magic Missile') });
    for (const id of ['t3', 't2', 'tAlly']) ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: id });
    assert.deepEqual([...ui.workflow.targets], ['t3', 't2', 'tAlly']);
  });
});

// ============================================================================
describe('Keyboard cycling and confirmation', () => {
  test('the arrows cycle VALID targets only', () => {
    const c = ctxFor('attack', { weaponId: 'w1' });
    const seen = new Set();
    let cur = 't1';
    for (let i = 0; i < 6; i++) { cur = targetingNavigate(world(), c, cur, 'ArrowRight'); seen.add(cur); }
    assert.equal(seen.has('t3'), false, 'the out-of-reach orc was reachable by keyboard');
  });
  test('Home and End work', () => {
    const c = ctxFor('cast', { spell: S('Magic Missile') });
    assert.ok(targetingNavigate(world(), c, 't2', 'Home'));
    assert.ok(targetingNavigate(world(), c, 't2', 'End'));
  });
  test('the map wires cycling to the targeting context', () => {
    assert.match(SRC, /if \(targetingCtx\) \{[\s\S]{0,400}targetingNavigate\(state, targetingCtx/);
  });
  test('and Enter takes the focused target', () => {
    const i = SRC.indexOf('if (targetingCtx) {');
    const block = SRC.slice(i, i + 400);
    assert.match(block, /e\.key === 'Enter'/);
    assert.match(block, /onTokenSingleClick/);
  });
});

// ============================================================================
describe('END TO END: from the drawer to a submitted payload', () => {
  const drawerOption = (label, s = world()) =>
    A.selectActionDrawer(s, { entityId: 'pc' }).sections.flatMap(x => x.options)
      .find(o => o.label === label);

  test('choosing Attack from the drawer yields a targeting workflow', () => {
    const s = world();
    const opt = drawerOption('Attack', s);
    const route = A.workflowForOption(s, opt, { entityId: 'pc' });
    assert.equal(route.flow, 'attack');
    const ui = opened('attack', route.props, s);
    assert.ok(ui.workflow.targeting, 'no context, so the map cannot highlight');
  });
  test('the map then marks a reachable orc valid', () => {
    const s = world();
    const ui = opened('attack', { weaponId: 'w1' }, s);
    assert.ok(tokenVisualStates(s, { tokenId: 't2', peerId: 'p1', ui }).includes('validTarget'));
  });
  test('clicking it records the target', () => {
    let ui = opened('attack', { weaponId: 'w1' });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    assert.deepEqual([...ui.workflow.targets], ['t2']);
  });
  test('and the resulting payload is accepted by the host', () => {
    const s = world();
    // the attack payload uses an ENTITY id, which is what the flow supplies
    const r = A.adjudicateIntent(s, A.makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'attack',
      options: { kind: 'attack', weaponId: 'w1', targetId: 'orcA' } }), { isDM: true });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
  });
  test('the same journey for a grapple', () => {
    const s = world();
    const route = A.workflowForOption(s, { id: 'grapple' }, { entityId: 'pc' });
    assert.equal(route.flow, 'contest');
    const ui = opened('contest', route.props, s);
    assert.ok(ui.workflow.targeting, 'grapple still starts with no target');
    const r = A.adjudicateIntent(s, A.makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'contest',
      options: { kind: 'contest', contestKind: 'grapple', targetId: 'orcA' } }), { isDM: true });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
  });
  test('and for a spell', () => {
    const s = world();
    const ui = opened('cast', { spell: S('Magic Missile') }, s);
    assert.equal(ui.workflow.targeting.maxTargets, 3);
    const r = A.adjudicateIntent(s, A.makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1,
        mode: 'normal', slotId: 'slot:1', targets: ['t2'] } }), { isDM: true });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
  });
});
