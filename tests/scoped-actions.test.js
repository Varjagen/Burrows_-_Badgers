'use strict';
// ============================================================================
// SCOPED CLEARS AND GROUP MEMBERSHIP (v20.5)
// ----------------------------------------------------------------------------
// Six live reducer actions no test dispatched, chosen because a bug in them
// destroys a DM's work: clears that must stay inside one map or one owner,
// death saves that must stay on one creature, and group membership.
//
// All six behave correctly - a useful negative result. What they lacked was not
// correctness but a CHECKED SHAPE: writing these found that
// `TOKEN_GROUP_CREATE` takes `memberIds` while `TOKEN_GROUP_ADD_MEMBERS` takes
// `tokenIds`, and passing the wrong one creates an empty group in silence.
// (CONTRACT 11gr)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
// the tracker and its builders are not in `load-app`'s export set; the render
// harness reaches every binding
const { loadRender } = require('./load-app-render.js');
const H = loadRender();
const get = H.get;
const APP_SRC = require('node:fs').readFileSync(
  require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
// a plain copy: arrays built inside the sandbox are not reference-equal to this
// realm's, so deepEqual on them fails on identity rather than content
const ids = (list) => [...(list || [])].map(x => x.id);

// ============================================================================
describe('A clear stays inside the map it names', () => {
  const world = () => ({
    maps: { m1: { id: 'm1' }, m2: { id: 'm2' } }, currentMapId: 'm1',
    entities: {}, tokens: {}, chat: [],
    drawings: { m1: [{ id: 'd1', owner: 'dm' }, { id: 'd2', owner: 'p1' }],
      m2: [{ id: 'd3', owner: 'p1' }] },
    blockZones: { m1: [{ id: 'b1' }], m2: [{ id: 'b2' }] },
  });

  test('DRAWING_CLEAR_MAP empties one map only', () => {
    const out = A.reducer(world(), { type: 'DRAWING_CLEAR_MAP', mapId: 'm1' });
    assert.deepEqual(ids(out.drawings.m1), []);
    assert.deepEqual(ids(out.drawings.m2), ['d3'], 'it reached another map');
  });

  test('DRAWING_CLEAR_OWNER removes one owner on one map', () => {
    const out = A.reducer(world(), { type: 'DRAWING_CLEAR_OWNER', mapId: 'm1', owner: 'p1' });
    assert.deepEqual(ids(out.drawings.m1), ['d1'], "it took the DM's drawing too");
    assert.deepEqual(ids(out.drawings.m2), ['d3'], "it reached that owner's other map");
  });

  test('BLOCK_ZONE_CLEAR_MAP empties one map only', () => {
    const out = A.reducer(world(), { type: 'BLOCK_ZONE_CLEAR_MAP', mapId: 'm1' });
    assert.deepEqual(ids(out.blockZones.m1), []);
    assert.deepEqual(ids(out.blockZones.m2), ['b2']);
  });
});

describe('Death saves stay on one creature', () => {
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      a: { id: 'a', name: 'A', type: 'PC', conditions: ['Unconscious'],
        hp: { current: 0, max: 10 }, stats: {}, deathSaves: { successes: 2, failures: 1 } },
      b: { id: 'b', name: 'B', type: 'PC', conditions: [],
        hp: { current: 5, max: 10 }, stats: {}, deathSaves: { successes: 1, failures: 1 } },
    };
    return st;
  };

  test('DEATH_SAVE_CLEAR resets the named creature', () => {
    const out = A.reducer(world(), { type: 'DEATH_SAVE_CLEAR', id: 'a' });
    assert.deepEqual({ ...out.entities.a.deathSaves }, { successes: 0, failures: 0 });
  });

  test('and leaves everyone else alone', () => {
    const out = A.reducer(world(), { type: 'DEATH_SAVE_CLEAR', id: 'a' });
    assert.deepEqual({ ...out.entities.b.deathSaves }, { successes: 1, failures: 1 });
  });

  test('DEATH_SAVE_SET writes the given counts', () => {
    const out = A.reducer(world(), { type: 'DEATH_SAVE_SET', id: 'a', successes: 3, failures: 0 });
    assert.deepEqual({ ...out.entities.a.deathSaves }, { successes: 3, failures: 0 });
    assert.deepEqual({ ...out.entities.b.deathSaves }, { successes: 1, failures: 1 });
  });
});

describe('Token group membership', () => {
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.maps = { m: { id: 'm' }, other: { id: 'other' } };
    st.currentMapId = 'm';
    st.tokens = {
      t1: { id: 't1', entityId: 'e', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'e', mapId: 'm', x: 10, y: 0 },
      elsewhere: { id: 'elsewhere', entityId: 'e', mapId: 'other', x: 0, y: 0 },
    };
    return st;
  };
  const create = (st, memberIds) => A.reducer(st,
    { type: 'TOKEN_GROUP_CREATE', id: 'g1', mapId: 'm', name: 'Wolves', memberIds });
  const members = (st) => [...(st.tokenGroups?.g1?.memberIds || [])];

  test('CREATE takes `memberIds` - NOT `tokenIds`', () => {
    // the trap: the wrong key makes an empty group and reports nothing
    assert.deepEqual(members(create(world(), ['t1', 't2'])), ['t1', 't2']);
    const wrongKey = A.reducer(world(), { type: 'TOKEN_GROUP_CREATE', id: 'g1',
      mapId: 'm', name: 'Wolves', tokenIds: ['t1', 't2'] });
    assert.deepEqual(members(wrongKey), [],
      'if this now works, the two actions agree and the note below is stale');
  });

  test('a token on another map cannot join', () => {
    assert.deepEqual(members(create(world(), ['t1', 'elsewhere'])), ['t1']);
  });

  test('ADD_MEMBERS takes `tokenIds`, the other spelling', () => {
    const st = create(world(), ['t1']);
    const out = A.reducer(st, { type: 'TOKEN_GROUP_ADD_MEMBERS', id: 'g1', tokenIds: ['t2'] });
    assert.deepEqual(members(out), ['t1', 't2']);
  });

  test('REMOVE_MEMBERS drops only what it names', () => {
    const st = A.reducer(create(world(), ['t1', 't2']),
      { type: 'TOKEN_GROUP_REMOVE_MEMBERS', id: 'g1', tokenIds: ['t1'] });
    assert.deepEqual(members(st), ['t2']);
  });

  test('an unknown group is left alone rather than created', () => {
    const st = create(world(), ['t1']);
    const out = A.reducer(st, { type: 'TOKEN_GROUP_REMOVE_MEMBERS', id: 'nope', tokenIds: ['t1'] });
    assert.equal(out, st);
  });
});

// ============================================================================
// THE REALM-BOUNDARY COMPARISON (v20.6)
// ----------------------------------------------------------------------------
// An array a reducer creates INSIDE the vm has that realm's Array.prototype, so
// `assert.deepEqual` reports "same structure but are not reference-equal" -
// which reads like a content mismatch and is not one. It cost me three sittings
// across three versions before I named it.
//
// `plain()` copies into this realm. 146 sites already spread by hand and still
// work; this is so a NEW test does not lose the time.
// ============================================================================
const { plain } = require('./load-app.js');

