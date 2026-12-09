'use strict';
// ============================================================================
// THE DM HAD NO MOBILE LAYOUT (v14.2)
// ----------------------------------------------------------------------------
// `styles.css` hides `.sidebar:not(.mobile-drawer)` and `.panel-toggle` below
// 768px. `MobileBottomNav` and the drawers existed only inside
// `PlayerInterface`. So a DM on a phone lost the ENTIRE entity sidebar -
// bestiary, roster, HP steppers, reveal toggles, drag-to-place - with nothing
// in its place.
//
// The v9.23 comment in that CSS block describes having fixed exactly this. The
// fix was applied to the player and not the DM, and the README's
// "mobile-friendly layout" was true for one role and false for the other.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

const model = get('mobileNavModel');
const normalize = get('normalizeMobileSection');
const STATE = { entities: {}, tokens: {}, chat: [], initiative: { active: false } };

const nav = (active, nodes = {}) => {
  const tree = H.renderTree(get('MobileBottomNav'), {
    state: STATE, entityId: null, peerId: null, role: 'dm', active,
    onSectionChange: () => {},
    rosterNode: React.createElement('div', null, 'ROSTER-CONTENT'),
    combatNode: React.createElement('div', null, 'COMBAT-CONTENT'),
    toolsNode: React.createElement('div', null, 'TOOLS-CONTENT'),
    chatNode: React.createElement('div', null, 'CHAT-CONTENT'), ...nodes });
  const html = JSON.stringify(tree.toJSON() ?? '');
  tree.unmount();
  return html;
};

// ============================================================================
describe('The DM has sections of their own', () => {
  const dm = () => model(STATE, { role: 'dm', active: 'map' });

  test('five of them', () => {
    assert.deepEqual([...dm().items].map(i => i.id),
      ['roster', 'combat', 'map', 'tools', 'chat']);
  });

  test('Roster replaces Party and Character, which a DM does not have', () => {
    const ids = [...dm().items].map(i => i.id);
    assert.equal(ids.includes('party'), false);
    assert.equal(ids.includes('character'), false);
  });

  test('every one is available without a claimed character', () => {
    // the player rules gate Combat and Character on having claimed a PC; a DM
    // never claims one, so the same gate would disable half their nav
    assert.equal([...dm().items].every(i => i.available), true);
  });

  test('and the player nav is untouched', () => {
    const p = model(STATE, { role: 'player', active: 'map' });
    assert.deepEqual([...p.items].map(i => i.id),
      ['party', 'combat', 'map', 'character', 'chat']);
  });

  test('a player still needs a character for Combat', () => {
    const p = model(STATE, { role: 'player', active: 'map' });
    assert.equal([...p.items].find(i => i.id === 'combat').available, false);
  });
});

describe('Each section opens the right drawer', () => {
  for (const [section, side] of [['roster', 'left'], ['combat', 'right'],
    ['tools', 'right'], ['chat', 'right']]) {
    test(`${section} opens on the ${side}`, () => {
      const m = model(STATE, { role: 'dm', active: section });
      assert.equal(m.drawerOpen, true, `${section} was not recognised as a drawer`);
      assert.equal(m.drawerSide, side);
    });
  }

  test('Map opens none, and stays mounted underneath', () => {
    const m = model(STATE, { role: 'dm', active: 'map' });
    assert.equal(m.drawerOpen, false);
    assert.equal(m.mapVisible, true);
  });

  test('the drawer lookups are role-aware, not player-only', () => {
    // they searched MOBILE_NAV directly, so Roster and Tools highlighted their
    // tab and opened nothing at all
    assert.match(SRC, /function mobileIsDrawer\(id, role = 'player'\)/);
    assert.match(SRC, /drawerSide: mobileNavFor\(role\)/);
  });
});

describe('The drawers carry the real thing', () => {
  test('Roster renders the node it is given', () => {
    assert.match(nav('roster'), /ROSTER-CONTENT/);
  });

  test('and the DM shell passes the REAL EntitySidebar', () => {
    // a reduced copy would drift from the desktop one
    const i = SRC.indexOf('rosterNode={(');
    assert.match(SRC.slice(i, i + 600), /<EntitySidebar/);
    assert.match(SRC.slice(i, i + 600), /onSelectEntity=\{setSelectedEntityId\}/);
  });

  test('Combat, Tools and Chat render theirs', () => {
    assert.match(nav('combat'), /COMBAT-CONTENT/);
    assert.match(nav('tools'), /TOOLS-CONTENT/);
    assert.match(nav('chat'), /CHAT-CONTENT/);
  });

  test('Map shows no drawer at all', () => {
    assert.equal(/mobile-drawer/.test(nav('map')), false);
  });

  test('the chat drawer gets the props ChatPanel actually takes', () => {
    // `state`/`dispatch` would have rendered an empty, unusable chat
    const i = SRC.indexOf('chatNode={(');
    const block = SRC.slice(i, i + 400);
    assert.match(block, /messages=\{state\.chat \|\| \[\]\}/);
    assert.match(block, /onSend=\{sendChat\}/);
  });
});

