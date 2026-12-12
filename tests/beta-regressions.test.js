'use strict';
// ============================================================================
// BETA REGRESSIONS (v9.57)
// ----------------------------------------------------------------------------
// Six bugs found by beta testers. Each is pinned here so it cannot come back.
//
// The two worst were mine, and both were the same KIND of mistake: a fix
// applied to one copy of a duplicated code path, and a class name invented
// rather than looked up.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  filterPlayerPatch, requestSummary, spellTargeting, adjudicateIntent,
  makePlayerIntent, reducer, INTENT_STATE, PX_PER_FOOT, partyRosterModel,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => ({ ...A.STANDARD_SPELLS.find(x => x.name === n), prepared: true });

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'foc', name: 'Component Pouch', equipped: true, isFocus: true }],
  weaponProfs: { simple: true, martial: false, specific: [] }, weapons: [],
  spellbook: [S('Magic Missile')], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', name: 'The Hollow', ambientLight: 'bright' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', spellbook: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tOrc: { id: 'tOrc', entityId: 'orc', mapId: 'm', x: ft(10), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});

// ============================================================================
describe('BUG 1: the GM could not see WHERE a placement was requested', () => {
  const req = (over = {}) => requestSummary(world(), { kind: 'place_token',
    payload: { entityId: 'pc', mapId: 'm', x: ft(10), y: 0, ...over } });

  test('the summary names the spot', () => {
    assert.match(req().detail, /10, 0 ft/, 'the GM must approve a position they cannot see');
  });
  test('and the map', () => {
    assert.match(req().detail, /The Hollow/);
  });
  test('and who would be standing nearby', () => {
    assert.match(String(req().because), /Orc/,
      'the GM cannot tell whether the spot is sensible');
  });
  test('it carries a focus point the review panel can draw', () => {
    assert.equal(req().focus.x, ft(10));
  });
  test('a payload with no coordinates degrades rather than printing NaN', () => {
    const r = requestSummary(world(), { kind: 'place_token', payload: { entityId: 'pc' } });
    assert.equal(/NaN/.test(r.detail), false);
    assert.equal(r.focus, null);
  });
});

// ============================================================================
describe('BUG 2: a player could not add spells, items or training', () => {
  test('build fields are refused in PLAY mode', () => {
    const r = filterPlayerPatch({ spellbook: [{ name: 'X' }] }, { owns: true, sheetMode: 'play' });
    assert.equal(r.anyRefused, true, 'the refusal itself is correct');
  });
  test('and ALLOWED in edit mode', () => {
    const r = filterPlayerPatch(
      { spellbook: [{ name: 'X' }], items: [{ name: 'Y' }] },
      { owns: true, sheetMode: 'edit' });
    isEmpty(r.refused, `still refused: ${r.refused.map(x => x.field).join(', ')}`);
  });
  test('v26.136: training is a locked group by default, so it travels as a request', () => {
    const r = filterPlayerPatch({ skillProfs: { Arcana: true } }, { owns: true, sheetMode: 'edit' });
    assert.equal(r.refused[0].field, 'skillProfs');
    assert.match(r.refused[0].reason, /the GM has locked/);
  });
  test('the client SENDS `sheetMode` - it never used to', () => {
    // the host defaults it to 'play', so a patch without it refused every
    // build field and the Add button did nothing at all
    // v9.58: the sheet stages edits and submits them together, so the check is
    // that EVERY field_set the player sends carries a mode
    const sends = [...SRC.matchAll(/op: 'field_set', patch[^}]{0,120}/g)].map(m => m[0]);
    assert.ok(sends.length > 0, 'the field_set payload changed shape');
    for (const s of sends) {
      assert.match(s, /sheetMode/, `a patch travels without a sheet mode: ${s.slice(0, 60)}`);
    }
  });
  test('a refusal names the way forward', () => {
    const r = filterPlayerPatch({ subclass: 'Evocation' }, { owns: true, sheetMode: 'edit' });
    assert.equal(r.refused[0].action, 'submit_request');
  });
  test('and that request kind is actually accepted by the host', () => {
    // it named `submit_request` and the allowlist then dropped it, so the
    // player was directed at a route that did not exist
    // anchor on the ALLOWLIST itself - `const ACTION_KINDS` appears three times
    // in this file, and searching forward finds the wrong one
    // v26.61: the allowlist is a named list now, read here directly
    assert.ok((A.PLAYER_REQUEST_KINDS || []).includes('build_change'), 'the approval route is still not accepted');
  });
  test('the GM sees what the build change would do', () => {
    const r = requestSummary(world(), { kind: 'build_change',
      payload: { entityId: 'pc', field: 'subclass', value: 'Evocation' } });
    assert.match(r.detail, /subclass/);
    assert.match(r.detail, /Evocation/);
  });
});

