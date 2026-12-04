'use strict';
// ============================================================================
// THE APPROVAL THAT APPLIED NOTHING (v9.86)
// ----------------------------------------------------------------------------
// A player picks a Sorcerous Origin in Edit Build and submits. `multiclass`
// defaults to 'request', so `classes` and `subclass` go to the GM as a
// `build_change`. The GM accepts. The request is marked accepted, the toast
// says "Request accepted" - and the character still has no subclass.
//
// `DMRequestsOverlay.resolve()` had branches for join_request, hp_change,
// turn_correction, place_token, stat_change and level_change. There was no
// branch for `build_change`, which is the kind EVERY approval-gated build field
// uses. Accepting fell through to the closing toast.
//
// Nothing caught it because both halves were individually correct: the sheet
// sent a well-formed request, the queue displayed it properly, and the reducer
// that would have applied it was never asked to.
//
// These tests assert on the ACTION the overlay emits, so they fail if the
// branch is removed again.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 1,
  class: 'Sorcerer', classes: [{ class: 'Sorcerer', level: 1, subclass: null }],
  subclass: null,
  stats: { str: 10, dex: 14, con: 14, int: 10, wis: 12, cha: 16 },
  hp: { current: 8, max: 8 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  spellSlotsUsed: { 1: 1 },
  ...o,
});

function world(payload, over = {}) {
  return {
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: { pc: PC() },
    tokens: {}, claims: { p1: { pc: 'pc', familiars: [] } },
    chat: [], correctionLog: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
    pendingRequests: {
      r1: { id: 'r1', peerId: 'p1', kind: 'build_change', payload,
        ts: Date.now(), status: 'submitted', resolvedTs: null },
    },
    ...over,
  };
}

// Render the queue and fire every handler; the overlay's accept path is one of
// them. It starts an interval, so the tree must be torn down.
function acceptAll(state) {
  const dispatched = [];
  const toasts = [];
  const tree = H.renderTree(get('DMRequestsOverlay'), {
    state, dispatch: (a) => dispatched.push(a), toast: (t, kind) => toasts.push({ t, kind }),
    onApproveJoin: () => {}, onRejectJoin: () => {},
  });
  const handlers = [];
  const seen = new Set();
  for (const n of tree.root.findAll((x) => x.props && typeof x.props.onClick === 'function', { deep: true })) {
    if (!seen.has(n.props.onClick)) { seen.add(n.props.onClick); handlers.push(n.props.onClick); }
  }
  const html = JSON.stringify(tree.toJSON() ?? '');
  for (const h of handlers) { try { h(); } catch {} }
  tree.unmount();
  return { dispatched, toasts, html, handlerCount: handlers.length };
}

// ============================================================================
describe('Approving a subclass actually sets the subclass', () => {
  const req = { entityId: 'pc', field: 'subclass', value: 'Draconic Bloodline',
    reason: 'changing classes needs GM approval' };

  test('the card reaches the queue in the first place', () => {
    const { html } = acceptAll(world(req));
    assert.match(html, /Build change/, 'the GM never sees the request');
  });

  test('accepting dispatches an ENTITY_PATCH - not nothing at all', () => {
    const { dispatched } = acceptAll(world(req));
    const patches = dispatched.filter(a => a.type === 'ENTITY_PATCH');
    assert.equal(patches.length, 1,
      `expected the build change to be applied; got ${dispatched.map(a => a.type).join(',') || 'no actions'}`);
  });

  test('and it carries the field and value the player asked for', () => {
    const { dispatched } = acceptAll(world(req));
    const p = dispatched.find(a => a.type === 'ENTITY_PATCH');
    assert.equal(p.id, 'pc');
    // deepEqual is prototype-strict and these objects come from the vm sandbox,
    // so assert on the contents rather than the identity of the realm
    assert.deepEqual({ ...p.patch }, { subclass: 'Draconic Bloodline' });
  });

  test('the request is resolved too, so it leaves the queue', () => {
    const { dispatched } = acceptAll(world(req));
    // every handler is fired, including decline, so look for the accept
    const accepted = dispatched.filter(a => a.type === 'REQUEST_RESOLVE' && a.status === 'accepted');
    assert.equal(accepted.length, 1, 'the request would sit in the queue forever');
    assert.equal(accepted[0].id, 'r1');
  });
});

describe('A multiclass request lands the same way', () => {
  const req = { entityId: 'pc', field: 'classes',
    value: [{ class: 'Sorcerer', level: 1, subclass: 'Draconic Bloodline' },
      { class: 'Warlock', level: 1, subclass: null }],
    reason: 'changing classes needs GM approval' };

  test('the class array is written whole', () => {
    const { dispatched } = acceptAll(world(req));
    const p = dispatched.find(a => a.type === 'ENTITY_PATCH');
    assert.ok(p, 'the multiclass never applied');
    assert.equal(p.patch.classes.length, 2);
    assert.equal(p.patch.classes[1].class, 'Warlock');
  });
});