describe('A stored player section cannot strand a DM', () => {
  test('party becomes roster', () => {
    assert.equal(normalize('party', 'dm'), 'roster');
  });

  test('character falls back to map', () => {
    assert.equal(normalize('character', 'dm'), 'map');
  });

  test('an unknown section falls back to map', () => {
    assert.equal(normalize('nonsense', 'dm'), 'map');
  });

  test('and the player mapping is unchanged', () => {
    assert.equal(normalize('sheet'), 'character');
    assert.equal(normalize('foes'), 'combat');
  });
});

describe('The CSS the bug rested on', () => {
  test('the desktop sidebar is still hidden below the breakpoint', () => {
    assert.match(CSS, /\.sidebar:not\(\.mobile-drawer\) \{ display: none; \}/);
  });

  test('which is why the DM needed a drawer, not a CSS exception', () => {
    // showing the desktop sidebar on a phone was the other option; it is 320px
    // wide beside a map, which is what v9.23 removed for the player
    const i = SRC.indexOf('function DMInterface');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /<MobileBottomNav/);
    assert.match(block, /role="dm"/);
  });
});

// ============================================================================
// THE DRAWERS OPENED WITH A BLANK TITLE (v15.3)
// ----------------------------------------------------------------------------
// v14.2 made `mobileIsDrawer` and `normalizeMobileSection` role-aware and
// stopped there. Two lookups inside `MobileBottomNav` still read `MOBILE_NAV`
// directly - the drawer's header text and its `aria-label` - and `roster` and
// `tools` are not in the player array:
//
//   section=roster  title=[]       aria-label="Panel"
//   section=tools   title=[]       aria-label="Panel"
//   section=chat    title=["Chat"] aria-label="Chat"
//
// Chat worked, which is exactly why it survived a look.
// ============================================================================
describe('Every drawer is titled, in both roles', () => {
  const React = H.React;
  const open = (role, active) => {
    const tree = H.renderTree(get('MobileBottomNav'), {
      state: STATE, entityId: null, peerId: null, role, active, onSectionChange: () => {},
      rosterNode: React.createElement('div', null, 'R'),
      combatNode: React.createElement('div', null, 'C'),
      toolsNode: React.createElement('div', null, 'T'),
      chatNode: React.createElement('div', null, 'H'),
      partyNode: React.createElement('div', null, 'P') });
    const panel = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('mobile-drawer'), { deep: true })[0];
    const head = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '') === 'mobile-drawer-head', { deep: true })[0];
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const out = { aria: panel ? panel.props['aria-label'] : null,
      title: head ? text(head).replace(/\u00d7/, '').trim() : null };
    tree.unmount();
    return out;
  };

  for (const [section, label] of [['roster', 'Roster'], ['combat', 'Combat'],
    ['tools', 'Tools'], ['chat', 'Chat']]) {
    test(`a DM's ${section} drawer is titled ${label}`, () => {
      const { aria, title } = open('dm', section);
      assert.equal(title, label, `the header read ${JSON.stringify(title)}`);
      assert.equal(aria, label, `the aria-label read ${JSON.stringify(aria)}`);
    });
  }

  test("a player's party drawer is still titled", () => {
    const { aria, title } = open('player', 'party');
    assert.equal(title, 'Party');
    assert.equal(aria, 'Party');
  });

  test('no drawer falls back to the generic "Panel"', () => {
    // that fallback is a last resort, not a normal outcome for a real section
    for (const section of ['roster', 'combat', 'tools', 'chat']) {
      assert.notEqual(open('dm', section).aria, 'Panel',
        `${section} hit the generic fallback`);
    }
  });
});

describe('No player-array lookup survives in the shared component', () => {
  test('MOBILE_NAV is never searched directly', () => {
    // the whole class of bug: a component that takes a role, looking up one
    // role's constant anyway
    assert.equal(/MOBILE_NAV\.find/.test(SRC), false,
      'a lookup still ignores the role it was handed');
  });

  test('every nav lookup goes through mobileNavFor', () => {
    const i = SRC.indexOf('function MobileBottomNav');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    const viaRole = (block.match(/mobileNavFor\(role\)/g) || []).length;
    assert.ok(viaRole >= 2, `only ${viaRole} lookups are role-aware`);
  });

  test('and the role reaches the model too', () => {
    assert.match(SRC, /mobileNavModel\(state, \{ entityId, peerId, ui, active, role \}\)/);
  });
});