describe('plain() crosses the realm boundary', () => {
  const emptiedInsideTheVm = () => A.reducer({
    maps: { m1: { id: 'm1' } }, currentMapId: 'm1', entities: {}, tokens: {},
    chat: [], drawings: { m1: [{ id: 'd1' }] },
  }, { type: 'DRAWING_CLEAR_MAP', mapId: 'm1' }).drawings.m1;

  test('the problem is real, not imagined', () => {
    // if this ever starts passing, the helper is no longer needed
    const foreign = emptiedInsideTheVm();
    assert.notEqual(Object.getPrototypeOf(foreign), Array.prototype);
    assert.throws(() => assert.deepEqual(foreign.map(d => d.id), []),
      /not reference-equal/);
  });

  test('and plain() removes it', () => {
    assert.deepEqual(plain(emptiedInsideTheVm()).map(d => d.id), []);
  });

  test('it does not use map() on the input', () => {
    // map on a foreign array returns another foreign array - the first version
    // of the helper had exactly the bug it exists to fix
    const copy = plain(emptiedInsideTheVm());
    assert.equal(Object.getPrototypeOf(copy), Array.prototype);
  });

  test('nested objects and arrays come across too', () => {
    const nested = A.reducer({
      maps: { m1: { id: 'm1' } }, currentMapId: 'm1', entities: {}, tokens: {},
      chat: [], drawings: { m1: [{ id: 'd1', pts: [1, 2] }, { id: 'd2' }] },
    }, { type: 'DRAWING_CLEAR_OWNER', mapId: 'm1', owner: 'nobody' }).drawings.m1;
    assert.deepEqual(plain(nested), [{ id: 'd1', pts: [1, 2] }, { id: 'd2' }]);
  });

  test('primitives pass through unchanged', () => {
    assert.equal(plain(3), 3);
    assert.equal(plain('x'), 'x');
    assert.equal(plain(null), null);
    assert.equal(plain(undefined), undefined);
  });
});

// ============================================================================
// MAP LAYERS, INCLUDING ACROSS A BROADCAST (v20.7)
// ----------------------------------------------------------------------------
// Four more live actions no test dispatched. They matter because a layer is a
// map image a DM has uploaded: lose it and the work is gone, and the player's
// copy is held locally because broadcasts strip the bytes to IMG_SENTINEL.
//
// All four are correct, including the part most likely to be wrong - REPLACE
// matches layers by ID, so a reordered broadcast keeps each layer's own
// hydrated bytes rather than handing them to whatever sits at that index.
// ============================================================================
describe('Layer lifecycle', () => {
  const SENTINEL = '__idb_image__';
  const world = () => ({ maps: { m: { id: 'm' }, other: { id: 'other' } },
    currentMapId: 'm', entities: {}, tokens: {}, chat: [], layers: {} });
  const add = (st, id, mapId, imageUrl = SENTINEL) => A.reducer(st,
    { type: 'LAYER_ADD', layer: { id, mapId, imageUrl } });
  const layersOf = (st, mapId) => plain(st.layers?.[mapId] || []);

  test('LAYER_ADD puts the layer on its own map', () => {
    let st = add(world(), 'l1', 'm');
    st = add(st, 'l2', 'other');
    assert.deepEqual(layersOf(st, 'm').map(l => l.id), ['l1']);
    assert.deepEqual(layersOf(st, 'other').map(l => l.id), ['l2']);
  });

  test('LAYER_IMAGE_RECEIVED hydrates the layer it names', () => {
    let st = add(add(world(), 'l1', 'm'), 'l2', 'm');
    st = A.reducer(st, { type: 'LAYER_IMAGE_RECEIVED', mapId: 'm',
      layerId: 'l2', dataUrl: 'data:png,TWO' });
    const [one, two] = layersOf(st, 'm');
    assert.equal(one.imageUrl, SENTINEL, 'it hydrated the wrong layer');
    assert.equal(two.imageUrl, 'data:png,TWO');
  });

  test('LAYER_UPDATE patches one layer and leaves the image alone', () => {
    let st = add(world(), 'l1', 'm', 'data:png,A');
    st = A.reducer(st, { type: 'LAYER_UPDATE', mapId: 'm', id: 'l1', patch: { dmOnly: true } });
    assert.equal(layersOf(st, 'm')[0].dmOnly, true);
    assert.equal(layersOf(st, 'm')[0].imageUrl, 'data:png,A');
  });

  test('LAYER_DELETE removes one layer from one map', () => {
    let st = add(add(world(), 'l1', 'm'), 'l2', 'other');
    st = A.reducer(st, { type: 'LAYER_DELETE', mapId: 'm', id: 'l1' });
    assert.deepEqual(layersOf(st, 'm'), []);
    assert.deepEqual(layersOf(st, 'other').map(l => l.id), ['l2']);
  });

  test('an unknown map is left alone rather than created', () => {
    const st = world();
    assert.equal(A.reducer(st, { type: 'LAYER_DELETE', mapId: 'nope', id: 'l1' }), st);
  });
});

describe('A broadcast does not take the local layer images', () => {
  const SENTINEL = '__idb_image__';
  const hydrated = () => {
    let st = { maps: { m: { id: 'm' } }, currentMapId: 'm', entities: {}, tokens: {},
      chat: [], layers: {} };
    st = A.reducer(st, { type: 'LAYER_ADD', layer: { id: 'l1', mapId: 'm', imageUrl: SENTINEL } });
    st = A.reducer(st, { type: 'LAYER_ADD', layer: { id: 'l2', mapId: 'm', imageUrl: SENTINEL } });
    return A.reducer(st, { type: 'LAYER_IMAGE_RECEIVED', mapId: 'm',
      layerId: 'l2', dataUrl: 'data:png,TWO' });
  };
  const broadcast = (order) => ({ maps: { m: { id: 'm' } }, entities: {}, tokens: {},
    layers: { m: order.map(id => ({ id, mapId: 'm', imageUrl: SENTINEL })) } });
  const after = (order) => plain(A.reducer(hydrated(),
    { type: 'REPLACE', payload: broadcast(order) }).layers.m);

  test('the hydrated layer keeps its bytes', () => {
    assert.equal(after(['l1', 'l2']).find(l => l.id === 'l2').imageUrl, 'data:png,TWO');
  });

  test('and a layer that was never hydrated stays a sentinel', () => {
    assert.equal(after(['l1', 'l2']).find(l => l.id === 'l1').imageUrl, SENTINEL);
  });

  test('a REORDERED broadcast still matches by id, not position', () => {
    // matching by index would hand l2's image to l1
    const out = after(['l2', 'l1']);
    assert.equal(out.find(l => l.id === 'l2').imageUrl, 'data:png,TWO');
    assert.equal(out.find(l => l.id === 'l1').imageUrl, SENTINEL);
  });
});

