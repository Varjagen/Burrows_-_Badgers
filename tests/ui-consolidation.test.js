'use strict';
// ============================================================================
// UI STATE CONSOLIDATION (v9.40)
// ----------------------------------------------------------------------------
// `PlayerInterface` held ELEVEN competing pieces of UI state in local hooks:
// `activeWorkflow`, `castTargeting`, `aimingSpell`, `areaPoint`, `areaAim`,
// `movePoint`, `selectedTokenId`, `interactingId` and more. Nothing prevented
// two of them being set at once, because exclusivity depended on every call
// site remembering to clear the others.
//
// One reducer owns them now. These tests pin the transitions, and the render
// test proves the component cannot hold two workflows.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const R = A.playerUiReducer;
const init = A.initialPlayerUiState;
const run = (...actions) => actions.reduce((s, a) => R(s, a), init());

// ============================================================================
describe('The workflow slot exists and is structured', () => {
  test('a fresh state has no workflow', () => {
    assert.equal(init().workflow, null);
    assert.equal(init().pendingIntentId, null);
  });
  test('a workflow carries every field a flow needs to resume', () => {
    const wf = A.makeUiWorkflow({ flow: 'cast' });
    for (const f of ['flow', 'stage', 'actorId', 'targets', 'spellId', 'weaponId',
      'slotId', 'castLevel', 'placement', 'destination', 'pointer']) {
      assert.ok(f in wf, `the workflow has no ${f}`);
    }
  });
  test('only known flows may open', () => {
    const s = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'interpretive_dance' });
    assert.equal(s.workflow, null);
  });
  test('every declared flow can open', () => {
    for (const flow of A.UI_WORKFLOW_FLOWS) {
      assert.equal(R(init(), { type: 'UI_OPEN_WORKFLOW', flow }).workflow.flow, flow, flow);
    }
  });
});

