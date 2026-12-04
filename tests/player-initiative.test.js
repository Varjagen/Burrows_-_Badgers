'use strict';
// ============================================================================
// PLAYER INITIATIVE (v9.55)
// ----------------------------------------------------------------------------
// The player was shown the DM's tracker with `dispatch={() => {}}` - a
// read-only pass over a component built for editing. The guard is
// `mode === 'dm'` at each editable field, so ONE missed guard exposes an
// editable initiative to a player, and the no-op dispatch means it would fail
// silently rather than loudly.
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
const { playerInitiativeModel } = A;

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  stats: { str: 14, dex: 16, con: 14, int: 12, wis: 12, cha: 10 },
  hp: { current: 20, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], size: 'Medium', economy: {}, ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: {
    pc: E(),
    mate: E({ id: 'mate', name: 'Brann', concentratingOn: 'Bless' }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', conditions: ['Prone', 'Poisoned', 'Blinded', 'Deafened'] }),
    spy: E({ id: 'spy', name: 'The Watcher', type: 'Monster', hiddenFromPlayers: true }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tMate: { id: 'tMate', entityId: 'mate', mapId: 'm', x: ft(5), y: 0 },
    tOrc: { id: 'tOrc', entityId: 'orc', mapId: 'm', x: ft(10), y: 0 },
    tSpy: { id: 'tSpy', entityId: 'spy', mapId: 'm', x: ft(40), y: 0, visible: false },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] },
    p2: { pc: 'mate', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, turnEnd: null,
  initiative: { active: true, round: 3, turn: 0, entries: [
    { entityId: 'pc', roll: 18 },
    { entityId: 'orc', roll: 14 },
    { entityId: 'spy', roll: 12, hiddenFromPlayers: true },
    { entityId: 'mate', roll: 9 },
  ] },
  ...over,
});
const model = (s = world(), peerId = 'p1') => playerInitiativeModel(s, { peerId, viewerId: 'pc' });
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
  const tree = H.renderTree(get('PlayerInitiative'), { state: world(), peerId: 'p1',
    viewerId: 'pc', variant: 'panel', onFocusToken: () => {}, ...over });
  return { tree, text: () => textOf(tree),
    find: (p) => tree.root.findAll(p, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    byLabel: (s) => tree.root.findAll(n => n.props?.['aria-label'] === s, { deep: true })[0],
    done: () => tree.unmount() };
}

// ============================================================================
describe('Players get their OWN component', () => {
  test('the DM tracker is no longer rendered for players', () => {
    assert.equal(/<InitiativeTracker[^>]*mode="player"/.test(SRC), false,
      'the player is still shown the DM tracker in read-only mode');
  });
  test('and it is not passed a no-op dispatch', () => {
    assert.equal(/InitiativeTracker[\s\S]{0,80}dispatch=\{\(\) => \{\}\}/.test(SRC), false);
  });
  test('the player component renders NO editable field', () => {
    const m = mount();
    isEmpty(m.find(n => n.type === 'input'), 'a player can edit initiative');
    isEmpty(m.find(n => n.type === 'select'));
    m.done();
  });
});

// ============================================================================
describe('It shows the fight', () => {
  test('the round', () => {
    assert.equal(model().round, 3);
    assert.match(mount().text(), /Round\s*3/);
  });
  test('the current combatant', () => {
    assert.equal(model().currentId, 'pc');
    assert.equal(model().currentName, 'Wren');
  });
  test('YOUR TURN, prominently, when it is yours', () => {
    const m = mount();
    assert.match(m.text(), /Your turn/);
    m.done();
  });
  test('and somebody else\u2019s name when it is not', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 1 };
    const m = mount({ state: s });
    assert.equal(/Your turn/.test(m.text()), false);
    assert.match(m.text(), /Orc/);
    m.done();
  });
  test('the initiative order', () => {
    const names = model().entries.map(e => e.name);
    assert.deepEqual(names.join(','), 'Wren,Orc,Brann');
  });
  test('ready status', () => {
    const s = world();
    s.initiative.entries = s.initiative.entries.map(e =>
      e.entityId === 'mate' ? { ...e, ready: 'when the door opens' } : e);
    assert.ok(model(s).entries.find(e => e.entityId === 'mate').ready);
    assert.match(mount({ state: s }).text(), /ready/);
  });
  test('concentration', () => {
    assert.equal(model().entries.find(e => e.entityId === 'mate').concentratingOn, 'Bless');
  });
  test('visible conditions, with an overflow count', () => {
    const orc = model().entries.find(e => e.entityId === 'orc');
    assert.equal(orc.conditions.shown.length, 3);
    assert.equal(orc.conditions.overflow, 1);
  });
  test('a downed combatant is marked', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, hp: { current: 0, max: 20 } };
    assert.equal(model(s).entries.find(e => e.entityId === 'orc').down, true);
  });
  test('with no fight, it says so rather than rendering an empty list', () => {
    const s = world({ initiative: { active: false, entries: [] } });
    assert.equal(model(s).active, false);
    assert.match(mount({ state: s }).text(), /No fight/);
  });
});