// ============================================================================
// THE ATTACK ECONOMY, ON THE ONE PATH THAT IS LEFT (v24.4)
// ----------------------------------------------------------------------------
// This block was "ECONOMY_ATTACK IS EQUIVALENT TO THE LIVE PATH" (v20.8): an
// unreachable case diffed clause by clause against `prepareAction` +
// `commitAction`, with the assertions written down so "the deletion can be made
// later without redoing the diff". This is that deletion (CONTRACT 11ie), so the
// comparison has one side left.
//
// The clauses stay, pointed at the surviving path. They are the same four the
// equivalence rested on, so if the live path drifts they still fail - which was
// the other half of why that block was written.
// ============================================================================
describe('Taking an attack spends the action and counts the swing', () => {
  const fighter = (over = {}) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'Ember', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { str: 14, dex: 10, con: 10 },
      level: 5, class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
      economy: { action: false, actionTaken: null, bonus: false, reaction: false,
        freeInteraction: false, attacksMade: 0, disengaged: false, ...over } } };
    st.initiative = { active: true, entries: [{ id: 'e', init: 10 }], turn: 0, round: 1 };
    return st;
  };
  const viaLive = (st) => {
    const plan = A.prepareAction(st, { entityId: 'e', kind: 'attack', isDM: true });
    return plan.ok ? plain(A.commitAction(st, plan.plan).entities.e.economy) : null;
  };

  test('the action is spent and the attack counted', () => {
    const b = viaLive(fighter());
    assert.equal(b.action, true);
    assert.equal(b.attacksMade, 1);
  });

  test('it records the Attack action', () => {
    assert.equal(viaLive(fighter()).actionTaken, 'Attack');
  });

  test('and it is refused once the action went elsewhere', () => {
    const spent = fighter({ action: true, actionTaken: 'Cast a Spell' });
    assert.equal(viaLive(spent), null, 'a creature that cast a spell attacked for free');
  });

  test('the refusal says why, which the deleted case never did', () => {
    const spent = fighter({ action: true, actionTaken: 'Cast a Spell' });
    const plan = A.prepareAction(spent, { entityId: 'e', kind: 'attack', isDM: true });
    assert.equal(plan.ok, false);
    assert.match(String(plan.explanation), /already used its action/);
  });
});

// ============================================================================
// A TURN BEGINS WITH A FULL ECONOMY (v21.3)
// ----------------------------------------------------------------------------
// § 11gy recorded a suspected bug: after the turn passed, the incoming creature
// still read as spent and could not attack. It was a FIXTURE error - initiative
// entries are keyed `entityId` and the probe used `id`, so
// `entries[nextTurn]?.entityId` was undefined and the reset silently did
// nothing.
//
// The behaviour is real and was untested, which is why a bad fixture was
// convincing. These assertions mean the next wrong fixture fails against a
// known-good one instead of looking like a discovery.
// ============================================================================
describe('INIT_ADVANCE refreshes the incoming creature', () => {
  const SPENT = { action: true, bonus: true, reaction: true, freeInteraction: true,
    attacksMade: 2, actionTaken: 'Attack', disengaged: true };
  const combat = () => {
    const st = A.migrateState(A.makeDefaultState());
    const pc = (id) => ({ id, name: id.toUpperCase(), type: 'PC', conditions: [],
      hp: { current: 5, max: 5 }, stats: { str: 14, dex: 10, con: 10 },
      economy: { ...SPENT } });
    st.entities = { a: pc('a'), b: pc('b') };
    st.initiative = { active: true, round: 1, turn: 0,
      entries: [{ entityId: 'a', init: 20 }, { entityId: 'b', init: 10 }] };
    return st;
  };
  const advanced = () => A.reducer(combat(), { type: 'INIT_ADVANCE' });

  test('the turn moves on', () => {
    assert.equal(advanced().initiative.turn, 1);
  });

  test("the incoming creature's economy is fresh", () => {
    const econ = plain(advanced().entities.b.economy);
    assert.equal(econ.action, false);
    assert.equal(econ.attacksMade, 0);
    assert.equal(econ.reaction, false, 'the reaction must be back at turn start');
  });

  test('and it can act', () => {
    // the assertion that would have caught the fixture error immediately
    assert.equal(A.prepareAction(advanced(), { entityId: 'b', kind: 'attack', isDM: true }).ok,
      true, 'a creature began its turn unable to act');
  });

  test('the creature whose turn ENDED is left as it was', () => {
    // refreshing on the way out would hand back a reaction it already spent
    assert.equal(plain(advanced().entities.a.economy).action, true);
  });

  test('entries are keyed entityId - an `id` key resets nobody', () => {
    // the § 11gy trap, pinned: optional chaining turns a wrong key into silence
    const st = combat();
    st.initiative.entries = [{ id: 'a', init: 20 }, { id: 'b', init: 10 }];
    const out = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.equal(plain(out.entities.b.economy).action, true,
      'if this now resets, the reducer tolerates both keys and the note is stale');
  });
});

// ============================================================================
// THE INTENT TRACKER'S UNREACHABLE THIRD (v21.4)
// ----------------------------------------------------------------------------
// Five of the eight INTENT_* actions are dispatched. These three are not, and
// all three work when called:
//
//   INTENT_CANCEL         withdraws a pending request
//   INTENT_CLEAR_SETTLED  prunes settled ones
//   INTENT_FORGET         drops one
//
// `canCancelIntent` exists and its only caller is the dead case, so a player
// who submits a request by mistake cannot take it back.
//
// These pin the engines, which is what makes the `unfinished` verdict evidence
// rather than a guess - and what a future door can be built against.
// ============================================================================
describe('The intent actions nothing calls', () => {
  const tracker = () => get('intentTrackerReducer');
  const fresh = () => ({ intents: {}, order: [] });
  const anIntent = () => get('makePlayerIntent')({ actorId: 'pc', userId: 'p1',
    action: 'move', targets: [], options: {}, expectedCosts: {}, preview: {} });
  const submitted = (i) => tracker()(fresh(), { type: 'INTENT_SUBMIT', intent: i });

  test('a submitted intent is pending', () => {
    const i = anIntent();
    assert.equal(submitted(i).intents[i.intentId].state, 'pending');
  });

  test('INTENT_CANCEL withdraws it', () => {
    const i = anIntent();
    const out = tracker()(submitted(i), { type: 'INTENT_CANCEL', intentId: i.intentId });
    assert.equal(out.intents[i.intentId].state, 'cancelled');
  });

  test('and does not touch one already settled', () => {
    // canCancelIntent guards this; a race must not un-accept a decision
    const i = anIntent();
    const settled = tracker()(submitted(i),
      { type: 'INTENT_RESULT', result: get('acceptIntent')(i.intentId, { explanation: 'ok' }) });
    const out = tracker()(settled, { type: 'INTENT_CANCEL', intentId: i.intentId });
    assert.equal(out.intents[i.intentId].state, 'accepted');
  });

  test('INTENT_CLEAR_SETTLED drops the settled and keeps the pending', () => {
    const done = anIntent();
    const live = anIntent();
    let t = tracker()(fresh(), { type: 'INTENT_SUBMIT', intent: done });
    t = tracker()(t, { type: 'INTENT_SUBMIT', intent: live });
    t = tracker()(t, { type: 'INTENT_RESULT',
      result: get('acceptIntent')(done.intentId, { explanation: 'ok' }) });
    const out = tracker()(t, { type: 'INTENT_CLEAR_SETTLED' });
    assert.deepEqual([...out.order], [live.intentId]);
  });

  // v26.65: INTENT_FORGET is deleted, and INTENT_CANCEL is the HUD's
  // Withdraw, asking the host first (CONTRACT 11lh); both "nothing reaches
  // it" checks are retired, as they asked. The protocol is pinned in
  // intent-withdraw.test.js.
});

