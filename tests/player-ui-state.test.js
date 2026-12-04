'use strict';
// ============================================================================
// PLAYER UI STATE MODEL (v9.08)
// ----------------------------------------------------------------------------
// The reducer is pure and the selectors are pure, so both are tested directly.
// The emphasis is on the INVARIANTS the model exists to enforce:
//   * at most one modal
//   * targeting and movement are mutually exclusive
//   * changing who you control abandons the workflow
//   * the request lifecycle refuses illegal transitions
//   * ephemeral state never reaches a campaign save
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  UI_PANELS, UI_MOBILE_SECTIONS, UI_TARGETING_MODES, UI_MOVEMENT_MODES, UI_MODALS, SHEET_MODES,
  REQUEST_STATUS, REQUEST_STATUSES, requestStatusIsTerminal, canTransitionRequest, normalizeRequestStatus,
  initialPlayerUiState, initialPlayerUiPrefs, playerUiReducer, prefersReducedMotion,
  selectPrimaryCharacter, selectOwnedEntityIds, selectTurnStatus, selectActionResources,
  selectMovementRemaining, selectConcentration, selectPendingRequests, selectPlayerHud,
  EPHEMERAL_UI_KEYS, assertNoEphemeralInSave, INTENT_STATE,
  reducer, makeDefaultState, migrateState,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
// run a sequence of actions through the reducer
const run = (...actions) => actions.reduce((s, a) => playerUiReducer(s, a), initialPlayerUiState());

// a campaign state with one claimed PC and one monster
const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 14, dex: 14, con: 14, int: 12, wis: 12, cha: 12 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const campaign = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: PC(), orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 50, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  pendingRequests: {}, chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  ...over,
});

// ============================================================================
describe('Shape and tiers', () => {
  test('the local slice starts neutral', () => {
    const s = initialPlayerUiState();
    assert.equal(s.selectedOwnedTokenId, null);
    assert.equal(s.targeting, null);
    assert.equal(s.movement, null);
    assert.equal(s.modal, null);
    assert.equal(s.sheetTab, 'core');
    assert.equal(s.lastReadChatTs, 0);
    // v24.3: `sheetMode` and `unreadChatCount` were here. Both were written by
    // actions nobody dispatched and read by nobody: the sheet owns its mode in
    // its own useState, and the unread badge counts messages newer than
    // `lastReadChatTs`. A starting value is not a reader.
  });
  test('preferences are a separate object with their own defaults', () => {
    const p = initialPlayerUiPrefs();
    assert.equal(p.density, 'comfortable');
    assert.equal(p.reducedMotion, null, 'null means follow the OS');
    // and they share no keys that would let one overwrite the other by accident
    const overlap = Object.keys(p).filter(k => k in initialPlayerUiState() && !['leftCollapsed', 'rightCollapsed', 'rightPanel'].includes(k));
    isEmpty(overlap, 'only the deliberately mirrored keys overlap');
  });
  test('an explicit reduced-motion preference beats the OS setting', () => {
    assert.equal(prefersReducedMotion({ reducedMotion: true }), true);
    assert.equal(prefersReducedMotion({ reducedMotion: false }), false);
  });
  test('every enumeration is non-empty and distinct', () => {
    for (const [name, list] of Object.entries({ UI_PANELS, UI_MOBILE_SECTIONS, UI_TARGETING_MODES, UI_MOVEMENT_MODES, UI_MODALS, SHEET_MODES })) {
      assert.ok(list.length > 0, name);
      assert.equal(new Set(list).size, list.length, `${name} has duplicates`);
    }
  });
  test('an unknown action leaves the state untouched', () => {
    const s = initialPlayerUiState();
    assert.equal(playerUiReducer(s, { type: 'NOT_A_UI_ACTION' }), s);
  });
});