// ============================================================================
describe('BUG 3: no touch route to reposition a token', () => {
  test('an on-map creature can be repositioned from the panel', () => {
    const r = partyRosterModel(world(), { peerId: 'p1' }).find(x => x.entityId === 'pc');
    assert.equal(r.onMap, true);
    assert.equal(r.canReposition, true, 'a phone player is stuck where they first stood');
  });
  test('an off-map one is PLACED instead', () => {
    const s = world();
    delete s.tokens.t1;
    const r = partyRosterModel(s, { peerId: 'p1' }).find(x => x.entityId === 'pc');
    assert.equal(r.canPlace, true);
    assert.equal(r.canReposition, false);
  });
  test('the control exists and is labelled', () => {
    assert.match(SRC, /aria-label=\{`Move \$\{r\.name\} to a new spot`\}/);
  });
  test('and it opens the MOVEMENT workflow, so the move is costed', () => {
    const i = SRC.indexOf('onMove={(entityId) => {');
    assert.ok(i > 0, 'nothing is wired to the reposition control');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /flow: 'movement'/);
  });
  test('the roster controls are tappable on a phone', () => {
    assert.match(CSS, /@media \(max-width: 768px\) \{ \.roster-actions \.btn\.xs \{ min-height: 40px/);
  });
});

// ============================================================================
describe('BUG 4: the Initiative button did nothing', () => {
  test('the panel uses a class the stylesheet actually defines', () => {
    // it was written with `modal-scrim` / `modal`, neither of which exists in
    // this stylesheet, so it rendered unpositioned and invisible
    assert.equal(/className="modal-scrim"/.test(SRC), false,
      'the invented scrim class is back');
    // v14.1: the panel carries an `id` for the panel manager now, so the
    // className is no longer the first attribute
    assert.match(SRC, /<FloatPanel [^>]*className="init-float"/);
  });
  test('and that class IS styled', () => {
    assert.match(CSS, /\.init-float \{/, 'the panel has no size or position');
  });
  test('every class the panel uses exists in the stylesheet', () => {
    for (const cls of ['init-float', 'float-panel-header', 'float-panel-body']) {
      assert.match(CSS, new RegExp(`\\.${cls}[\\s{,:]`), `.${cls} is not defined anywhere`);
    }
  });
  test('the modal reducer opens it', () => {
    const ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_OPEN_MODAL', id: 'initiative' });
    assert.equal(ui.modal.id, 'initiative');
  });
});

// ============================================================================
describe('BUG 5: "waiting for the table" never ended', () => {
  test('a workflow waiting on an EXPIRED intent is released', () => {
    // the tracker gave up after the timeout and nothing told the workflow, so
    // `pendingIntentId` stayed set and the panel span forever
    const R = A.playerUiReducer;
    let ui = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    assert.equal(ui.pendingIntentId, 'i1');
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.EXPIRED, explanation: 'The table did not answer.' } });
    assert.equal(ui.pendingIntentId, null, 'the workflow is still waiting');
    assert.ok(ui.workflow, 'and the choices survive so it can be retried');
  });
  test('the interval checks the tracker and releases the workflow', () => {
    const i = SRC.indexOf("intentDispatch({ type: 'INTENT_TIMEOUT'");
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 900);
    assert.match(block, /pendingIntentId/, 'the timeout ignores the workflow entirely');
    assert.match(block, /UI_WORKFLOW_RESULT/, 'nothing releases the spinner');
  });
  test('the explanation is readable, not a status code', () => {
    const i = SRC.indexOf("intentDispatch({ type: 'INTENT_TIMEOUT'");
    const block = SRC.slice(i, i + 900);
    assert.match(block, /did not answer/);
  });
  test('a normal accepted result still closes the workflow', () => {
    const R = A.playerUiReducer;
    let ui = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status: INTENT_STATE.ACCEPTED } });
    assert.equal(ui.workflow, null);
  });
});