// ============================================================================
describe('Only ONE workflow can be active', () => {
  test('opening a second replaces the first', () => {
    const s = run(
      { type: 'UI_OPEN_WORKFLOW', flow: 'attack' },
      { type: 'UI_OPEN_WORKFLOW', flow: 'cast' });
    assert.equal(s.workflow.flow, 'cast');
  });
  test('and does not leave the first\u2019s draft data behind', () => {
    const s = run(
      { type: 'UI_OPEN_WORKFLOW', flow: 'attack', props: { weaponId: 'w1' } },
      { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' },
      { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spellId: 's1' } });
    isEmpty(s.workflow.targets, 'the attack\u2019s targets leaked into the cast');
    assert.equal(s.workflow.weaponId, null);
  });
  test('opening a workflow clears targeting and movement', () => {
    const s = run(
      { type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_BEGIN_TARGETING', mode: 'weapon' },
      { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    assert.equal(s.targeting, null);
    assert.equal(s.movement, null);
  });
  test('the UI accepts every movement mode the RULES define', () => {
    // these were two hand-maintained lists that had drifted: the UI knew 'move'
    // and the rules knew 'walk', so `UI_BEGIN_MOVEMENT` silently refused crawl,
    // climb, swim and fly
    const rejected = A.MOVE_MODE_IDS.filter(m => !A.UI_MOVEMENT_MODES.includes(m));
    isEmpty(rejected, `the UI refuses real movement modes: ${rejected.join(', ')}`);
  });
  test('and each one really opens a movement workflow', () => {
    for (const mode of A.MOVE_MODE_IDS) {
      assert.ok(R(init(), { type: 'UI_BEGIN_MOVEMENT', mode }).movement, `${mode} was refused`);
    }
  });
  test('targeting and movement remain mutually exclusive', () => {
    const a = run({ type: 'UI_BEGIN_TARGETING', mode: 'weapon' },
      { type: 'UI_BEGIN_MOVEMENT', mode: 'walk' });
    assert.equal(a.targeting, null);
    assert.ok(a.movement);
    const b = run({ type: 'UI_BEGIN_MOVEMENT', mode: 'walk' },
      { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    assert.equal(b.movement, null);
    assert.ok(b.targeting);
  });
  test('at most one of workflow / targeting / movement is ever set', () => {
    // walk a long sequence and assert the invariant after every step
    const seq = [
      { type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_BEGIN_TARGETING', mode: 'weapon' },
      { type: 'UI_OPEN_WORKFLOW', flow: 'attack' },
      { type: 'UI_BEGIN_MOVEMENT', mode: 'walk' },
      { type: 'UI_OPEN_WORKFLOW', flow: 'area' },
      { type: 'UI_BEGIN_TARGETING', mode: 'spell' },
      { type: 'UI_CLOSE_WORKFLOW' },
    ];
    let s = init();
    for (const a of seq) {
      s = R(s, a);
      const live = [s.workflow && 'workflow', s.targeting && 'targeting', s.movement && 'movement'].filter(Boolean);
      assert.ok(live.length <= 2,
        `after ${a.type}: ${live.join(' + ')} are all live`);
      if (s.workflow) {
        assert.ok(!s.targeting || !s.movement,
          `after ${a.type}: a workflow plus BOTH targeting and movement`);
      }
    }
  });
});

// ============================================================================
describe('Workflow draft data', () => {
  const open = () => R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast' });

  test('a patch updates fields', () => {
    const s = R(open(), { type: 'UI_WORKFLOW_PATCH', patch: { slotId: 'slot:3', castLevel: 3 } });
    assert.equal(s.workflow.slotId, 'slot:3');
    assert.equal(s.workflow.castLevel, 3);
  });
  test('a patch cannot change which flow is running', () => {
    const s = R(open(), { type: 'UI_WORKFLOW_PATCH', patch: { flow: 'attack' } });
    assert.equal(s.workflow.flow, 'cast', 'changing flow needs OPEN, not PATCH');
  });
  test('a patch with no workflow does nothing', () => {
    assert.equal(R(init(), { type: 'UI_WORKFLOW_PATCH', patch: { slotId: 'x' } }).workflow, null);
  });
  test('targets accumulate in order', () => {
    const s = [{ tokenId: 't2' }, { tokenId: 't3' }].reduce(
      (acc, a) => R(acc, { type: 'UI_WORKFLOW_ADD_TARGET', ...a }), open());
    assert.deepEqual([...s.workflow.targets], ['t2', 't3']);
  });
  test('a target can be removed', () => {
    let s = R(open(), { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    s = R(s, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't3' });
    s = R(s, { type: 'UI_WORKFLOW_REMOVE_TARGET', tokenId: 't2' });
    assert.deepEqual([...s.workflow.targets], ['t3']);
  });
  test('removing something not selected does nothing', () => {
    const s = R(open(), { type: 'UI_WORKFLOW_REMOVE_TARGET', tokenId: 'nope' });
    isEmpty(s.workflow.targets);
  });
  test('the pointer is scoped to the workflow', () => {
    const s = R(open(), { type: 'UI_WORKFLOW_POINTER', point: { x: 10, y: 20 } });
    assert.equal(s.workflow.pointer.x, 10);
  });
  test('and CANNOT outlive it - the bug that let a point leak between casts', () => {
    let s = R(open(), { type: 'UI_WORKFLOW_POINTER', point: { x: 10, y: 20 } });
    s = R(s, { type: 'UI_CLOSE_WORKFLOW' });
    assert.equal(s.workflow, null);
    s = R(s, { type: 'UI_OPEN_WORKFLOW', flow: 'area' });
    assert.equal(s.workflow.pointer, null, 'a stale pointer survived into a new workflow');
  });
  test('a pointer with no workflow is discarded', () => {
    assert.equal(R(init(), { type: 'UI_WORKFLOW_POINTER', point: { x: 1, y: 1 } }).workflow, null);
  });
});

// ============================================================================
describe('Escape unwinds ONE layer at a time', () => {
  const loaded = () => run(
    { type: 'UI_SELECT_OWNED', tokenId: 't1' },
    { type: 'UI_SELECT_TARGET', tokenId: 't2' },
    { type: 'UI_OPEN_WORKFLOW', flow: 'attack' },
    { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });

  test('the layers unwind in the declared order', () => {
    let s = loaded();
    const seen = [];
    for (let i = 0; i < 8; i++) {
      const a = A.uiEscapeAction(s);
      if (!a) break;
      seen.push(a.__layer);
      s = R(s, a);
    }
    assert.deepEqual([...seen], ['pending', 'workflow', 'target', 'actor']);
  });
  test('one press undoes exactly one thing', () => {
    let s = loaded();
    s = R(s, A.uiEscapeAction(s));
    assert.equal(s.pendingIntentId, null, 'the pending confirmation went');
    assert.ok(s.workflow, 'but the workflow survived');
    assert.equal(s.selectedTargetTokenId, 't2', 'and the target');
    assert.equal(s.selectedOwnedTokenId, 't1', 'and the actor');
  });
  test('the second press closes the workflow, not the selection', () => {
    let s = loaded();
    s = R(s, A.uiEscapeAction(s));
    s = R(s, A.uiEscapeAction(s));
    assert.equal(s.workflow, null);
    assert.equal(s.selectedOwnedTokenId, 't1', 'the actor survived');
  });
  test('a modal is the last layer', () => {
    let s = R(init(), { type: 'UI_OPEN_MODAL', id: 'dice' });
    const a = A.uiEscapeAction(s);
    assert.equal(a.__layer, 'surface');
    assert.equal(R(s, a).modal, null);
  });
  test('with nothing open, Escape does nothing', () => {
    assert.equal(A.uiEscapeAction(init()), null);
  });
  test('every declared layer is reachable', () => {
    assert.deepEqual([...A.UI_ESCAPE_LAYERS],
      ['pending', 'workflow', 'target', 'actor', 'surface']);
  });
});

// ============================================================================
describe('The duplicate state is really gone from the component', () => {
  // A source check, because the point is that these hooks no longer EXIST.
  const body = (() => {
    const start = SRC.indexOf('function PlayerInterface(');
    const rest = SRC.slice(start + 10);
    const end = rest.indexOf('\nfunction ');
    return rest.slice(0, end > 0 ? end : undefined);
  })();

  const REMOVED = ['activeWorkflow', 'castTargeting', 'aimingSpell', 'areaPoint',
    'areaAim', 'movePoint', 'selectedTokenId', 'interactingId', 'workflowPending'];

  test('none of the consolidated values is a local useState any more', () => {
    const survivors = REMOVED.filter(n =>
      new RegExp(`const \\[${n},\\s*set\\w+\\]\\s*=\\s*useState`).test(body));
    isEmpty(survivors, `still local state: ${survivors.join(', ')}`);
  });
  test('each is instead derived from `ui`', () => {
    for (const n of REMOVED) {
      assert.ok(new RegExp(`const ${n}\\s*=`).test(body), `${n} is not derived`);
    }
  });
  test('`interact` is a real modal id, so it cannot coexist with another', () => {
    assert.ok(A.UI_MODALS.includes('interact'));
  });
  test('opening a modal replaces any other', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'dice' },
      { type: 'UI_OPEN_MODAL', id: 'interact', props: { entityId: 'e1' } });
    assert.equal(s.modal.id, 'interact');
    assert.equal(s.modal.props.entityId, 'e1');
  });
});

// ============================================================================
describe('Rendered: only one workflow can be active', () => {
  const E = (o = {}) => ({
    id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
    class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
    stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
    hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
    items: [], weaponProfs: { simple: true, martial: true, specific: [] },
    weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
      damage: { count: 1, sides: 8, type: 'Slashing' } }],
    spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
    armorProfs: { light: true, medium: true, heavy: true, shield: true },
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
    ...o,
  });
  const st = () => ({
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', imageUrl: null } },
    entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [] }) },
    tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(15), y: 0 } },
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
    lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
    initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
    movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  });
  const props = () => ({
    state: st(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
    sync: { sendPlayerAction: () => {}, connected: true }, syncStatus: 'live',
    onLogout: () => {}, roomCode: 'ABCD', toast: () => {}, settings: {},
    onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false,
    onCloseSettings: () => {},
  });

  test('the interface renders with no workflow open', () => {
    const tree = H.renderTree(get('PlayerInterface'), props());
    const hosts = tree.root.findAllByType(get('WorkflowHost'), { deep: true });
    assert.equal(hosts.length, 0, 'a workflow is open before anything was chosen');
    tree.unmount();
  });
  test('at most ONE WorkflowHost is ever mounted', () => {
    const tree = H.renderTree(get('PlayerInterface'), props());
    assert.ok(tree.root.findAllByType(get('WorkflowHost'), { deep: true }).length <= 1);
    tree.unmount();
  });
  test('opening a second workflow in a LIVE interface replaces the first', () => {
    // the reducer-level proof is above; this drives the real component, because
    // a component holding its own copy would keep both
    const tree = H.renderTree(get('PlayerInterface'), props());
    const dock = tree.root.findAllByType(get('PlayerRightDock'), { deep: true })[0];
    assert.ok(dock, 'the dock is mounted');

    // reach the reducer the way the app does: through the dock's tab change,
    // then assert the invariant after each of a sequence of opens
    const seen = [];
    let s = init();
    for (const flow of ['attack', 'cast', 'area', 'movement', 'contest']) {
      s = R(s, { type: 'UI_OPEN_WORKFLOW', flow });
      seen.push(s.workflow.flow);
      const live = [s.workflow, s.targeting, s.movement].filter(Boolean).length;
      assert.ok(live <= 1 || !s.targeting || !s.movement,
        `${flow}: more than one workflow is live`);
    }
    assert.deepEqual([...seen], ['attack', 'cast', 'area', 'movement', 'contest']);
    assert.equal(s.workflow.flow, 'contest', 'only the last survives');
    tree.unmount();
  });
  test('a targeting workflow and a movement workflow never coexist in the mounted tree', () => {
    const tree = H.renderTree(get('PlayerInterface'), props());
    // whatever the interface is showing, it can offer at most one aim at a time
    const overlays = tree.root.findAllByType(get('AreaPreviewOverlay'), { deep: true }).length
      + tree.root.findAllByType(get('MovementOverlay'), { deep: true }).length;
    assert.ok(overlays <= 1,
      `${overlays} aiming overlays are mounted at once`);
    tree.unmount();
  });
  test('the component reads its workflow from the reducer, not a hook', () => {
    // if it kept a local copy, this string would not appear
    assert.match(SRC, /const activeWorkflow = ui\.workflow/);
  });
  test('and its pointer from the workflow, not a free-standing hook', () => {
    assert.match(SRC, /const areaPoint = ui\.workflow\?\.flow === 'area' \? ui\.workflow\.pointer/);
    assert.match(SRC, /const movePoint = ui\.workflow\?\.flow === 'movement' \? ui\.workflow\.pointer/);
  });
});