// ============================================================================
// WHAT INTENT_CANCEL CAN AND CANNOT DO (v21.5)
// ----------------------------------------------------------------------------
// § 11ha called this "unfinished - no UI offers it", which implied the fix was
// a button. It is not. The tracker is CLIENT-LOCAL: cancelling marks the record
// and drops the preview, and a later host reply is then ignored. The GM never
// hears about it and may still apply the action.
//
// So a control labelled "Cancel" would promise something the protocol does not
// deliver. These assertions are what a future door has to be designed around.
// ============================================================================
describe('INTENT_CANCEL without the host (the fallback since v26.65)', () => {
  const tracker = () => get('intentTrackerReducer');
  const anIntent = () => get('makePlayerIntent')({ actorId: 'pc', userId: 'p1',
    action: 'move', targets: [], options: {}, expectedCosts: {}, preview: { ghost: true } });
  const cancelled = (i) => {
    const t = tracker()({ intents: {}, order: [] }, { type: 'INTENT_SUBMIT', intent: i });
    return tracker()(t, { type: 'INTENT_CANCEL', intentId: i.intentId });
  };

  test('it clears the optimistic preview', () => {
    // the real benefit: the player stops seeing a ghost that is going nowhere
    const i = anIntent();
    assert.equal(cancelled(i).intents[i.intentId].previewApplied, false);
  });

  test('a later reply from the host is IGNORED', () => {
    // which is why it cannot be called a withdrawal: the host answered, and the
    // client threw the answer away
    const i = anIntent();
    const late = tracker()(cancelled(i), { type: 'INTENT_RESULT',
      result: get('acceptIntent')(i.intentId, { explanation: 'ok' }) });
    assert.equal(late.intents[i.intentId].state, 'cancelled');
  });

  // v26.65: a withdrawal reaches the host now (`intent_cancel`), and the
  // record waits for its answer; this local-only path is what remains when
  // the host cannot be told. (CONTRACT 11lh)

  test('the engine still refuses to cancel a settled intent', () => {
    const i = anIntent();
    let t = tracker()({ intents: {}, order: [] }, { type: 'INTENT_SUBMIT', intent: i });
    t = tracker()(t, { type: 'INTENT_RESULT',
      result: get('acceptIntent')(i.intentId, { explanation: 'ok' }) });
    assert.equal(tracker()(t, { type: 'INTENT_CANCEL', intentId: i.intentId })
      .intents[i.intentId].state, 'accepted');
  });
});

