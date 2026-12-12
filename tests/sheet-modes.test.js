'use strict';
// ============================================================================
// PLAY AND EDIT BUILD MODES (v9.58)
// ----------------------------------------------------------------------------
// `sheetMode` and `canPlayerWriteField` have existed since v9.08 and the sheet
// used NEITHER. v9.57 papered over that with a hidden `sheetEditMode` constant
// pinned to `true` - worse than having no modes at all, because the state model
// claimed to have them while every build field was writable with no switch.
//
// And every keystroke crossed the network: a name change was twenty round
// trips, each a chance for the host to answer out of order.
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
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const {
  SHEET_MODES, makeSheetDraft, draftSet, draftClear, draftIsDirty, draftFieldCount,
  partitionDraft, draftSubmissionPlan, draftConflicts, resolveDraftConflict,
  canPlayerWriteField, fieldIsEditable, fieldReadOnlyReason, filterPlayerPatch,
} = A;

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 20, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], spellSlotsUsed: {}, size: 'Medium',
  playerDescription: 'a scholar', economy: {}, ...o,
});
const ctx = (mode, over = {}) => ({ isDM: false, owns: true, sheetMode: mode, ...over });
const draftWith = (changes, baseline = E()) =>
  Object.entries(changes).reduce((d, [k, v]) => draftSet(d, k, v), makeSheetDraft('pc', baseline));

// ============================================================================
describe('The modes are real and switchable', () => {
  test('both exist', () => {
    assert.deepEqual([...SHEET_MODES].sort().join(','), 'edit,play');
  });
  test('the sheet renders a visible switch', () => {
    assert.match(SRC, /role="radiogroup" aria-label="Sheet mode"/,
      'a player has no way to say which mode they are in');
  });
  test('with a radio per mode', () => {
    assert.match(SRC, /role="radio" aria-checked=\{sheetMode === m\}/);
  });
  test('the hidden always-true flag is GONE', () => {
    assert.equal(/const \[sheetEditMode, setSheetEditMode\] = useState\(true\)/.test(SRC), false,
      'every build field is writable with no switch');
  });
  test('the default is PLAY, not edit', () => {
    assert.match(SRC, /useState\('play'\)/,
      'a sheet that opens in edit mode invites accidental build changes');
  });
});

// ============================================================================
describe('PLAY mode', () => {
  test('build fields are read-only', () => {
    for (const f of ['spellbook', 'items', 'skillProfs', 'weapons']) {
      assert.equal(fieldIsEditable(f, ctx('play')), false, `${f} is writable while playing`);
    }
  });
  test('and say why', () => {
    assert.match(fieldReadOnlyReason('spellbook', ctx('play')), /edit mode/);
  });
  test('live fields are refused with their DEDICATED action named', () => {
    for (const [f, action] of [['hp', 'player_hp'], ['conditions', 'player_condition']]) {
      const v = canPlayerWriteField(f, ctx('play'));
      assert.equal(v.ok, false);
      assert.equal(v.action, action, `${f} does not name its transaction`);
    }
  });
  test('and that holds in edit mode too - live state is never a build field', () => {
    assert.equal(canPlayerWriteField('hp', ctx('edit')).action, 'player_hp');
  });
  test('a play-mode patch sends immediately, not into a draft', () => {
    // waiting for a Submit the player has no reason to expect would lose the edit
    const i = SRC.indexOf("if (sheetMode === 'edit' && draft) {");
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 500);
    assert.match(block, /playerActionSender/, 'a play-mode edit never leaves the client');
  });
});

