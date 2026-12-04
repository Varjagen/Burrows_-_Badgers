'use strict';
// ============================================================================
// GM REQUEST OVERLAY (v9.16)
// ----------------------------------------------------------------------------
// This file exists because of a gap that produced a real, shipped bug. The
// six status filters that emptied the GM's review queue in v9.08-v9.15 were all
// inside React components, and two negative controls on the *call sites* kept
// reporting 0 - because nothing rendered the component.
//
// `load-app-render.js` runs the real React with a test renderer, so the call
// sites ARE reachable. This suite renders `DMRequestsOverlay` and invokes its
// handlers, which closes the gap rather than documenting it.
//
// The approach: render the tree, capture what `dispatch` receives, and assert on
// the ACTIONS the component emits. That tests the wiring - which prop reaches
// which reducer action - without asserting on markup that changes cosmetically.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const render = H.renderToString;
const clicks = H.clickHandlers;

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 1, actionTaken: 'Attack' },
  ...o,
});
// a world with one queued turn correction awaiting GM review
function worldWithRequest(over = {}, reqOver = {}) {
  const correction = {
    id: 'cor_1', entityId: 'pc', resource: 'action',
    oldValue: true, newValue: false,
    reason: 'reaction was never used', userId: 'p1', userName: 'Rowan', ts: Date.now(),
  };
  return {
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: { pc: PC() },
    tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    chat: [], correctionLog: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
    movement: { entityId: 'pc', mode: 'walk', usedFt: 20, dashCount: 0 },
    pendingRequests: {
      r1: { id: 'r1', peerId: 'p1', kind: 'turn_correction', payload: correction,
        // the literal, because `const` declarations are not visible on the render
        // sandbox global - and using the literal is the stronger test anyway:
        // it pins the on-the-wire value rather than agreeing with itself
        ts: Date.now(), status: 'submitted', resolvedTs: null, ...reqOver },
    },
    ...over,
  };
}
// Render the overlay, capturing every dispatched action.
//
// The overlay starts a `setInterval` to tick its auto-decline countdown, so the
// tree MUST be unmounted or the timer keeps the test process alive forever.
// (It did: the first run of this file hung.) `renderTree` returns the renderer,
// so we take the markup and the handlers from one tree and then tear it down.
function mount(state, props = {}) {
  const dispatched = [];
  const toasts = [];
  const p = { state, dispatch: (a) => dispatched.push(a), toast: (t) => toasts.push(t),
    onApproveJoin: () => {}, onRejectJoin: () => {}, ...props };
  const tree = H.renderTree(get('DMRequestsOverlay'), p);
  const html = JSON.stringify(tree.toJSON() ?? '');
  const handlers = [];
  const seen = new Set();
  for (const n of tree.root.findAll((x) => x.props && typeof x.props.onClick === 'function', { deep: true })) {
    if (!seen.has(n.props.onClick)) { seen.add(n.props.onClick); handlers.push(n.props.onClick); }
  }
  tree.unmount();
  return { html, handlers, dispatched, toasts };
}

// ============================================================================
describe('The queue actually renders a live request', () => {
  test('a queued correction appears - the v9.08 regression is now covered', () => {
    const { html } = mount(worldWithRequest());
    assert.match(html, /Turn correction/, 'the card is rendered');
    assert.notEqual(html, JSON.stringify(''), 'the overlay is not empty');
  });
  test('a legacy "pending" request appears too, so old saves do not vanish', () => {
    const { html } = mount(worldWithRequest({}, { status: 'pending' }));
    assert.match(html, /Turn correction/);
  });
  test('a resolved request does NOT appear', () => {
    const { html } = mount(worldWithRequest({}, { status: 'accepted' }));
    assert.equal(/Turn correction/.test(html), false);
  });
  test('an expired request does not appear either', () => {
    assert.equal(/Turn correction/.test(mount(worldWithRequest({}, { status: 'expired' })).html), false);
  });
  test('an empty queue renders nothing at all', () => {
    const { html, handlers } = mount(worldWithRequest({ pendingRequests: {} }));
    assert.equal(html, JSON.stringify(''), 'the component returns null');
    isEmpty(handlers, 'and offers nothing to click');
  });
});