// ============================================================================
// THE DM'S CHAT BADGE NEVER CLEARED (v15.4)
// ----------------------------------------------------------------------------
// The v14.2 mount passed `peerId={null}` and `ui={null}`, so in `dockBadges`
// `lastRead` was 0 and `m.senderId !== peerId` was true for EVERY message -
// including the DM's own. Three messages, two of them the DM's, produced
// `{"kind":"unread","text":"3 unread","count":3}`.
//
// It counted total messages forever, and there was no `lastReadChatTs` to
// advance. A badge that can only ever grow is not a badge.
// ============================================================================
describe('The chat badge counts what it should', () => {
  const badges = get('dockBadges');
  const chat = [
    { id: 'a', ts: 100, senderId: 'dm', text: 'one' },
    { id: 'b', ts: 200, senderId: 'p1', text: 'two' },
    { id: 'c', ts: 300, senderId: 'dm', text: 'three' },
  ];
  const world = (messages = chat) => ({ entities: {}, tokens: {}, chat: messages });
  const count = (opts) => {
    const b = badges(world(opts.chat), { entityId: null, peerId: opts.peerId,
      ui: opts.ui })?.chat;
    return b && b.length ? b[0].count : 0;
  };

  test("the DM's own messages are not unread", () => {
    assert.equal(count({ peerId: 'dm', ui: { lastReadChatTs: 0 } }), 1,
      "the DM's own messages counted against them");
  });

  test('reading everything clears it', () => {
    assert.equal(count({ peerId: 'dm', ui: { lastReadChatTs: 300 } }), 0);
  });

  test('a later message from a player counts', () => {
    assert.equal(count({ peerId: 'dm', ui: { lastReadChatTs: 300 },
      chat: [...chat, { id: 'd', ts: 400, senderId: 'p1' }] }), 1);
  });

  test('a later message from the DM does not', () => {
    assert.equal(count({ peerId: 'dm', ui: { lastReadChatTs: 300 },
      chat: [...chat, { id: 'e', ts: 400, senderId: 'dm' }] }), 0);
  });

  test('with no identity at all it counts everything, which was the bug', () => {
    // kept as a record of what the old mount produced
    assert.equal(count({ peerId: null, ui: null }), 3);
  });
});

describe('The DM shell supplies both halves', () => {
  test('the mount passes the DM identity', () => {
    assert.match(SRC, /peerId=\{DM_KEY\} role="dm"/);
  });

  test('and a read marker', () => {
    assert.match(SRC, /ui=\{\{ lastReadChatTs \}\}/);
  });

  test('which advances only while the chat drawer is open', () => {
    const i = SRC.indexOf('const [lastReadChatTs');
    const block = SRC.slice(i, i + 520);
    assert.match(block, /if \(mobileSection !== 'chat'\) return;/);
  });

  test('to the newest message, and never backwards', () => {
    const i = SRC.indexOf('const [lastReadChatTs');
    const block = SRC.slice(i, i + 520);
    assert.match(block, /Math\.max\(t, Number\(m\.ts\) \|\| 0\)/);
    assert.match(block, /newest > prev \? newest : prev/);
  });

  test('the player shell keeps its own marker in the ui reducer', () => {
    // two shells, two mechanisms, one badge function - so the badge must be
    // told who is asking rather than assuming
    assert.match(SRC, /type: 'UI_CHAT_READ', ts/);
  });
});