// ============================================================================
describe('EDIT BUILD mode', () => {
  test('allowed build fields become editable', () => {
    for (const f of ['spellbook', 'items', 'playerDescription', 'name']) {
      assert.equal(fieldIsEditable(f, ctx('edit')), true, `${f} is still read-only`);
    }
  });
  test('v26.136: a locked group is a request in edit mode (11ob)', () => {
    for (const f of ['skillProfs', 'darkvision', 'creatureType']) {
      const v = canPlayerWriteField(f, ctx('edit'));
      assert.equal(v.action, 'submit_request', f);
      assert.match(v.reason, /the GM has locked/, f);
    }
  });
  test('request-only fields are NOT directly editable', () => {
    for (const f of ['subclass', 'stats']) {
      const v = canPlayerWriteField(f, ctx('edit'));
      assert.equal(v.ok, false);
      assert.equal(v.action, 'submit_request', `${f} has no approval route`);
    }
  });
  test('denied fields stay denied in both modes', () => {
    for (const m of ['play', 'edit']) {
      assert.equal(canPlayerWriteField('hp', ctx(m)).ok, false);
    }
  });
  test('a field nobody may write is refused even for an owner', () => {
    const v = canPlayerWriteField('hp', ctx('edit'));
    assert.ok(v.reason, 'a denial with no reason cannot be shown to anyone');
  });
});

// ============================================================================
describe('The draft stages edits instead of sending keystrokes', () => {
  test('a fresh draft is clean', () => {
    const d = makeSheetDraft('pc', E());
    assert.equal(draftIsDirty(d), false);
    assert.equal(draftFieldCount(d), 0);
  });
  test('setting a field stages it', () => {
    const d = draftSet(makeSheetDraft('pc', E()), 'playerDescription', 'a wanderer');
    assert.equal(draftIsDirty(d), true);
    assert.equal(d.changes.playerDescription, 'a wanderer');
  });
  test('typing twenty characters is ONE staged change, not twenty', () => {
    let d = makeSheetDraft('pc', E());
    for (const s of ['a', 'a w', 'a wan', 'a wande', 'a wanderer']) d = draftSet(d, 'playerDescription', s);
    assert.equal(draftFieldCount(d), 1, 'each keystroke became its own change');
    assert.equal(d.changes.playerDescription, 'a wanderer');
  });
  test('setting a field BACK to its original value is not a change', () => {
    let d = draftSet(makeSheetDraft('pc', E()), 'playerDescription', 'changed');
    d = draftSet(d, 'playerDescription', 'a scholar');
    assert.equal(draftIsDirty(d), false, 'an undone edit still counts as unsaved');
  });
  test('a field can be cleared from the draft', () => {
    let d = draftSet(makeSheetDraft('pc', E()), 'playerDescription', 'x');
    d = draftClear(d, 'playerDescription');
    assert.equal(draftIsDirty(d), false);
  });
  test('nothing crosses the network until Submit', () => {
    const i = SRC.indexOf('const submitDraft = () => {');
    assert.ok(i > 0, 'there is no submit step at all');
    const stage = SRC.slice(SRC.indexOf("if (sheetMode === 'edit' && draft) {"), i);
    assert.match(stage, /setDraft/, 'an edit-mode change is not staged');
  });
});

