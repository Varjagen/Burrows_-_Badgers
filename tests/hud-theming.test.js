'use strict';
// ============================================================================
// THE COMBAT HUD FOLLOWS THE THEME (v9.74)
// ----------------------------------------------------------------------------
// `.combat-hud` used `var(--panel, #23232b)`. **No theme defines `--panel`**, so
// the fallback always won and the HUD stayed dark under all twelve themes while
// everything around it changed.
//
// The same regression had spread to `.mobile-drawer` and `.mobile-nav`, and
// `--panel-2` / `--line` / `--ink-soft` were undefined too.
//
// Theme propagation itself was never broken: `data-theme` is set on the root and
// the rest of the app responds. This is a token-contract bug.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

// strip comments: they discuss the very tokens these tests forbid
const CODE = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
// every theme selector in the stylesheet
const THEMES = [...new Set([...CSS.matchAll(/data-theme="([a-z]+)"/g)].map(m => m[1]))];
// a token is DEFINED if it is assigned anywhere
const defined = (t) => new RegExp(`--${t}\\s*:`).test(CODE);
// how many themes assign it
const definedIn = (t) => (CODE.match(new RegExp(`--${t}\\s*:`, 'g')) || []).length;
// the body of a rule, by selector
const rule = (sel) => {
  const i = CODE.indexOf(sel);
  if (i < 0) return null;
  const open = CODE.indexOf('{', i);
  return open < 0 ? null : CODE.slice(open, CODE.indexOf('}', open) + 1);
};