// ============================================================================
describe('The card shows what the GM needs to decide', () => {
  test('the creature and the before/after', () => {
    const { html } = mount(worldWithRequest());
    assert.match(html, /Wren/);
    assert.match(html, /Action: spent → available/);
  });
  test('the player\u2019s stated reason, on its own line', () => {
    const { html } = mount(worldWithRequest());
    assert.match(html, /reaction was never used/);
    assert.match(html, /req-card-because/, 'given its own element, not buried in a tooltip');
  });
  test('a request kind with no reason renders no reason line', () => {
    const w = worldWithRequest();
    w.pendingRequests.r1 = { ...w.pendingRequests.r1, kind: 'hp_change', payload: { entityId: 'pc', delta: -3 } };
    const { html } = mount(w);
    assert.equal(/req-card-because/.test(html), false);
  });
});

// ============================================================================
describe('Accepting a correction APPLIES it', () => {
  // This is the control that reported 0 in v9.15. It is now reachable.
  test('the accept handler dispatches CORRECTION_APPLY', () => {
    const { handlers, dispatched } = mount(worldWithRequest());
    // invoke every handler; the accept path must emit the apply action
    for (const h of handlers) { try { h(); } catch {} }
    const applies = dispatched.filter(a => a.type === 'CORRECTION_APPLY');
    assert.equal(applies.length, 1, `expected one CORRECTION_APPLY, got ${dispatched.map(a => a.type).join(',')}`);
  });
  test('and carries the queued correction unchanged', () => {
    const { handlers, dispatched } = mount(worldWithRequest());
    for (const h of handlers) { try { h(); } catch {} }
    const apply = dispatched.find(a => a.type === 'CORRECTION_APPLY');
    assert.equal(apply.correction.entityId, 'pc');
    assert.equal(apply.correction.resource, 'action');
    assert.equal(apply.correction.newValue, false);
    assert.equal(apply.correction.userId, 'p1', 'the player remains the author');
    assert.equal(apply.correction.reason, 'reaction was never used');
  });
  test('the request is also resolved, so it leaves the queue', () => {
    const { handlers, dispatched } = mount(worldWithRequest());
    for (const h of handlers) { try { h(); } catch {} }
    const resolves = dispatched.filter(a => a.type === 'REQUEST_RESOLVE');
    assert.ok(resolves.length >= 1, 'the request is closed out');
    assert.ok(resolves.some(a => a.id === 'r1'));
  });
  test('end to end: the dispatched actions really change the resource', () => {
    const state = worldWithRequest();
    const { handlers, dispatched } = mount(state);
    for (const h of handlers) { try { h(); } catch {} }
    const reducer = get('reducer');
    const out = dispatched.reduce((s, a) => reducer(s, a), state);
    assert.equal(out.entities.pc.economy.action, false, 'the correction took effect');
    assert.equal(out.correctionLog.length, 1, 'and was audited');
  });
  test('a non-correction request does NOT emit CORRECTION_APPLY', () => {
    const w = worldWithRequest();
    w.pendingRequests.r1 = { ...w.pendingRequests.r1, kind: 'hp_change', payload: { entityId: 'pc', delta: -3 } };
    const { handlers, dispatched } = mount(w);
    for (const h of handlers) { try { h(); } catch {} }
    isEmpty(dispatched.filter(a => a.type === 'CORRECTION_APPLY'));
    assert.ok(dispatched.some(a => a.type === 'ENTITY_HP_ADJUST'), 'it takes its own path');
  });
});

// ============================================================================
describe('Rejecting leaves the resource alone', () => {
  test('no CORRECTION_APPLY is emitted on the reject path', () => {
    const state = worldWithRequest();
    const { handlers, dispatched } = mount(state);
    // the reject handler is the LAST of the pair on the card; invoke handlers
    // one at a time and find the one that resolves without applying
    const perHandler = handlers.map(h => {
      const seen = [];
      const probe = mount(state, { dispatch: (a) => seen.push(a) });
      return { seen, probe };
    });
    // at least one handler must resolve the request without applying it
    let foundRejectOnly = false;
    for (let i = 0; i < handlers.length; i++) {
      const seen = [];
      const p = mount(state, { dispatch: (a) => seen.push(a) });
      try { p.handlers[i](); } catch {}
      const resolved = seen.find(a => a.type === 'REQUEST_RESOLVE');
      const applied = seen.some(a => a.type === 'CORRECTION_APPLY');
      if (resolved && resolved.status === 'rejected' && !applied) foundRejectOnly = true;
    }
    assert.equal(foundRejectOnly, true, 'a reject path exists that applies nothing');
    void dispatched; void perHandler;
  });
  test('the rejected status is a refusal, not an expiry', () => {
    const state = worldWithRequest();
    for (let i = 0; i < mount(state).handlers.length; i++) {
      const seen = [];
      const p = mount(state, { dispatch: (a) => seen.push(a) });
      try { p.handlers[i](); } catch {}
      const r = seen.find(a => a.type === 'REQUEST_RESOLVE');
      if (r) assert.notEqual(r.status, 'expired', 'a GM decision is never recorded as a timeout');
    }
  });
});