// ============================================================================
// customResolution ROUTES NOWHERE (v21.7)
// ----------------------------------------------------------------------------
// § 11hc guessed the per-spell cases were "probably superseded" by the generic
// `SPELL_CAST`. The first one diffed says otherwise.
//
// Twelve spells declare `customResolution` - magic-missile, sleep, witch-bolt,
// moonbeam, cloudkill and more - and the key is VALIDATED by the spell schema
// and read by nothing else. No router sends a cast to a custom resolver, and
// `rollMagicMissile`'s only caller is the dead reducer case.
// ============================================================================
// v21.8: narrowed. The ROUTER claim below is solid. The stronger reading - that
// these spells therefore do nothing - is not: Sleep casts and applies
// Unconscious + Prone through the live path, and a plain Burning Hands dealt no
// damage in the same fixture, so damage needs a step the fixture lacks.
describe('The custom-resolution spells have an engine and no router', () => {
  test('the schema knows twelve of them', () => {
    const keys = Object.keys(get('CUSTOM_RESOLUTION_KEYS') || {});
    assert.ok(keys.includes('magic-missile'));
    assert.ok(keys.length >= 10, `only ${keys.length} declared`);
  });

  test('the dart roller is gone with its dead case', () => {
    // v26.89: `rollMagicMissile` had one caller, the unreachable
    // SPELL_MAGIC_MISSILE case. Both are removed; darts go through the live
    // cast path, which counts them with `magicMissileDarts`. (CONTRACT 11mf)
    assert.equal(/rollMagicMissile\(/.test(APP_SRC), false);
    assert.equal(APP_SRC.includes("case 'SPELL_MAGIC_MISSILE'"), false);
    assert.ok((APP_SRC.match(/magicMissileDarts\(/g) || []).length >= 2, 'the live path no longer counts darts');
  });

  test('and the generic scaling treats extra darts as extra TARGETS', () => {
    // which is the approximation that hides the gap: more darts, each forced
    // onto a different creature
    const fns = get('SPELL_SCALING_FNS');
    const scaled = fns.magicMissile({ targets: 1 }, { extraSlots: 2 });
    assert.equal(scaled.targets, 3);
  });
});

// ============================================================================
// A CAST QUEUES A RESOLUTION; IT DOES NOT APPLY DAMAGE (v21.9)
// ----------------------------------------------------------------------------
// § 11he could not say whether the generic path damages correctly, because a
// plain Burning Hands dealt 0 in the fixture. This is why: `SPELL_CAST` calls
// `resolveTargetedSpellCast`, which builds a QUEUE of attack cinematics, sets
// the first as `activeAttack`, and returns. Damage lands when a cinematic
// resolves - a step after the cast.
//
// So "cast and check hit points" is the wrong shape for a spell test, and every
// future spell diff has to drive the queue.
// ============================================================================
describe('The shape of a real cast', () => {
  const S = () => get('STANDARD_SPELLS');
  const mk = (id, hp) => ({ id, name: id, type: 'Monster', hp: { current: hp, max: hp },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  const world = (spellName) => {
    const sp = S().find(x => x.name === spellName);
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      c: { ...mk('c', 40), type: 'PC', class: 'Wizard', level: 5, spellSlotsUsed: {},
        spellbook: [{ ...sp, id: 'x', prepared: true }],
        items: [{ id: 'f', name: 'Focus', list: 'equipment', qty: 1, equipped: true,
          isSpellFocus: true }] },
      a: mk('a', 40),
    };
    st.initiative = { active: false };
    return st;
  };
  const cast = (name) => A.reducer(world(name),
    { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });

  test('an attack spell cast succeeds and spends the slot', () => {
    const out = cast('Burning Hands');
    assert.equal(out.lastCastResult.ok, true);
    assert.deepEqual(plain(out.entities.c.spellSlotsUsed), { 1: 1 });
  });

  test('but the target is NOT damaged by the cast itself', () => {
    // the fact that made § 11he look like a Magic Missile bug
    assert.equal(cast('Burning Hands').entities.a.hp.current, 40);
  });

  test('because a cinematic is waiting to resolve', () => {
    const out = cast('Burning Hands');
    assert.ok(out.activeAttack, 'nothing was queued, so the damage is simply lost');
    assert.equal(out.activeAttack.targetId, 'a');
  });

  test('a condition spell lands at cast time, within its pool', () => {
    // v22.7: a 1st-level Sleep pool is 5d8 and the target has 40 hit points, so
    // it sleeps only on a high roll. Assert the cast, and that the outcome is
    // explained either way.
    const out = cast('Sleep');
    assert.equal(out.lastCastResult.ok, true);
    assert.match((out.chat || []).map(m => m.text || '').join(' '),
      /falls asleep|left in the pool/);
  });
});

// ============================================================================
// MAGIC MISSILE: THE DIFF, FINISHED (v22.0)
// ----------------------------------------------------------------------------
// Using § 11hf's procedure. The generic path gets the hard part RIGHT: the
// cinematic is auto-hit (`toHit: null, hit: true`), matching Fire Bolt's shape
// otherwise, so nothing is broken in the way § 11hd feared.
//
// What it cannot do is DART ASSIGNMENT. Darts are scaled into targets, so one
// cinematic is queued per target - and a caster aiming all three darts at one
// enemy gets one dart's worth. The rule is "one creature or several".
// ============================================================================
describe('Magic Missile, generic path versus the dead case', () => {
  const S = () => get('STANDARD_SPELLS');
  const mk = (id) => ({ id, name: id, type: 'Monster', hp: { current: 40, max: 40 },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  const queueFor = (targets) => {
    const sp = S().find(x => x.name === 'Magic Missile');
    const st = A.migrateState(A.makeDefaultState());
    const entities = { c: { ...mk('c'), type: 'PC', class: 'Wizard', level: 5,
      spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Focus', list: 'equipment', qty: 1, equipped: true,
        isSpellFocus: true }] } };
    for (const t of targets) entities[t] = mk(t);
    st.entities = entities;
    const prep = get('prepareSpellCast')(st,
      { casterId: 'c', spellId: 'x', isDM: true, targetIds: targets });
    return plain(get('resolveTargetedSpellCast')(st,
      { ...prep.plan, targetIds: targets }).queue || []);
  };

  test('the cinematic auto-hits, as the spell requires', () => {
    const [q] = queueFor(['a']);
    assert.equal(q.toHit, null, 'a to-hit roll was queued for a spell that never misses');
    assert.equal(q.hit, true);
  });

  test('one cinematic per DART, not per target', () => {
    // v23.1: three darts at 1st level, dealt round-robin over the chosen
    // targets. These asserted one-per-target while the gap was open.
    assert.equal(queueFor(['a']).length, 3);
    assert.equal(queueFor(['a', 'b']).length, 3);
  });

  test('all three reach a single chosen enemy', () => {
    assert.deepEqual(queueFor(['a']).map(q => q.targetId), ['a', 'a', 'a']);
  });

  test('and two targets split them 2/1', () => {
    assert.deepEqual(queueFor(['a', 'b']).map(q => q.targetId), ['a', 'b', 'a']);
  });

  test('and a repeated target id splits them unevenly, as the spell allows', () => {
    // v26.89: what only the dead case could do, the live path does with a
    // repeated id - so the case and its roller were deleted. (CONTRACT 11mf)
    assert.deepEqual(queueFor(['a', 'b', 'b']).map(q => q.targetId), ['a', 'b', 'b']);
  });
});

// ============================================================================
// THE TWO ACTIONS THE NEW PANEL REACHES (v23.2)
// ----------------------------------------------------------------------------
// Giving `EFFECT_UNSCHEDULE` and `SPELL_DELAYED_BLAST_GROW` a door made them
// live - and the § 11gi ratchet immediately noticed they were live but never
// dispatched in a test. Dispatched here, through the reducer.
// ============================================================================
describe('Unscheduling and growing an area', () => {
  const world = () => ({ currentMapId: 'm', maps: { m: { id: 'm' } }, entities: {},
    tokens: {}, chat: [],
    scheduledEffects: [
      { id: 'fx1', mapId: 'm', spellName: 'Moonbeam', turnsLeft: 3, casterId: 'c' },
      { id: 'fx2', mapId: 'm', spellName: 'Delayed Blast Fireball', casterId: 'c',
        customResolution: 'delayed-blast-fireball', dice: 12, turnsLeft: 2 },
    ] });
  const ids = (st) => plain(st.scheduledEffects || []).map(e => e.id);

  test('EFFECT_UNSCHEDULE removes the area it names', () => {
    const out = A.reducer(world(), { type: 'EFFECT_UNSCHEDULE', id: 'fx1' });
    assert.deepEqual(ids(out), ['fx2']);
  });

  test('and leaves the others alone', () => {
    const out = A.reducer(world(), { type: 'EFFECT_UNSCHEDULE', id: 'fx2' });
    assert.deepEqual(ids(out), ['fx1']);
  });

  test('an unknown id changes nothing', () => {
    const st = world();
    assert.deepEqual(ids(A.reducer(st, { type: 'EFFECT_UNSCHEDULE', id: 'nope' })),
      ['fx1', 'fx2']);
  });

  test('SPELL_DELAYED_BLAST_GROW keeps the bead and changes it', () => {
    const before = plain(world().scheduledEffects).find(e => e.id === 'fx2');
    const out = A.reducer(world(), { type: 'SPELL_DELAYED_BLAST_GROW', effectId: 'fx2' });
    const after = plain(out.scheduledEffects).find(e => e.id === 'fx2');
    assert.ok(after, 'growing the bead destroyed it');
    assert.notDeepEqual(after, before, 'growing the bead changed nothing');
  });

  test('and growing one does not touch the other area', () => {
    const out = A.reducer(world(), { type: 'SPELL_DELAYED_BLAST_GROW', effectId: 'fx2' });
    assert.deepEqual(ids(out), ['fx1', 'fx2']);
  });
});

// ============================================================================
// WHY EFFECT_MOVE_AREA IS NOT JUST A MISSING BUTTON (v23.3)
// ----------------------------------------------------------------------------
// § 11gw called this "unfinished - needs a map control". Reading it properly:
// the action refuses any area whose `movableByAction` is not set, and that flag
// appears EXACTLY ONCE in the codebase - in the refusal that reads it.
//
// Nothing sets it, no spell field feeds it, and `EFFECT_SCHEDULE` builds its
// effects from area ticks that have no concept of movement. So a control would
// dispatch an action that refuses every area in the game.
// ============================================================================
describe('A movable area carries its movement rules', () => {
  test('Moonbeam declares them in the library', () => {
    const mb = get('STANDARD_SPELLS').find(s => s.name === 'Moonbeam');
    assert.equal(mb.movableByAction, true);
    assert.equal(mb.moveRangeFt, 60);
  });

  test('and the scheduler carries them onto the effect', () => {
    // v23.3: it dropped both, so EFFECT_MOVE_AREA refused every area and the
    // gap looked like a missing control rather than a missing field
    assert.match(APP_SRC, /movableByAction: !!e\.movableByAction/);
  });

  test('and the action refuses an area without it', () => {
    const st = { entities: {}, tokens: {}, chat: [],
      scheduledEffects: [{ id: 'fx', spellName: 'Moonbeam', casterId: 'c' }] };
    const out = A.reducer(st, { type: 'EFFECT_MOVE_AREA', effectId: 'fx', dx: 10, dy: 0 });
    assert.deepEqual(plain(out.scheduledEffects), plain(st.scheduledEffects));
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /cannot|not movable|Moonbeam/);
  });

  test('and the control exists now', () => {
    // v23.4: written in v23.3 to assert no dispatcher existed. It does now, so
    // the assertion inverts - which is the test doing its job, not noise.
    assert.match(APP_SRC, /type: 'EFFECT_MOVE_AREA'/);
  });
});

// ============================================================================
// MOVING A MOONBEAM (v23.4)
// ============================================================================
describe('EFFECT_MOVE_AREA, with a control at last', () => {
  const world = (over = {}) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: { id: 'c', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: {}, economy: get('baseEconomy')() } };
    st.currentMapId = 'm';
    st.maps = { m: { id: 'm' } };
    st.initiative = { active: false };
    st.scheduledEffects = [{ id: 'mb', mapId: 'm', spellName: 'Moonbeam',
      movableByAction: true, moveRangeFt: 60, casterId: 'c',
      origin: { x: 100, y: 100 }, ...over }];
    return st;
  };
  const move = (st, dx, dy) => A.reducer(st,
    { type: 'EFFECT_MOVE_AREA', effectId: 'mb', dx, dy, isDM: true });
  const originOf = (st) => plain(st.scheduledEffects)[0].origin;

  test('a legal move shifts the origin', () => {
    // the position lives in `origin`, not x/y - a fixture using x/y moves
    // nothing and looks like the action being broken
    assert.deepEqual(originOf(move(world(), 50, 0)), { x: 150, y: 100 });
  });

  test('and says so', () => {
    assert.match((move(world(), 50, 0).chat || []).map(m => m.text || '').join(' '),
      /moves Moonbeam/);
  });

  test('beyond its range it is refused, with the limit named', () => {
    const out = move(world(), 5000, 0);
    assert.deepEqual(originOf(out), { x: 100, y: 100 }, 'it moved anyway');
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /up to 60 ft/);
  });

  test('an area that is not movable is refused', () => {
    const st = world({ movableByAction: false });
    assert.deepEqual(originOf(move(st, 50, 0)), { x: 100, y: 100 });
  });

  test('the panel offers four directions, only for a movable area', () => {
    const render = (effects) => {
      const sent = [];
      const tree = H.renderTree(get('HazardsPanel'), {
        state: { currentMapId: 'm', maps: { m: { id: 'm' } }, entities: {}, tokens: {},
          chat: [], hazards: {}, scheduledEffects: effects },
        dispatch: (a) => sent.push(a), onClose: () => {} });
      const arrows = tree.root.findAll(n => n.type === 'button'
        && /^Move /.test(String(n.props['aria-label'] || '')), { deep: true });
      return { tree, sent, arrows };
    };
    const movable = render([{ id: 'mb', mapId: 'm', spellName: 'Moonbeam',
      movableByAction: true }]);
    assert.equal(movable.arrows.length, 4);
    H.act(() => { movable.arrows[0].props.onClick(); });
    assert.equal(movable.sent[0].type, 'EFFECT_MOVE_AREA');
    assert.equal(movable.sent[0].dx, -50, 'five feet west, at ten pixels a foot');
    movable.tree.unmount();

    const fixed = render([{ id: 'web', mapId: 'm', spellName: 'Web' }]);
    assert.equal(fixed.arrows.length, 0, 'a fixed area offered a move control');
    fixed.tree.unmount();
  });
});

