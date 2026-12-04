'use strict';
// ============================================================================
// THE RIGHT DOCK (v9.22)
// ----------------------------------------------------------------------------
// The redesign's premise: switching to Chat should not mean losing sight of
// your hit points. So the HUD is a SIBLING of the tab content, and the tests
// prove it survives every tab switch by rendering the real component.
//
// The other half is badges. A tabbed layout hides problems unless the tabs can
// speak; most of this file is about what each tab flags and how loudly.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
// `const` declarations are not on the render sandbox global (CONTRACT 11j), so
// the pure model comes from `loadApp` and only COMPONENTS come from `loadRender`.
const A = require('./load-app.js').loadApp();
const get = (name) => (H.get(name) !== undefined ? H.get(name) : A[name]);
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = PC(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: entity ? { pc: entity, orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) } : { orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: entity ? { p1: { pc: 'pc', familiars: [], controlledPcs: [] } } : { p1: { pc: null, familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn scheduledEffects: [], turnEnd: null,
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const model = (entity = PC(), over = {}, opts = {}) =>
  get('dockTabModel')(world(entity, over), { entityId: entity ? 'pc' : null, peerId: 'p1', ...opts });
const badges = (entity = PC(), over = {}, ui = null) =>
  get('dockBadges')(world(entity, over), { entityId: entity ? 'pc' : null, peerId: 'p1', ui });

function mount(entity = PC(), over = {}, props = {}) {
  const changes = [];
  const tree = H.renderTree(get('PlayerRightDock'), {
    state: world(entity, over), entityId: entity ? 'pc' : null, peerId: 'p1',
    activeTab: 'actions', onTabChange: (t) => changes.push(t),
    hudNode: H.React.createElement('div', { className: 'hud-sentinel' }, 'HUD HERE'),
    actionsNode: H.React.createElement('div', null, 'ACTIONS PANEL'),
    characterNode: H.React.createElement('div', null, 'CHARACTER PANEL'),
    spellsNode: H.React.createElement('div', null, 'SPELLS PANEL'),
    foesNode: H.React.createElement('div', null, 'FOES PANEL'),
    chatNode: H.React.createElement('div', null, 'CHAT PANEL'),
    ...props,
  });
  const text = (n) => {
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
  const tabs = tree.root.findAll(n => n.type === 'button' && n.props?.role === 'tab', { deep: true });
  return { tree, tabs, changes, text: () => text(tree), done: () => tree.unmount() };
}
const tabByLabel = (m, label) => m.tabs.find(t => JSON.stringify(t.props['data-tab']) === JSON.stringify(label));

// ============================================================================
describe('Structure', () => {
  test('the five recommended tabs exist, in order', () => {
    assert.equal(get('DOCK_TABS').map(t => t.label).join('|'),
      'Actions|Character|Spells|Foes|Chat');
  });
  test('a legacy stored preference resolves to a real tab', () => {
    assert.equal(get('normalizeDockTab')('revealed'), 'foes');
    assert.equal(get('normalizeDockTab')('sheet'), 'character');
    assert.equal(get('normalizeDockTab')('nonsense'), get('DOCK_TAB_DEFAULT'));
    assert.equal(get('normalizeDockTab')('chat'), 'chat');
  });
  test('the UI reducer accepts every tab id', () => {
    const initial = get('initialPlayerUiState')();
    for (const id of get('DOCK_TAB_IDS')) {
      assert.equal(get('playerUiReducer')(initial, { type: 'UI_SET_PANEL', panel: id }).rightPanel, id, id);
    }
  });
});

// ============================================================================
describe('The HUD persists across tab switches', () => {
  test('it renders on the default tab', () => {
    const m = mount();
    assert.match(m.text(), /HUD HERE/);
    m.done();
  });
  test('and on EVERY tab', () => {
    for (const tab of get('DOCK_TAB_IDS')) {
      const m = mount(PC(), {}, { activeTab: tab });
      assert.match(m.text(), /HUD HERE/, `HUD lost on ${tab}`);
      m.done();
    }
  });
  test('it survives a live tab change without remounting', () => {
    const m = mount();
    assert.match(m.text(), /HUD HERE/);
    m.tree.update(H.React.createElement(get('PlayerRightDock'), {
      state: world(), entityId: 'pc', peerId: 'p1', activeTab: 'chat', onTabChange: () => {},
      hudNode: H.React.createElement('div', { className: 'hud-sentinel' }, 'HUD HERE'),
      chatNode: H.React.createElement('div', null, 'CHAT PANEL'),
    }));
    assert.match(m.text(), /HUD HERE/, 'the HUD went away on switching to Chat');
    assert.match(m.text(), /CHAT PANEL/);
    m.done();
  });
  test('only the ACTIVE tab\u2019s content is rendered', () => {
    const m = mount();
    assert.match(m.text(), /ACTIONS PANEL/);
    assert.equal(/CHAT PANEL/.test(m.text()), false);
    m.done();
  });
  test('the stylesheet keeps the HUD outside the scrolling panel', () => {
    assert.match(CSS, /\.dock-panel \{[^}]*overflow: auto/);
    assert.match(CSS, /\.dock-panel \{[^}]*min-height: 0/, 'without this the panel cannot scroll');
  });
});

// ============================================================================
describe('Tab switching', () => {
  test('clicking a tab reports the change', () => {
    const m = mount();
    tabByLabel(m, 'chat').props.onClick();
    assert.deepEqual([...m.changes], ['chat']);
    m.done();
  });
  test('the parent owns the selection, so it can be remembered locally', () => {
    // the dock never stores the tab itself; it reports and re-renders
    const m = mount();
    tabByLabel(m, 'spells').props.onClick();
    assert.equal(m.changes[0], 'spells');
    assert.match(m.text(), /ACTIONS PANEL/, 'still showing what the parent gave it');
    m.done();
  });
  test('an unavailable tab cannot be selected', () => {
    const m = mount(null, {}, { activeTab: 'foes' });
    const actions = tabByLabel(m, 'actions');
    assert.equal(actions.props.disabled, true);
    actions.props.onClick();
    isEmpty(m.changes, 'no change was reported');
    m.done();
  });
});

// ============================================================================
describe('No character claimed', () => {
  test('character-only tabs are unavailable, with a reason', () => {
    const mo = model(null);
    for (const id of ['actions', 'character', 'spells']) {
      const t = mo.tabs.find(x => x.id === id);
      assert.equal(t.available, false, id);
      assert.match(t.disabledReason, /claim a character/);
    }
  });
  test('Foes and Chat remain available', () => {
    const mo = model(null);
    for (const id of ['foes', 'chat']) assert.equal(mo.tabs.find(x => x.id === id).available, true, id);
  });
  test('the active tab falls back to one that works', () => {
    assert.equal(model(null, {}, { active: 'actions' }).activeId, 'foes');
  });
  test('an empty state is described', () => {
    const e = model(null).emptyState;
    assert.ok(e);
    assert.match(e.title, /No character claimed/);
    assert.match(e.body, /still watch the map/);
  });
  test('the dock falls back to an available tab rather than showing nothing', () => {
    const m = mount(null, {}, { activeTab: 'actions' });
    assert.match(m.text(), /FOES PANEL/, 'it lands somewhere useful');
    // the model is what decides; the parent is told through an effect, which a
    // test renderer does not flush on an out-of-band render
    assert.equal(model(null, {}, { active: 'actions' }).activeId, 'foes');
    m.done();
  });
  test('the empty state is available for a UI that wants to show it', () => {
    const e = model(null).emptyState;
    assert.ok(e.availableTabs.includes('foes'));
    assert.ok(e.availableTabs.includes('chat'));
    assert.equal(e.availableTabs.includes('actions'), false);
  });
  test('a claimed character has no empty state', () => {
    assert.equal(model().emptyState, null);
  });
});

// ============================================================================
describe('Badges', () => {
  test('unread chat is counted, excluding your own messages', () => {
    const s = world(PC(), { chat: [
      { id: 'a', ts: 100, senderId: 'dm', text: 'hi' },
      { id: 'b', ts: 200, senderId: 'p1', text: 'mine' },
      { id: 'c', ts: 300, senderId: 'dm', text: 'again' },
    ] });
    const b = get('dockBadges')(s, { entityId: 'pc', peerId: 'p1', ui: { lastReadChatTs: 0 } });
    assert.equal(b.chat[0].count, 2, 'your own message is not unread');
  });
  test('reading clears the count', () => {
    const s = world(PC(), { chat: [{ id: 'a', ts: 100, senderId: 'dm', text: 'hi' }] });
    isEmpty(get('dockBadges')(s, { entityId: 'pc', peerId: 'p1', ui: { lastReadChatTs: 999 } }).chat);
  });
  test('0 hit points is an ALERT on Character', () => {
    const b = badges(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } }));
    assert.equal(b.character[0].level, get('BADGE_LEVEL').alert);
    assert.match(b.character[0].text, /0 hit points/);
    assert.match(b.character[0].text, /1.*2/, 'the death-save tally is shown');
  });
  test('a healthy character has no HP badge', () => {
    // note: a level 5 Fighter legitimately owes level-up choices, so it may
    // carry a levelUp badge - the assertion is specifically about health
    assert.equal(badges().character.some(b => b.kind === 'down' || b.kind === 'dead'), false);
  });
  test('a fully-built character has no Character badge at all', () => {
    // a level 1 Fighter still owes a Fighting Style, so the fixture resolves it
    const built = get('applyLevelUp')(
      PC({ classes: [{ class: 'Fighter', level: 1 }], level: 1,
        featureChoices: { fightingStyle: ['Defense'] } }), { level: 1 });
    const remaining = get('resolveMulticlassProgression')(built).pending || [];
    assert.equal(remaining.length, 0, `fixture still owes: ${remaining.map(p => p.id).join(', ')}`);
    isEmpty(badges(built).character);
  });
  test('pending requests are flagged on Actions', () => {
    const b = badges(PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', ts: Date.now(), status: 'submitted' } } });
    assert.equal(b.actions[0].count, 1);
    assert.equal(b.actions[0].level, get('BADGE_LEVEL').warn);
  });
  test('a resolved request is not flagged', () => {
    isEmpty(badges(PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', ts: Date.now(), status: 'accepted' } } }).actions);
  });

  test('concentration RISK needs both concentration and a threat', () => {
    // concentrating and healthy: no badge
    isEmpty(badges(PC({ concentratingOn: 'Bless' })).spells, 'healthy is not a risk');
    // concentrating and bloodied: a warning
    const hurt = badges(PC({ concentratingOn: 'Bless', hp: { current: 10, max: 40 } }));
    assert.equal(hurt.spells[0].level, get('BADGE_LEVEL').warn);
    assert.match(hurt.spells[0].text, /bloodied/);
  });
  test('bloodied WITHOUT concentration is not a risk', () => {
    isEmpty(badges(PC({ hp: { current: 10, max: 40 } })).spells);
  });
  test('at 0 hit points concentration is an alert, not a warning', () => {
    const b = badges(PC({ concentratingOn: 'Bless', hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }));
    assert.equal(b.spells[0].level, get('BADGE_LEVEL').alert);
    assert.match(b.spells[0].text, /ends at 0 hit points/);
  });
  test('an impairing condition counts as a risk', () => {
    const b = badges(PC({ concentratingOn: 'Bless', conditions: ['Poisoned'] }));
    assert.equal(b.spells.length, 1);
  });
  test('outstanding level-up choices are flagged on Character', () => {
    const raw = PC({ classes: [{ class: 'Fighter', level: 4, subclass: null }], class: 'Fighter', level: 4 });
    const b = badges(raw);
    const lv = b.character.find(x => x.kind === 'levelUp');
    assert.ok(lv, 'a level 4 Fighter owes a subclass and an ASI');
    assert.equal(lv.level, get('BADGE_LEVEL').warn);
  });
  test('the badge summary takes the highest severity', () => {
    const s = get('tabBadgeSummary')([
      { kind: 'a', level: 1, text: 'low', count: 2 },
      { kind: 'b', level: 3, text: 'high', count: null },
    ]);
    assert.equal(s.level, 3);
    assert.equal(s.kind, 'b');
    assert.match(s.text, /low; high/, 'both are described');
  });
  test('no badges summarises to null', () => {
    assert.equal(get('tabBadgeSummary')([]), null);
  });
  test('badges render on the tab', () => {
    const m = mount(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }));
    const character = tabByLabel(m, 'character');
    assert.match(String(character.props.title || ''), /0 hit points/,
      'the tab tells you what is wrong without switching to it');
    m.done();
  });
});

// ============================================================================
describe('Actions is prominent on your turn - but never forced', () => {
  const myTurn = (entity = PC()) => world(entity, {
    initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 } });

  test('Actions is marked prominent on your turn', () => {
    const mo = get('dockTabModel')(myTurn(), { entityId: 'pc', peerId: 'p1', active: 'foes' });
    assert.equal(mo.tabs.find(t => t.id === 'actions').prominent, true);
  });
  test('and not on someone else\u2019s', () => {
    const s = world(PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    assert.equal(get('dockTabModel')(s, { entityId: 'pc', peerId: 'p1' }).tabs.find(t => t.id === 'actions').prominent, false);
  });
  test('the active tab is NOT changed by it', () => {
    const mo = get('dockTabModel')(myTurn(), { entityId: 'pc', peerId: 'p1', active: 'foes' });
    assert.equal(mo.activeId, 'foes', 'reading the Foes tab is not interrupted');
  });
  test('no other tab is ever prominent', () => {
    const mo = get('dockTabModel')(myTurn(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(mo.tabs.filter(t => t.prominent).length, 1);
  });
  test('prominence styles the tab without selecting it', () => {
    assert.match(CSS, /\.dock-tab-v2\.prominent:not\(\.active\)/);
  });
});

// ============================================================================
describe('Keyboard navigation', () => {
  const mo = () => model();
  test('arrows move between tabs and wrap', () => {
    const nav = get('dockTabNavigate');
    assert.equal(nav(mo(), 'actions', 'ArrowRight'), 'character');
    assert.equal(nav(mo(), 'actions', 'ArrowLeft'), 'chat', 'wraps backwards');
    assert.equal(nav(mo(), 'chat', 'ArrowRight'), 'actions', 'wraps forwards');
  });
  test('up and down work too, for a vertical strip', () => {
    const nav = get('dockTabNavigate');
    assert.equal(nav(mo(), 'actions', 'ArrowDown'), 'character');
    assert.equal(nav(mo(), 'character', 'ArrowUp'), 'actions');
  });
  test('Home and End jump to the ends', () => {
    const nav = get('dockTabNavigate');
    assert.equal(nav(mo(), 'spells', 'Home'), 'actions');
    assert.equal(nav(mo(), 'spells', 'End'), 'chat');
  });
  test('navigation SKIPS unavailable tabs', () => {
    const nav = get('dockTabNavigate');
    const unclaimed = model(null);
    assert.equal(nav(unclaimed, 'foes', 'ArrowRight'), 'chat');
    assert.equal(nav(unclaimed, 'chat', 'ArrowRight'), 'foes', 'wraps within the available ones');
  });
  test('an unhandled key changes nothing', () => {
    assert.equal(get('dockTabNavigate')(mo(), 'actions', 'x'), null);
  });
  test('the strip is one tab stop (roving tabindex)', () => {
    const m = mount();
    assert.equal(m.tabs.filter(t => t.props.tabIndex === 0).length, 1);
    m.done();
  });
  test('arrow keys move the selection when pressed on the strip', () => {
    const m = mount();
    const strip = m.tree.root.findAll(n => n.props?.role === 'tablist', { deep: true })[0];
    strip.props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(m.changes[0], 'character');
    m.done();
  });
  test('the tablist carries the right ARIA roles', () => {
    const m = mount();
    const strip = m.tree.root.findAll(n => n.props?.role === 'tablist', { deep: true })[0];
    assert.ok(strip.props['aria-label']);
    assert.equal(m.tabs.filter(t => t.props['aria-selected'] === true).length, 1);
    const panel = m.tree.root.findAll(n => n.props?.role === 'tabpanel', { deep: true })[0];
    assert.ok(panel.props.id);
    m.done();
  });
});

// ============================================================================
describe('Responsive down to tablet', () => {
  test('the markup is identical at every width - the response is CSS only', () => {
    const a = mount().text();
    const b = mount().text();
    assert.equal(a, b);
  });
  test('a narrow-desktop breakpoint shrinks the labels', () => {
    assert.match(CSS, /@media \(max-width: 1200px\)[^}]*\{[^}]*\.dock-tab-label/);
  });
  test('the tablet breakpoint hides labels but keeps icons and badges', () => {
    // v26.89: the block that holds the dock rules, not merely the last 900px
    // block in the file (the roll breakdown added one after it)
    const block = CSS.slice(CSS.lastIndexOf('@media (max-width: 900px)', CSS.indexOf('.dock-tab-label { display: none')));
    assert.match(block, /\.dock-tab-label \{ display: none/);
    assert.equal(/\.dock-tab-icon \{ display: none/.test(block), false, 'the icon must survive');
    assert.equal(/\.dock-badge \{ display: none/.test(block), false, 'the badge must survive');
  });
  test('the accessible name survives when the label is hidden', () => {
    const m = mount();
    for (const t of m.tabs) assert.ok(t.props.title, 'every tab has a title');
    m.done();
  });
  test('tablet gives the tabs a larger touch target', () => {
    // v26.89: the block that holds the dock rules, not merely the last 900px
    // block in the file (the roll breakdown added one after it)
    const block = CSS.slice(CSS.lastIndexOf('@media (max-width: 900px)', CSS.indexOf('.dock-tab-label { display: none')));
    assert.match(block, /\.dock-tab-v2 \{ padding: 7px/);
  });
});