// ============================================================================
describe('Selection transitions', () => {
  test('selecting an owned token records it', () => {
    const s = run({ type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.equal(s.selectedOwnedTokenId, 't1');
  });
  test('owned and target selection are independent axes', () => {
    const s = run({ type: 'UI_SELECT_OWNED', tokenId: 't1' }, { type: 'UI_SELECT_TARGET', tokenId: 't2' });
    assert.equal(s.selectedOwnedTokenId, 't1');
    assert.equal(s.selectedTargetTokenId, 't2');
  });
  test('changing who you control ABANDONS the workflow in progress', () => {
    const s = run(
      { type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_BEGIN_TARGETING', mode: 'spell', payload: { spellId: 's1' } },
      { type: 'UI_SELECT_OWNED', tokenId: 't9' },
    );
    assert.equal(s.selectedOwnedTokenId, 't9');
    assert.equal(s.targeting, null, 'a spell aimed by one character cannot be finished by another');
  });
  test('clearing selection clears both workflows too', () => {
    const s = run(
      { type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_BEGIN_MOVEMENT', mode: 'move' },
      { type: 'UI_CLEAR_SELECTION' },
    );
    assert.equal(s.selectedOwnedTokenId, null);
    assert.equal(s.selectedTargetTokenId, null);
    assert.equal(s.movement, null);
  });
  // v24.3: the hover test went with `UI_HOVER` and `hoveredTokenId`. Hover is
  // the map views' own `useState` (`hoveredToken`), which is also what feeds
  // TokenTooltip; this reducer never had a reader for its copy.
  test('the reducer keeps no hover of its own to diverge from the map', () => {
    assert.equal('hoveredTokenId' in initialPlayerUiState(), false);
  });
});

// ============================================================================
describe('Targeting and movement are mutually exclusive', () => {
  test('beginning targeting cancels movement', () => {
    const s = run({ type: 'UI_BEGIN_MOVEMENT', mode: 'move', tokenId: 't1' },
      { type: 'UI_BEGIN_TARGETING', mode: 'spell', sourceId: 't1' });
    assert.equal(s.movement, null);
    assert.equal(s.targeting.mode, 'spell');
  });
  test('beginning movement cancels targeting', () => {
    const s = run({ type: 'UI_BEGIN_TARGETING', mode: 'weapon', sourceId: 't1' },
      { type: 'UI_BEGIN_MOVEMENT', mode: 'dash', tokenId: 't1' });
    assert.equal(s.targeting, null);
    assert.equal(s.movement.mode, 'dash');
  });
  test('the two are never both set, whatever the order', () => {
    const seqs = [
      [{ type: 'UI_BEGIN_TARGETING', mode: 'area' }, { type: 'UI_BEGIN_MOVEMENT', mode: 'move' }],
      [{ type: 'UI_BEGIN_MOVEMENT', mode: 'teleport' }, { type: 'UI_BEGIN_TARGETING', mode: 'measure' }],
      [{ type: 'UI_BEGIN_TARGETING', mode: 'spell' }, { type: 'UI_BEGIN_TARGETING', mode: 'interact' }],
    ];
    for (const seq of seqs) {
      const s = run(...seq);
      assert.ok(!(s.targeting && s.movement), JSON.stringify(seq));
    }
  });
  test('an unknown mode is refused rather than stored', () => {
    const s = run({ type: 'UI_BEGIN_TARGETING', mode: 'telepathy' });
    assert.equal(s.targeting, null);
  });
  // v24.3: `UI_UPDATE_MOVEMENT` is gone. Only the TRUTHINESS of `movement` is
  // read anywhere; the distance spent lives on the campaign transaction
  // (`state.movement.usedFt`), which is what the movement bar shows. These two
  // tests asserted that a patch landed on fields nothing consults.
  test('beginning a move records that one is in progress, which is all anything reads', () => {
    const s = run({ type: 'UI_BEGIN_MOVEMENT', mode: 'move', tokenId: 't1' });
    assert.ok(s.movement, 'the end-turn warning and the Escape stack both test this for truth');
    assert.equal(s.movement.mode, 'move');
  });
  test('cancelling one leaves the other alone', () => {
    const s = run({ type: 'UI_BEGIN_TARGETING', mode: 'spell' }, { type: 'UI_CANCEL_MOVEMENT' });
    assert.equal(s.targeting.mode, 'spell');
  });
  test('targeting inherits the selected owned token as its source', () => {
    const s = run({ type: 'UI_SELECT_OWNED', tokenId: 't1' }, { type: 'UI_BEGIN_TARGETING', mode: 'spell' });
    assert.equal(s.targeting.sourceId, 't1');
  });
});

// ============================================================================
describe('Modals', () => {
  test('only one modal is open at a time', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'sheet' }, { type: 'UI_OPEN_MODAL', id: 'dice' });
    assert.equal(s.modal.id, 'dice');
  });
  test('an unknown modal id is refused', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'nonsense' });
    assert.equal(s.modal, null);
  });
  test('closing clears it', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'claim' }, { type: 'UI_CLOSE_MODAL' });
    assert.equal(s.modal, null);
  });
  // v25.3: this asserted `lastFocusedElementId`, deleted with `UI_SET_FOCUS`
  // (CONTRACT 11in). The field was written by two actions and read by none -
  // `Modal` restores focus itself, which is asserted behaviourally in
  // `scoped-actions.test.js` ("the Modal restores focus on its own"). A
  // remembered id that nothing restores from is not focus management.
  test('the reducer remembers no focus id, because nothing restored from one', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'sheet', returnFocusTo: 'btn-sheet' });
    assert.equal('lastFocusedElementId' in s, false);
    assert.equal(s.modal.id, 'sheet', 'and the modal still opens');
  });
  test('opening a modal carries its props', () => {
    const s = run({ type: 'UI_OPEN_MODAL', id: 'request', props: { kind: 'check' } });
    assert.equal(s.modal.props.kind, 'check');
  });
  test('a modal does not disturb selection or workflow', () => {
    const s = run({ type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_BEGIN_TARGETING', mode: 'spell' },
      { type: 'UI_OPEN_MODAL', id: 'dice' });
    assert.equal(s.selectedOwnedTokenId, 't1');
    assert.equal(s.targeting.mode, 'spell');
  });
});