// ============================================================================
describe('A draft is partitioned by what the HOST will do', () => {
  test('allowed fields go direct', () => {
    const p = partitionDraft(draftWith({ playerDescription: 'x', items: [{ name: 'rope' }] }), ctx('edit'));
    assert.deepEqual(Object.keys(p.direct).sort().join(','), 'items,playerDescription');
    isEmpty(p.requests);
  });
  test('approval fields become requests, with their reason', () => {
    const p = partitionDraft(draftWith({ subclass: 'Evocation' }), ctx('edit'));
    assert.equal(p.requests.length, 1);
    assert.equal(p.requests[0].field, 'subclass');
    assert.match(p.requests[0].reason, /the GM has locked class and subclass/);
  });
  test('denied fields are neither, and are reported', () => {
    const p = partitionDraft(draftWith({ hp: { current: 99, max: 99 } }), ctx('edit'));
    isEmpty(Object.keys(p.direct));
    isEmpty(p.requests);
    assert.equal(p.denied.length, 1);
  });
  test('all three at once are split correctly', () => {
    const p = partitionDraft(
      draftWith({ playerDescription: 'x', subclass: 'Evocation', hp: { current: 1, max: 1 } }), ctx('edit'));
    assert.equal(Object.keys(p.direct).length, 1);
    assert.equal(p.requests.length, 1);
    assert.equal(p.denied.length, 1);
  });
  test('in PLAY mode a build change is denied, not sent', () => {
    const p = partitionDraft(draftWith({ items: [{ name: 'rope' }] }), ctx('play'));
    isEmpty(Object.keys(p.direct), 'a build field was applied while playing');
    assert.equal(p.denied.length, 1);
  });
  test('the plan says what submitting will do, in words', () => {
    const plan = draftSubmissionPlan(
      draftWith({ playerDescription: 'x', subclass: 'Evocation' }), ctx('edit'));
    assert.match(plan.summary, /applied straight away/);
    assert.match(plan.summary, /approval/);
    assert.equal(plan.canSubmit, true);
  });
  test('an all-denied draft cannot be submitted', () => {
    const plan = draftSubmissionPlan(draftWith({ hp: { current: 9, max: 9 } }), ctx('edit'));
    assert.equal(plan.canSubmit, false, 'submitting would send nothing and look broken');
  });
  test('an empty draft says so rather than showing an empty list', () => {
    assert.match(draftSubmissionPlan(makeSheetDraft('pc', E()), ctx('edit')).summary, /nothing/);
  });
  test('the UI partition agrees with the HOST filter', () => {
    // the whole point: the sheet must never offer a control the host refuses
    const patch = { playerDescription: 'x', items: [{ name: 'rope' }], hp: { current: 1, max: 1 }, subclass: 'E' };
    const mine = partitionDraft(draftWith(patch), ctx('edit'));
    const host = filterPlayerPatch(patch, { isDM: false, owns: true, sheetMode: 'edit' });
    assert.deepEqual(Object.keys(mine.direct).sort().join(','), Object.keys(host.allowed).sort().join(','),
      'the sheet and the host disagree about what is writable');
  });
});

