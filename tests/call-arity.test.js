'use strict';
// ============================================================================
// THE EXTRA-ARGUMENTS CHECK CAN FAIL (v25.8)
// ----------------------------------------------------------------------------
// `tools/check-call-arity.js` reports a call that passes more arguments than
// its function declares. A checker that cannot fail is decoration (§ 11bz), so
// each rule is driven from a fixture file: one that must fail, and the
// lookalikes that must not. (CONTRACT 11is)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'check-call-arity.js');

const run = (source) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arity-'));
  const file = path.join(dir, 'app.js');
  fs.writeFileSync(file, source);
  try {
    const out = execFileSync(process.execPath, [TOOL, file], { encoding: 'utf8', stdio: 'pipe' });
    return { ok: true, out };
  } catch (e) {
    return { ok: false, out: String(e.stdout || '') + String(e.stderr || '') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('It fails on a surplus argument', () => {
  test('the v25.8 shape: state passed where the origin goes', () => {
    const r = run(`function coverBetween(origin, target, opts = {}) { return null; }
function go(state, a, b, t) { return coverBetween(state, a, b, t); }
`);
    assert.equal(r.ok, false, 'four arguments to a three-parameter function passed');
    assert.match(r.out, /coverBetween takes 3, given 4/);
    assert.match(r.out, /app\.js:2/, 'it does not say where');
  });

  test('a one-parameter function handed two', () => {
    const r = run(`function entitySaveAdvMode(entity) { return 'normal'; }
const m = entitySaveAdvMode(e, 'dex');
`);
    assert.equal(r.ok, false);
    assert.match(r.out, /entitySaveAdvMode takes 1, given 2/);
  });

  test('every offending call is named, not only the first', () => {
    const r = run(`function f(a) { return a; }
f(1, 2);
f(3, 4, 5);
`);
    assert.equal(r.ok, false);
    assert.match(r.out, /2 call\(s\)/);
  });
});

describe('It stays quiet on what is legal', () => {
  test('the right number of arguments', () => {
    assert.equal(run(`function f(a, b, c) {}\nf(1, 2, 3);\n`).ok, true);
  });

  test('FEWER arguments - that is how optional parameters work', () => {
    // deliberate: the v25.7 bug passed too few and this does not catch it.
    // Flagging omitted trailing arguments would bury every real report.
    assert.equal(run(`function f(a, b = 2, c = {}) {}\nf(1);\n`).ok, true);
  });

  test('a rest parameter takes any number', () => {
    assert.equal(run(`function f(a, ...rest) {}\nf(1, 2, 3, 4, 5);\n`).ok, true);
  });

  test('commas inside objects, arrays, calls and strings do not count', () => {
    const r = run(`function f(a, b, c) {}
f({ x: 1, y: 2 }, [3, 4, 5], g(6, 7));
f('a, b, c', \`d, \${e}, f\`, "g, h");
function g(p, q) {}
`);
    assert.equal(r.ok, true, r.out);
  });

  test('default values with commas in them are one parameter each', () => {
    const r = run(`function f(a = [1, 2], { b, c } = {}, d = g(1, 2)) {}
function g(x, y) {}
f(1, 2, 3);
`);
    assert.equal(r.ok, true, r.out);
  });

  test('a call that appears only inside a // comment is ignored', () => {
    // the one false positive the first draft reported, from a list entry
    // annotated with the name of the function that reads it
    const r = run(`function passivePerceptionOf(entity, opts) {}
const FIELDS = [
  'passivePerception',  // passivePerceptionOf  (a MONSTER's printed value, a, b, c)
];
`);
    assert.equal(r.ok, true, r.out);
  });

  test('but a real call on a line that ALSO has a comment is still checked', () => {
    const r = run(`function f(a) {}
f(1, 2); // two arguments to a one-parameter function
`);
    assert.equal(r.ok, false);
  });

  test('a method of the same name is not the function', () => {
    // \`obj.f(1, 2)\` calls something else entirely
    assert.equal(run(`function f(a) {}\nobj.f(1, 2);\n`).ok, true);
  });
});

describe('The real project', () => {
  test('passes', () => {
    const out = execFileSync(process.execPath, [TOOL], { cwd: ROOT, encoding: 'utf8' });
    assert.match(out, /^OK: no call passes more arguments/);
  });

  test('and the check is wired into the gate, not left as an optional script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-call-arity/, 'a check nobody runs is not a check');
  });
});
