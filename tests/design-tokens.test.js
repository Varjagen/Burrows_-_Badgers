'use strict';
// ============================================================================
// SEMANTIC TOKENS AND A LEGIBILITY FLOOR (v12.1)
// ----------------------------------------------------------------------------
// The app ships 12 themes, and the newer surfaces - combat, dock, workflow,
// mobile - hardcoded the DARK theme's gold: 38 bare `#c9a34a` and 27
// `rgba(201,163,74,...)`. A literal cannot be recoloured, so 11 of the 12
// themes only half applied, and the surfaces a player looks at most stayed
// gold whatever they chose.
//
// Typography had the same shape of problem: 81 rules set type below 10px, and
// 85 combined type under 12px with opacity under 0.75. Either alone is a
// choice; together they are unreadable on a projector or a light theme.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const defsEnd = CSS.indexOf('--fs-xs:');
const BODY = CSS.slice(CSS.indexOf('\n', defsEnd));

const rules = () => [...BODY.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(m => ({ sel: m[1].trim(), decls: m[2] }));

// ============================================================================
describe('The semantic layer exists', () => {
  for (const t of ['--accent', '--warning', '--critical', '--selected',
    '--focus-ring', '--surface-overlay']) {
    test(`${t} is defined`, () => {
      assert.match(CSS, new RegExp(`${t}:`), `${t} was asked for and is missing`);
    });
  }

  test('they are DERIVED from the theme palette, not restated literals', () => {
    // a token that hardcodes a colour is the bug wearing a new name
    const block = CSS.slice(CSS.indexOf('--accent:'), CSS.indexOf('--fs-xs:'));
    assert.match(block, /--accent: var\(--gold\)/);
    assert.match(block, /--warning: var\(--amber\)/);
    assert.match(block, /--focus-ring: var\(--gold-bright\)/);
  });

  test('a type scale is defined, with a floor', () => {
    for (const t of ['--fs-xs', '--fs-sm', '--fs-md', '--fs-lg', '--fs-xl']) {
      assert.match(CSS, new RegExp(`${t}:`), `${t} is missing`);
    }
    // v26.89: the 10px and 11px rungs are retired
    assert.equal(/--fs-(micro|2xs):/.test(CSS), false, 'a sub-12px rung is defined again');
    assert.match(CSS, /--fs-xs: 0\.75rem/, 'the readable floor should be 12px');
  });
});

// ============================================================================
describe('No rule hardcodes the dark theme palette', () => {
  test('the literal gold is gone', () => {
    const hits = [...BODY.matchAll(/#c9a34a/gi)];
    assert.equal(hits.length, 0, `${hits.length} rules still hardcode #c9a34a`);
  });

  test('so is its rgba form', () => {
    const hits = [...BODY.matchAll(/rgba\(201, ?163, ?74/gi)];
    assert.equal(hits.length, 0, `${hits.length} rules still hardcode rgba gold`);
  });

  test('and the bright and dim variants', () => {
    assert.equal([...BODY.matchAll(/#f0c98a/gi)].length, 0);
    assert.equal([...BODY.matchAll(/#d9b45a/gi)].length, 0);
  });

  test('the accent is actually used in their place', () => {
    assert.ok([...BODY.matchAll(/var\(--accent\)/g)].length > 40,
      'the literals were removed without anything taking their place');
  });

  test('every theme still gets an accent, because it is derived', () => {
    // 12 themes, none of which needs to restate --accent
    const themes = [...CSS.matchAll(/data-theme="([a-z-]+)"/g)].map(m => m[1]);
    assert.ok(new Set(themes).size >= 12, `only ${new Set(themes).size} themes found`);
    const restated = [...CSS.matchAll(/--accent:\s*#/g)];
    assert.equal(restated.length, 0, 'a theme hardcodes its own accent literal');
  });
});

// ============================================================================
describe('Nothing is tiny, and nothing is tiny AND faint', () => {
  // v12.3: sizes are RUNGS now, so a size has to be resolved through the token
  // before it can be judged. Reading only literals would have counted 19.
  const rungPx = Object.fromEntries(
    [...CSS.matchAll(/(--fs-[\w-]+):\s*([0-9.]+)rem/g)].map(m => [m[1], parseFloat(m[2]) * 16]));
  const sized = () => rules().map(r => {
    const lit = r.decls.match(/font-size:\s*([0-9.]+)(px|rem)/);
    const tok = r.decls.match(/font-size:\s*var\((--fs-[\w-]+)\)/);
    if (!lit && !tok) return null;
    const px = lit ? parseFloat(lit[1]) * (lit[2] === 'px' ? 1 : 16) : rungPx[tok[1]];
    const om = r.decls.match(/opacity:\s*([0-9.]+)/);
    return { sel: r.sel, px, op: om ? parseFloat(om[1]) : null };
  }).filter(Boolean);

  test('nothing is set below 12px (v26.89: the floor rose from 10px)', () => {
    const tiny = sized().filter(r => r.px < 12).map(r => `${r.sel} (${r.px}px)`);
    assert.deepEqual(tiny, [], `${tiny.length} rules are smaller than 12px`);
  });

  test('nothing under 12px is also faint', () => {
    const bad = sized().filter(r => r.px < 12 && r.op !== null && r.op < 0.75)
      .map(r => `${r.sel} (${r.px}px @ ${r.op})`);
    assert.deepEqual(bad, [], `${bad.length} rules are tiny AND faint`);
  });

  test('the fix raised opacity rather than deleting the rules', () => {
    // a "fix" that removed the styling would also pass the two tests above
    assert.ok(sized().length > 700, 'font sizing disappeared instead of being fixed');
  });
});

// ============================================================================
describe('The gate holds the line', () => {
  const run = (dir) => {
    try {
      return { ok: true, out: execFileSync(process.execPath,
        [path.join(dir, 'tools', 'check-design-tokens.js')], { encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) { return { ok: false, err: String(e.stderr || '') }; }
  };
  const fixture = (css) => {
    const os = require('os');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokens-'));
    fs.mkdirSync(path.join(dir, 'tools'));
    fs.copyFileSync(path.join(ROOT, 'tools', 'check-design-tokens.js'),
      path.join(dir, 'tools', 'check-design-tokens.js'));
    // v12.3: the fixture must define the rungs it uses, or the gate correctly
    // rejects them as undefined
    fs.writeFileSync(path.join(dir, 'styles.css'),
      `:root { --fs-xs: 0.75rem; --fs-4xl: 1.5rem; }\n${css}`);
    return dir;
  };
  const clean = (d) => fs.rmSync(d, { recursive: true, force: true });

  test('the real stylesheet passes', () => {
    assert.equal(run(ROOT).ok, true);
  });

  test('a new hardcoded gold fails the build', () => {
    const d = fixture('.x { color: #c9a34a; }');
    const r = run(d);
    assert.equal(r.ok, false, 'a palette literal was accepted');
    assert.match(r.err, /hardcoded/);
    clean(d);
  });

  test('a new 8px rule fails', () => {
    const d = fixture('.x { font-size: 8px; }');
    assert.equal(run(d).ok, false);
    clean(d);
  });

  test('a new tiny-and-faint rule fails', () => {
    const d = fixture('.x { font-size: 11px; opacity: 0.5; }');
    const r = run(d);
    assert.equal(r.ok, false);
    assert.match(r.err, /tiny AND faint/);
    clean(d);
  });

  test('small text at full strength is fine', () => {
    // v12.3: expressed as a rung, since a literal is now rejected on its own
    const d = fixture('.x { font-size: var(--fs-xs); opacity: 0.9; }');
    assert.equal(run(d).ok, true, 'legible small text was rejected');
    clean(d);
  });

  test('faint LARGE text is fine', () => {
    const d = fixture('.x { font-size: var(--fs-4xl); opacity: 0.4; }');
    assert.equal(run(d).ok, true);
    clean(d);
  });

  test('token definitions may contain literals', () => {
    // the definitions are where colour VALUES belong
    const d = fixture('.x { color: var(--accent); }');
    assert.equal(run(d).ok, true);
    clean(d);
  });

  test('it is wired into the gate, not an optional script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-design-tokens/);
  });
});

// ============================================================================
// THE TYPE SCALE, MIGRATED (v12.3)
// ----------------------------------------------------------------------------
// 723 font-size declarations carried 44 distinct values. v12.1 defined a scale
// and deliberately did NOT sweep, because snapping hundreds of sizes blind
// would reflow dense surfaces invisibly.
//
// The rungs were then chosen FROM the measured distribution rather than from a
// typographic ideal: 534 of 704 declarations land on a rung with no change at
// all, and the largest movement anywhere is 1px on 8 declarations. That is what
// made the sweep safe to do.
// ============================================================================
describe('Every size comes from the scale', () => {
  const rungPx = () => Object.fromEntries(
    [...CSS.matchAll(/(--fs-[\w-]+):\s*([0-9.]+)rem/g)].map(m => [m[1], parseFloat(m[2]) * 16]));

  test('the rungs are defined, and are whole pixels', () => {
    const r = rungPx();
    // v26.89: nine. The 10px and 11px rungs were retired when the floor rose to 12px.
    assert.ok(Object.keys(r).length >= 9, `only ${Object.keys(r).length} rungs`);
    for (const [name, px] of Object.entries(r)) {
      assert.equal(px, Math.round(px), `${name} is ${px}px, not a whole pixel`);
    }
  });

  test('they run from the 12px floor upward, in order', () => {
    const px = Object.values(rungPx()).sort((a, b) => a - b);
    assert.equal(px[0], 12, 'the smallest rung is not the 12px floor');
    for (let i = 1; i < px.length; i++) {
      assert.ok(px[i] > px[i - 1], 'two rungs share a size');
    }
  });

  test('no rule sets a literal size at or below 24px', () => {
    const lits = [...BODY.matchAll(/font-size:\s*([0-9.]+)(px|rem)/g)]
      .map(m => parseFloat(m[1]) * (m[2] === 'px' ? 1 : 16))
      .filter(px => px <= 24);
    assert.deepEqual(lits, [], `${lits.length} literal sizes remain`);
  });

  test('display type above 24px is deliberately left alone', () => {
    // a hero number is bespoke; a scale that covered it would stop being small
    const big = [...BODY.matchAll(/font-size:\s*([0-9.]+)(px|rem)/g)]
      .map(m => parseFloat(m[1]) * (m[2] === 'px' ? 1 : 16));
    assert.ok(big.length > 0 && big.every(px => px > 24));
  });

  test('every referenced rung exists', () => {
    const defined = new Set(Object.keys(rungPx()));
    const used = [...BODY.matchAll(/font-size:\s*var\((--fs-[\w-]+)\)/g)].map(m => m[1]);
    const missing = [...new Set(used)].filter(t => !defined.has(t));
    assert.deepEqual(missing, [], `undefined rungs referenced: ${missing.join(', ')}`);
  });

  test('the migration used the whole scale, not two rungs', () => {
    const used = new Set([...BODY.matchAll(/font-size:\s*var\((--fs-[\w-]+)\)/g)].map(m => m[1]));
    assert.ok(used.size >= 9, `only ${used.size} rungs are actually used`);
  });

  test('and it converted hundreds of declarations, not a handful', () => {
    const n = [...BODY.matchAll(/font-size:\s*var\(--fs-/g)].length;
    assert.ok(n > 600, `only ${n} declarations use a rung`);
  });

  test('the legibility floor still holds after the sweep', () => {
    // resolving a rung back to px is how the gate judges it
    const r = rungPx();
    const bad = [];
    for (const m of BODY.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const tok = m[2].match(/font-size:\s*var\((--fs-[\w-]+)\)/);
      if (!tok) continue;
      const px = r[tok[1]];
      const op = m[2].match(/opacity:\s*([0-9.]+)/);
      if (px < 10) bad.push(`${m[1].trim().slice(0, 30)} tiny`);
      if (px < 12 && op && parseFloat(op[1]) < 0.75) bad.push(`${m[1].trim().slice(0, 30)} faint`);
    }
    assert.deepEqual(bad, [], `${bad.length} rules broke the floor`);
  });
});

describe('The gate now enforces the scale too', () => {
  const os = require('os');
  const run = (dir) => {
    try {
      return { ok: true, out: execFileSync(process.execPath,
        [path.join(dir, 'tools', 'check-design-tokens.js')], { encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) { return { ok: false, err: String(e.stderr || '') }; }
  };
  const fixture = (css) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scale-'));
    fs.mkdirSync(path.join(dir, 'tools'));
    fs.copyFileSync(path.join(ROOT, 'tools', 'check-design-tokens.js'),
      path.join(dir, 'tools', 'check-design-tokens.js'));
    fs.writeFileSync(path.join(dir, 'styles.css'),
      `:root { --fs-xs: 0.75rem; --fs-4xl: 1.5rem; }\n${css}`);
    return dir;
  };
  const clean = (d) => fs.rmSync(d, { recursive: true, force: true });

  test('a new literal size is rejected, and names the fix', () => {
    const d = fixture('.x { font-size: 11px; }');
    const r = run(d);
    assert.equal(r.ok, false, 'a literal size was accepted');
    assert.match(r.err, /--fs-\* rung/);
    clean(d);
  });

  test('a rung is accepted', () => {
    const d = fixture('.x { font-size: var(--fs-xs); }');
    assert.equal(run(d).ok, true);
    clean(d);
  });

  test('an undefined rung is rejected', () => {
    const d = fixture('.x { font-size: var(--fs-nope); }');
    const r = run(d);
    assert.equal(r.ok, false, 'a typo in a token name would render at the default size');
    assert.match(r.err, /not a defined rung/);
    clean(d);
  });

  test('display type above 24px is still allowed as a literal', () => {
    const d = fixture('.hero { font-size: 64px; }');
    assert.equal(run(d).ok, true);
    clean(d);
  });

  test('a rung that is tiny AND faint is still caught', () => {
    // the check resolves the token back to pixels rather than skipping it
    const d = fixture(':root { --fs-tiny: 0.625rem; }\n.x { font-size: var(--fs-tiny); opacity: 0.4; }');
    const r = run(d);
    assert.equal(r.ok, false, 'wrapping a size in a token hid it from the floor');
    assert.match(r.err, /tiny AND faint/);
    clean(d);
  });
});