// ============================================================================
describe('Hidden combatants are OMITTED', () => {
  test('a secret entry does not appear', () => {
    isEmpty(model().entries.filter(e => e.entityId === 'spy'),
      'a hidden combatant was listed, which reveals that it exists');
  });
  test('nor does its name anywhere in the panel', () => {
    const m = mount();
    assert.equal(/Watcher/.test(m.text()), false);
    m.done();
  });
  test('the list is SHORTER than the real order', () => {
    assert.equal(model().entries.length, 3);
    assert.equal(world().initiative.entries.length, 4, 'the fixture really has a hidden entry');
  });
  test('when a hidden creature is acting, the turn is not named', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 2 };   // the Watcher
    const mm = model(s);
    assert.equal(mm.currentName, null, 'a hidden combatant was named');
    assert.match(mm.announcement, /cannot see/);
  });
  test('and the panel says a turn is happening without saying whose', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 2 };
    const m = mount({ state: s });
    assert.match(m.text(), /unseen/);
    assert.equal(/Watcher/.test(m.text()), false);
    m.done();
  });
  test('another player\u2019s roll is never shown', () => {
    const mm = model();
    assert.equal(mm.entries.find(e => e.entityId === 'orc').roll, null);
    assert.equal(mm.entries.find(e => e.entityId === 'mate').roll, null);
  });
  test('but your own is', () => {
    assert.equal(model().entries.find(e => e.entityId === 'pc').roll, 18);
  });
  test('and the panel does not print another creature\u2019s number', () => {
    const m = mount();
    assert.equal(/\b14\b/.test(m.text()), false, "the orc's roll was shown");
    m.done();
  });
});

// ============================================================================
describe('Focusing a token', () => {
  test('clicking an entry focuses its CURRENT-MAP token', () => {
    const picked = [];
    const m = mount({ onFocusToken: (id) => picked.push(id) });
    m.byLabel('Orc').props.onClick();
    assert.equal(picked[0], 'tOrc');
    m.done();
  });
  test('a combatant not on this map cannot be focused', () => {
    const s = world();
    s.tokens.tOrc = { ...s.tokens.tOrc, mapId: 'other' };
    const mm = model(s);
    const orc = mm.entries.find(e => e.entityId === 'orc');
    assert.equal(orc.onMap, false);
    isEmpty(orc.tokens, 'a token on another map was offered for focus');
  });
  test('and its control is disabled, saying why', () => {
    const s = world();
    s.tokens.tOrc = { ...s.tokens.tOrc, mapId: 'other' };
    const m = mount({ state: s });
    const btn = m.byLabel('Orc, not on this map');
    assert.ok(btn, 'no row for the off-map combatant');
    assert.equal(btn.props.disabled, true);
    m.done();
  });
  test('several instances offer one control each', () => {
    const s = world();
    s.tokens.tOrcB = { id: 'tOrcB', entityId: 'orc', mapId: 'm', x: ft(30), y: 0 };
    assert.equal(model(s).entries.find(e => e.entityId === 'orc').tokens.length, 2);
    const m = mount({ state: s });
    assert.ok(m.byLabel('Focus Orc, instance 1'));
    assert.ok(m.byLabel('Focus Orc, instance 2'));
    m.done();
  });
  test('and each focuses a DIFFERENT token', () => {
    const s = world();
    s.tokens.tOrcB = { id: 'tOrcB', entityId: 'orc', mapId: 'm', x: ft(30), y: 0 };
    const picked = [];
    const m = mount({ state: s, onFocusToken: (id) => picked.push(id) });
    m.byLabel('Focus Orc, instance 1').props.onClick();
    m.byLabel('Focus Orc, instance 2').props.onClick();
    assert.notEqual(picked[0], picked[1]);
    m.done();
  });
});

