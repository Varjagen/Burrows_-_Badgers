'use strict';
// ============================================================================
// A FILLED-IN "FEATURES & TRAITS" FIELD DOES NOT STOP A CREATURE MOVING (v26.87)
// ----------------------------------------------------------------------------
// The sheet's `features` is free text. Nimble Escape's check called `.some`
// on it as if it were a list, so once a player typed anything there, every
// move preview of their character threw ("(entity.features || []).some is not
// a function"), the drag handler died before sending, and the character could
// not be moved at all. (CONTRACT 11md)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const PC = (o = {}) => ({ id: 'pc', type: 'PC', name: 'Pebble', faction: 'party', conditions: [], hp: { current: 10, max: 10 },
  level: 1, class: 'Rogue', classes: [{ class: 'Rogue', level: 1 }], stats: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
  speeds: { walk: 30 }, items: [], weapons: [], spellbook: [], economy: A.baseEconomy(),
  features: 'Sneak Attack 1d6. Thieves\' Cant. Darkvision 60 ft.', traits: 'Brave; small', inventory: 'rope, 3 torches', ...o });
// in combat, on the PC's turn: out of combat a plain move never reached the
// opportunity-attack check that threw
const host = (o, { combat = true } = {}) => ({ ...A.migrateState(A.makeDefaultState()), entities: { pc: PC(o) }, currentMapId: 'm', maps: { m: { id: 'm' } },
  tokens: { t: { id: 't', entityId: 'pc', mapId: 'm', x: 100, y: 100, visible: true } },
  claims: { p1: { pc: 'pc', familiars: [], playerName: 'Ann' } },
  initiative: combat ? { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', initiative: 15 }] } : { active: false, entries: [], round: 0, turn: 0 } });

describe('Moving a creature whose sheet has text in Features', () => {
  test('out of combat, as before', () => {
    assert.ok(A.prepareMove(host({}, { combat: false }), { tokenId: 't', toX: 150, toY: 100, isDM: true }).ok);
  });
  test('in combat: the move is previewed, adjudicated by the host, and applied', () => {
    const s = host();
    const pv = A.prepareMove(s, { tokenId: 't', toX: 150, toY: 100, isDM: true });
    assert.ok(pv.ok, pv.explanation);
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't', toX: 150, toY: 100, moveKind: 'walk', txVersion: A.TRANSACTION_VERSIONS.move } }), { isDM: false });
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.tokens.t.x, 150);
  });
  test('the player\'s drag sends the move', () => {
    const st = A.reducer(A.makeDefaultState(), { type: 'REPLACE', payload: A.filterStateForPlayer(host(), 'p1') });
    const sent = [];
    const sync = { sendPlayerAction: () => true, sendIntent: (i) => { sent.push(i); return true; }, sendIntentCancel: () => true, send: () => true, setIntentReconciler: () => {} };
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Ann',
      sync, syncStatus: 'live', onLogout: () => {}, roomCode: 'r', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const map = tree.root.findAll(n => n.type === get('MapCanvas'), { deep: true })[0];
    let r;
    H.act(() => { r = map.props.onTokenMove('t', 150, 100); });
    tree.unmount();
    assert.equal(r, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].action, 'move');
  });
});

describe('Nimble Escape, read from every shape `features` comes in', () => {
  const has = (features) => A.hasNimbleEscape({ features });
  test('the sheet\'s text', () => {
    assert.equal(has('Nimble Escape. The goblin can Disengage or Hide as a bonus action.'), true);
    assert.equal(has('Pack Tactics'), false);
  });
  test('an imported list of names or of objects', () => {
    assert.equal(has(['Pack Tactics', 'Nimble Escape']), true);
    assert.equal(has([{ name: 'Nimble Escape' }]), true);
    assert.equal(has([{ name: 'Keen Smell' }]), false);
  });
  test('an object keyed by name', () => {
    assert.equal(has({ 'Nimble Escape': { desc: '...' } }), true);
    assert.equal(has({ 'Keen Smell': 'advantage on smell' }), false);
  });
  test('empty, missing or nonsense', () => {
    for (const f of ['', null, undefined, 42, true]) assert.equal(has(f), false, String(f));
  });
});

describe('Other text fields that were read as lists', () => {
  test('a condition that drops held items, on a creature with text in Inventory', () => {
    const r = A.applyConditionOnset(PC(), 'Unconscious');
    assert.equal(r.entity.inventory, 'rope, 3 torches', 'the text is left as it was');
    // and through the reducer: falling unconscious
    const s = host();
    const out = A.reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'pc', delta: -10, source: 'test' });
    assert.ok(out.entities.pc.conditions.includes('Unconscious'));
    assert.equal(out.entities.pc.inventory, 'rope, 3 torches');
  });
});

describe('A move held for an opportunity attack', () => {
  const held = () => {
    const s = host();
    s.entities.gob = { ...PC(), id: 'gob', type: 'Monster', name: 'Goblin', faction: 'goblins', features: 'Nothing nimble' };
    s.tokens.g = { id: 'g', entityId: 'gob', mapId: 'm', x: 50, y: 100, visible: true };
    s.initiative.entries.push({ entityId: 'gob', initiative: 5 });
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't', toX: 200, toY: 100, moveKind: 'walk', txVersion: A.TRANSACTION_VERSIONS.move } }), { isDM: false });
    return r.apply.reduce((a, x) => A.reducer(a, x), s);
  };
  test('is held on the host for the GM, as the rules say', () => {
    const out = held();
    assert.equal(out.pendingOpportunity?.moverId, 'pc');
    assert.equal(out.tokens.t.x, 100, 'not moved until the GM decides');
  });
  test('the mover\'s player is told why, and by whom', () => {
    const st = A.reducer(A.makeDefaultState(), { type: 'REPLACE', payload: A.filterStateForPlayer(held(), 'p1') });
    assert.equal(st.pendingOpportunity.reactorId, 'gob');
    const sync = { sendPlayerAction: () => true, sendIntent: () => true, sendIntentCancel: () => true, send: () => true, setIntentReconciler: () => {} };
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Ann',
      sync, syncStatus: 'live', onLogout: () => {}, roomCode: 'r', toast: () => {},
      settings: { theme: 'dark' }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const text = JSON.stringify(tree.toJSON());
    tree.unmount();
    assert.match(text, /Pebble is leaving Goblin's reach\. The move finishes once the GM decides on the opportunity attack\./);
  });
  test('when the GM lets them go, the move finishes', () => {
    const out = A.reducer(held(), { type: 'OPPORTUNITY_RESOLVE', accept: false });
    assert.equal(out.tokens.t.x, 200);
    assert.equal(out.pendingOpportunity, null);
  });
});
