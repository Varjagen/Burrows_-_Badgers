'use strict';
// ============================================================================
// DOCK CONTENT PANELS AND UNREAD STATE (v9.52)
// ----------------------------------------------------------------------------
// The dock's tabs held whatever component was nearest to hand: Character used
// `CompactSheet`, Spells a bare `SpellSlotGrid`, and Foes an entire
// `RevealedMonstersSidebar` - a `.sidebar` nested inside the dock.
//
// And `UI_CHAT_READ` existed in the reducer and was NEVER DISPATCHED, so the
// unread badge could never clear once it appeared. Nothing excluded the
// player's own messages either, so typing raised your own unread count.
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
const R = A.playerUiReducer, init = A.initialPlayerUiState;
const S = (n) => ({ ...A.STANDARD_SPELLS.find(x => x.name === n), prepared: true });

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 16, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 22, max: 34 }, speeds: { walk: 30 },
  skillProfs: { Arcana: true, Perception: true }, saveProfs: { int: true, wis: true },
  items: [], weaponProfs: { simple: true, martial: false, specific: [] }, weapons: [],
  spellbook: [S('Magic Missile'), S('Fireball')], spellSlotsUsed: {},
  handsTotal: 2, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const state = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', imageUrl: null } },
  entities: {
    pc: E(),
    gobA: E({ id: 'gobA', name: 'Goblin', type: 'Monster', spellbook: [], hp: { current: 7, max: 7 } }),
    gobB: E({ id: 'gobB', name: 'Goblin', type: 'Monster', spellbook: [],
      hp: { current: 2, max: 7 }, conditions: ['Prone'] }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    tA: { id: 'tA', entityId: 'gobA', mapId: 'm', x: ft(10), y: 0, visible: true },
    tB: { id: 'tB', entityId: 'gobB', mapId: 'm', x: ft(15), y: 0, visible: true },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
  lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'gobA' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const props = (over = {}) => ({
  state: state(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
  sync: { sendPlayerAction: () => {}, connected: true }, syncStatus: 'live',
  onLogout: () => {}, roomCode: 'ABCD', toast: () => {}, settings: {},
  onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false,
  onCloseSettings: () => {}, ...over,
});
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
function mountDock(p = props()) {
  const tree = H.renderTree(get('PlayerInterface'), p);
  const dock = tree.root.findAllByType(get('PlayerRightDock'), { deep: true })[0];
  const typesIn = (node) => {
    const types = [];
    const walk = (el) => {
      if (!el || typeof el !== 'object') return;
      if (Array.isArray(el)) return el.forEach(walk);
      if (typeof el.type === 'function') types.push(el.type.name);
      walk(el.props && el.props.children);
    };
    walk(node);
    return types;
  };
  return { tree, dock, typesIn, done: () => tree.unmount() };
}
function mountPanel(name, p) {
  const tree = H.renderTree(get(name), p);
  return { tree, text: () => textOf(tree),
    find: (pred) => tree.root.findAll(pred, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    done: () => tree.unmount() };
}

// ============================================================================
describe('The dock is given content-only panels', () => {
  test('all four exist as components', () => {
    for (const n of ['PlayerCharacterPanel', 'PlayerSpellsPanel', 'PlayerFoesPanel', 'PlayerChatPanel']) {
      assert.equal(typeof get(n), 'function', `${n} is not a component`);
    }
  });
  test('Character gets the panel, not CompactSheet', () => {
    const m = mountDock();
    const types = m.typesIn(m.dock.props.characterNode);
    assert.ok(types.includes('PlayerCharacterPanel'), 'the dock still uses CompactSheet');
    m.done();
  });
  test('Spells gets the panel, not a bare slot grid', () => {
    const m = mountDock();
    const types = m.typesIn(m.dock.props.spellsNode);
    assert.ok(types.includes('PlayerSpellsPanel'));
    assert.equal(types.includes('SpellSlotGrid'), false, 'the slot grid is still the whole tab');
    m.done();
  });
  test('Foes gets the panel, not a nested sidebar', () => {
    const m = mountDock();
    const types = m.typesIn(m.dock.props.foesNode);
    assert.ok(types.includes('PlayerFoesPanel'));
    assert.equal(types.includes('RevealedMonstersSidebar'), false,
      'an entire sidebar is still nested inside the dock');
    m.done();
  });
  test('Chat gets the panel', () => {
    const m = mountDock();
    assert.ok(m.typesIn(m.dock.props.chatNode).includes('PlayerChatPanel'));
    m.done();
  });
  test('NO panel renders a .sidebar element', () => {
    for (const [name, p] of [
      ['PlayerCharacterPanel', { state: state(), entityId: 'pc', onOpenFullSheet: () => {} }],
      ['PlayerSpellsPanel', { state: state(), entityId: 'pc', onCast: () => {} }],
      ['PlayerFoesPanel', { state: state(), currentMapId: 'm',
        ownedEntityIds: new Set(['pc']), peerId: 'p1', onSelectToken: () => {} }],
    ]) {
      const m = mountPanel(name, p);
      const sidebars = m.find(n => typeof n.props?.className === 'string'
        && /\bsidebar\b/.test(n.props.className));
      isEmpty(sidebars, `${name} nests a .sidebar inside the dock`);
      m.done();
    }
  });
});

// ============================================================================
describe('The character panel shows what the HUD does not', () => {
  const panel = () => mountPanel('PlayerCharacterPanel',
    { state: state(), entityId: 'pc', onOpenFullSheet: () => {} });

  test('saves are listed', () => {
    const t = panel().text();
    assert.match(t, /Saving Throws/);
    for (const a of ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']) assert.match(t, new RegExp(a));
  });
  test('skills are listed', () => {
    const t = panel().text();
    assert.match(t, /Skills/);
    assert.match(t, /Arcana/);
    assert.match(t, /Perception/);
  });
  test('proficiency is marked, not just implied', () => {
    const m = panel();
    const prof = m.find(n => typeof n.props?.className === 'string' && n.props.className.includes('prof'));
    assert.ok(prof.length >= 2, 'no proficient rows are marked');
    m.done();
  });
  test('core values the HUD does not repeat are shown', () => {
    const t = panel().text();
    assert.match(t, /Proficiency/);
    assert.match(t, /Passive Perception/);
  });
  test('and hit points are NOT repeated - the HUD has them', () => {
    const t = panel().text();
    assert.equal(/hit points|HP\b/i.test(t), false,
      'the panel duplicates what the persistent HUD already shows');
  });
  test('a full-sheet button is offered', () => {
    const m = panel();
    assert.ok(m.buttons().some(b => /full sheet/i.test(textOf(b))));
    m.done();
  });
  test('and it reports the request', () => {
    const opened = [];
    const m = mountPanel('PlayerCharacterPanel',
      { state: state(), entityId: 'pc', onOpenFullSheet: () => opened.push(1) });
    m.buttons().find(b => /full sheet/i.test(textOf(b))).props.onClick();
    assert.equal(opened.length, 1);
    m.done();
  });
});

// ============================================================================
describe('The foes panel lists TOKEN instances', () => {
  const panel = (s = state()) => mountPanel('PlayerFoesPanel',
    { state: s, currentMapId: 'm', ownedEntityIds: new Set(['pc']), peerId: 'p1', onSelectToken: () => {} });

  test('two identical goblins are TWO rows', () => {
    const m = panel();
    const rows = m.find(n => n.props?.className?.includes?.('roster-row'));
    assert.equal(rows.length, 2, 'the two goblins were collapsed into one row');
    m.done();
  });
  test('and are distinguishable', () => {
    const m = panel();
    const names = m.find(n => n.props?.className === 'roster-name').map(textOf);
    assert.notEqual(names[0], names[1], 'a player cannot tell which goblin is which');
    m.done();
  });
  test('the player\u2019s own creature is not listed as a foe', () => {
    const m = panel();
    assert.equal(/Wren/.test(m.text()), false);
    m.done();
  });
  test('health is a BAND, not a number', () => {
    const m = panel();
    const t = m.text();
    assert.match(t, /unhurt|hurt|bloodied|near death/);
    assert.equal(/\b2 *\/ *7\b/.test(t), false, 'exact hit points were leaked to the player');
    m.done();
  });
  test('conditions are shown', () => {
    assert.match(panel().text(), /Prone/);
  });
  test('selecting a row reports its TOKEN id', () => {
    const picked = [];
    const m = mountPanel('PlayerFoesPanel', { state: state(), currentMapId: 'm',
      ownedEntityIds: new Set(['pc']), peerId: 'p1', onSelectToken: (id) => picked.push(id) });
    // the row is a listbox option now; its focus control carries the token id
    const focus = m.find(n => n.props?.['aria-label']?.startsWith?.('Focus '))[0];
    focus.props.onClick();
    assert.ok(['tA', 'tB'].includes(picked[0]), `got ${picked[0]}, not a token id`);
    m.done();
  });
  test('a hidden token is not listed', () => {
    const s = state();
    s.tokens.tA = { ...s.tokens.tA, visible: false };
    const m = panel(s);
    assert.equal(m.find(n => n.props?.className?.includes?.('roster-row')).length, 1);
    m.done();
  });
  test('an empty map says so', () => {
    const s = state();
    s.tokens = { t1: s.tokens.t1 };
    assert.match(panel(s).text(), /Nothing revealed/);
  });
});

// ============================================================================
describe('Unread chat', () => {
  const chat = (msgs) => ({ ...state(), chat: msgs });

  test('another player\u2019s message is unread', () => {
    const r = A.unreadChatFor(chat([{ id: '1', ts: 10, senderId: 'p2', text: 'hi' }]), { peerId: 'p1' });
    assert.equal(r.count, 1);
  });
  test('YOUR OWN message is not', () => {
    const r = A.unreadChatFor(chat([{ id: '1', ts: 10, senderId: 'p1', text: 'mine' }]), { peerId: 'p1' });
    assert.equal(r.count, 0, 'typing raised your own unread count');
  });
  test('nor one sent by your character', () => {
    const r = A.unreadChatFor(chat([{ id: '1', ts: 10, senderId: 'pc', text: 'mine' }]),
      { peerId: 'p1', entityId: 'pc' });
    assert.equal(r.count, 0);
  });
  test('a whisper to someone else is INVISIBLE, so not unread', () => {
    const r = A.unreadChatFor(chat([{ id: '1', ts: 10, senderId: 'p2', text: 'psst', recipients: ['p9'] }]),
      { peerId: 'p1' });
    assert.equal(r.count, 0, 'a message the player cannot see was counted');
  });
  test('a whisper TO you is unread', () => {
    const r = A.unreadChatFor(chat([{ id: '1', ts: 10, senderId: 'p2', text: 'psst', recipients: ['p1'] }]),
      { peerId: 'p1' });
    assert.equal(r.count, 1);
  });
  test('a whisper to the DM is invisible to other players', () => {
    assert.equal(A.chatMessageVisibleTo({ senderId: 'p2', whisperToDm: true }, { peerId: 'p1' }), false);
    assert.equal(A.chatMessageVisibleTo({ senderId: 'p1', whisperToDm: true }, { peerId: 'p1' }), true);
  });
  test('messages before the read mark are not unread', () => {
    const msgs = [{ id: '1', ts: 10, senderId: 'p2' }, { id: '2', ts: 30, senderId: 'p2' }];
    assert.equal(A.unreadChatFor(chat(msgs), { peerId: 'p1', since: 20 }).count, 1);
  });
  test('reading everything clears it', () => {
    const msgs = [{ id: '1', ts: 10, senderId: 'p2' }];
    assert.equal(A.unreadChatFor(chat(msgs), { peerId: 'p1', since: 999 }).count, 0);
  });
});

// ============================================================================
describe('The chat panel marks itself read', () => {
  test('UI_CHAT_READ is DISPATCHED, not merely defined', () => {
    assert.match(SRC, /onRead=\{\(ts\) => uiDispatch\(\{ type: 'UI_CHAT_READ', ts \}\)\}/,
      'the reducer case exists but nothing ever fires it');
  });
  // v24.3: this set up a count with `UI_CHAT_RECOUNT` and asserted it was
  // cleared. Both the action and `unreadChatCount` are deleted: v9.52 replaced
  // the stored counter with one computed from this timestamp against the chat
  // log, and left the field behind for twelve versions. The timestamp is the
  // part the badge reads, so it is the part worth asserting.
  test('the reducer records WHEN the chat was read, which the badge counts against', () => {
    const s = R(init(), { type: 'UI_CHAT_READ', ts: 500 });
    assert.equal(s.lastReadChatTs, 500);
  });
  test('the panel reports read when VISIBLE', () => {
    const reads = [];
    const tree = H.renderTree(get('PlayerChatPanel'), {
      state: state(), peerId: 'p1', entityId: 'pc', playerName: 'Rowan',
      onSend: () => {}, onRead: (ts) => reads.push(ts), visible: true });
    assert.equal(reads.length, 1, 'a visible chat panel did not mark itself read');
    tree.unmount();
  });
  test('and NOT when hidden behind another tab', () => {
    const reads = [];
    const tree = H.renderTree(get('PlayerChatPanel'), {
      state: state(), peerId: 'p1', entityId: 'pc', playerName: 'Rowan',
      onSend: () => {}, onRead: (ts) => reads.push(ts), visible: false });
    isEmpty(reads, 'unread cleared without the player ever seeing the chat');
    tree.unmount();
  });
  test('the dock passes visibility from the active tab', () => {
    assert.match(SRC, /visible=\{rightView === 'chat'\}/,
      'the panel cannot tell whether it is being looked at');
  });
});

// ============================================================================
describe('The HUD survives every tab', () => {
  test('it is mounted', () => {
    const m = mountDock();
    assert.ok(m.tree.root.findAllByType(get('StickyCombatHUD'), { deep: true }).length >= 1);
    m.done();
  });
  test('it is a SIBLING of the tab content, not inside it', () => {
    // if it lived in a tab's node it would unmount on every tab switch
    const m = mountDock();
    for (const k of ['characterNode', 'spellsNode', 'foesNode', 'chatNode']) {
      const types = m.typesIn(m.dock.props[k]);
      assert.equal(types.includes('StickyCombatHUD'), false,
        `the HUD is nested inside ${k} and would remount on every tab switch`);
    }
    assert.ok(m.dock.props.hudNode, 'the HUD is not supplied as its own node');
    m.done();
  });
  test('every tab has content', () => {
    const m = mountDock();
    for (const k of ['actionsNode', 'characterNode', 'spellsNode', 'foesNode', 'chatNode']) {
      assert.ok(m.dock.props[k], `${k} is empty`);
    }
    m.done();
  });
});