// ============================================================================
describe('Panels, navigation and sheet mode', () => {
  test('setting a panel expands the dock', () => {
    const s = run({ type: 'UI_TOGGLE_PANEL_COLLAPSE', side: 'right' }, { type: 'UI_SET_PANEL', panel: 'sheet' });
    assert.equal(s.rightPanel, 'sheet');
    assert.equal(s.rightCollapsed, false, 'choosing a panel un-collapses it');
  });
  test('an unknown panel is refused', () => {
    assert.equal(run({ type: 'UI_SET_PANEL', panel: 'nope' }).rightPanel, 'revealed');
  });
  test('mobile navigation is a separate axis from the dock', () => {
    const s = run({ type: 'UI_SET_PANEL', panel: 'chat' }, { type: 'UI_SET_MOBILE_SECTION', section: 'map' });
    assert.equal(s.rightPanel, 'chat');
    assert.equal(s.mobileSection, 'map');
  });
  test('left and right collapse independently', () => {
    const s = run({ type: 'UI_TOGGLE_PANEL_COLLAPSE', side: 'left' });
    assert.equal(s.leftCollapsed, true);
    assert.equal(s.rightCollapsed, false);
  });
  // v24.3: `UI_SET_SHEET_MODE` and the reducer's `sheetMode` are gone. The sheet
  // owns the mode in its own `useState`, and that is the copy handed to
  // `canPlayerWriteField` - so a sheet switched to edit through the reducer
  // would still have refused every build field.
  test('the reducer keeps no sheet mode, so there is one answer not two', () => {
    assert.equal('sheetMode' in initialPlayerUiState(), false);
    assert.deepEqual([...SHEET_MODES], ['play', 'edit'], 'the sheet still offers both');
  });
});

