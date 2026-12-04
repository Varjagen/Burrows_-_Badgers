'use strict';
// ============================================================================
// EXPLICIT TOKEN PLACEMENT (v9.53)
// ----------------------------------------------------------------------------
// The Party panel offered ONE way to put a character on the map: HTML5
// drag-and-drop, which does not exist on touch. A phone player could not place
// their own character at all - and the card's tooltip said "Drag onto the map",
// as though that were the only route there was.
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
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const R = A.playerUiReducer, init = A.initialPlayerUiState;
const { canPlaceToken, placementPreview, creatureSizeFt, PLACEMENT_REFUSALS } = A;

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], spellSlotsUsed: {}, size: 'Medium',
  economy: {}, ...o,
});
// the player's character is OFF the map; an orc is on it
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(200), h: ft(200) } },
  entities: {
    pc: E(),
    fam: E({ id: 'fam', name: 'Sparrow', type: 'Familiar', size: 'Tiny' }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }),
    other: E({ id: 'other', name: 'Someone Else', type: 'PC' }),
  },
  tokens: { tOrc: { id: 'tOrc', entityId: 'orc', mapId: 'm', x: ft(50), y: ft(50) } },
  claims: { p1: { pc: 'pc', familiars: ['fam'], controlledPcs: [] },
    p2: { pc: 'other', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  ...over,
});
const gate = (entityId = 'pc', s = world(), peerId = 'p1') =>
  canPlaceToken(s, { entityId, peerId });
const preview = (x, y, s = world(), entityId = 'pc') =>
  placementPreview(s, { entityId, peerId: 'p1', x, y });
const place = (options, s = world()) => A.adjudicateIntent(s,
  A.makePlayerIntent({ actorId: options.entityId || 'pc', userId: 'p1', action: 'place', options }),
  { isDM: false });