// ============================================================================
// AN EMPTY OVERLAY COVERED THE MAP (v15.5)
// ----------------------------------------------------------------------------
// `MobileBottomNav` rendered `<div className="mobile-map">{children}</div>`, but
// neither mount has ever passed children - both are self-closing. `.mobile-map`
// is `position: absolute; inset: 0` inside a `position: fixed; inset: 0` shell,
// later in the DOM than `.main` and with no `pointer-events: none`.
//
// So below 768px an invisible transparent div sat over the whole map area and
// swallowed pans, zooms, token drags and taps. The nav bar and the drawers are
// at z-index 200 and kept working, so it presented as "the drawers work but the
// map is dead".
//
// It dates to v9.23 and only affected players; v14.2 gave the DM a nav and
// extended it to them.
// ============================================================================
describe('The map wrapper is only there when it holds something', () => {
  const React = H.React;
  const render = (props = {}) => {
    const tree = H.renderTree(get('MobileBottomNav'), {
      state: STATE, entityId: null, peerId: 'dm', role: 'dm', active: 'map',
      onSectionChange: () => {}, ...props });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('no children means no wrapper at all', () => {
    assert.equal(/mobile-map/.test(render()), false,
      'an empty overlay is still covering the map');
  });

  test('children bring it back', () => {
    const html = render({ children: React.createElement('div', null, 'MAP') });
    assert.match(html, /mobile-map/);
    assert.match(html, /MAP/);
  });

  test('neither real mount passes children', () => {
    // which is why the wrapper was always empty
    assert.equal((SRC.match(/<\/MobileBottomNav>/g) || []).length, 0,
      'a mount now passes children and the wrapper needs re-checking');
  });
});

describe('A layer over the map cannot eat its input', () => {
  // v15.9: the fix was one level too deep. `.mobile-map` is conditionally
  // rendered and has no children to render, so its rule applied to NOTHING -
  // while `.mobile-shell`, the element that actually covers the viewport, went
  // on swallowing every tap for both roles.
  test('THE SHELL passes input through', () => {
    const i = CSS.indexOf('.mobile-shell { display: block');
    assert.ok(i > 0, 'the shell rule moved');
    assert.match(CSS.slice(i, i + 200), /pointer-events: none/);
  });

  test('and everything it contains opts back in', () => {
    assert.match(CSS, /\.mobile-shell > \* \{ pointer-events: auto; \}/);
  });

  test('the nav, the scrim and the drawer are all direct children', () => {
    // `> *` only saves them if they are one level down
    const i = SRC.indexOf('<div className={`mobile-shell ');
    const block = SRC.slice(i, i + 2600);
    for (const cls of ['mobile-scrim', 'mobile-drawer', 'mobile-nav']) {
      assert.ok(block.includes(cls), `${cls} is not inside the shell`);
    }
  });

  test('the wrapper keeps its own rule too', () => {
    assert.match(CSS, /\.mobile-map \{[^}]*pointer-events: none;/);
  });

  test('but its children do', () => {
    // otherwise the fix would break the wrapper for its intended use
    assert.match(CSS, /\.mobile-map > \* \{ pointer-events: auto; \}/);
  });

  test('the scrim still takes them, because that is its job', () => {
    // the drawer scrim is meant to intercept - it closes the drawer
    const i = CSS.indexOf('.mobile-scrim');
    assert.equal(/pointer-events: none/.test(CSS.slice(i, i + 220)), false);
  });
});

// ============================================================================
// THE TOOLS DRAWER (v15.8)
// ----------------------------------------------------------------------------
// It was labelled Tools, held only MapManager, and mounted a FloatPanel - which
// registered with the panel manager, took a cascade offset and a drag handler,
// and was absolutely positioned at right:16+/top:80+ inside a FIXED drawer, so
// it sat over the drawer's own header. Dice, drawing, hazards, world and layers
// had no mobile route at all.
// ============================================================================
describe('A panel inside a drawer is a section, not a float', () => {
  const React = H.React;
  const inDrawer = (id = 'map-manager') => {
    const panel = React.createElement(get('FloatPanel'),
      { id, style: { right: 16, top: 80 } },
      React.createElement('div', { className: 'float-panel-header' }, 'Maps'));
    const tree = H.renderTree(() => React.createElement(get('PanelManagerProvider'), null,
      React.createElement(get('MobileBottomNav'), { state: STATE, entityId: null,
        peerId: 'dm', role: 'dm', active: 'tools', onSectionChange: () => {},
        toolsNode: panel })), {});
    const el = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('float-panel'), { deep: true })[0];
    const out = { className: el.props.className, style: el.props.style };
    tree.unmount();
    return out;
  };

  test('it is marked as being in a drawer', () => {
    assert.match(inDrawer().className, /in-drawer/);
  });

  test('and carries no positioning at all', () => {
    // right:16/top:80 inside a fixed drawer lands on the drawer's own header
    assert.equal(inDrawer().style, undefined);
  });

  test('the stylesheet takes it out of the float layout', () => {
    assert.match(CSS, /\.float-panel\.in-drawer \{[^}]*position: static/);
  });

  test('it does not register with the panel manager', () => {
    // registering would take a cascade slot and a z-order place it never uses,
    // and shift the panels that do
    assert.match(SRC, /if \(!m \|\| !id \|\| inDrawer\) return undefined;/);
  });
});

describe('The Tools drawer holds the tools', () => {
  test('more than just the map manager', () => {
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('/>\n', SRC.indexOf('DiceTray', i)));
    for (const panel of ['MapManager', 'DMWorldPanel', 'HazardsPanel', 'DiceTray']) {
      assert.ok(block.includes(panel), `${panel} has no mobile route`);
    }
  });

  test('each one can close the drawer', () => {
    // v16.0: the window follows the node rather than guessing 1400 chars - the
    // mounts grew when they gained the props they were missing
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i) > i
      ? SRC.indexOf('combatNode=', i) : i + 4000);
    assert.ok((block.match(/setMobileSection\('map'\)/g) || []).length >= 4);
  });
});

describe('A panel keeps its slot across a remount', () => {
  test('the slot is computed once per id and held', () => {
    // MapManager's two branches are separate FloatPanels sharing one id, so
    // opening a map for editing unmounts one and mounts the other; the slot was
    // recomputed against whatever else was open and the panel jumped 28px
    assert.match(SRC, /if \(!slotRef\.current\[id\]\) slotRef\.current\[id\] = cascadeSlot/);
  });

  test('and unregistering does not discard it', () => {
    const i = SRC.indexOf('unregister(id) {');
    assert.equal(/delete slotRef\.current\[id\]/.test(SRC.slice(i, i + 300)), false,
      'a branch switch throws the slot away again');
  });

  test('re-registering returns the same slot', () => {
    const React2 = H.React;
    const mk = (key) => React2.createElement(get('FloatPanel'),
      { key, id: 'map-manager' },
      React2.createElement('div', { className: 'float-panel-header' }, 'M'));
    let which = 'a';
    const App = () => React2.createElement(get('PanelManagerProvider'), null,
      React2.createElement(get('FloatPanel'), { id: 'other' },
        React2.createElement('div', { className: 'float-panel-header' }, 'O')),
      mk(which));
    const tree = H.renderTree(App, {});
    const slotOf = () => {
      const els = tree.root.findAll(n => typeof n.type === 'string'
        && /(^|\s)float-panel(\s|$)/.test(String(n.props?.className || '')), { deep: true });
      const el = els[els.length - 1];
      return { right: el.props.style.right, top: el.props.style.top };
    };
    const before = slotOf();
    which = 'b';                       // the other branch: unmount, remount
    H.act(() => { tree.update(React2.createElement(App, {})); });
    assert.deepEqual(slotOf(), before, 'the panel jumped on a branch switch');
    tree.unmount();
  });
});