// ============================================================================
describe('The request lifecycle', () => {
  test('all seven statuses exist', () => {
    assert.equal(REQUEST_STATUSES.length, 7);
    for (const k of ['DRAFT', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'CORRECTED', 'CANCELLED', 'EXPIRED']) {
      assert.ok(REQUEST_STATUS[k], k);
    }
  });
  test('a draft may be submitted or cancelled, nothing else', () => {
    assert.equal(canTransitionRequest('draft', 'submitted').ok, true);
    assert.equal(canTransitionRequest('draft', 'cancelled').ok, true);
    assert.equal(canTransitionRequest('draft', 'accepted').ok, false);
  });
  test('a submitted request may reach any of the five outcomes', () => {
    for (const to of ['accepted', 'rejected', 'corrected', 'cancelled', 'expired']) {
      assert.equal(canTransitionRequest('submitted', to).ok, true, to);
    }
  });
  test('a resolved request is final', () => {
    for (const from of ['accepted', 'rejected', 'corrected', 'cancelled', 'expired']) {
      assert.equal(requestStatusIsTerminal(from), true, from);
      // move to a DIFFERENT status, so the same-status guard is not what refuses it
      const to = from === 'rejected' ? 'accepted' : 'rejected';
      const r = canTransitionRequest(from, to);
      assert.equal(r.ok, false, `${from} -> ${to}`);
      assert.match(r.reason, /final/, `${from} -> ${to}`);
    }
  });
  test('a status cannot transition to itself', () => {
    assert.equal(canTransitionRequest('submitted', 'submitted').ok, false);
  });
  test('an unknown status is refused', () => {
    assert.equal(canTransitionRequest('submitted', 'maybe').ok, false);
  });
  test('legacy "pending" normalises to submitted', () => {
    assert.equal(normalizeRequestStatus('pending'), REQUEST_STATUS.SUBMITTED);
    assert.equal(normalizeRequestStatus(undefined), REQUEST_STATUS.SUBMITTED);
    assert.equal(normalizeRequestStatus('corrected'), 'corrected');
  });

  // --- through the campaign reducer ---------------------------------------
  const withReq = (status = REQUEST_STATUS.SUBMITTED) => campaign({
    pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', payload: {}, ts: Date.now(), status } },
  });

  test('the reducer accepts a legal transition', () => {
    const out = reducer(withReq(), { type: 'REQUEST_RESOLVE', id: 'r1', status: 'accepted' });
    assert.equal(out.pendingRequests.r1.status, 'accepted');
    assert.ok(out.pendingRequests.r1.resolvedTs);
  });
  test('and refuses an illegal one, logging why', () => {
    const out = reducer(withReq('accepted'), { type: 'REQUEST_RESOLVE', id: 'r1', status: 'rejected' });
    assert.equal(out.pendingRequests.r1.status, 'accepted', 'unchanged');
    assert.equal(out.chat.some(m => /final/.test(m.text)), true);
  });
  test('a CORRECTED request records the original payload', () => {
    const s = campaign({ pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'move', payload: { ft: 40 }, ts: Date.now(), status: 'submitted' } } });
    const out = reducer(s, { type: 'REQUEST_RESOLVE', id: 'r1', status: 'corrected', correction: { ft: 30 } });
    assert.equal(out.pendingRequests.r1.status, 'corrected');
    assert.equal(out.pendingRequests.r1.correction.ft, 30);
    assert.equal(out.pendingRequests.r1.originalPayload.ft, 40, 'the player can see what changed');
  });
  test('EXPIRED is distinct from REJECTED - a timeout is not a refusal', () => {
    const out = reducer(withReq(), { type: 'REQUEST_RESOLVE', id: 'r1', status: 'expired' });
    assert.equal(out.pendingRequests.r1.status, 'expired');
    assert.notEqual(out.pendingRequests.r1.status, 'rejected');
  });
  test('the TTL sweep yields EXPIRED, never REJECTED', () => {
    const { expiredRequests } = loadApp();
    const now = 1000000;
    const reqs = {
      old: { id: 'old', peerId: 'p1', kind: 'check', ts: now - 200000, status: 'submitted' },
      fresh: { id: 'fresh', peerId: 'p1', kind: 'check', ts: now - 1000, status: 'submitted' },
      done: { id: 'done', peerId: 'p1', kind: 'check', ts: now - 200000, status: 'accepted' },
    };
    const out = expiredRequests(reqs, now, 120000);
    assert.equal(out.length, 1, 'only the stale live one');
    assert.equal(out[0].id, 'old');
    assert.equal(out[0].status, 'expired');
    assert.notEqual(out[0].status, 'rejected');
  });
  test('an already-resolved request is never re-expired', () => {
    const { expiredRequests } = loadApp();
    const reqs = { a: { id: 'a', peerId: 'p1', ts: 0, status: 'cancelled' } };
    isEmpty(expiredRequests(reqs, 999999, 1000));
  });
  test('a legacy save normalises on load', () => {
    const out = migrateState({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: {}, maps: { m: {} }, tokens: {},
      pendingRequests: { r1: { id: 'r1', peerId: 'p1', status: 'pending' } } });
    assert.equal(out.pendingRequests.r1.status, 'submitted');
  });
});