// ============================================================================
describe('End Turn', () => {
  test('it is offered on your turn', () => {
    const m = mount({ onEndTurn: () => {} });
    assert.ok(m.buttons().some(b => /End your turn/.test(textOf(b))));
    m.done();
  });
  test('and NOT on somebody else\u2019s', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 1 };
    const m = mount({ state: s, onEndTurn: () => {} });
    assert.equal(m.buttons().some(b => /End your turn/.test(textOf(b))), false);
    m.done();
  });
  test('a pending request disables it and says it is waiting', () => {
    const m = mount({ onEndTurn: () => {}, endTurnPending: true });
    const btn = m.buttons().find(b => /Waiting/.test(textOf(b)));
    assert.ok(btn, 'a pending end-turn is not visible');
    assert.equal(btn.props.disabled, true);
    m.done();
  });
  test('a queued request shows even when the turn has moved on', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 1 };
    s.turnEnd = { entityId: 'pc' };
    assert.equal(model(s).pendingEndTurn, true);
    assert.match(mount({ state: s }).text(), /with the table/);
  });
  test('it reports the request', () => {
    const ended = [];
    const m = mount({ onEndTurn: () => ended.push(1) });
    m.buttons().find(b => /End your turn/.test(textOf(b))).props.onClick();
    assert.equal(ended.length, 1);
    m.done();
  });
});

// ============================================================================
describe('Announcement and sound', () => {
  test('a live region carries the turn announcement', () => {
    const m = mount();
    const live = m.find(n => n.props?.['aria-live'] === 'polite')[0];
    assert.ok(live, 'a screen reader is never told the turn changed');
    assert.equal(live.props.role, 'status');
    m.done();
  });
  test('it is polite, so it does not interrupt', () => {
    const m = mount();
    assert.equal(m.find(n => n.props?.['aria-live'] === 'assertive').length, 0);
    m.done();
  });
  test('it is visually hidden, not shown twice', () => {
    const m = mount();
    assert.equal(m.find(n => n.props?.['aria-live'] === 'polite')[0].props.className, 'sr-only');
    m.done();
  });
  test('and names the round and whose turn it is', () => {
    assert.match(model().announcement, /Round 3/);
    assert.match(model().announcement, /your turn/i);
  });
  test('the sound is OPT-IN', () => {
    const beeps = [];
    const m = mount({ onSound: (k) => beeps.push(k), prefs: {} });
    isEmpty(beeps, 'a chime played without the player asking for one');
    m.done();
  });
  test('and plays when enabled, on YOUR turn', () => {
    const beeps = [];
    const m = mount({ onSound: (k) => beeps.push(k), prefs: { turnSound: true } });
    assert.deepEqual([...beeps], ['yourTurn']);
    m.done();
  });
  test('but not on somebody else\u2019s', () => {
    const s = world();
    s.initiative = { ...s.initiative, turn: 1 };
    const beeps = [];
    const m = mount({ state: s, onSound: (k) => beeps.push(k), prefs: { turnSound: true } });
    isEmpty(beeps, 'a chime on every creature\u2019s turn is noise, not a cue');
    m.done();
  });
});

// ============================================================================
describe('Three presentations, one model', () => {
  test('the strip renders compactly', () => {
    const m = mount({ variant: 'strip' });
    assert.match(m.text(), /Round\s*3/);
    assert.match(m.text(), /Your turn/);
    m.done();
  });
  test('the strip disappears entirely when there is no fight', () => {
    const s = world({ initiative: { active: false, entries: [] } });
    const m = mount({ state: s, variant: 'strip' });
    assert.equal(m.tree.toJSON(), null, 'an empty strip takes topbar space for nothing');
    m.done();
  });
  test('the mobile variant renders the list', () => {
    const m = mount({ variant: 'mobile' });
    assert.match(m.text(), /Orc/);
    m.done();
  });
  test('all three are mounted in the interface', () => {
    assert.match(SRC, /variant="strip"/);
    assert.match(SRC, /variant="panel"/);
    assert.match(SRC, /variant="mobile"/);
  });
  test('every variant hides the same secret combatant', () => {
    for (const variant of ['strip', 'panel', 'mobile']) {
      const m = mount({ variant });
      assert.equal(/Watcher/.test(m.text()), false, `${variant} leaked a hidden combatant`);
      m.done();
    }
  });
});