describe('ToolsMenu no longer takes props it ignores', () => {
  test('the four dice and sound props are gone from its signature', () => {
    // the note explaining the removal names all four, so drop comment lines
    const i = SRC.indexOf('function ToolsMenu({');
    const sig = SRC.slice(i, SRC.indexOf('}) {', i))
      .split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    for (const dead of ['showDice', 'setShowDice', 'showSounds', 'setShowSounds']) {
      assert.equal(sig.includes(dead), false, `${dead} is still declared`);
    }
  });

  test('and neither mount passes them', () => {
    assert.equal(/showDice=\{showDice\}/.test(SRC), false);
    assert.equal(/setShowSounds=\{setShowSounds\}/.test(SRC), false);
  });

  test('the dice tray is still reachable by both roles', () => {
    // the props were dead, the feature is not
    assert.match(SRC, /label="Table"/);
    const i = SRC.indexOf('\u2694 Initiative</button>');
    assert.match(SRC.slice(i, i + 1400), /Dice<\/button>/);
  });
});

describe('Only a scrim should intercept', () => {
  // the distinction that matters: a layer with a background and a dismiss
  // handler is MEANT to take events. A transparent structural wrapper is not,
  // and `.mobile-shell` was the only one of those.
  const fullViewportFixed = () => {
    const out = [];
    for (const m of CSS.matchAll(/([^{}]+)\{([^}]*position:\s*fixed[^}]*)\}/g)) {
      const selector = m[1].trim().split('\n').pop().trim();
      const body = m[2];
      const full = /inset:\s*0/.test(body)
        || (/top:\s*0/.test(body) && /left:\s*0/.test(body) && /right:\s*0/.test(body));
      if (full) out.push({ selector, body });
    }
    return out;
  };

  test('the sweep finds the layers', () => {
    assert.ok(fullViewportFixed().length >= 5);
  });

  test('every full-viewport fixed layer without pointer-events is a scrim', () => {
    const suspects = fullViewportFixed()
      .filter(l => !/pointer-events/.test(l.body))
      // `overlay`, `scrim` and `backdrop` all name a layer whose JOB is to
      // intercept - `.reminder-edit-backdrop` is transparent but has a
      // pointerdown that closes the editor. The naming convention is what marks
      // a deliberate interceptor apart from a structural wrapper.
      .filter(l => !/overlay|scrim|backdrop/.test(l.selector))
      .map(l => l.selector);
    assert.deepEqual(suspects, [],
      `transparent full-viewport layers that swallow input: ${suspects.join(', ')}`);
  });

  test('and the scrims still take their events, because dismissing is their job', () => {
    const scrim = fullViewportFixed().find(l => l.selector.includes('mobile-scrim'));
    assert.ok(scrim);
    assert.equal(/pointer-events: none/.test(scrim.body), false);
  });
});