// ============================================================================
// THE UI REDUCER'S UNREACHABLE OPERATIONS (v23.5)
// ----------------------------------------------------------------------------
// 22 of its 36 actions are dispatched, so the reducer itself is live. Ten
// operations inside it are not, and two shapes are worth pinning.
// ============================================================================
describe('The local draft has a reader (and, since v26.61, a writer)', () => {
  const ui = () => get('uiReducer') || get('UI_REDUCER');

  test('a composed draft would reach the player list', () => {
    // `selectPendingRequests` folds `draftRequest` in, and has five callers -
    // so the feature is wired at the READING end
    const sel = get('selectPendingRequests');
    assert.equal(typeof sel, 'function');
    const out = sel({ pendingRequests: {} }, 'p1',
      { draftRequest: { id: 'd1', kind: 'apply_damage', peerId: 'p1' } });
    // the selector returns { draft, live, resolved, all } - the draft is its own
    // field AND folded into `all`
    assert.equal(plain(out.draft).id, 'd1');
    assert.ok(JSON.stringify(plain(out.all)).includes('d1'),
      'the draft never reaches the list, so the reader is dead too');
  });

  // v26.61: the writer exists - the player's "Ask the GM" window drafts,
  // sends and discards. Its behaviour is pinned in ask-the-gm.test.js; the
  // "nothing composes one" check is retired, as it asked. (CONTRACT 11ld)
});

describe('The Modal manages focus, and no field shadows it', () => {
  // v25.3: a test here counted writes and reads of `lastFocusedElementId` in
  // app.js as TEXT, to justify the triage verdict. The verdict is acted on now -
  // `UI_SET_FOCUS` and the field are deleted (CONTRACT 11in) - so the count is
  // moot and the source-text assertion goes with it. What remains is the
  // behaviour that made the field redundant, which was always the real evidence.
  test('the reducer holds no focus id at all', () => {
    assert.equal('lastFocusedElementId' in get('initialPlayerUiState')(), false);
  });

  test('and the Modal restores focus on its own', () => {
    // the behaviour that makes the field redundant, asserted rather than assumed
    const doc = H.sandbox.document;
    const before = doc.createElement('button');
    before.focus();
    const tree = H.renderTree(get('Modal'), { label: 'T',
      children: H.React.createElement('div', { className: 'modal' }, 'x') });
    tree.unmount();
    assert.equal(doc.activeElement, before);
  });
});

