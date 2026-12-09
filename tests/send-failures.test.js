'use strict';
// ============================================================================
// SILENT SEND FAILURES (v9.60)
// ----------------------------------------------------------------------------
// Beta testers reported the SAME six issues after v9.57 "fixed" them. The
// reason my fixes did not help is that they were at the wrong layer:
//
//   `SyncManager.sendPlayerAction` and `sendIntent` both `return false` when
//   the connection is not open, and EVERY caller discarded that. `sendIntent`
//   then marked the intent PENDING anyway - so the workflow said "waiting for
//   the table" about a message that was never sent.
//
// One silent `return false` explains casting, moving, placing and every sheet
// edit all appearing to do nothing.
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
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weaponProfs: { simple: true, martial: true, specific: [] }, weapons: [],
  spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const state = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', name: 'The Hollow', ambientLight: 'bright' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tOrc: { id: 'tOrc', entityId: 'orc', mapId: 'm', x: ft(10), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
  lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
  initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', roll: 15 }] },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
// a sync that REFUSES to send, the way a closed connection does
const deadSync = () => ({ sendPlayerAction: () => false, sendIntent: () => false, connected: false });
const liveSync = () => ({ sendPlayerAction: () => true, sendIntent: () => true, connected: true });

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
function mount(over = {}) {
  const toasts = [];
  const tree = H.renderTree(get('PlayerInterface'), {
    state: state(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
    sync: liveSync(), syncStatus: 'live', onLogout: () => {}, roomCode: 'ABCD',
    toast: (msg, tone) => toasts.push({ msg, tone }), settings: {},
    onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false,
    onCloseSettings: () => {}, ...over });
  return { tree, toasts,
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    byText: (s) => tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => textOf(b).includes(s)),
    typeCount: (name) => tree.root.findAllByType(get(name), { deep: true }).length,
    done: () => tree.unmount() };
}

// ============================================================================
describe('THE ROOT CAUSE: a failed send is reported, not swallowed', () => {
  test('`sendIntent` checks the return value', () => {
    const i = SRC.indexOf('const sendIntent = useCallback');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 900);
    assert.match(block, /const sent = sync\?\.sendIntent\?\.\(intent\)/,
      'the send result is still discarded');
  });
  test('and does NOT mark an unsent intent as pending', () => {
    const i = SRC.indexOf('const sendIntent = useCallback');
    const block = SRC.slice(i, i + 900);
    const submitAt = block.indexOf("INTENT_SUBMIT");
    const guardAt = block.indexOf('if (!sent)');
    assert.ok(guardAt > 0 && guardAt < submitAt,
      'the intent is marked pending before the send is checked - the spinner returns');
  });
  test('`playerActionSender` checks it too', () => {
    const i = SRC.indexOf('const playerActionSender = useCallback');
    const block = SRC.slice(i, i + 700);
    assert.match(block, /const sent = sync\.sendPlayerAction/);
    assert.match(block, /if \(!sent\)/);
  });
  test('both tell the player', () => {
    for (const name of ['const sendIntent = useCallback', 'const playerActionSender = useCallback']) {
      const block = SRC.slice(SRC.indexOf(name), SRC.indexOf(name) + 900);
      assert.match(block, /Not connected to the table/, `${name} fails silently`);
    }
  });
  test('a dead connection produces a VISIBLE error, not a spinner', () => {
    // the initiative panel's End Turn calls `sendIntent` directly, which is the
    // path the beta testers were on when nothing happened
    const m = mount({ sync: deadSync() });
    m.byText('Initiative').props.onClick();
    const end = m.byText('End your turn');
    assert.ok(end, 'the initiative panel offers no End Turn on your own turn');
    end.props.onClick();
    assert.ok(m.toasts.some(t => /not connected/i.test(t.msg)),
      'the player is told nothing when the send fails');
    assert.ok(m.toasts.some(t => t.tone === 'error'));
    m.done();
  });
  test('a live connection produces no such error', () => {
    const m = mount({ sync: liveSync() });
    m.byText('Initiative').props.onClick();
    m.byText('End your turn')?.props.onClick();
    isEmpty(m.toasts.filter(t => /not connected/i.test(t.msg)),
      'a working send reported a failure');
    m.done();
  });
});