// ============================================================================
describe('Selectors', () => {
  test('the primary character is the claimed PC', () => {
    assert.equal(selectPrimaryCharacter(campaign(), 'p1').id, 'pc');
  });
  test('an unclaimed peer has none', () => {
    assert.equal(selectPrimaryCharacter(campaign(), 'p9'), null);
  });
  test('with no claimed PC it falls back to the selection', () => {
    const s = campaign({ claims: { p1: { pc: null, familiars: [], controlledPcs: [] } } });
    const ui = playerUiReducer(initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.equal(selectPrimaryCharacter(s, 'p1', ui).id, 'pc');
  });
  test('owned ids include familiars and lent PCs', () => {
    const s = campaign({ claims: { p1: { pc: 'pc', familiars: ['f1'], controlledPcs: ['x1'] } } });
    assert.equal(selectOwnedEntityIds(s, 'p1').join(','), 'pc,f1,x1');
  });

  test('turn status reports "not in combat" with no initiative', () => {
    const t = selectTurnStatus(campaign(), 'p1');
    assert.equal(t.inCombat, false);
    assert.equal(t.isMyTurn, false);
  });
  test('it is my turn when my entity is active', () => {
    const s = campaign({ initiative: { entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 } });
    const t = selectTurnStatus(s, 'p1');
    assert.equal(t.isMyTurn, true);
    assert.equal(t.reason, 'your turn');
  });
  test('and it says whose turn it is when it is not mine', () => {
    const s = campaign({ initiative: { entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 1, round: 1 } });
    const t = selectTurnStatus(s, 'p1');
    assert.equal(t.isMyTurn, false);
    assert.match(t.reason, /waiting for Orc/);
  });

  test('action resources report what is still available', () => {
    const r = selectActionResources(campaign(), 'pc');
    assert.equal(r.action, true);
    assert.equal(r.bonus, true);
    assert.equal(r.reaction, true);
    assert.equal(r.blockedBy, null);
  });
  test('a spent action is reported as unavailable', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, economy: { ...s.entities.pc.economy, action: true } };
    assert.equal(selectActionResources(s, 'pc').action, false);
  });
  test('an incapacitated character has nothing available, and says why', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, conditions: ['Stunned'] };
    const r = selectActionResources(s, 'pc');
    assert.equal(r.action, false);
    assert.equal(r.reaction, false);
    assert.equal(r.blockedBy, 'incapacitated');
  });
  test('a surprised character is blocked for a different reason', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, surprised: true };
    assert.equal(selectActionResources(s, 'pc').blockedBy, 'surprised');
  });

  test('movement remaining tracks the budget', () => {
    const m = selectMovementRemaining(campaign(), 'pc');
    assert.equal(m.remainingFt, 30);
    assert.equal(m.blockedBy, null);
  });
  test('a restrained character reports zero and says why', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, conditions: ['Restrained'] };
    const m = selectMovementRemaining(s, 'pc');
    assert.equal(m.remainingFt, 0);
    assert.equal(m.blockedBy, 'speed is 0');
  });
  test('exhaustion is reflected in the remaining movement', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, exhaustion: 2 };
    assert.equal(selectMovementRemaining(s, 'pc').remainingFt, 15);
  });

  test('concentration reports inactive by default', () => {
    assert.equal(selectConcentration(campaign(), 'pc').active, false);
  });
  test('and names the spell when active', () => {
    const s = campaign();
    s.entities.pc = { ...s.entities.pc, concentratingOn: 'Bless' };
    const c = selectConcentration(s, 'pc');
    assert.equal(c.active, true);
    assert.equal(c.spellName, 'Bless');
  });

  test('pending requests split into live and resolved', () => {
    const s = campaign({ pendingRequests: {
      a: { id: 'a', peerId: 'p1', ts: 2, status: 'submitted' },
      b: { id: 'b', peerId: 'p1', ts: 1, status: 'accepted' },
      c: { id: 'c', peerId: 'p2', ts: 3, status: 'submitted' },
    } });
    const r = selectPendingRequests(s, 'p1');
    assert.equal(r.live.length, 1);
    assert.equal(r.resolved.length, 1);
    assert.equal(r.liveCount, 1);
    assert.equal(r.all.some(x => x.id === 'c'), false, 'another player\u2019s requests are excluded');
  });
  test('a local draft is folded in', () => {
    const ui = playerUiReducer(initialPlayerUiState(), { type: 'UI_DRAFT_REQUEST', request: { kind: 'check' } });
    const r = selectPendingRequests(campaign(), 'p1', ui);
    assert.equal(r.draft.status, 'draft');
    assert.equal(r.draft.local, true);
    assert.equal(r.liveCount, 0, 'a draft is not yet live');
  });
  test('submitting the draft removes it from local state', () => {
    const ui = playerUiReducer(
      playerUiReducer(initialPlayerUiState(), { type: 'UI_DRAFT_REQUEST', request: { kind: 'check' } }),
      { type: 'UI_SUBMIT_DRAFT' });
    assert.equal(ui.draftRequest, null);
  });

  test('the HUD selector answers everything in one call', () => {
    const hud = selectPlayerHud(campaign(), 'p1');
    assert.equal(hud.character.id, 'pc');
    assert.equal(hud.turn.inCombat, false);
    assert.equal(hud.resources.action, true);
    assert.equal(hud.movement.remainingFt, 30);
    assert.equal(hud.concentration.active, false);
    assert.equal(hud.requests.liveCount, 0);
  });
  test('and degrades gracefully for a peer with no character', () => {
    const hud = selectPlayerHud(campaign(), 'p9');
    assert.equal(hud.character, null);
    assert.equal(hud.resources, null);
    assert.equal(hud.movement, null);
  });
});