// ============================================================================
// SURPRISE WAS INERT (v23.6)
// ----------------------------------------------------------------------------
// `entity.surprised` is read in 18 places - it stops movement, refuses actions
// with a reason, and is cleared when the creature's first turn ends. The only
// writer that can set it TRUE was `SURPRISE_SET`, which nothing dispatched, so
// no creature could ever be surprised and the whole rule sat unreachable.
//
// The token context menu already carries a condition grid; the toggle belongs
// there.
// ============================================================================
describe('A creature can be marked surprised', () => {
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'Bram', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { str: 14, dex: 10, con: 10 },
      economy: get('baseEconomy')() } };
    st.initiative = { active: true, round: 1, turn: 0,
      entries: [{ entityId: 'e', init: 10 }] };
    return st;
  };
  const surprised = () => A.reducer(world(), { type: 'SURPRISE_SET', entityIds: ['e'] });

  test('the menu offers the toggle', () => {
    const sent = [];
    const tree = H.renderTree(get('TokenContextMenu'), {
      token: { id: 't', entityId: 'e', visible: true },
      entity: world().entities.e, x: 0, y: 0, dispatch: (a) => sent.push(a),
      onClose: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const button = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Surprised', { deep: true })[0];
    assert.ok(button, 'no way to mark a creature surprised');
    H.act(() => { button.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => a.type), ['SURPRISE_SET']);
  });

  test('and clears it when already set', () => {
    const sent = [];
    const tree = H.renderTree(get('TokenContextMenu'), {
      token: { id: 't', entityId: 'e', visible: true },
      entity: { ...world().entities.e, surprised: true }, x: 0, y: 0,
      dispatch: (a) => sent.push(a), onClose: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const button = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Surprised', { deep: true })[0];
    H.act(() => { button.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => a.type), ['SURPRISE_CLEAR']);
  });

  test('a surprised creature cannot act, and is told why', () => {
    // the 18 readers were all live; only the writer was missing
    const plan = A.prepareAction(surprised(), { entityId: 'e', kind: 'attack', isDM: true });
    assert.equal(plan.ok, false);
    assert.match(String(plan.explanation || plan.reason), /surprised/);
  });

  test('an unsurprised one can', () => {
    assert.equal(A.prepareAction(world(), { entityId: 'e', kind: 'attack', isDM: true }).ok,
      true);
  });

  test('and surprise ends when its turn does', () => {
    assert.equal(A.reducer(surprised(), { type: 'INIT_ADVANCE' }).entities.e.surprised,
      false);
  });

  test('SURPRISE_CLEAR lifts it directly', () => {
    // the menu test asserts the action is SENT; this asserts the reducer acts
    // on it. The § 11gi ratchet caught the difference immediately.
    const out = A.reducer(surprised(), { type: 'SURPRISE_CLEAR', entityId: 'e' });
    assert.equal(out.entities.e.surprised, false);
    assert.equal(A.prepareAction(out, { entityId: 'e', kind: 'attack', isDM: true }).ok,
      true, 'cleared, and still cannot act');
  });
});

// ============================================================================
// MOUNTED COMBAT WAS INERT TOO (v23.7)
// ----------------------------------------------------------------------------
// `MOVE_TOKEN` already drags a rider's token along with its mount - three
// separate places read `mountedOnId`. The only writer was `MOUNT_SET`, which
// nothing dispatched, so nobody could ever mount: the same shape as surprise
// (§ 11hw), one version later.
//
// The context menu offers a ride when exactly one OTHER token is selected, and
// a dismount when already mounted.
// ============================================================================
describe('Mounting and dismounting', () => {
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const rider = (over = {}) => ({ id: 'r', name: 'Wren', type: 'PC', conditions: [],
    hp: { current: 10, max: 10 }, stats: {}, sizeCategory: 'Small', ...over });
  const menu = (entity, selectedTokens) => {
    const sent = [];
    const tree = H.renderTree(get('TokenContextMenu'), {
      token: { id: 'tr', entityId: entity.id, visible: true }, entity, x: 0, y: 0,
      dispatch: (a) => sent.push(a), onClose: () => {}, selectedTokens });
    const find = (re) => tree.root.findAll(n => n.type === 'button'
      && re.test(text(n)), { deep: true })[0];
    return { tree, sent, find };
  };
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { r: rider(), m: { id: 'm', name: 'Pony', type: 'Monster',
      conditions: [], hp: { current: 20, max: 20 }, stats: {},
      sizeCategory: 'Medium', speed: 40 } };
    st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'x', x: 0, y: 0 },
      tm: { id: 'tm', entityId: 'm', mapId: 'x', x: 0, y: 0 } };
    st.maps = { x: { id: 'x' } };
    st.currentMapId = 'x';
    st.initiative = { active: false };
    return st;
  };
  const mounted = () => A.reducer(world(), { type: 'MOUNT_SET', riderId: 'r', mountId: 'm' });

  test('a ride is offered when one other token is selected', () => {
    const { tree, sent, find } = menu(rider(), [{ id: 'tm', entityId: 'm' }]);
    const ride = find(/Ride/);
    assert.ok(ride, 'no way to mount');
    H.act(() => { ride.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => `${a.type}:${a.mountId}`), ['MOUNT_SET:m']);
  });

  test('not offered with nothing selected', () => {
    const { tree, find } = menu(rider(), []);
    assert.equal(find(/Ride/), undefined);
    tree.unmount();
  });

  test('nor when the selection is the creature itself', () => {
    // riding yourself is the obvious silly case
    const { tree, find } = menu(rider(), [{ id: 'tr', entityId: 'r' }]);
    assert.equal(find(/Ride/), undefined);
    tree.unmount();
  });

  test('a mounted creature is offered a dismount instead', () => {
    const { tree, sent, find } = menu(rider({ mountedOnId: 'm' }), []);
    const off = find(/Dismount/);
    assert.ok(off);
    H.act(() => { off.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => a.type), ['MOUNT_CLEAR']);
  });

  test('MOUNT_SET links them', () => {
    assert.equal(mounted().entities.r.mountedOnId, 'm');
  });

  test('and the rider then travels with the mount', () => {
    // the live behaviour that had no way of being reached
    const moved = A.reducer(mounted(), { type: 'MOVE_TOKEN',
      request: { tokenId: 'tm', toX: 200, toY: 0, isDM: true, kind: 'free' } });
    assert.equal(moved.tokens.tr.x, 200, 'the rider was left behind');
  });

  test('MOUNT_CLEAR puts them down, and they stop following', () => {
    const moved = A.reducer(mounted(), { type: 'MOVE_TOKEN',
      request: { tokenId: 'tm', toX: 200, toY: 0, isDM: true, kind: 'free' } });
    const off = A.reducer(moved, { type: 'MOUNT_CLEAR', riderId: 'r' });
    assert.equal(off.entities.r.mountedOnId ?? null, null);
    const after = A.reducer(off, { type: 'MOVE_TOKEN',
      request: { tokenId: 'tm', toX: 400, toY: 0, isDM: true, kind: 'free' } });
    assert.equal(after.tokens.tr.x, 200, 'a dismounted rider is still being dragged');
  });
});

