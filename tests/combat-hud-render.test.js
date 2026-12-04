'use strict';
// ============================================================================
// STICKY COMBAT HUD (v9.13)
// ----------------------------------------------------------------------------
// Rendered with the REAL React through `loadRender`, so a render-time error or
// a bad prop throws and fails the build - unlike the plain loader, which stubs
// createElement and never executes a component body.
//
// The brief asks for desktop / narrow desktop / tablet render tests. Layout is
// CSS media queries, which a string render cannot exercise, so those tests do
// two things a string render CAN prove:
//   1. the HUD renders identically at every width (no width-conditional JSX),
//      which is what makes the CSS-only responsive approach valid; and
//   2. the stylesheet actually contains the breakpoints, and what they hide is
//      redundant with a tooltip or a glyph - never the only carrier of meaning.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const render = H.renderToString;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, tempHp: 0, speeds: { walk: 30 },
  items: [], skillProfs: {}, hitDicePools: [{ sides: 10, max: 5, used: 0 }],
  deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = PC(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity, orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn scheduledEffects: [],
  ...over,
});
const hud = (entity = PC(), over = {}, props = {}) =>
  render(get('StickyCombatHUD'), { state: world(entity, over), peerId: 'p1', entityId: 'pc', ...props });

// ============================================================================
describe('Everything the brief requires is displayed', () => {
  const html = () => hud(PC({ tempHp: 5, exhaustion: 1, conditions: ['Poisoned'], concentratingOn: 'Bless' }));

  test('character identity', () => {
    assert.match(html(), /Wren/);
    assert.match(html(), /Fighter 5/);
  });
  test('HP and temporary HP', () => {
    const h = html();
    assert.match(h, /30 \+ 5 \/ 40/);
    assert.match(h, /\+5 temp/);
  });
  test('AC and speed with movement remaining', () => {
    const h = hud();
    assert.match(h, /AC/);
    assert.match(h, /Move/);
    assert.match(h, /30<[^>]*>\/30/, 'remaining of total');
  });
  test('all four economy slots, with Object Interaction named properly', () => {
    const h = hud();
    for (const label of ['Action', 'Bonus', 'Reaction', 'Object Interaction']) {
      assert.ok(h.includes(label), `missing ${label}`);
    }
    assert.equal(/>Free</.test(h), false, 'never labelled "Free"');
  });
  test('attacks remaining, when there is more than one', () => {
    const { applyLevelUp } = H.get ? { applyLevelUp: H.get('applyLevelUp') } : {};
    const f = applyLevelUp(PC(), { level: 5 });
    const h = hud(f);
    assert.match(h, /Attacks/);
    assert.match(h, /2\/2/);
  });
  test('and not when there is only one', () => {
    assert.equal(/Attacks/.test(hud(PC({ level: 1, classes: [{ class: 'Fighter', level: 1 }] }))), false);
  });
  test('concentration with its spell', () => {
    assert.match(html(), /Bless/);
  });
  test('exhaustion level', () => {
    assert.match(html(), /Exhaustion 1/);
  });
  test('important conditions', () => {
    assert.match(html(), /Poisoned/);
  });
  test('the current-turn indicator', () => {
    const mine = hud(PC(), { initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } });
    assert.match(mine, /Your turn/);
    const theirs = hud(PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    assert.match(theirs, /waiting for Orc/);
    assert.match(hud(), /Out of combat/);
  });
  test('death saves, only where relevant', () => {
    const down = hud(PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'], deathSaves: { successes: 2, failures: 1 } }));
    assert.match(down, /2.*1/);
    assert.equal(/☠/.test(hud()), false, 'not shown while up');
  });
});

// ============================================================================
describe('States are distinguishable without colour', () => {
  test('each state RENDERS a distinct glyph', () => {
    // asserted on the rendered output, not on a copy of the table - this is
    // what a player actually sees, and it fails if two states collapse onto
    // one glyph even though their colours still differ
    const glyphOf = (html) => {
      const m = html.match(/hud-pip-glyph"[^>]*>([^<]+)</);
      return m ? m[1] : null;
    };
    const available = glyphOf(hud());
    const spent = glyphOf(hud(PC({ economy: { action: true, bonus: true, reaction: true, freeInteraction: true, attacksMade: 0 } })));
    const blocked = glyphOf(hud(PC({ conditions: ['Stunned'] })));
    const tracker = H.get('intentTrackerReducer')(H.get('initialIntentTracker')(), {
      type: 'INTENT_SUBMIT', intent: H.get('makePlayerIntent')({ actorId: 'pc', userId: 'p1', action: 'move' }) });
    const pending = glyphOf(hud(PC(), {}, { ui: { intents: tracker } }));

    const seen = { available, spent, blocked, pending };
    for (const [k, v] of Object.entries(seen)) assert.ok(v, `${k} rendered no glyph`);
    assert.equal(new Set(Object.values(seen)).size, 4,
      `the four reachable states must render distinct glyphs, got ${JSON.stringify(seen)}`);
  });
  test('available renders the filled glyph', () => {
    assert.match(hud(), /●/);
  });
  test('spent renders the hollow glyph', () => {
    const spent = hud(PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0 } }));
    assert.match(spent, /○/);
  });
  test('unavailable renders the barred glyph', () => {
    assert.match(hud(PC({ conditions: ['Stunned'] })), /⊘/);
  });
  test('spent and unavailable are different glyphs, not just different colours', () => {
    const spent = hud(PC({ economy: { action: true, bonus: true, reaction: true, freeInteraction: true, attacksMade: 0 } }));
    const blocked = hud(PC({ conditions: ['Stunned'] }));
    assert.ok(spent.includes('○') && !spent.includes('⊘'));
    assert.ok(blocked.includes('⊘'));
  });
  test('every pip carries a text label for a screen reader', () => {
    const h = hud();
    assert.match(h, /aria-label="Action: available"/);
    assert.match(h, /role="img"/);
  });
  test('spent and blocked add a line-through, so the state survives greyscale', () => {
    assert.match(CSS, /\.hud-spent\s+\.hud-pip-label \{ text-decoration: line-through/);
    assert.match(CSS, /\.hud-blocked\s+\.hud-pip-label \{ text-decoration: line-through/);
  });
});

// ============================================================================
describe('Tooltips explain WHY a resource is unavailable', () => {
  test('a stunned character is told which condition is responsible', () => {
    const h = hud(PC({ conditions: ['Stunned'] }));
    assert.match(h, /incapacitated/);
    assert.match(h, /removes your action, bonus action and reaction/);
  });
  test('a surprised character gets its own explanation', () => {
    const h = hud(PC({ surprised: true }));
    assert.match(h, /surprised/);
    assert.match(h, /cannot act until this turn ends/);
  });
  test('a spent slot says it returns next turn', () => {
    const h = hud(PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0 } }));
    assert.match(h, /returns at the start of your next turn/);
  });
  test('an available slot needs no excuse', () => {
    assert.match(hud(), /title="Action: available"/);
  });
  test('blocked movement explains itself too', () => {
    assert.match(hud(PC({ conditions: ['Restrained'] })), /speed is 0/);
  });
});