// ============================================================================
describe('Ephemeral state never reaches a campaign save', () => {
  test('a default campaign state carries no UI fields', () => {
    const r = assertNoEphemeralInSave(makeDefaultState());
    assert.equal(r.clean, true, `offenders: ${r.offenders.join(', ')}`);
  });
  test('a migrated save carries none either', () => {
    const r = assertNoEphemeralInSave(migrateState({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: {}, maps: { m: {} }, tokens: {} }));
    assert.equal(r.clean, true, `offenders: ${r.offenders.join(', ')}`);
  });
  test('the check actually detects a leak', () => {
    const leaky = { ...makeDefaultState(), selectedOwnedTokenId: 't1', modal: { id: 'sheet' } };
    const r = assertNoEphemeralInSave(leaky);
    assert.equal(r.clean, false);
    assert.ok(r.offenders.includes('selectedOwnedTokenId'));
  });
  test('a serialized ui blob is caught wherever it is nested', () => {
    const r = assertNoEphemeralInSave({ ...makeDefaultState(), meta: { ui: { rightPanel: 'sheet' } } });
    assert.equal(r.clean, false);
  });
  test('the ephemeral key list matches the local slice', () => {
    assert.equal(EPHEMERAL_UI_KEYS.length, Object.keys(initialPlayerUiState()).length);
    assert.ok(EPHEMERAL_UI_KEYS.includes('modal'));
    // v25.3: `lastFocusedElementId` was checked here and is deleted
    assert.equal(EPHEMERAL_UI_KEYS.includes('lastFocusedElementId'), false);
  });
  test('preferences are NOT campaign data and are not in the local slice', () => {
    assert.equal('density' in initialPlayerUiState(), false);
    assert.equal('reducedMotion' in initialPlayerUiState(), false);
  });
});

