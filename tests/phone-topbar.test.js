// ============================================================================
// The phone top bar is one row, and an open drawer sits above it (v26.114,
// CONTRACT 11nf)
// ----------------------------------------------------------------------------
// At 390px the GM's bar wrapped to 112px and the player's to 239px. The roster
// drawer opened UNDER the bar: `.mobile-shell` is `position: fixed`, which
// makes it a stacking context, so the drawer's own z-index (200) never
// competed with the bar (a flex item, z-index 100) or the map's breadcrumb
// overlay (z-index 20). Taps on Bestiary and "+ New" landed on the bar.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

// every rule body inside `@media (max-width: 640px)` blocks
function phoneRules() {
  const out = [];
  let i = 0;
  while ((i = CSS.indexOf('@media (max-width: 640px)', i)) !== -1) {
    let depth = 0, j = CSS.indexOf('{', i);
    const start = j;
    for (; j < CSS.length; j++) {
      if (CSS[j] === '{') depth++;
      else if (CSS[j] === '}' && --depth === 0) break;
    }
    out.push(CSS.slice(start + 1, j));
    i = j;
  }
  return out.join('\n');
}
const PHONE = phoneRules();
const zOf = (sel, text) => {
  const m = text.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{[^}]*z-index:\\s*(\\d+)'));
  return m ? Number(m[1]) : null;
};

describe('The phone top bar is one row', () => {
  test('it does not wrap on a phone', () => {
    assert.match(PHONE, /\.topbar \{[^}]*flex-wrap: nowrap/);
  });
  test('menu labels, the badge text and the room code give way to icons', () => {
    for (const cls of ['topbar-menu-label', 'mode-badge-text', 'conn-room', 'topbar-wide-only']) {
      assert.match(PHONE, new RegExp(`\\.topbar \\.${cls}[^{]*\\{[^}]*display: none|\\.topbar \\.${cls},`), `${cls} still shows on a phone`);
    }
  });
  test('every menu button keeps its name when only the icon shows', () => {
    const fn = SRC.slice(SRC.indexOf('function TopbarMenu('), SRC.indexOf('function ToolsMenu('));
    assert.match(fn, /aria-label=\{label\}/);
    assert.match(fn, /<span className="topbar-menu-label">\{label\}<\/span>/);
  });
  test('phone targets are at least 36px', () => {
    assert.match(PHONE, /\.topbar \.btn \{[^}]*min-height: 36px/);
  });
});

describe("The player's folded buttons are all in the More menu", () => {
  const i = SRC.indexOf('label="More"');
  const MORE = SRC.slice(i, SRC.indexOf(']} />', i));
  test('the menu exists and shows only on a phone', () => {
    assert.ok(i > 0);
    assert.match(SRC.slice(i, i + 300), /className="topbar-phone-only"/);
    assert.match(CSS, /\.topbar \.topbar-phone-only \{ display: none; \}/);
  });
  for (const [what, handler] of [
    ['the sheet', 'setShowSheet(true)'], ['initiative', 'setShowInit(!showInit)'],
    ['dice', 'setShowDice(!showDice)'], ['ask the GM', "id: 'request'"],
    ['request a check', 'setShowRequestCheck(true)'], ['settings', 'onOpenSettings'],
    ['release', 'unclaimPC'], ['leave', 'onLogout'], ['familiars', 'setShowClaim(true)'],
  ]) {
    test(`${what} is reachable`, () => {
      assert.ok(MORE.includes(handler), `${what} (${handler}) is not in More`);
    });
  }
});

describe('An open drawer sits above the top bar and the map overlays', () => {
  test('the shell is marked while a drawer is open', () => {
    assert.match(SRC, /<div className=\{`mobile-shell \$\{model\.drawerOpen \? 'drawer-open' : ''\}`\}>/);
  });
  test('and that lifts it over the bar and the breadcrumb', () => {
    const shell = zOf('.mobile-shell.drawer-open', CSS);
    const bar = zOf('.topbar', CSS);
    assert.ok(shell != null, 'no z-index for an open drawer');
    assert.ok(shell > bar, `drawer ${shell} is under the bar ${bar}`);
    assert.ok(shell > 20, 'drawer is under the map overlays');
  });
});