// ============================================================================
describe('The explicit route exists', () => {
  test('the Party card has a Place BUTTON, not only a drag handle', () => {
    assert.match(SRC, /className="party-place-btn"/,
      'the only way to place a character is still to drag it');
    // and the GUARD that renders it - replacing the condition with `false`
    // leaves the markup in place and would otherwise pass
    assert.match(SRC, /\{isYou && !onMap && onPlace && \(/,
      'the button exists in the source but can never render');
  });
  test('it is labelled for a screen reader', () => {
    assert.match(SRC, /aria-label=\{`Place \$\{e\.name\} on the map`\}/);
  });
  test('drag survives as an optional shortcut', () => {
    assert.match(SRC, /draggable=\{isYou\}/, 'desktop drag was removed rather than kept');
  });
  test('the wording no longer implies dragging is the only route', () => {
    const i = SRC.indexOf("title={isYou ? (onMap ?");
    const line = SRC.slice(i, SRC.indexOf('\n', i));
    assert.match(line, /Place|or use the map/,
      'the tooltip still says dragging is how you do it');
  });
  test('the touch target is large enough on a phone', () => {
    // search ALL mobile blocks, not just the last one - a later block would
    // otherwise hide the rule this test is about
    assert.match(CSS, /@media \(max-width: 768px\) \{ \.party-place-btn \{ min-height: 44px/,
      'the button is too small to tap reliably');
  });
  test('the map takes POINTER events, which cover touch', () => {
    assert.match(SRC, /if \(onPlaceToken\) \{[\s\S]{0,200}screenToWorld/);
    const i = SRC.indexOf('const onWrapPointerDown');
    assert.ok(i > 0, 'the map has no pointer handler at all');
  });
});

// ============================================================================
describe('Placement is validated before a pointer is involved', () => {
  test('your own character may be placed', () => {
    assert.equal(gate('pc').ok, true);
  });
  test('and your familiar', () => {
    assert.equal(gate('fam').ok, true);
  });
  test('someone else\u2019s character may NOT', () => {
    const r = gate('other');
    assert.equal(r.ok, false);
    assert.equal(r.reason, PLACEMENT_REFUSALS.notOwned);
  });
  test('nor a monster', () => {
    assert.equal(gate('orc').ok, false);
  });
  test('a creature already on this map is refused', () => {
    const s = world();
    s.tokens.t1 = { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 };
    const r = gate('pc', s);
    assert.equal(r.ok, false);
    assert.equal(r.alreadyOn, true);
  });
  test('but the same creature on ANOTHER map is not', () => {
    const s = world();
    s.tokens.t1 = { id: 't1', entityId: 'pc', mapId: 'elsewhere', x: 0, y: 0 };
    assert.equal(gate('pc', s).ok, true);
  });
  test('with no map, placement is refused', () => {
    const s = world();
    s.currentMapId = null;
    assert.equal(gate('pc', s).reason, PLACEMENT_REFUSALS.noMap);
  });
  test('a table may forbid player placement', () => {
    const s = world({ playerTokenPlacement: false });
    const r = gate('pc', s);
    assert.equal(r.ok, false);
    assert.equal(r.reason, PLACEMENT_REFUSALS.notAllowed);
  });
  test('and the DM is never subject to that', () => {
    const s = world({ playerTokenPlacement: false });
    assert.equal(canPlaceToken(s, { entityId: 'pc', peerId: 'dm', isDM: true }).ok, true);
  });
  test('an unknown creature is refused', () => {
    assert.equal(gate('ghost').reason, PLACEMENT_REFUSALS.noEntity);
  });
});

// ============================================================================
describe('The footprint preview validates the point', () => {
  test('open ground is legal', () => {
    const p = preview(ft(100), ft(100));
    assert.equal(p.ok, true);
    assert.equal(p.canConfirm, true);
  });
  test('the footprint matches the creature\u2019s size', () => {
    assert.equal(creatureSizeFt(E()), 5, 'a Medium creature');
    assert.equal(creatureSizeFt(E({ size: 'Large' })), 10);
    assert.equal(creatureSizeFt(E({ size: 'Tiny' })), 2.5);
    assert.equal(preview(ft(100), ft(100)).footprintPx, 5 * PX);
  });
  test('a larger creature has a larger footprint', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, size: 'Huge' };
    assert.equal(preview(ft(100), ft(100), s).footprintPx, 15 * PX);
  });
  test('another creature\u2019s square is refused, and names them', () => {
    const p = preview(ft(50), ft(50));
    assert.equal(p.ok, false);
    assert.equal(p.reason, PLACEMENT_REFUSALS.occupied);
    assert.equal(p.detail, 'Orc');
  });
  test('a blocked zone is refused', () => {
    const s = world();
    s.blockZones = { b: { id: 'b', mapId: 'm', x: ft(90), y: ft(90), w: ft(20), h: ft(20) } };
    assert.equal(preview(ft(100), ft(100), s).reason, PLACEMENT_REFUSALS.blocked);
  });
  test('outside the map is refused', () => {
    assert.equal(preview(ft(-50), ft(100)).reason, PLACEMENT_REFUSALS.offGrid);
    assert.equal(preview(ft(300), ft(100)).reason, PLACEMENT_REFUSALS.offGrid);
  });
  test('a Huge creature is refused nearer the edge than a Medium one', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, size: 'Huge' };
    assert.equal(preview(ft(3), ft(100), s).ok, false, 'a huge footprint fitted in a 3 ft margin');
    assert.equal(preview(ft(3), ft(100)).ok, true, 'a medium one should fit');
  });
  test('an ineligible creature never reaches the point check', () => {
    const p = placementPreview(world(), { entityId: 'other', peerId: 'p1', x: ft(100), y: ft(100) });
    assert.equal(p.ok, false);
    assert.equal(p.reason, PLACEMENT_REFUSALS.notOwned);
  });
});

// ============================================================================
describe('The flow requires explicit confirmation', () => {
  const mount = (p) => {
    const tree = H.renderTree(get('PlacementFlow'), p);
    const btns = () => tree.root.findAll(n => n.type === 'button', { deep: true });
    // walk the rendered tree: JSON.stringify hits a circular structure on a
    // test-renderer instance
    const textOf = (n) => {
      const out = [];
      const walk = (x) => {
        if (x == null) return;
        if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
        if (Array.isArray(x)) { x.forEach(walk); return; }
        if (x.children) walk(x.children);
      };
      walk(n.toJSON ? n.toJSON() : n);
      return out.join(' ');
    };
    return { tree, btns, text: () => textOf(tree),
      byText: (s) => btns().find(b => textOf(b).includes(s)), done: () => tree.unmount() };
  };
  const base = (over = {}) => ({ state: world(), entityId: 'pc', peerId: 'p1',
    onConfirm: () => {}, onCancel: () => {}, ...over });

  test('with no point chosen, it cannot be confirmed', () => {
    const m = mount(base());
    assert.equal(m.byText('Place here').props.disabled, true);
    m.done();
  });
  test('and says what to do', () => {
    assert.match(mount(base()).text(), /Tap or click the map/);
  });
  test('a legal point enables confirmation', () => {
    const m = mount(base({ point: { x: ft(100), y: ft(100) } }));
    assert.equal(m.byText('Place here').props.disabled, false);
    m.done();
  });
  test('an illegal one does not, and says why', () => {
    const m = mount(base({ point: { x: ft(50), y: ft(50) } }));
    assert.equal(m.byText('Place here').props.disabled, true);
    assert.match(m.text(), /standing there/);
    m.done();
  });
  test('a pointer move alone never commits', () => {
    const sent = [];
    const m = mount(base({ point: { x: ft(100), y: ft(100) }, onConfirm: (x) => sent.push(x) }));
    isEmpty(sent, 'moving the pointer submitted a placement');
    m.done();
  });
  test('confirming reports the creature and the point', () => {
    const sent = [];
    const m = mount(base({ point: { x: ft(100), y: ft(100) }, onConfirm: (x) => sent.push(x) }));
    m.byText('Place here').props.onClick();
    assert.equal(sent[0].entityId, 'pc');
    assert.equal(sent[0].point.x, ft(100));
    m.done();
  });
  test('a forbidden creature shows the refusal instead', () => {
    const m = mount(base({ entityId: 'other' }));
    assert.match(m.text(), /only place your own/);
    m.done();
  });
  test('there is always a way out', () => {
    assert.ok(mount(base()).byText('Cancel'));
  });
});

// ============================================================================
describe('It goes through the intent lifecycle', () => {
  test('placement is a declared payload shape', () => {
    assert.ok(A.WORKFLOW_PAYLOAD_SHAPES.placement);
    assert.equal(A.WORKFLOW_PAYLOAD_SHAPES.placement.action, 'place');
  });
  test('a payload missing its point is refused before sending', () => {
    const r = A.validateWorkflowPayload({ kind: 'placement', entityId: 'pc' });
    assert.equal(r.ok, false);
    assert.ok(r.missing.includes('point'));
  });
  test('a legal placement is ACCEPTED by the host', () => {
    const r = place({ kind: 'placement', entityId: 'pc', point: { x: ft(100), y: ft(100) } });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'TOKEN_PLACE');
  });
  test('and really puts a token on the map', () => {
    const s = world();
    const r = place({ kind: 'placement', entityId: 'pc', point: { x: ft(100), y: ft(100) } }, s);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    const tok = Object.values(out.tokens).find(t => t.entityId === 'pc');
    assert.ok(tok, 'nothing was placed');
    assert.equal(tok.mapId, 'm');
  });
  test('the host re-validates ownership', () => {
    const r = place({ kind: 'placement', entityId: 'other', point: { x: ft(100), y: ft(100) } });
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED);
    isEmpty(r.apply);
  });
  test('and the point', () => {
    const r = place({ kind: 'placement', entityId: 'pc', point: { x: ft(50), y: ft(50) } });
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED);
    assert.match(r.result.explanation, /standing there/);
  });
  test('a table that forbids placement is honoured by the HOST', () => {
    const s = world({ playerTokenPlacement: false });
    const r = place({ kind: 'placement', entityId: 'pc', point: { x: ft(100), y: ft(100) } }, s);
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED,
      'a client that ignored the setting could place anyway');
  });
  test('moving an EXISTING token still works through the same action', () => {
    const s = world();
    s.tokens.t1 = { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 };
    s.movement = { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 };
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'place', options: { tokenId: 't1', x: ft(10), y: 0 } }), { isDM: true });
    assert.notEqual(r.result.status, A.INTENT_STATE.REJECTED, r.result.explanation);
  });
});