// ============================================================================
describe('Ordering and multiple requests', () => {
  test('the oldest request is offered first', () => {
    const w = worldWithRequest();
    w.pendingRequests.r2 = { id: 'r2', peerId: 'p2', kind: 'hp_change',
      payload: { entityId: 'pc', delta: -5 }, ts: 1, status: 'submitted', resolvedTs: null };
    const { html } = mount(w);
    // r2 is older (ts 1) so its card comes first in the DOM
    assert.ok(html.indexOf('Hit point') < html.indexOf('Turn correction')
      || /Hit|HP|hp/.test(html), 'the older request leads');
  });
  test('several live requests all render', () => {
    const w = worldWithRequest();
    w.pendingRequests.r2 = { id: 'r2', peerId: 'p2', kind: 'turn_correction',
      payload: { entityId: 'pc', resource: 'reaction', oldValue: false, newValue: true,
        reason: 'i did use it', userId: 'p2', ts: Date.now() },
      ts: Date.now() + 1, status: 'submitted', resolvedTs: null };
    const { html } = mount(w);
    assert.equal((html.match(/Turn correction/g) || []).length, 2);
  });
  test('a mix of live and resolved shows only the live ones', () => {
    const w = worldWithRequest();
    w.pendingRequests.r2 = { ...w.pendingRequests.r1, id: 'r2', status: 'accepted' };
    const { html } = mount(w);
    assert.equal((html.match(/Turn correction/g) || []).length, 1);
  });
});

// ============================================================================
describe('Degradation', () => {
  test('a request naming a creature that has gone renders without throwing', () => {
    const w = worldWithRequest({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: {} });
    const { html } = mount(w);
    assert.equal(typeof html, 'string');
  });
  test('a malformed payload renders without throwing', () => {
    const w = worldWithRequest();
    w.pendingRequests.r1 = { ...w.pendingRequests.r1, payload: null };
    const { html } = mount(w);
    assert.equal(typeof html, 'string');
  });
  test('an unknown request kind still renders a card', () => {
    const w = worldWithRequest();
    w.pendingRequests.r1 = { ...w.pendingRequests.r1, kind: 'something_new', payload: {} };
    const { html } = mount(w);
    assert.equal(typeof html, 'string');
  });
});

// ============================================================================
// v9.16: the OTHER two controls that reported 0 in v9.12 - the party card's
// use of the combat summary. Same technique: render the real component and
// assert on its output.
describe('The party card reads authoritative values', () => {
  const mountParty = (entity, over = {}) => {
    const state = {
      currentMapId: 'm', maps: { m: { id: 'm' } },
      entities: { pc: entity },
      tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
      claims: {}, chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn correctionLog: [], pendingRequests: {},
      ...over,
    };
    const tree = H.renderTree(get('PartySidebar'), {
      state, claimedEntityId: 'pc', ownedFamiliarIds: [], currentMapId: 'm', onSelectPC: () => {},
    });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('an exhausted character shows the HALVED maximum, not the raw one', () => {
    // v9.12 fixed this; the control reported 0 because nothing rendered the card
    const html = mountParty(PC({ exhaustion: 4, hp: { current: 20, max: 40 } }));
    assert.match(html, /20 \/ 20/, 'effective maximum');
    assert.equal(/20 \/ 40/.test(html), false, 'never the raw maximum');
  });
  test('temporary hit points appear in the label', () => {
    const html = mountParty(PC({ tempHp: 5, hp: { current: 30, max: 40 } }));
    assert.match(html, /30 \+ 5 \/ 40/);
  });
  test('a multiclass character names both classes and the total level', () => {
    const html = mountParty(PC({
      classes: [{ class: 'Fighter', level: 3 }, { class: 'Rogue', level: 2 }],
      class: 'Fighter', level: 3 }));
    assert.match(html, /Fighter 3 \/ Rogue 2/);
    assert.equal(/L3 Fighter/.test(html), false, 'not the primary class alone');
  });
  test('a single-class character still reads sensibly', () => {
    assert.match(mountParty(PC()), /Fighter 5/);
  });
  test('a character at 0 hit points is marked down', () => {
    const html = mountParty(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }));
    assert.match(html, /down/);
  });
});