// ============================================================================
describe('The GM SEES where a token would go', () => {
  test('a placement summary carries a focus point', () => {
    const s = A.requestSummary(state(), { kind: 'place_token',
      payload: { entityId: 'pc', mapId: 'm', x: ft(10), y: 0 } });
    assert.ok(s.focus, 'nothing for the review card to draw');
  });
  test('and the review card draws a map, not just text', () => {
    assert.equal(typeof get('RequestPlacementMap'), 'function',
      'there is no visual preview component');
    assert.match(SRC, /<RequestPlacementMap state=\{state\} focus=\{s\.focus\}/,
      'the review card still shows only an icon');
  });
  test('the preview marks the requested spot', () => {
    const tree = H.renderTree(get('RequestPlacementMap'), {
      state: state(), focus: { mapId: 'm', x: ft(10), y: 0 }, entityId: 'pc' });
    // v9.73: the crosshair is drawn as a dark casing under a bright line so it
    // reads against artwork of any brightness; the marker group is the anchor
    const cross = tree.root.findAll(
      n => String(n.props?.className || '').includes('req-map-cross'), { deep: true });
    assert.equal(cross.length, 1, 'the spot is not marked');
    tree.unmount();
  });
  test('and shows the creatures already nearby', () => {
    const tree = H.renderTree(get('RequestPlacementMap'), {
      state: state(), focus: { mapId: 'm', x: ft(10), y: 0 }, entityId: 'pc' });
    const circles = tree.root.findAll(n => n.type === 'circle', { deep: true });
    assert.ok(circles.length >= 3, 'no surrounding tokens are drawn');
    tree.unmount();
  });
  test('it states its own scale, so distance is readable', () => {
    const tree = H.renderTree(get('RequestPlacementMap'), {
      state: state(), focus: { mapId: 'm', x: 0, y: 0 } });
    assert.match(textOf(tree), /ft across/);
    tree.unmount();
  });
  test('a request with no position draws nothing rather than an empty box', () => {
    const tree = H.renderTree(get('RequestPlacementMap'), { state: state(), focus: null });
    assert.equal(tree.toJSON(), null);
    tree.unmount();
  });
  test('the preview is styled', () => {
    assert.match(CSS, /\.req-map \{/);
  });
});

// ============================================================================
// v26.124: the opposite of v9.60. Opening a tab no longer flips the mode
// (finding: "the mode flips by itself"). The refusal v9.60 worked around
// cannot happen since v26.119: a control the host would refuse in Play is
// read-only, and the Play/Edit switch is the one way into edit mode (11np).
describe('Opening a tab leaves the mode alone', () => {
  test('nothing links a tab to the mode', () => {
    assert.equal(SRC.indexOf('const BUILD_TABS ='), -1, 'a tab still implies edit mode');
    const i = SRC.indexOf('function EditMySheetModal(');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.equal(/BUILD_TABS\.includes\(t\)\) setSheetMode/.test(block), false);
    assert.match(block, /const onTabChange = null;/);
  });
  test('in Play, the Spells tab offers no write the host would refuse', () => {
    // the v9.60 complaint, answered by v26.119's rule rather than a mode flip
    assert.equal(A.fieldIsEditable('spellbook', { owns: true, sheetMode: 'play' }),
      A.filterPlayerPatch({ spellbook: [] }, { isDM: false, owns: true, sheetMode: 'play' }).allowed.spellbook !== undefined);
  });
  test('the sheet reports its tab changes', () => {
    assert.match(SRC, /onTabChange\?\.\(id\)/, 'the modal never learns the tab changed');
  });
  test('and a spell edit is ALLOWED in edit mode', () => {
    const r = A.filterPlayerPatch({ spellbook: [{ name: 'Fireball' }] },
      { isDM: false, owns: true, sheetMode: 'edit' });
    assert.deepEqual(Object.keys(r.allowed), ['spellbook']);
  });
  test('the spell panel refuses LOCALLY rather than relying on chat', () => {
    const i = SRC.indexOf('const canWriteSpells = fieldIsEditable');
    assert.ok(i > 0, 'the panel still sends a doomed patch');
    const block = SRC.slice(i, i + 400);
    assert.match(block, /toast\?\./, 'the refusal is invisible to the player');
  });
  test('the same permission function decides both', () => {
    // the panel and the host must agree, or a control lies about what it does
    for (const mode of ['play', 'edit']) {
      const ui = A.fieldIsEditable('spellbook', { owns: true, sheetMode: mode });
      const host = A.filterPlayerPatch({ spellbook: [] },
        { isDM: false, owns: true, sheetMode: mode }).allowed.spellbook !== undefined;
      assert.equal(ui, host, `they disagree in ${mode} mode`);
    }
  });
});

// ============================================================================
describe('The other four beta reports, re-verified END TO END', () => {
  test('the Initiative button really mounts the panel', () => {
    const m = mount();
    const btn = m.byText('Initiative');
    assert.ok(btn, 'there is no Initiative button');
    btn.props.onClick();
    assert.equal(m.typeCount('PlayerInitiative'), 1,
      'clicking Initiative still shows nothing');
    m.done();
  });
  test('Magic Missile allows several darts at one creature', () => {
    assert.equal(A.spellTargeting(A.STANDARD_SPELLS.find(s => s.name === 'Magic Missile'), 1).allowRepeat,
      true);
  });
  test('and three darts cost ONE slot and ONE action', () => {
    const s = state();
    s.entities.pc = E({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
      items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
      spellbook: [{ ...A.STANDARD_SPELLS.find(x => x.name === 'Magic Missile'), prepared: true }] });
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'spell', options: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1,
        mode: 'normal', slotId: 'slot:1', targets: ['tOrc', 'tOrc', 'tOrc'] } }), { isDM: true });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1);
    assert.equal(out.entities.pc.economy.action, true, 'the cast spent no action');
  });
  test('a phone player can reposition an on-map token', () => {
    const row = A.partyRosterModel(state(), { peerId: 'p1' }).find(r => r.entityId === 'pc');
    assert.equal(row.canReposition, true);
    assert.match(SRC, /aria-label=\{`Move \$\{r\.name\} to a new spot`\}/);
  });
  test('and the control is a tappable size', () => {
    assert.match(CSS, /@media \(max-width: 768px\) \{ \.roster-actions \.btn\.xs \{ min-height: 40px/);
  });
  test('an expired intent releases the workflow', () => {
    const R = A.playerUiReducer;
    let ui = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: A.INTENT_STATE.EXPIRED, explanation: 'The table did not answer.' } });
    assert.equal(ui.pendingIntentId, null);
  });
});