// ============================================================================
describe('Pending, accepted, corrected and rejected states', () => {
  const opened = () => R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'placement',
    actorId: 'pc', props: { entityId: 'pc' } });

  test('placement is a real workflow flow', () => {
    assert.ok(A.UI_WORKFLOW_FLOWS.includes('placement'));
    assert.equal(opened().workflow.flow, 'placement');
  });
  test('the point is stored as the pointer moves', () => {
    const ui = R(opened(), { type: 'UI_WORKFLOW_POINTER', point: { x: ft(100), y: ft(100) } });
    assert.equal(ui.workflow.pointer.x, ft(100));
  });
  test('PENDING keeps the workflow open', () => {
    const ui = R(opened(), { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    assert.ok(ui.workflow);
    assert.equal(ui.pendingIntentId, 'i1');
  });
  test('ACCEPTED closes it', () => {
    let ui = R(opened(), { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: A.INTENT_STATE.ACCEPTED, explanation: 'Wren takes the field.' } });
    assert.equal(ui.workflow, null);
    assert.match(ui.lastOutcome.explanation, /takes the field/);
  });
  test('REJECTED keeps it open, with the point intact', () => {
    let ui = R(opened(), { type: 'UI_WORKFLOW_POINTER', point: { x: ft(50), y: ft(50) } });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: A.INTENT_STATE.REJECTED, explanation: 'another creature is standing there' } });
    assert.ok(ui.workflow, 'a refusal closed the placement');
    assert.equal(ui.workflow.pointer.x, ft(50), 'the chosen point was discarded');
    assert.match(ui.workflow.result.explanation, /standing there/);
  });
  test('CORRECTED shows both points', () => {
    let ui = R(opened(), { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: A.INTENT_STATE.CORRECTED, explanation: 'Moved to the nearest free square.',
      correction: { requested: { x: ft(50), y: ft(50) }, actual: { x: ft(55), y: ft(50) } } } });
    assert.ok(ui.workflow);
    assert.equal(ui.workflow.result.requested.x, ft(50));
    assert.equal(ui.workflow.result.actual.x, ft(55));
  });
});