// ============================================================================
// THE DRAWER MOUNTS WERE WRITTEN FROM MEMORY (v16.0)
// ----------------------------------------------------------------------------
// v15.8 filled the Tools drawer with four panels. The `InPanelDrawerContext`
// mechanism works, but three of the four mounts were written with fewer props
// than their desktop counterparts.
//
// `DiceTray`'s `onRoll` had no default and `finishRoll` calls it directly
// inside a state updater, so a DM rolling dice from their phone took the whole
// tree down. World and Hazards were missing their placement modes, which is
// most of what those panels do.
// ============================================================================
describe('Rolling from the drawer does not crash', () => {
  const diceState = { entities: {}, tokens: {}, chat: [], dice: {},
    initiative: { active: false } };
  const roll = (props) => {
    let threw = null;
    try {
      const tree = H.renderTree(get('DiceTray'), { state: diceState, dispatch: () => {},
        isDM: true, myPeerId: 'dm', myName: 'DM', onClose: () => {}, ...props });
      const text = (n) => {
        if (n == null) return '';
        if (typeof n !== 'object') return String(n);
        return (n.children || []).map(text).join('');
      };
      const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
      const die = buttons().find(b => text(b).trim() === 'd20');
      if (die) H.act(() => { die.props.onClick(); });
      const go = buttons().find(b => /^Roll/.test(text(b).trim()));
      if (go) H.act(() => { go.props.onClick(); });
      const overlay = tree.root.findAll(n => typeof n.type === 'function'
        && n.type.name === 'DiceRollOverlay', { deep: true })[0];
      if (overlay) H.act(() => { overlay.props.onDone(); });
      tree.unmount();
    } catch (e) { threw = e.message; }
    return threw;
  };

  test('a tray with no onRoll survives a completed roll', () => {
    assert.equal(roll({}), null, 'rolling took the tree down');
  });

  test('and one with onRoll still works', () => {
    assert.equal(roll({ onRoll: () => {} }), null);
  });

  test('onRoll defaults to the CORRECT behaviour, not to nothing', () => {
    // a no-op default turns a crash into a silent loss: the dice animate and
    // the result vanishes, which is harder to notice than a white screen
    const i = SRC.indexOf('function DiceTray({');
    const sig = SRC.slice(i, SRC.indexOf('}) {', i));
    assert.match(sig, /onRoll = \(entry\) => dispatch\(\{ type: 'DICE_ROLL', entry \}\)/);
    assert.ok(sig.indexOf('dispatch,') < sig.indexOf('onRoll ='),
      'a default can only reference a binding already made');
  });

  test('and a forgotten onRoll still reaches the table', () => {
    const seen = [];
    const tree = H.renderTree(get('DiceTray'), { state: diceState,
      dispatch: (a) => seen.push(a.type), isDM: true, myPeerId: 'dm', myName: 'DM',
      onClose: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
    const die = buttons().find(b => text(b).trim() === 'd20');
    if (die) H.act(() => { die.props.onClick(); });
    const go = buttons().find(b => /^Roll/.test(text(b).trim()));
    if (go) H.act(() => { go.props.onClick(); });
    const overlay = tree.root.findAll(n => typeof n.type === 'function'
      && n.type.name === 'DiceRollOverlay', { deep: true })[0];
    if (overlay) H.act(() => { overlay.props.onDone(); });
    tree.unmount();
    assert.ok(seen.includes('DICE_ROLL'), 'the roll animated and then vanished');
  });

  test('a dropped toast is at least reported', () => {
    assert.match(SRC, /toast = \(m\) => console\.warn\('\[toast, unwired\]', m\)/);
  });

  test('the drawer mount passes a real one anyway', () => {
    // a default stops the crash; it does not make the dice reach the table
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('/>', SRC.indexOf('<DiceTray', i)));
    assert.match(block, /onRoll=\{\(entry\) => dispatch\(\{ type: 'DICE_ROLL', entry \}\)\}/);
  });
});

describe('Every drawer mount matches its desktop counterpart', () => {
  // the general form: a second mount written from memory rather than copied
  // v26.49: the mounts inside the component that holds the first one. This
  // kept mounts above a fixed line (43000), which the file outgrew; the bound
  // is now the end of the enclosing component, wherever it falls.
  const mountsOf = (name) => {
    const out = [];
    const first = SRC.indexOf(`<${name}`);
    const stop = first < 0 ? -1 : SRC.indexOf('\nfunction ', first);
    let i = -1;
    while ((i = SRC.indexOf(`<${name}`, i + 1)) >= 0) {
      if (stop >= 0 && i > stop) break;
      const end = SRC.indexOf('/>', i);
      if (end < 0) break;
      const block = SRC.slice(i, end);
      out.push({ line: SRC.slice(0, i).split('\n').length,
        props: new Set([...block.matchAll(/(\w+)=[{"]/g)].map(m => m[1])) });
    }
    return out;
  };

  for (const name of ['DMWorldPanel', 'HazardsPanel', 'MapManager']) {
    test(`${name} is mounted with the same props in both places`, () => {
      const mounts = mountsOf(name);
      assert.equal(mounts.length, 2, `expected a desktop and a drawer mount for ${name}`);
      const [desktop, drawer] = mounts;
      const missing = [...desktop.props].filter(p => !drawer.props.has(p));
      assert.deepEqual(missing, [],
        `the drawer mount of ${name} is missing: ${missing.join(', ')}`);
    });
  }

  test('a placement toggle closes the drawer', () => {
    // you cannot place a block on a map the drawer is covering
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, i + 3200);
    assert.ok((block.match(/setMobileSection\('map'\)/g) || []).length >= 6,
      'the placement modes leave the drawer over the map');
  });
});

// ============================================================================
// PRESSING THE BUTTONS, NOT COUNTING THE PROPS (v16.1)
// ----------------------------------------------------------------------------
// Six of the eight buttons in the drawer's Hazards panel threw
// `setPlacingHazard is not a function` - from an onClick, which takes the tree
// down rather than doing nothing.
//
// § 11ew fixed the mount and added a test comparing the two mounts' prop NAMES.
// That test would not have caught this on its own: it never presses a button,
// so a prop passed as undefined, or a component calling something it was never
// given, still slips through. This drives every control instead.
// ============================================================================
describe('Every drawer panel survives its own buttons', () => {
  const world = { entities: {}, tokens: {}, chat: [], hazards: {}, blockZones: {},
    drawings: {}, dice: {}, maps: { m: { id: 'm', name: 'Map' } }, currentMapId: 'm',
    initiative: { active: false }, table: {}, reminders: {} };

  // deliberately the MINIMUM: a panel that calls a prop unconditionally must
  // survive not being handed it
  // a fresh mount per button: one of them closes the panel, and every later
  // click in the same tree then fails with "Unable to find node on an unmounted
  // component" - a harness artifact, not a defect
  const mount = (name, extra) => H.renderTree(get(name), { state: world,
    dispatch: () => {}, onClose: () => {}, ...extra });
  const press = (name, extra = {}) => {
    const probe = mount(name, extra);
    const count = probe.root.findAll(n => n.type === 'button', { deep: true }).length;
    probe.unmount();
    const failures = [];
    for (let i = 0; i < count; i += 1) {
      const tree = mount(name, extra);
      const b = tree.root.findAll(n => n.type === 'button', { deep: true })[i];
      try {
        H.act(() => {
          if (b && b.props.onClick) {
            b.props.onClick({ stopPropagation() {}, preventDefault() {} });
          }
        });
      } catch (e) {
        if (!/unmounted component/.test(e.message)) failures.push(e.message);
      }
      try { tree.unmount(); } catch { /* already gone */ }
    }
    return { count, failures };
  };

  test('HazardsPanel with no optional props', () => {
    const { count, failures } = press('HazardsPanel');
    assert.ok(count >= 8, `only ${count} buttons found`);
    assert.deepEqual(failures, [], failures[0]);
  });

  test('DMWorldPanel with no optional props', () => {
    const { count, failures } = press('DMWorldPanel');
    assert.ok(count >= 8, `only ${count} buttons found`);
    assert.deepEqual(failures, [], failures[0]);
  });

  test('MapManager with no optional props', () => {
    assert.deepEqual(press('MapManager').failures, []);
  });

  test('DiceTray with no optional props', () => {
    assert.deepEqual(press('DiceTray', { isDM: true, myPeerId: 'dm', myName: 'DM' })
      .failures, []);
  });
});

describe('The panels default what they call', () => {
  for (const [name, props] of [
    // v16.5: `toast` no longer defaults to a no-op - a dropped message is a
    // silent loss, so it warns instead. Only the TOGGLES default to nothing,
    // because a toggle that does nothing is visibly nothing.
    ['HazardsPanel', ['setPlacingHazard', 'setHazardVisibleDefault']],
    ['DMWorldPanel', ['onToggleBlockPlace', 'onToggleFreeBlockPlace',
      'onToggleCircleBlockPlace', 'onToggleEraseBlock']],
  ]) {
    test(`${name} defaults its callbacks`, () => {
      const i = SRC.indexOf(`function ${name}({`);
      const sig = SRC.slice(i, SRC.indexOf('}) {', i));
      for (const prop of props) {
        assert.ok(sig.includes(`${prop} = () => {}`),
          `${prop} can still be undefined and thrown from an onClick`);
      }
    });
  }

  test('and the drawer still passes the real ones', () => {
    // a default stops the crash; it does not make the button do anything
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i));
    assert.match(block, /setPlacingHazard=\{\(v\) =>/);
    assert.match(block, /onToggleBlockPlace=\{\(\) => \{/);
  });
});

// ============================================================================
// PLACEMENT FROM A PHONE (v16.2)
// ----------------------------------------------------------------------------
// Hazard placement and block drawing both work by tapping the MAP - which on a
// phone is behind the drawer and behind `.mobile-shell`. Wiring the toggles is
// necessary but not sufficient: a mode that engages while a full-screen drawer
// covers the map is a second kind of dead control.
//
// Three links have to hold together:
//   1. the toggle is wired and flips the mode
//   2. it closes the drawer, so the map is visible
//   3. the shell lets the tap through to the map (§ 11ev)
// ============================================================================
describe('A placement mode reaches the map', () => {
  const world = { entities: {}, tokens: {}, chat: [], hazards: {}, blockZones: {},
    drawings: {}, maps: { m: { id: 'm', name: 'Map' } }, currentMapId: 'm',
    initiative: { active: false }, table: {} };
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join('');
  };

  const tap = (label, handlers) => {
    const tree = H.renderTree(get('DMWorldPanel'), { state: world, dispatch: () => {},
      toast: () => {}, onClose: () => {}, ...handlers });
    const button = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).includes(label));
    assert.ok(button, `no ${label} button`);
    H.act(() => { button.props.onClick({ stopPropagation() {}, preventDefault() {} }); });
    tree.unmount();
  };

  for (const [label, prop] of [['Rectangle', 'onToggleBlockPlace'],
    ['Freeform', 'onToggleFreeBlockPlace'], ['Circle', 'onToggleCircleBlockPlace'],
    ['Eraser', 'onToggleEraseBlock']]) {
    test(`${label} flips its mode and leaves for the map`, () => {
      let engaged = false, went = null;
      tap(label, { [prop]: () => { engaged = true; went = 'map'; } });
      assert.equal(engaged, true, `${label} is inert`);
      assert.equal(went, 'map', `${label} engages behind a drawer covering the map`);
    });
  }

  test('the drawer mount wires all four, and each closes the drawer', () => {
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i));
    for (const prop of ['onToggleBlockPlace', 'onToggleFreeBlockPlace',
      'onToggleCircleBlockPlace', 'onToggleEraseBlock']) {
      assert.ok(block.includes(`${prop}={`), `${prop} is not wired in the drawer`);
    }
    assert.ok((block.match(/setMobileSection\('map'\)/g) || []).length >= 6);
  });

  test('hazard placement leaves for the map too', () => {
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i));
    assert.match(block, /setPlacingHazard=\{\(v\) => \{ setPlacingHazard\(v\); if \(v\) setMobileSection\('map'\); \}\}/);
  });

  test('and the shell lets that tap reach the map', () => {
    // the third link: without this the mode engages, the drawer closes, and the
    // tap still dies on a transparent full-viewport box
    assert.match(CSS, /\.mobile-shell \{[^}]*pointer-events: none/);
  });

  test('the panels state their modes are used on the map', () => {
    // a control that sends you elsewhere should say so
    // bounded by the next prop rather than a character count: the comment sits
    // 988 chars in, and a 900-char window was the same fixed-window mistake
    // this suite keeps making
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i));
    assert.match(block, /A placement toggle also CLOSES the drawer/);
  });
});