// ============================================================================
describe('BUG 6: multi-target spells', () => {
  test('Magic Missile ALLOWS several darts at one creature', () => {
    assert.equal(spellTargeting(S('Magic Missile'), 1).allowRepeat, true,
      'a player could not put two darts into one goblin');
  });
  test('upcasting adds darts, and they may repeat too', () => {
    const t = spellTargeting(S('Magic Missile'), 3);
    assert.equal(t.count, 5);
    assert.equal(t.allowRepeat, true);
  });
  test('the targeting context passes that through', () => {
    const c = A.targetingContextForSpell(world(), { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 });
    assert.equal(c.allowDuplicates, true);
  });
  test('a repeat target is accepted by the resolver', () => {
    const c = { ...A.targetingContextForSpell(world(),
      { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 }), selected: ['tOrc'] };
    assert.equal(A.evaluateTarget(world(), c, 'tOrc').valid, true);
  });
  test('a spell whose targets must DIFFER still refuses one', () => {
    const separate = { ...S('Magic Missile'), allowRepeatTargets: false };
    const c = { ...A.targetingContextForSpell(world(), { casterId: 'pc', spell: separate, castLevel: 1 }),
      selected: ['tOrc'] };
    assert.equal(A.evaluateTarget(world(), c, 'tOrc').valid, false);
  });
  test('three darts cost ONE slot and ONE action', () => {
    const s = world();
    const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1, mode: 'normal',
        slotId: 'slot:1', targets: ['tOrc', 'tOrc', 'tOrc'] } }), { isDM: true });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = r.apply.reduce((a, x) => reducer(a, x), s);
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1, 'three darts spent three slots');
    assert.equal(out.entities.pc.economy.actionTaken, 'Cast a Spell');
  });
});

// ============================================================================
describe('BUG 6b: casting spent no action at all', () => {
  test('a cast spends the action', () => {
    const s = world();
    const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1, mode: 'normal',
        slotId: 'slot:1', targets: ['tOrc'] } }), { isDM: true });
    const out = r.apply.reduce((a, x) => reducer(a, x), s);
    assert.equal(out.entities.pc.economy.action, true,
      'the caster could act again in the same turn, forever');
  });
  test('the cause: the commit matched on id ONLY', () => {
    // a library spell has no `id`, so the lookup found nothing and the economy
    // patch - guarded on `spell` - silently never ran
    assert.match(SRC, /find\(s => s\.id === plan\.spellId \|\| s\.name === plan\.spellId\)/,
      'the commit lookup is id-only again');
  });
  test('and the same fix is present in `prepareSpellCast`', () => {
    // this bug existed in BOTH copies; fixing one in v9.45 left the other
    assert.match(SRC, /find\(s => s\.id === req\.spellId \|\| s\.name === req\.spellId\)/);
  });
  test('a library spell really has no id', () => {
    assert.equal(A.STANDARD_SPELLS.find(s => s.name === 'Magic Missile').id, undefined,
      'if this changes, both fallbacks can go');
  });
});