// ============================================================================
// STANDING UP, AND THE CLAUSE THE LIVE PATH LACKED (v23.9)
// ----------------------------------------------------------------------------
// § 11hy refused to label `STAND_UP` superseded because a fixture left the
// creature Prone. The fixture was at fault: `MOVEMENT_MODE` requires
// `action.entityId` to match the open movement session, and mine omitted it.
//
// Settled, the diff found a real gap. The live path cleared Prone and charged
// half a speed for ANY creature - including a Paralyzed one, which is Prone by
// definition and has no speed at all. The dead case always refused.
// ============================================================================
describe('Standing up from Prone', () => {
  const world = (conditions) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'Pib', type: 'PC', conditions,
      hp: { current: 10, max: 10 }, stats: {}, speeds: { walk: 30 },
      economy: get('baseEconomy')() } };
    st.movement = { entityId: 'e', usedFt: 0, mode: 'walk', prone: true };
    return st;
  };
  const stand = (conditions) => A.reducer(world(conditions),
    { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'stand' });

  test('the action needs the session entity id', () => {
    // omitting it is a silent no-op, which is what made § 11hy look unresolved
    const out = A.reducer(world(['Prone']), { type: 'MOVEMENT_MODE', mode: 'stand' });
    assert.deepEqual(plain(out.entities.e.conditions), ['Prone']);
  });

  test('a healthy creature stands and pays half its speed', () => {
    const out = stand(['Prone']);
    assert.deepEqual(plain(out.entities.e.conditions), []);
    assert.equal(out.movement.usedFt, 15);
  });

  test('a Paralyzed creature cannot stand', () => {
    // it is Prone by definition and has no speed; standing it up was free
    const out = stand(['Prone', 'Paralyzed']);
    assert.ok(plain(out.entities.e.conditions).includes('Prone'));
    assert.equal(out.movement.usedFt, 0, 'it spent movement it does not have');
  });

  test('and is told why', () => {
    assert.match((stand(['Prone', 'Paralyzed']).chat || [])
      .map(m => m.text || '').join(' '), /cannot stand up/);
  });

  test('nor can a Restrained one', () => {
    assert.ok(plain(stand(['Prone', 'Restrained']).entities.e.conditions).includes('Prone'));
  });

  test('and a creature that stands is told so', () => {
    // v26.89: the success line ported from the retired STAND_UP case
    assert.match((stand(['Prone']).chat || []).map(m => m.text || '').join(' '), /Pib stands up \(15 ft of movement\)/);
  });
});

// ============================================================================
// A READIED ACTION THAT COULD NEVER FIRE (v24.4)
// ----------------------------------------------------------------------------
// `ECONOMY_READY` is dispatched from the player intent path, so a creature can
// take the Ready action: the action is spent, a trigger is recorded, and a
// readied SPELL is cast now with its slot gone. `ECONOMY_TRIGGER_READY` is the
// only thing that fires one, and nothing dispatched it. So the readied action
// was held forever - the reaction never spent, a readied concentration spell
// never concentrating - and nothing in the interface showed it was held at all,
// not even to the GM who has to rule on the trigger.
//
// Whether the trigger occurred is a GM ruling, so the control is the GM's. The
// engine was already correct; only the door was missing. (CONTRACT 11ie)
// ============================================================================
describe('A readied action can be unleashed', () => {
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const holder = (over = {}) => ({ id: 'e', name: 'Bram', type: 'PC', conditions: [],
    hp: { current: 10, max: 10 }, stats: { str: 14, dex: 10, con: 10 },
    economy: get('baseEconomy')(),
    readied: { trigger: 'the orc steps closer', action: 'Shield', spell: null }, ...over });
  const menu = (entity) => {
    const sent = [];
    const tree = H.renderTree(get('TokenContextMenu'), {
      token: { id: 't', entityId: 'e', visible: true },
      entity, x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {} });
    const btn = tree.root.findAll(n => n.type === 'button'
      && /Unleash readied/.test(text(n)), { deep: true })[0];
    return { sent, tree, btn };
  };

  test('the menu offers it when one is held', () => {
    const m = menu(holder());
    assert.ok(m.btn, 'a creature can ready an action and nothing can fire it');
    assert.match(text(m.btn), /Shield/, 'the control does not say what is held');
    H.act(() => { m.btn.props.onClick(); });
    m.tree.unmount();
    assert.deepEqual(m.sent.map(a => a.type), ['ECONOMY_TRIGGER_READY']);
    assert.equal(m.sent[0].entityId, 'e');
  });

  test('and does not offer it when nothing is held', () => {
    const m = menu(holder({ readied: null }));
    assert.equal(m.btn, undefined, 'the menu offers to unleash nothing');
    m.tree.unmount();
  });

  test('the trigger the GM has to rule on is on the control itself', () => {
    const m = menu(holder());
    assert.match(String(m.btn.props.title), /the orc steps closer/);
    m.tree.unmount();
  });

  test('with no reaction left it is disabled AND says why', () => {
    const spent = holder({ economy: { ...get('baseEconomy')(), reaction: true } });
    const m = menu(spent);
    assert.equal(m.btn.props.disabled, true,
      'the reducer refuses silently, so a click would look like nothing happening');
    assert.match(String(m.btn.props.title), /no reaction available/);
    assert.match(String(m.btn.props['aria-label']), /no reaction available/);
    m.tree.unmount();
  });

  test('firing it spends the reaction and clears what was held', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: holder() };
    st.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'e', init: 10 }] };
    const out = A.reducer(st, { type: 'ECONOMY_TRIGGER_READY', entityId: 'e' });
    assert.equal(plain(out.entities.e.economy).reaction, true);
    assert.equal(out.entities.e.readied ?? null, null);
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /unleashes a readied Shield/);
  });

  test('a readied concentration spell begins concentrating when it fires', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: holder({ readied: { trigger: 't', action: 'Hex',
      spell: { name: 'Hex', concentration: true } } }) };
    st.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'e', init: 10 }] };
    const out = A.reducer(st, { type: 'ECONOMY_TRIGGER_READY', entityId: 'e' });
    assert.equal(out.entities.e.concentratingOn, 'Hex');
  });

  test('the initiative tracker shows that one is held, so the GM knows to look', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: holder() };
    st.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'e', init: 10 }] };
    const tree = H.renderTree(get('InitiativeTracker'), { state: st, mode: 'dm',
      dispatch: () => {}, onClose: () => {} });
    const flags = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('init-readied-flag'), { deep: true });
    assert.equal(flags.length, 1, 'a held readied action is invisible in the tracker');
    assert.match(String(flags[0].props.title), /the orc steps closer/);
    tree.unmount();
  });
});