// ============================================================================
// THREE CLOSE BUTTONS IN ONE DRAWER (v16.3)
// ----------------------------------------------------------------------------
// Each panel keeps its own `.float-panel-header` and its own x, and every
// drawer `onClose` is `setMobileSection('map')` - so a stacked drawer offered
// one close per panel plus the drawer's own, all doing the same thing.
//
// The headers stay: in a stacked layout they are what labels each section. Only
// the redundant x goes.
// ============================================================================
describe('A drawer panel has no close button of its own', () => {
  const world = { entities: {}, tokens: {}, chat: [], hazards: {}, blockZones: {},
    drawings: {}, dice: {}, maps: { m: { id: 'm', name: 'Map' } }, currentMapId: 'm',
    initiative: { active: false }, table: {} };
  const closes = (name, props = {}) => {
    const tree = H.renderTree(get(name), { state: world, dispatch: () => {},
      onClose: () => {}, ...props });
    const n = tree.root.findAll(x => x.type === 'button'
      && String(x.props?.className || '') === 'close-x', { deep: true }).length;
    tree.unmount();
    return n;
  };

  for (const name of ['MapManager', 'DMWorldPanel', 'HazardsPanel', 'DiceTray']) {
    test(`${name} drops its x in the drawer and keeps it on desktop`, () => {
      assert.equal(closes(name), 1, `${name} has no close button on desktop`);
      assert.equal(closes(name, { hideClose: true }), 0,
        `${name} still offers a redundant close in the drawer`);
    });
  }

  test('the drawer mounts all pass it', () => {
    const i = SRC.indexOf('toolsNode={(');
    const block = SRC.slice(i, SRC.indexOf('combatNode=', i));
    for (const tag of ['<MapManager', '<DMWorldPanel', '<HazardsPanel', '<DiceTray']) {
      assert.match(block, new RegExp(`${tag} hideClose`), `${tag} keeps its own x`);
    }
  });

  test('the drawer still has exactly one close of its own', () => {
    // bounded by the element's close, not a character count
    const i = SRC.indexOf('mobile-drawer-head');
    const head = SRC.slice(i, SRC.indexOf('mobile-drawer-body', i));
    const closes = head.match(/onClick=\{\(\) => onSectionChange/g) || [];
    assert.equal(closes.length, 1, `the drawer header has ${closes.length} closes`);
  });

  test('the section headers survive, because they label the sections', () => {
    // suppressing the whole header would leave four unlabelled stacked panels
    const tree = H.renderTree(get('HazardsPanel'), { state: world, dispatch: () => {},
      onClose: () => {}, hideClose: true });
    const heads = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('float-panel-header'), { deep: true });
    assert.equal(heads.length, 1);
    tree.unmount();
  });
});

describe("The map editor's cancel is not a panel close", () => {
  const world = { entities: {}, tokens: {}, chat: [], maps: { m: { id: 'm', name: 'Map' } },
    currentMapId: 'm', initiative: { active: false }, table: {} };

  test('it survives hideClose, or the DM is stuck in the editor', () => {
    // that x calls setEditing(null), not onClose - hiding every close-x by CSS
    // would have taken it with them
    const tree = H.renderTree(get('MapManager'), { state: world, dispatch: () => {},
      onClose: () => {}, hideClose: true });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const edit = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).trim() === '\u270e');
    assert.ok(edit, 'no edit button');
    H.act(() => { edit.props.onClick({ stopPropagation() {}, preventDefault() {} }); });
    const remaining = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '') === 'close-x', { deep: true });
    assert.equal(remaining.length, 1, 'the way out of the map editor was removed');
    tree.unmount();
  });

  test('and it is still wired to setEditing, not onClose', () => {
    // v17.4 added aria-label to the close buttons, so match the handler rather
    // than the whole attribute run
    assert.match(SRC, /className="close-x"[^>]*onClick=\{\(\) => setEditing\(null\)\}/);
  });
});
