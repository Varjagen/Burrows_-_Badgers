'use strict';
// ============================================================================
// COUNTERS FOLLOW THE THEME (v26.94)
// ----------------------------------------------------------------------------
// HP bars, spell-slot pips, condition pills and chips, the temp-HP,
// concentration and exhaustion badges, the HUD's action-economy pips and the
// floating damage and heal numbers were the dark theme's hex in all 12 themes.
// They are tokens now, and check-design-tokens refuses a colour literal in a
// counter, badge or pip rule, a CONDITION_COLORS value that is not a
// `--cond-*` token, and an inline colour literal on a counter element.
//
// The checker reads DESIGN_TOKENS_CSS and DESIGN_TOKENS_APP, so these tests
// plant a literal in a copy and watch it fail.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CHECK = path.join(ROOT, 'tools', 'check-design-tokens.js');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'counter-tokens-'));

function runCheck({ css = CSS, app = APP } = {}) {
  const c = path.join(TMP, `s${Math.random().toString(36).slice(2)}.css`);
  const a = path.join(TMP, `a${Math.random().toString(36).slice(2)}.js`);
  fs.writeFileSync(c, css);
  fs.writeFileSync(a, app);
  const r = spawnSync(process.execPath, [CHECK], {
    env: { ...process.env, DESIGN_TOKENS_CSS: c, DESIGN_TOKENS_APP: a },
    encoding: 'utf8',
  });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

const condBlock = () => APP.match(/const CONDITION_COLORS = \{([\s\S]*?)\n\};/)[1];

// ============================================================================
describe('The real files pass', () => {
  test('check-design-tokens passes on styles.css and app.js as shipped', () => {
    const r = runCheck();
    assert.ok(r.ok, r.out);
  });
});

describe('A colour literal in a counter rule fails the check', () => {
  const planted = [
    ['an HP bar', '.hp-bar-fill { background: #3fa34d; }'],
    ['a spell-slot pip', '.slot-pip.used { border-color: rgba(200, 60, 60, 0.5); }'],
    ['a condition pill', '.party-cond-pill { color: #fff; }'],
    ['a HUD action pip', '.hud-blocked { background: rgba(180, 60, 60, 0.14); }'],
    ['a status pill', '.status-strong { color: #7ad483; }'],
    ['a badge, inside a var() fallback', '.temp-hp-badge { color: var(--on-status, #123); }'],
    ['a literal mixed with a token', '.spell-conc { background: color-mix(in srgb, #7a4bc4 18%, var(--bg-0)); }'],
    ['a coloured shadow', '.conc-badge { box-shadow: 0 0 6px rgba(155, 106, 196, 0.6); }'],
  ];
  for (const [what, rule] of planted) {
    test(`${what}: ${rule}`, () => {
      const r = runCheck({ css: `${CSS}\n${rule}\n` });
      assert.ok(!r.ok, `the check passed with ${rule} planted`);
      assert.match(r.out, /counters use tokens/);
    });
  }
});

describe('What the counter rule leaves alone', () => {
  test('black depth in a shadow is allowed', () => {
    const r = runCheck({ css: `${CSS}\n.hp-bar { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5); text-shadow: 0 1px 0 #000; }\n` });
    assert.ok(r.ok, r.out);
  });
  test('a rule marked token-exempt is allowed', () => {
    const r = runCheck({ css: `${CSS}\n.hud-avatar-x { color: #fff; /* token-exempt: on the token's own colour */ }\n` });
    assert.ok(r.ok, r.out);
  });
  test('a non-counter rule is not judged by the counter rule', () => {
    const r = runCheck({ css: `${CSS}\n.map-hazard-fog { fill: rgba(180, 180, 190, 0.45); }\n` });
    assert.ok(r.ok, r.out);
  });
});

describe('Condition colours are --cond-* tokens', () => {
  test('every CONDITION_COLORS value is var(--cond-*)', () => {
    const vals = [...condBlock().matchAll(/'([^']+)':\s*'([^']*)'/g)];
    assert.ok(vals.length >= 28, `only ${vals.length} condition colours found`);
    for (const [, name, v] of vals) {
      assert.match(v, /^var\(--cond-[\w-]+\)$/, `${name} is ${v}`);
    }
  });
  test('every --cond-* token used is defined, and so is --cond-other', () => {
    const used = [...condBlock().matchAll(/var\((--cond-[\w-]+)\)/g)].map(m => m[1]);
    for (const t of [...used, '--cond-other']) {
      assert.match(CSS, new RegExp(`${t}:`), `${t} is not defined in styles.css`);
    }
  });
  test('the --cond-*, --fx-* and --on-status tokens are mixed from the palette, not literals', () => {
    for (const m of CSS.matchAll(/^\s*(--(?:cond|fx)-[\w-]+|--on-status):\s*([^;]+);/gm)) {
      assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(m[2]), `${m[1]}: ${m[2]} is a literal`);
      assert.match(m[2], /var\(--/, `${m[1]} does not derive from a theme token`);
    }
  });
  test('a hex CONDITION_COLORS value fails the check', () => {
    const app = APP.replace("'Poisoned': 'var(--cond-poisoned)'", "'Poisoned': '#6a9e5a'");
    assert.notEqual(app, APP);
    const r = runCheck({ app });
    assert.ok(!r.ok);
    assert.match(r.out, /CONDITION_COLORS\['Poisoned'\] is #6a9e5a/);
  });
  test('a --cond-* token that styles.css does not define fails the check', () => {
    const app = APP.replace("'Poisoned': 'var(--cond-poisoned)'", "'Poisoned': 'var(--cond-toxic)'");
    const r = runCheck({ app });
    assert.ok(!r.ok);
    assert.match(r.out, /--cond-toxic, which styles.css does not define/);
  });
  test('the pills and chips take their colour through --chip, not an inline background', () => {
    const chipLines = APP.split('\n').filter(l => /CONDITION_COLORS\[/.test(l) && /style=\{\{/.test(l));
    assert.ok(chipLines.length >= 5, `found ${chipLines.length} chip uses`);
    for (const l of chipLines) {
      assert.match(l, /'--chip': CONDITION_COLORS\[[^\]]+\] \|\| CONDITION_COLOR_OTHER/, l.trim());
    }
  });
  for (const cls of ['.token-status-chip', '.party-cond-pill', '.ar-cond-chip']) {
    test(`${cls} tints its background and border from --chip`, () => {
      const rule = CSS.match(new RegExp(`\\n\\s*${cls.replace('.', '\\.')}\\s*\\{([^}]*)\\}`));
      assert.ok(rule, `${cls} rule not found`);
      assert.match(rule[1], /background:\s*color-mix\(in srgb, var\(--chip\)/);
      assert.match(rule[1], /border:[^;]*var\(--chip\)/);
      assert.match(rule[1], /color:\s*var\(--ink\)/);
    });
  }
});

describe('Inline counter colours in app.js', () => {
  test('a colour literal in a counter element\'s inline style fails the check', () => {
    const app = `${APP}\nconst __planted = () => <span className="hp-pip" style={{ background: '#c04040' }} />;\n`;
    const r = runCheck({ app });
    assert.ok(!r.ok);
    assert.match(r.out, /inline #c04040 on a counter/);
  });
  test('damage and heal floaters use --fx-damage and --fx-heal', () => {
    assert.match(APP, /kind: 'damage', color: 'var\(--fx-damage\)'/);
    assert.match(APP, /kind: 'heal', color: 'var\(--fx-heal\)'/);
  });
});