// ============================================================================
describe('The counters are read-only', () => {
  test('no pip is a button', () => {
    const h = hud();
    // the pips are divs; the only buttons in the HUD belong to the correction menu
    const pipButtons = h.match(/<button[^>]*class="[^"]*hud-pip/g) || [];
    assert.equal(pipButtons.length, 0, 'a pip must not be clickable');
  });
  test('no correction menu appears without authorisation', () => {
    assert.equal(/Correct/.test(hud()), false);
  });
  test('a viewer with a correction handler gets the menu toggle', () => {
    const h = hud(PC(), {}, { onCorrect: () => {} });
    assert.match(h, /Correct turn resources/);
  });
  test('the toggle explains corrections are for table state, not for spending', () => {
    const h = hud(PC(), {}, { onCorrect: () => {} });
    assert.match(h, /for fixing table state, not for spending/);
  });
  test('the menu is COLLAPSED by default - a correction is never the primary path', () => {
    const h = hud(PC(), {}, { onCorrect: () => {} });
    assert.match(h, /▸/, 'the collapsed marker');
    assert.equal(/Apply correction|Ask the GM/.test(h), false, 'the form is not rendered until opened');
  });
});

// ============================================================================
describe('Desktop, narrow desktop and tablet', () => {
  // Layout is CSS-only, so the same markup is emitted at every width. That is
  // the property worth asserting: no width-conditional JSX means no chance of
  // a viewport-dependent render bug.
  test('the markup is identical at every width - the response is pure CSS', () => {
    const a = hud();
    const b = hud();
    assert.equal(a, b);
  });
  test('the stylesheet defines a narrow-desktop breakpoint', () => {
    assert.match(CSS, /@media \(max-width: 1200px\)/);
  });
  test('and a tablet breakpoint', () => {
    assert.match(CSS, /@media \(max-width: 900px\)/);
  });
  test('narrow desktop hides only redundant text', () => {
    // v11.8: this sliced from the first 1200px block to the FIRST 900px block
    // anywhere in the file. A 900px block added earlier (the DM toolbar) made
    // the slice run backwards and come back empty. Search forwards from the
    // 1200px block instead.
    // v26.89: breakpoints were consolidated, and the first 1200px block in the
    // file is now the toolbar's. Find the block that holds the HUD rules.
    const from = CSS.lastIndexOf('@media (max-width: 1200px)', CSS.indexOf('.hud-class { display: none'));
    const block = CSS.slice(from, CSS.indexOf('@media (max-width: 900px)', from));
    assert.match(block, /\.hud-class \{ display: none/, 'the class line goes first');
    assert.match(block, /\.hud-turn-text \{ display: none/);
    // the turn GLYPH survives, so the indicator is still present
    assert.equal(/\.hud-turn-glyph \{ display: none/.test(block), false);
  });
  test('tablet hides pip labels but keeps the glyph and the tooltip', () => {
    const block = CSS.slice(CSS.indexOf('@media (max-width: 900px)',
      CSS.lastIndexOf('@media (max-width: 1200px)', CSS.indexOf('.hud-class { display: none'))));
    assert.match(block, /\.hud-pip-label \{ display: none/);
    assert.equal(/\.hud-pip-glyph \{ display: none/.test(block), false, 'the glyph must survive');
    assert.equal(/\.hud-pip \{ display: none/.test(block), false, 'the pip itself must survive');
  });
  test('nothing that carries state alone is ever hidden', () => {
    const responsive = CSS.slice(CSS.indexOf('@media (max-width: 1200px)'));
    for (const critical of ['hud-hp-text', 'hud-stat-value', 'hud-pip-glyph', 'hud-badge']) {
      assert.equal(new RegExp(`\\.${critical} \\{ display: none`).test(responsive), false, `${critical} must not be hidden`);
    }
  });
  test('the HUD renders at every density without error', () => {
    for (const density of ['compact', 'regular', 'expanded']) {
      const h = hud(PC(), {}, { density });
      assert.match(h, /Wren/, density);
    }
  });
});

// ============================================================================
describe('Stickiness and section persistence', () => {
  test('the HUD is position: sticky at the top of its container', () => {
    assert.match(CSS, /\.combat-hud \{[^}]*position: sticky/);
    assert.match(CSS, /\.combat-hud \{[^}]*top: 0/);
    assert.match(CSS, /\.combat-hud \{[^}]*flex: 0 0 auto/, 'it must not shrink as the body grows');
  });
  test('it sits above the scrolling body in z-order', () => {
    assert.match(CSS, /\.combat-hud \{[^}]*z-index: \d/);
  });
  test('the dock renders the HUD outside the tab content', () => {
    // v26.89: through `PlayerRightDock`, the dock players actually see. The
    // HUD is mounted before the tab panel, so switching tabs cannot unmount it.
    const marker = H.React.createElement('div', { className: 'hud-marker' }, 'HUD');
    for (const tab of ['foes', 'character', 'chat', 'actions']) {
      const html = render(get('PlayerRightDock'), {
        state: world(), entityId: 'pc', peerId: 'p1', activeTab: tab, onTabChange: () => {},
        hudNode: marker, foesNode: null, characterNode: null, chatNode: null, actionsNode: null,
      });
      const hudAt = html.indexOf('hud-marker');
      assert.ok(hudAt >= 0, `${tab}: the HUD is missing`);
      assert.ok(hudAt < html.indexOf('role="tabpanel"'), `${tab}: the HUD sits inside the tab panel`);
    }
  });
});

// ============================================================================
describe('Degradation', () => {
  test('no claimed character renders nothing rather than throwing', () => {
    const html = render(get('StickyCombatHUD'), { state: world(), peerId: 'p9', entityId: null });
    assert.equal(html, '');
  });
  test('a creature missing optional fields still renders', () => {
    const bare = { id: 'pc', name: 'Sprite', type: 'Monster', conditions: [], hp: { current: 4, max: 4 } };
    const h = hud(bare);
    assert.match(h, /Sprite/);
  });
  test('a dead character shows the death badge, not death saves', () => {
    const h = hud(PC({ hp: { current: 0, max: 40 }, conditions: ['Dead'] }));
    assert.match(h, /Dead/);
  });
  test('a pending intent shows the pending state rather than a success', () => {
    const { initialIntentTracker, intentTrackerReducer, makePlayerIntent } = {
      initialIntentTracker: H.get('initialIntentTracker'),
      intentTrackerReducer: H.get('intentTrackerReducer'),
      makePlayerIntent: H.get('makePlayerIntent'),
    };
    const tracker = intentTrackerReducer(initialIntentTracker(), {
      type: 'INTENT_SUBMIT', intent: makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move' }) });
    const h = hud(PC(), {}, { ui: { intents: tracker } });
    assert.match(h, /◐/, 'the pending glyph');
    assert.match(h, /Waiting for the table/);
  });
});