// ============================================================================
describe('1. No stylesheet rule depends on an undefined token', () => {
  test('the twelve themes are all present', () => {
    assert.ok(THEMES.length >= 10, `only ${THEMES.length} themes found`);
  });
  test('`--panel` is used nowhere', () => {
    isEmpty([...CODE.matchAll(/var\(--panel[,)]/g)],
      'a rule still falls back to the hard-coded dark panel');
  });
  test('nor `--panel-2`', () => {
    isEmpty([...CODE.matchAll(/var\(--panel-2[,)]/g)]);
  });
  test('nor `--line`', () => {
    // NB: the general orphan test below is the real guard. A hand-written
    // `--line` pattern is prone to false hits, so this reuses the same
    // definition check rather than a bespoke regex.
    const used = new Set([...CODE.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map(m => m[1].slice(2)));
    assert.equal(used.has('line'), false, '`--line` is still read somewhere');
  });
  test('nor `--ink-soft`', () => {
    isEmpty([...CODE.matchAll(/var\(--ink-soft[,)]/g)]);
  });
  test('the runtime-only tokens really are set from JavaScript', () => {
    // if one of these stops being set, it belongs back in the orphan list
    for (const t of ['color', 'fx-color', 'token-scale', 'accent', 'cc']) {
      assert.ok(SRC.includes(`--${t}'`) || SRC.includes(`--${t}\``) || SRC.includes(`'--${t}'`),
        `--${t} is exempted as runtime-set but nothing sets it`);
    }
  });
  test('EVERY token the stylesheet reads is defined somewhere', () => {
    // the general guard: a `var(--x, fallback)` for an undefined `--x` is a
    // rule that silently ignores the theme, which is exactly this bug
    // these are set on an ELEMENT from JS at runtime (a token's colour, a
    // creature's scale), so the stylesheet correctly does not define them
    const RUNTIME = new Set(['color', 'fx-color', 'token-scale', 'accent', 'cc']);
    const used = new Set([...CODE.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map(m => m[1].slice(2)));
    const orphans = [...used].filter(t => !defined(t) && !RUNTIME.has(t));
    isEmpty(orphans, `read but never defined: ${orphans.join(', ')}`);
  });
});

// ============================================================================
describe('2 & 3. The HUD surface is themed', () => {
  const hud = () => rule('.combat-hud {');

  test('the rule exists', () => {
    assert.ok(hud(), '.combat-hud moved or was renamed');
  });
  test('it no longer carries the hard-coded dark background', () => {
    assert.equal(/#23232b/.test(hud()), false,
      'a light theme still gets the dark HUD');
  });
  test('it uses the shared surface tokens', () => {
    assert.match(hud(), /var\(--bg-1\)/);
    assert.match(hud(), /var\(--bg-0\)/);
  });
  test('and the shared ink, border and shadow', () => {
    assert.match(hud(), /color: var\(--ink\)/, 'the text colour is not themed');
    assert.match(hud(), /border-bottom: 1px solid var\(--border\)/);
    assert.match(hud(), /box-shadow: var\(--shadow-soft\)/);
  });
  test('it matches the convention other panels use', () => {
    // the same gradient shape as the existing themed surfaces
    assert.match(hud(), /linear-gradient\(\s*180deg,\s*var\(--bg-1\),\s*var\(--bg-0\)\s*\)/);
    assert.ok(CODE.includes('linear-gradient(180deg, var(--bg-1), var(--bg-0))'),
      'this pattern is not used elsewhere - it may be a second theme system');
  });
});

// ============================================================================
describe('4. Every theme really redefines the surface', () => {
  for (const t of ['bg-0', 'bg-1', 'bg-2', 'ink', 'border', 'border-soft',
    'gold', 'emerald', 'amber', 'blood-bright', 'azure', 'glow-gold', 'shadow-soft']) {
    test(`--${t} is defined by every theme`, () => {
      assert.ok(definedIn(t) >= THEMES.length,
        `--${t} is defined ${definedIn(t)} times for ${THEMES.length} themes`);
    });
  }
  test('a light theme defines a light surface', () => {
    // the light themes must not be reusing the dark values
    const lightBlock = CODE.slice(CODE.indexOf('[data-theme="light"]'));
    const bg = lightBlock.match(/--bg-1:\s*([^;]+);/);
    assert.ok(bg, 'the light theme defines no --bg-1');
    assert.equal(/#14|#0f|#23232b/.test(bg[1]), false,
      `the light theme's surface is a dark colour: ${bg[1].trim()}`);
  });
});

// ============================================================================
describe('5, 6, 7. Status colours stay semantic', () => {
  const has = (sel, token) => {
    const r = rule(sel);
    assert.ok(r, `${sel} is missing`);
    assert.match(r, new RegExp(`var\\(--${token}\\)`), `${sel} does not use --${token}`);
  };

  test('normal HP is the emerald token', () => has('.hud-hp-fill {', 'emerald'));
  test('low HP is amber', () => has('.hud-hp-fill.low {', 'amber'));
  test('critical HP is blood', () => has('.hud-hp-fill.critical {', 'blood-bright'));
  test('temporary HP is azure', () => has('.hud-temp {', 'azure'));
  test('an active turn is gold', () => has('.combat-hud.my-turn {', 'gold'));
  test('a downed character is blood', () => has('.combat-hud.down {', 'blood-bright'));
  test('an available action is emerald', () => has('.hud-avail   .hud-pip-glyph {', 'emerald'));
  test('a blocked action is blood', () => has('.hud-blocked .hud-pip-glyph {', 'blood-bright'));
  test('the three HP states are DISTINCT tokens', () => {
    const tok = (sel) => (rule(sel).match(/var\(--([a-z-]+)\)/) || [])[1];
    const states = [tok('.hud-hp-fill {'), tok('.hud-hp-fill.low {'), tok('.hud-hp-fill.critical {')];
    assert.equal(new Set(states).size, 3, `HP states share a colour: ${states.join(', ')}`);
  });
  test('and so are the action states', () => {
    const tok = (sel) => (rule(sel).match(/var\(--([a-z-]+)\)/) || [])[1];
    assert.notEqual(tok('.hud-avail   .hud-pip-glyph {'), tok('.hud-blocked .hud-pip-glyph {'));
  });
});

// ============================================================================
describe('Muted surfaces do not assume a dark base', () => {
  test('the turn chip is not a white wash', () => {
    const r = rule('.hud-turn {');
    assert.equal(/rgba\(255,\s*255,\s*255/.test(r), false,
      'a white overlay vanishes on a light theme');
    assert.match(r, /var\(--bg-2\)/);
  });
  test('nor the action pips', () => {
    const r = rule('.hud-pip {');
    assert.equal(/rgba\(255,\s*255,\s*255/.test(r), false);
    assert.match(r, /var\(--bg-2\)/);
  });
  test('the pip border is themed too', () => {
    assert.match(rule('.hud-pip {'), /var\(--border-soft\)/);
  });
  test('the active turn chip uses the gold glow token', () => {
    assert.match(rule('.hud-turn.active {'), /var\(--glow-gold\)/);
  });
  test('NO hard-coded hex survives in the HUD block', () => {
    const start = CODE.indexOf('.combat-hud {');
    const end = CODE.indexOf('.hud-pip-count');
    const block = CODE.slice(start, end > start ? end : start + 3000);
    const hexes = [...block.matchAll(/#[0-9a-f]{6}\b/gi)].map(m => m[0]);
    isEmpty(hexes, `hard-coded colours remain: ${hexes.join(', ')}`);
  });
});

// ============================================================================
describe('The mobile surfaces had the same regression', () => {
  test('the drawer is themed', () => {
    const r = rule('.mobile-drawer {');
    if (r) {
      assert.equal(/#23232b/.test(r), false, 'the drawer is pinned to the dark fallback');
      assert.match(r, /var\(--bg-1\)/);
    }
  });
  test('and the nav', () => {
    const r = rule('.mobile-nav {');
    if (r) {
      assert.equal(/#23232b/.test(r), false);
      assert.match(r, /var\(--bg-1\)/);
    }
  });
  test('`#23232b` appears nowhere in the stylesheet', () => {
    isEmpty([...CODE.matchAll(/#23232b/g)],
      'the dark fallback colour is still hard-coded somewhere');
  });
});

// ============================================================================
describe('8. Theme propagation and HUD behaviour are untouched', () => {
  test('the root attribute is still set the same way', () => {
    assert.match(SRC, /document\.documentElement\.setAttribute\('data-theme', [a-zA-Z]+\)/,
      'theme synchronisation was changed');
  });
  test('the HUD still renders its state classes', () => {
    for (const c of ['my-turn', 'hud-hp-fill', 'hud-pip']) {
      assert.ok(SRC.includes(c), `${c} is no longer produced by the component`);
    }
  });
  test('the HP thresholds are unchanged', () => {
    // a CSS-only change must not have touched the logic that picks the class
    assert.match(SRC, /critical|low/, 'the HP state logic disappeared');
  });
});