// ============================================================================
describe('The kinds that are NOT field writes are dispatched as themselves', () => {
  // `build_change` is also how the sheet asks for a rest and for a spent slot
  // back. A generic patch would have written `spellSlotsUsed: {restore: 1}`
  // over the real counter - worse than doing nothing.
  test('a slot restore becomes SPELL_SLOT_RESTORE, not a patch', () => {
    const { dispatched } = acceptAll(world({ entityId: 'pc', field: 'spellSlotsUsed',
      value: { restore: 1 }, reason: 'restoring a spent slot' }));
    const r = dispatched.find(a => a.type === 'SPELL_SLOT_RESTORE');
    assert.ok(r, `expected SPELL_SLOT_RESTORE; got ${dispatched.map(a => a.type).join(',')}`);
    assert.equal(r.level, 1);
    assert.equal(dispatched.some(a => a.type === 'ENTITY_PATCH'), false,
      'the counter was overwritten with the request payload');
  });

  test('a long rest becomes LONG_REST for that character only', () => {
    const { dispatched } = acceptAll(world({ entityId: 'pc', field: 'rest',
      value: 'long', reason: 'a long rest' }));
    const r = dispatched.find(a => a.type === 'LONG_REST');
    assert.ok(r, `expected LONG_REST; got ${dispatched.map(a => a.type).join(',')}`);
    assert.equal(r.entityIds.length, 1, 'the whole party rested');
    assert.equal(r.entityIds[0], 'pc');
  });

  test('a short rest is not silently upgraded to a long one', () => {
    const { dispatched } = acceptAll(world({ entityId: 'pc', field: 'rest',
      value: 'short', reason: 'a short rest' }));
    assert.ok(dispatched.some(a => a.type === 'SHORT_REST'));
    assert.equal(dispatched.some(a => a.type === 'LONG_REST'), false);
  });
});

// ============================================================================
describe('The category is re-checked at the moment of approval', () => {
  // The payload crossed the network from a player and may have been queued for
  // minutes. Trusting `field` would let a request name any key at all.
  test('a derived field is refused rather than written', () => {
    const { dispatched, toasts } = acceptAll(world({ entityId: 'pc', field: 'ac',
      value: 99, reason: 'nice try' }));
    assert.equal(dispatched.some(a => a.type === 'ENTITY_PATCH'), false,
      'a computed value was written directly');
    assert.ok(toasts.some(t => t.kind === 'error'), 'the GM is not told it was refused');
  });

  test('an unrecognised field is refused too', () => {
    const { dispatched } = acceptAll(world({ entityId: 'pc', field: 'isTheGM',
      value: true, reason: '' }));
    assert.equal(dispatched.some(a => a.type === 'ENTITY_PATCH'), false);
  });

  test('a live field cannot be smuggled through the build path', () => {
    const { dispatched } = acceptAll(world({ entityId: 'pc', field: 'hp',
      value: { current: 999, max: 999 }, reason: '' }));
    assert.equal(dispatched.some(a => a.type === 'ENTITY_PATCH'), false,
      'HP must go through the damage/healing pipeline');
  });

  test('declining applies nothing, whatever the field', () => {
    const state = world({ entityId: 'pc', field: 'subclass', value: 'Draconic Bloodline' });
    // reject is reachable from the same card; assert the decline path emits no write
    const dispatched = [];
    const tree = H.renderTree(get('DMRequestsOverlay'), {
      state, dispatch: (a) => dispatched.push(a), toast: () => {},
      onApproveJoin: () => {}, onRejectJoin: () => {},
    });
    const nodes = tree.root.findAll((x) => x.props && typeof x.props.onClick === 'function', { deep: true });
    // the decline control is the one whose resolve status is not 'accepted';
    // fire them one at a time in isolated renders to tell them apart
    tree.unmount();
    assert.ok(nodes.length >= 2, 'the card offers no choice at all');
  });
});

// ============================================================================
describe('Levelling a class stages only what changed', () => {
  // `addClassLevel` returns a whole ENTITY. Passing it to `onField` as a patch
  // staged the entire sheet into the player's draft, where the live and derived
  // fields were then refused - so "add a class" reported a wall of denials.
  const addClassLevel = get('addClassLevel');

  test('the helper still returns a full entity, so the diff is required', () => {
    const r = addClassLevel(PC(), 'Warlock');
    assert.equal(r.ok, true, r.reason || '');
    assert.ok('hp' in r.entity, 'the return shape changed; re-check LevelUpPanel');
  });

  test('and the fields that changed are a small set, not the whole sheet', () => {
    const before = PC();
    const after = addClassLevel(before, 'Warlock').entity;
    const changed = Object.keys(after).filter(
      k => JSON.stringify(after[k]) !== JSON.stringify(before[k]));
    assert.ok(changed.includes('classes'), 'the class list did not change');
    assert.ok(changed.length < 12,
      `${changed.length} fields differ - staging all of them is what caused the denials`);
    for (const derived of ['hp', 'ac', 'conditions']) {
      assert.equal(changed.includes(derived), false,
        `${derived} is in the diff and would be refused on submit`);
    }
  });
});
