'use strict';
// ============================================================================
// DESIGN SYSTEM GUARDS (v26.89)
// ----------------------------------------------------------------------------
// The v26.89 consolidation raised the type floor to 12px, gave every control a
// keyboard focus ring, put radii on five rungs, cut the breakpoints to six,
// showed the roll breakdown at every width and named the most repeated inline
// layouts. Each of those is a property a later edit can quietly undo, so each
// is held here. DESIGN-SYSTEM.md describes the system. (CONTRACT 11mg)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const NO_COMMENTS = CSS.replace(/\/\*[\s\S]*?\*\//g, ' ');
const BODY = NO_COMMENTS.slice(NO_COMMENTS.indexOf('--radius-pill'));

describe('Type', () => {
  test('no inline font size below 12px in the markup', () => {
    const small = [...APP.matchAll(/fontSize: (\d+)\b/g)].map(m => Number(m[1])).filter(n => n < 12);
    assert.deepEqual(small, [], `${small.length} inline sizes under 12px`);
  });
  test('no inline sub-12px string sizes either', () => {
    assert.equal(/fontSize: '(?:[0-9]|1[01])px'/.test(APP), false);
  });
});

describe('Keyboard focus', () => {
  test('one shared focus-visible ring exists, drawn in the theme token', () => {
    assert.match(NO_COMMENTS, /:where\(button[\s\S]*?summary\):focus-visible \{\s*outline: 2px solid var\(--focus-ring\)/);
  });
  test('nothing focusable removes its outline', () => {
    // the only survivor is the map image layer, which is never focusable
    const rules = [...NO_COMMENTS.matchAll(/([^{}]+)\{([^{}]*outline: ?(?:none|0)\b[^{}]*)\}/g)]
      .map(m => m[1].trim());
    assert.deepEqual(rules, ['.map-layer'], `outline removed on: ${rules.join(', ')}`);
  });
  test('text fields show a ring, not only a border tint', () => {
    assert.match(NO_COMMENTS, /input:focus, select:focus, textarea:focus \{[^}]*outline: 2px solid var\(--focus-ring\)/);
  });
});

describe('Shape and space', () => {
  test('the spacing and radius rungs are defined', () => {
    for (const t of ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6',
      '--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--radius-pill', '--shadow-modal']) {
      assert.match(CSS, new RegExp(`${t}:`), `${t} is missing`);
    }
  });
  test('no single-value radius from 2px to 12px is written as a literal', () => {
    const lits = [...BODY.matchAll(/border-radius: ?(\d+)px\s*[;}]/g)].map(m => Number(m[1]))
      .filter(n => n >= 2 && n <= 12);
    assert.deepEqual(lits, [], `${lits.length} literal radii`);
  });
});

describe('Breakpoints', () => {
  const ALLOWED = new Set([360, 480, 640, 768, 900, 1200]);
  test('every width query uses one of the six', () => {
    const used = [...NO_COMMENTS.matchAll(/\((?:max|min)-width: (\d+)px\)/g)].map(m => Number(m[1]));
    const off = used.filter(n => !ALLOWED.has(n));
    assert.deepEqual(off, [], `off-scale breakpoints: ${[...new Set(off)].join(', ')}`);
  });
});

describe('The roll breakdown is visible at every width', () => {
  test('it is never hidden', () => {
    const rule = NO_COMMENTS.match(/\.roll-breakdown \{([^}]*)\}/);
    assert.ok(rule, 'no .roll-breakdown rule');
    assert.equal(/display: ?none/.test(rule[1]), false);
  });
  test('and on a narrow screen it takes its own line', () => {
    assert.match(NO_COMMENTS, /@media \(max-width: 900px\) \{\s*\.roll-row \{ flex-wrap: wrap; \}\s*\.roll-breakdown \{ flex-basis: 100%; \}/);
  });
  test('the breakdown names every part, the ability included', () => {
    const H = require('./load-app-render.js').loadRender();
    const html = H.renderToString(H.get('RollBreakdown'), { parts: [
      { label: 'DEX', value: 3, source: 'ability' }, { label: 'Prof', value: 2, source: 'proficiency' }] });
    assert.match(html, /DEX \+3/);
    assert.match(html, /Prof \+2/);
  });
});

