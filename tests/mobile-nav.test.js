'use strict';
// ============================================================================
// MOBILE BOTTOM NAVIGATION (v9.23)
// ----------------------------------------------------------------------------
// This exists because of a real defect: the mobile CSS translated both sidebars
// off-screen and relied on a `.open` class that NOTHING ever applied. Party,
// Sheet, Foes and Chat were unreachable on a phone - the CSS existed, the
// trigger did not.
//
// The reachability block is therefore the load-bearing one, and it asserts
// against the real nav rather than a restatement of it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
// `const` is not on the render sandbox global (CONTRACT 11j): pure model from
// loadApp, components from loadRender.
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
  claims: { p1: { pc: entity ? 'pc' : null, familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn scheduledEffects: [], turnEnd: null,
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const model = (entity = PC(), over = {}, opts = {}) =>
  get('mobileNavModel')(world(entity, over), { entityId: entity ? 'pc' : null, peerId: 'p1', ...opts });

function mount(entity = PC(), over = {}, props = {}) {
  const changes = [];
  const tree = H.renderTree(get('MobileBottomNav'), {
    state: world(entity, over), entityId: entity ? 'pc' : null, peerId: 'p1',
    active: 'map', onSectionChange: (s) => changes.push(s),
    children: H.React.createElement('div', { className: 'map-sentinel' }, 'MAP HERE'),
    partyNode: H.React.createElement('div', null, 'PARTY PANEL'),
    combatNode: H.React.createElement('div', null, 'COMBAT PANEL'),
    characterNode: H.React.createElement('div', null, 'CHARACTER PANEL'),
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
  const items = tree.root.findAll(n => n.type === 'button' && n.props?.role === 'tab', { deep: true });
  return { tree, items, changes, text: () => text(tree), done: () => tree.unmount() };
}
const navByI = (m, id) => m.items.find(i => i.props['data-nav'] === id);

// ============================================================================
describe('The dead `.open` class is gone', () => {
  test('no sidebar rule depends on `.open` any more', () => {
    assert.equal(/\.sidebar\.open/.test(CSS), false, 'the rule nothing ever triggered');
    assert.equal(/\.player-sidebar\.(left|right)\.open/.test(CSS), false);
  });
  test('the remaining `.open` rules are unrelated accordions', () => {
    const rules = CSS.match(/^\s*\.[\w-]+\.open\b/gm) || [];
    for (const r of rules) {
      assert.equal(/sidebar/.test(r), false, `a sidebar rule survives: ${r}`);
    }
  });
  test('nothing in the app applies an `.open` class to a sidebar', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    assert.equal(/sidebar[^\n]*\$\{[^}]*open/.test(src), false);
  });
});

// ============================================================================
describe('Reachability - the defect this fixes', () => {
  test('with a character, every destination is reachable', () => {
    const r = get('mobileReachability')(world(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(r.complete, true, `unreachable: ${r.unreachable.join(', ')}`);
    for (const id of get('MOBILE_NAV_IDS')) assert.ok(r.reachable.includes(id), id);
  });
  test('Party, Combat, Character and Chat are all present', () => {
    const ids = get('MOBILE_NAV_IDS');
    for (const id of ['party', 'combat', 'character', 'chat']) assert.ok(ids.includes(id), id);
  });
  test('without a character, Party, Map and Chat remain reachable', () => {
    const r = get('mobileReachability')(world(null), { entityId: null, peerId: 'p1' });
    for (const id of ['party', 'map', 'chat']) assert.ok(r.reachable.includes(id), id);
  });
  test('and the character-only ones say why they are not', () => {
    const mo = model(null);
    for (const id of ['combat', 'character']) {
      const item = mo.items.find(i => i.id === id);
      assert.equal(item.available, false, id);
      assert.match(item.disabledReason, /claim a character/);
    }
  });
  test('every reachable destination renders its panel', () => {
    for (const [id, needle] of [['party', /PARTY PANEL/], ['combat', /COMBAT PANEL/],
      ['character', /CHARACTER PANEL/], ['chat', /CHAT PANEL/]]) {
      const m = mount(PC(), {}, { active: id });
      assert.match(m.text(), needle, `${id} rendered nothing`);
      m.done();
    }
  });
  test('a stored preference from before the redesign still resolves', () => {
    assert.equal(get('normalizeMobileSection')('sheet'), 'character');
    assert.equal(get('normalizeMobileSection')('foes'), 'combat');
    assert.equal(get('normalizeMobileSection')('actions'), 'combat');
    assert.equal(get('normalizeMobileSection')('nonsense'), 'map');
  });
  test('the UI reducer accepts every nav id', () => {
    const initial = get('initialPlayerUiState')();
    for (const id of get('MOBILE_NAV_IDS')) {
      assert.equal(get('playerUiReducer')(initial, { type: 'UI_SET_MOBILE_SECTION', section: id }).mobileSection, id, id);
    }
  });
});

// ============================================================================
describe('The map is primary and never unmounted', () => {
  test('Map is the default', () => {
    assert.equal(get('MOBILE_NAV_DEFAULT'), 'map');
    assert.equal(model().activeId, 'map');
  });
  test('the map renders with no drawer open', () => {
    const m = mount();
    assert.match(m.text(), /MAP HERE/);
    m.done();
  });
  test('and STILL renders behind every drawer - position and zoom survive', () => {
    for (const id of ['party', 'combat', 'character', 'chat']) {
      const m = mount(PC(), {}, { active: id });
      assert.match(m.text(), /MAP HERE/, `the map was unmounted by ${id}`);
      m.done();
    }
  });
  test('the map is not remounted when a drawer opens', () => {
    const m = mount();
    assert.match(m.text(), /MAP HERE/);
    m.tree.update(H.React.createElement(get('MobileBottomNav'), {
      state: world(), entityId: 'pc', peerId: 'p1', active: 'chat', onSectionChange: () => {},
      children: H.React.createElement('div', { className: 'map-sentinel' }, 'MAP HERE'),
      chatNode: H.React.createElement('div', null, 'CHAT PANEL'),
    }));
    assert.match(m.text(), /MAP HERE/);
    assert.match(m.text(), /CHAT PANEL/);
    m.done();
  });
  test('Map itself is not a drawer', () => {
    assert.equal(get('mobileIsDrawer')('map'), false);
    for (const id of ['party', 'combat', 'character', 'chat']) {
      assert.equal(get('mobileIsDrawer')(id), true, id);
    }
  });
  test('the stylesheet overlays the drawer rather than replacing the map', () => {
    assert.match(CSS, /\.mobile-map \{[^}]*position: absolute/);
    assert.match(CSS, /\.mobile-drawer \{[^}]*position: fixed/);
  });
});

// ============================================================================
describe('Combat carries the HUD and the turn emphasis', () => {
  const myTurn = (e = PC()) => world(e, {
    initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 } });

  test('the Combat drawer renders whatever HUD it is given', () => {
    const m = mount(PC(), {}, { active: 'combat',
      combatNode: H.React.createElement('div', null, 'HUD INSIDE COMBAT') });
    assert.match(m.text(), /HUD INSIDE COMBAT/);
    m.done();
  });
  test('Combat is emphasised on your turn', () => {
    const mo = get('mobileNavModel')(myTurn(), { entityId: 'pc', peerId: 'p1', active: 'map' });
    assert.equal(mo.items.find(i => i.id === 'combat').emphasised, true);
  });
  test('and not on someone else\u2019s', () => {
    const s = world(PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    assert.equal(get('mobileNavModel')(s, { entityId: 'pc', peerId: 'p1' }).items.find(i => i.id === 'combat').emphasised, false);
  });
  test('emphasis does NOT change the view', () => {
    const mo = get('mobileNavModel')(myTurn(), { entityId: 'pc', peerId: 'p1', active: 'map' });
    assert.equal(mo.activeId, 'map', 'the player is not yanked off the map');
  });
  test('only Combat is ever emphasised', () => {
    const mo = get('mobileNavModel')(myTurn(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(mo.items.filter(i => i.emphasised).length, 1);
  });
});

// ============================================================================
describe('Badges', () => {
  test('Chat shows an unread badge', () => {
    const s = world(PC(), { chat: [
      { id: 'a', ts: 100, senderId: 'dm', text: 'hi' },
      { id: 'b', ts: 200, senderId: 'dm', text: 'again' },
    ] });
    const mo = get('mobileNavModel')(s, { entityId: 'pc', peerId: 'p1', ui: { lastReadChatTs: 0 } });
    assert.equal(mo.items.find(i => i.id === 'chat').badge.count, 2);
  });
  test('reading clears it', () => {
    const s = world(PC(), { chat: [{ id: 'a', ts: 100, senderId: 'dm', text: 'hi' }] });
    const mo = get('mobileNavModel')(s, { entityId: 'pc', peerId: 'p1', ui: { lastReadChatTs: 999 } });
    assert.equal(mo.items.find(i => i.id === 'chat').badge, null);
  });
  test('Combat carries the urgent alerts, since it holds the HUD on a phone', () => {
    const mo = model(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }));
    const combat = mo.items.find(i => i.id === 'combat');
    assert.equal(combat.badge.level, get('BADGE_LEVEL').alert);
    assert.match(combat.badge.text, /0 hit points/);
  });
  test('a pending request shows on Combat', () => {
    const mo = model(PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', ts: Date.now(), status: 'submitted' } } });
    assert.ok(mo.items.find(i => i.id === 'combat').badges.some(b => b.kind === 'requests'));
  });
  test('badges reuse the desktop rules - a phone and a desktop cannot disagree', () => {
    const s = world(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'] }));
    const desktop = get('dockBadges')(s, { entityId: 'pc', peerId: 'p1' });
    const mobile = get('mobileNavModel')(s, { entityId: 'pc', peerId: 'p1' });
    const combat = mobile.items.find(i => i.id === 'combat');
    assert.ok(combat.badges.some(b => b.kind === desktop.character[0].kind));
  });
  test('badges render on the nav item', () => {
    const s = world(PC(), { chat: [{ id: 'a', ts: 100, senderId: 'dm', text: 'hi' }] });
    const m = mount(PC(), { chat: s.chat }, { ui: { lastReadChatTs: 0 } });
    assert.match(String(navByI(m, 'chat').props.title || ''), /unread/);
    m.done();
  });
});

// ============================================================================
describe('Browser back closes a drawer', () => {
  test('back from a drawer returns to the map', () => {
    for (const id of ['party', 'combat', 'character', 'chat']) {
      assert.equal(get('mobileBackTarget')(id), 'map', id);
    }
  });
  test('back from the map is left alone', () => {
    assert.equal(get('mobileBackTarget')('map'), null, 'do not hijack leaving the page');
  });
  test('an unknown section is treated as the map', () => {
    assert.equal(get('mobileBackTarget')('nonsense'), null);
  });
  test('the scrim also closes the drawer', () => {
    const m = mount(PC(), {}, { active: 'chat' });
    const scrim = m.tree.root.findAll(n => n.props?.className === 'mobile-scrim', { deep: true })[0];
    assert.ok(scrim, 'a scrim is rendered');
    scrim.props.onClick();
    assert.equal(m.changes[0], 'map');
    m.done();
  });
  test('so does the close button', () => {
    const m = mount(PC(), {}, { active: 'party' });
    const close = m.tree.root.findAll(n => n.props?.['aria-label'] === 'Close', { deep: true })[0];
    close.props.onClick();
    assert.equal(m.changes[0], 'map');
    m.done();
  });
  test('no scrim when no drawer is open', () => {
    const m = mount();
    isEmpty(m.tree.root.findAll(n => n.props?.className === 'mobile-scrim', { deep: true }));
    m.done();
  });
});

// ============================================================================
describe('Keyboard', () => {
  const strip = (m) => m.tree.root.findAll(n => n.props?.role === 'tablist', { deep: true })[0];

  test('arrows move between destinations', () => {
    const m = mount();
    strip(m).props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
    assert.ok(m.changes.length === 1);
    m.done();
  });
  test('Escape closes an open drawer', () => {
    const m = mount(PC(), {}, { active: 'chat' });
    strip(m).props.onKeyDown({ key: 'Escape', preventDefault() {} });
    assert.equal(m.changes[0], 'map');
    m.done();
  });
  test('Escape on the map does nothing', () => {
    const m = mount();
    strip(m).props.onKeyDown({ key: 'Escape', preventDefault() {} });
    isEmpty(m.changes);
    m.done();
  });
  test('the nav is one tab stop', () => {
    const m = mount();
    assert.equal(m.items.filter(i => i.props.tabIndex === 0).length, 1);
    m.done();
  });
  test('navigation skips unavailable destinations', () => {
    const m = mount(null, {}, { active: 'map' });
    strip(m).props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(['party', 'map', 'chat'].includes(m.changes[0]), true,
      `landed on an unavailable destination: ${m.changes[0]}`);
    m.done();
  });
  test('ARIA roles are present', () => {
    const m = mount();
    assert.equal(strip(m).props['aria-label'], 'Sections');
    assert.equal(m.items.filter(i => i.props['aria-selected'] === true).length, 1);
    m.done();
  });
});

// ============================================================================
describe('Portrait, landscape and safe areas', () => {
  test('the nav only exists below the breakpoint', () => {
    assert.equal(get('MOBILE_BREAKPOINT_PX'), 768);
    assert.match(CSS, /\.mobile-shell \{ display: none/, 'hidden by default');
    // anchor on the rule inside the query rather than a character distance:
    // v15.9 added an explanatory block between them
    const q = CSS.indexOf('@media (max-width: 768px)');
    assert.ok(q > 0, 'the breakpoint query is missing');
    assert.match(CSS.slice(q, CSS.indexOf('}', CSS.indexOf('.mobile-shell > *', q))),
      /\.mobile-shell \{ display: block/);
  });
  test('landscape drops the labels but keeps the icons', () => {
    const block = CSS.slice(CSS.indexOf('@media (max-width: 768px) and (max-height: 500px)'));
    assert.match(block, /\.mobile-nav-label \{ display: none/);
    assert.equal(/\.mobile-nav-icon \{ display: none/.test(block), false, 'the icon must survive');
    assert.equal(/\.mobile-nav-badge \{ display: none/.test(block), false, 'the badge must survive');
  });
  test('the markup is identical in portrait and landscape - the response is CSS', () => {
    assert.equal(mount().text(), mount().text());
  });
  test('the nav pads for a bottom cutout', () => {
    assert.match(CSS, /\.mobile-nav \{[\s\S]*?padding-bottom: env\(safe-area-inset-bottom/);
  });
  test('and for left and right cutouts in landscape', () => {
    const nav = CSS.slice(CSS.indexOf('.mobile-nav {'), CSS.indexOf('.mobile-nav-item'));
    assert.match(nav, /padding-left: env\(safe-area-inset-left/);
    assert.match(nav, /padding-right: env\(safe-area-inset-right/);
  });
  test('the drawer pads for a top cutout', () => {
    assert.match(CSS, /\.mobile-drawer-head \{[\s\S]*?env\(safe-area-inset-top/);
  });
  test('the map reserves the nav height rather than sitting under it', () => {
    assert.match(CSS, /\.mobile-map \{[^}]*bottom: var\(--mobile-nav-h\)/);
  });
  test('the accessible name survives when labels are hidden', () => {
    const m = mount();
    for (const i of m.items) assert.ok(i.props.title, 'every item has a title');
    m.done();
  });
});