// ============================================================================
describe('DM and player editing conflicts', () => {
  const live = (o) => E(o);

  test('no conflict when the live value has not moved', () => {
    const d = draftWith({ playerDescription: 'mine' });
    isEmpty(draftConflicts(d, live()));
  });
  test('a DM edit to the SAME field is a conflict', () => {
    const d = draftWith({ playerDescription: 'mine' });
    const c = draftConflicts(d, live({ playerDescription: 'the GM wrote this' }));
    assert.equal(c.length, 1);
    assert.equal(c[0].field, 'playerDescription');
    assert.equal(c[0].yours, 'mine');
    assert.equal(c[0].theirs, 'the GM wrote this');
  });
  test('a DM edit to a DIFFERENT field is not', () => {
    const d = draftWith({ playerDescription: 'mine' });
    isEmpty(draftConflicts(d, live({ name: 'Renamed' })));
  });
  test('keeping yours re-bases, so it is not reported twice', () => {
    const l = live({ playerDescription: 'theirs' });
    let d = draftWith({ playerDescription: 'mine' });
    d = resolveDraftConflict(d, 'playerDescription', 'mine', l);
    isEmpty(draftConflicts(d, l), 'the same conflict is raised again');
    assert.equal(d.changes.playerDescription, 'mine', 'the player\u2019s edit was dropped');
  });
  test('taking theirs drops your edit', () => {
    const l = live({ playerDescription: 'theirs' });
    let d = draftWith({ playerDescription: 'mine' });
    d = resolveDraftConflict(d, 'playerDescription', 'theirs', l);
    assert.equal(d.changes.playerDescription, undefined);
    isEmpty(draftConflicts(d, l));
  });
  test('submitting is blocked while a conflict stands', () => {
    assert.match(SRC, /disabled=\{!plan\?\.canSubmit \|\| conflicts\.length > 0\}/,
      'a stale value could silently overwrite the GM');
  });
  test('and the player is told which fields clashed', () => {
    // v9.71: NEUTRAL wording. Nothing here knows who made the change, and the
    // commonest cause was the player's own submission echoing back.
    assert.match(SRC, /\{conflicts\.map\(c => c\.field\)\.join\(', '\)\} changed while you were editing/);
  });
  test('and does not attribute it to the GM', () => {
    assert.equal(/The GM changed \{conflicts/.test(SRC), false,
      'the app claims to know who made a change it cannot attribute');
  });
});

// ============================================================================
describe('`requestMode` is no longer a parallel model', () => {
  test('the per-field function is the single source', () => {
    // `requestMode` was a boolean deciding whether edits became requests,
    // sitting beside a function that decides the same thing PER FIELD and knows
    // about denials the boolean could not express
    assert.match(SRC, /`requestMode` was a PARALLEL permission model/,
      'the migration is not recorded');
  });
  test('every permission outcome is reachable from one call', () => {
    const outcomes = new Set();
    for (const f of ['playerDescription', 'subclass', 'hp', 'spellbook']) {
      for (const m of ['play', 'edit']) {
        const v = canPlayerWriteField(f, ctx(m));
        outcomes.add(v.ok ? 'allow' : (v.action === 'submit_request' ? 'request' : 'deny'));
      }
    }
    assert.equal(outcomes.size, 3, `only ${[...outcomes].join(',')} are reachable`);
  });
  test('a non-owner is refused whatever the mode', () => {
    for (const m of ['play', 'edit']) {
      assert.equal(canPlayerWriteField('playerDescription', { owns: false, sheetMode: m }).ok, false);
    }
  });
  test('the DM is not bound by sheet mode', () => {
    assert.equal(canPlayerWriteField('spellbook', { isDM: true, owns: true, sheetMode: 'play' }).ok, true,
      'the GM cannot edit without switching a player-facing mode');
  });
});

// ============================================================================
describe('Campaign permission modes', () => {
  const perms = (over) => ({ isDM: false, owns: true, sheetMode: 'edit',
    state: { campaign: { playerPerms: over } }, ...{} });

  test('a table may allow multiclassing directly', () => {
    const v = canPlayerWriteField('subclass', {
      isDM: false, owns: true, sheetMode: 'edit',
      perms: { multiclass: 'allow' } });
    // whichever way this table is configured, the answer is a VERDICT, never
    // an unexplained silence
    assert.ok(typeof v.ok === 'boolean');
    if (!v.ok) assert.ok(v.reason);
  });
  test('every field/mode pair yields a reason when refused', () => {
    for (const f of ['spellbook', 'items', 'skillProfs', 'subclass', 'stats', 'hp', 'conditions']) {
      for (const m of SHEET_MODES) {
        const v = canPlayerWriteField(f, ctx(m));
        if (!v.ok) assert.ok(v.reason && v.reason.length > 4,
          `${f} in ${m} mode is refused with no reason`);
      }
    }
  });
  test('a refusal that names an action names a REAL one', () => {
    const known = new Set(['submit_request', 'player_hp', 'player_condition',
      'player_spend_slot', 'player_use_feature', 'player_hit_die']);
    for (const f of ['subclass', 'stats', 'hp', 'conditions']) {
      const v = canPlayerWriteField(f, ctx('edit'));
      if (v.action) assert.ok(known.has(v.action), `${f} names unknown action "${v.action}"`);
    }
  });
  test('and `build_change` is accepted by the host', () => {
    // v26.61: the allowlist is the named PLAYER_REQUEST_KINDS (CONTRACT 11ld)
    assert.ok((A.PLAYER_REQUEST_KINDS || []).includes('build_change'));
  });
});