describe('Named layouts replace repeated inline styles', () => {
  for (const [cls, lit] of [
    ['u-row', "{ display: 'flex', alignItems: 'center', gap: 8 }"],
    ['u-row-end', "{ display: 'flex', gap: 8, justifyContent: 'flex-end' }"],
    ['u-stack', "{ display: 'flex', flexDirection: 'column', gap: 6 }"],
    ['u-note', "{ fontSize: 12, color: 'var(--ink-dim)' }"],
    ['dock-content', "{ padding: '4px 8px 20px' }"],
    ['settings-label-sub', "{ color: 'var(--ink-mute)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }"],
  ]) {
    test(`${cls}`, () => {
      assert.match(NO_COMMENTS, new RegExp(`\\.${cls} \\{`), `.${cls} has no rule`);
      assert.equal(APP.includes(`style={${lit}}`), false, `the inline copy of .${cls} came back`);
      assert.ok(APP.includes(cls), `nothing uses .${cls}`);
    });
  }
});

describe('Branding', () => {
  test('the product is Burrows & Badgers', () => {
    assert.match(HTML, /<title>Burrows &amp; Badgers<\/title>/);
    assert.match(APP, /const APP_NAME = "Burrows & Badgers";/);
  });
  test('the favicon is the paw, served as a file', () => {
    assert.match(HTML, /<link rel="icon" type="image\/svg\+xml" href="assets\/brand\/favicon\.svg\?v=/);
    const svg = fs.readFileSync(path.join(ROOT, 'assets/brand/favicon.svg'), 'utf8');
    assert.match(svg, /<svg[^>]*viewBox="0 0 64 64"/);
    assert.equal(/<script|href=/.test(svg), false, 'the icon carries no script or link');
  });
  test('saved sessions keep their keys', () => {
    assert.match(HTML, /localStorage\.getItem\('plagues-call\.settings\.v2'\)/);
    assert.match(APP, /plagues-call\./);
  });
  test('package.json carries the app version', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const v = APP.match(/const APP_VERSION = "([0-9.]+)"/)[1];
    assert.equal(pkg.version.split('.').slice(0, 2).join('.'), v);
  });
});

describe('Nothing floats over the mobile nav', () => {
  test('the floating chat rides above the nav where the nav shows', () => {
    // v26.89: found in the browser pass at 375px and 768px; it hid Tools and Chat
    assert.match(NO_COMMENTS, /@media \(max-width: 768px\) \{\s*\.chat-panel:not\(\.embedded\) \{ bottom: calc\(var\(--mobile-nav-h\) \+ 8px\); \}/);
  });
});

describe('Contrast fixes from the axe pass', () => {
  const lum = (h) => {
    const n = h.replace('#', ''); const v = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const block = (theme) => {
    const m = theme === 'dark'
      ? CSS.match(/:root, :root\[data-theme="dark"\] \{([^}]*)\}/)
      : CSS.match(new RegExp(`:root\\[data-theme="${theme}"\\] \\{([^}]*)\\}`));
    return m[1];
  };
  const get = (b, name) => (b.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
  test('text on the accent reads at 4.5:1 or better in every theme', () => {
    const base = block('dark');
    for (const t of ['dark', 'forest', 'darkcherry', 'ocean', 'light', 'cherry', 'river', 'meadow',
      'paperlight', 'paperdark', 'cbdark', 'cblight']) {
      const b = block(t);
      const gold = get(b, '--gold') || get(base, '--gold');
      const on = get(b, '--on-accent') || get(base, '--on-accent');
      assert.ok(ratio(gold, on) >= 4.5, `${t}: ${on} on ${gold} is ${ratio(gold, on).toFixed(2)}:1`);
    }
  });
  test('nothing writes the dark theme\'s on-accent literal any more', () => {
    assert.equal(/color: #1a1205/.test(BODY), false);
  });
  test('the HUD initiative button takes the panel\'s text colour', () => {
    assert.match(NO_COMMENTS, /\.hud-init \{[^}]*color: inherit/);
  });
});