// ============================================================================
// v24.3: `unreadChatCount` and `UI_CHAT_RECOUNT` are gone. v9.52 replaced the
// stored counter with one COMPUTED from `lastReadChatTs` against the chat log
// and left the field behind, written by two actions and read by none. Three
// tests certified the clamping of a number nothing displayed.
describe('Chat unread is a timestamp, not a counter', () => {
  test('reading stamps the time, which is what the badge counts against', () => {
    assert.equal(run({ type: 'UI_CHAT_READ', ts: 1234 }).lastReadChatTs, 1234);
  });
  test('and no counter is kept alongside it to disagree', () => {
    assert.equal('unreadChatCount' in initialPlayerUiState(), false);
  });
  test('the timestamp is declared once', () => {
    // it was declared TWICE in the state literal; harmless, and still wrong
    const src = initialPlayerUiState();
    assert.equal(Object.keys(src).filter(k => k === 'lastReadChatTs').length, 1);
  });
});

// ============================================================================
// "NO ROOM LEFT" ON A SECOND SPELL (v11.1)
// ----------------------------------------------------------------------------
// Reported as an action-economy problem - a second cast refused - but the
// message comes from TARGETING: `evaluateTarget` saying the selection is
// already full.
//
// Only an ACCEPTED result closed the workflow. A CORRECTED one kept it open,
// selection and all - and corrected means the host DID the thing, differently,
// not that it refused. So the next cast inherited a full target list and
// answered "no room left" on the first click.
// ============================================================================
describe('A corrected action does not leave its targets selected', () => {
  const ui0 = () => ({ workflow: null, targeting: null, movement: null,
    pendingIntentId: null, selectedTargetTokenId: null });
  const openCast = (ui, id) => playerUiReducer(ui, { type: 'UI_OPEN_WORKFLOW',
    flow: 'cast', actorId: 'pc', props: { casterId: 'pc', spell: { id, name: id, level: 1 } } });
  const aimed = (id = 's1') => {
    let ui = openCast(ui0(), id);
    ui = playerUiReducer(ui, { type: 'UI_WORKFLOW_TARGETING',
      ctx: { actorId: 'pc', maxTargets: 1, selected: [], allowDuplicates: false } });
    return playerUiReducer(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
  };
  const settle = (ui, status, extra = {}) => playerUiReducer(ui, { type: 'UI_WORKFLOW_RESULT',
    result: { intentId: null, status, explanation: 'x', ...extra } });

  test('the target really is selected first', () => {
    assert.deepEqual([...aimed().workflow.targeting.selected], ['t2']);
  });

  test('an ACCEPTED cast closes the workflow, as before', () => {
    const ui = settle(aimed(), INTENT_STATE.ACCEPTED);
    assert.equal(ui.workflow, null);
  });

  test('a CORRECTED cast clears the selection', () => {
    const ui = settle(aimed(), INTENT_STATE.CORRECTED,
      { correction: { requested: 2, actual: 1 } });
    assert.ok(ui.workflow, 'the correction can no longer be shown');
    assert.deepEqual([...ui.workflow.targeting.selected], [],
      'the next spell opens with its only slot already filled');
    assert.deepEqual([...ui.workflow.targets], []);
  });

  test('and the correction is still visible, which is why it stays open', () => {
    const ui = settle(aimed(), INTENT_STATE.CORRECTED,
      { correction: { requested: 2, actual: 1 } });
    assert.equal(ui.workflow.result.status, INTENT_STATE.CORRECTED);
    assert.equal(ui.workflow.result.actual, 1);
  });

  test('a REJECTED cast KEEPS the targets, so a retry is one click', () => {
    // a refusal did not happen; the player should not have to re-aim
    const ui = settle(aimed(), INTENT_STATE.REJECTED);
    assert.deepEqual([...ui.workflow.targeting.selected], ['t2'],
      'a refused cast made the player pick its target again');
  });

  test('so a second spell after a correction starts empty', () => {
    let ui = settle(aimed('s1'), INTENT_STATE.CORRECTED,
      { correction: { requested: 2, actual: 1 } });
    ui = openCast(ui, 's2');
    const sel = ui.workflow.targeting ? [...ui.workflow.targeting.selected] : [];
    assert.deepEqual(sel, []);
    assert.deepEqual([...ui.workflow.targets], []);
  });
});


// ============================================================================
// A REFUSAL THAT WOULD NOT GO AWAY (v24.3)
// ----------------------------------------------------------------------------
// A rejected workflow stays OPEN with `result` set, which is the point: the
// player is sent back to the decision that was refused, with the reason in
// front of them. Nothing cleared it when they tried again. `UI_WORKFLOW_PENDING`
// only recorded the intent id, and the patch, pointer and target cases all merge
// into `s.workflow` without touching `result` - so "The table refused this" sat
// under the retry while the new request was in flight, and stayed there while
// the player changed their choices.
//
// `UI_WORKFLOW_CLEAR_RESULT` was written in v9.41 for exactly this and never
// dispatched: one of the 21 untriaged cases. It is DELETED rather than wired,
// and the rule moved into `UI_WORKFLOW_PENDING`, because a rule that depends on
// a call site remembering to send two actions is the kind this reducer exists to
// replace - its own opening comment says so.
// ============================================================================
describe('Submitting a retry clears the refusal it is retrying', () => {
  const opened = () => playerUiReducer(
    initialPlayerUiState({ selectedOwnedTokenId: 't1' }),
    { type: 'UI_OPEN_WORKFLOW', flow: 'cast', actorId: 'pc', props: { casterId: 'pc' } });
  const refused = () => playerUiReducer(opened(), { type: 'UI_WORKFLOW_RESULT',
    result: { intentId: null, status: INTENT_STATE.REJECTED, explanation: 'out of range' } });
  const submit = (ui, id = 'i2') => playerUiReducer(ui, { type: 'UI_WORKFLOW_PENDING', intentId: id });

  test('the refusal is there to begin with, and the workflow stays open', () => {
    const ui = refused();
    assert.equal(ui.workflow.result.status, INTENT_STATE.REJECTED);
    assert.equal(ui.workflow.result.explanation, 'out of range');
  });

  test('submitting again clears it', () => {
    const ui = submit(refused());
    assert.equal(ui.workflow.result, null,
      'the player retries under a notice saying the table refused this');
  });

  test('and records the new request, without losing the workflow', () => {
    const ui = submit(refused(), 'i7');
    assert.equal(ui.pendingIntentId, 'i7');
    assert.equal(ui.workflow.flow, 'cast', 'the flow went with the result');
    assert.equal(ui.selectedOwnedTokenId, 't1');
  });

  test('a REJECTED retry keeps the targets, so clearing the notice is not clearing the aim', () => {
    let ui = playerUiReducer(opened(), { type: 'UI_WORKFLOW_TARGETING',
      ctx: { actorId: 'pc', maxTargets: 1, selected: [], allowDuplicates: false } });
    ui = playerUiReducer(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    ui = playerUiReducer(ui, { type: 'UI_WORKFLOW_RESULT',
      result: { intentId: null, status: INTENT_STATE.REJECTED, explanation: 'out of range' } });
    const after = submit(ui);
    assert.deepEqual([...after.workflow.targets], ['t2'], 'the retry lost the target');
    assert.equal(after.workflow.result, null);
  });

  test('SETTLING a request does not clear the answer that just arrived', () => {
    // the same action with a null id runs when a request settles; clearing there
    // would erase the result the player is meant to read
    const ui = playerUiReducer(refused(), { type: 'UI_WORKFLOW_PENDING', intentId: null });
    assert.equal(ui.pendingIntentId, null);
    assert.equal(ui.workflow.result.status, INTENT_STATE.REJECTED,
      'settling hid the refusal it was reporting');
  });

  test('with no answer to clear the state object is not needlessly replaced', () => {
    const before = opened();
    const after = submit(before);
    assert.equal(after.workflow, before.workflow,
      'every submit allocates a new workflow, re-rendering the panel for nothing');
  });

  test('and with no workflow open it is still a no-op', () => {
    const s = initialPlayerUiState();
    assert.equal(playerUiReducer(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' }), s);
  });
});
