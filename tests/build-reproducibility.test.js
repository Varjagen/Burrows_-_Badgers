'use strict';
// ============================================================================
// BUILD REPRODUCIBILITY (v9.39)
// ----------------------------------------------------------------------------
// `package.json` declared `node >=18` while the lockfile pinned Babel 8, whose
// tree requires ^22.18.0 || >=24.11.0. These tests pin the declaration to the
// lockfile's actual requirement, so the two cannot drift apart again.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

// Does an engine range admit this major.minor?
function admits(range, maj, min) {
  return String(range).split('||').some(part => {
    const p = part.trim();
    let m = p.match(/^\^(\d+)\.(\d+)/);
    if (m) return maj === Number(m[1]) && min >= Number(m[2]);
    m = p.match(/^>=\s*(\d+)\.?(\d+)?/);
    if (m) {
      const M = Number(m[1]), N = Number(m[2] || 0);
      return maj > M || (maj === M && min >= N);
    }
    return false;
  });
}

// ============================================================================
describe('The declared engine matches the lockfile', () => {
  test('package.json declares a specific range, not an open floor', () => {
    const e = pkg.engines && pkg.engines.node;
    assert.ok(e, 'no engines.node');
    assert.equal(/^>=\s*\d+$/.test(e), false,
      `"${e}" is an open floor; the lockfile requires a narrower range`);
  });
  test('every locked package admits the declared MINIMUM', () => {
    // if a dependency excludes the version we tell people to use, we are
    // shipping an install that cannot work
    const declared = pkg.engines.node;
    const minimum = declared.match(/\^(\d+)\.(\d+)/);
    assert.ok(minimum, `cannot read a minimum from "${declared}"`);
    const [, maj, min] = minimum.map(Number);
    const violations = [];
    for (const [name, meta] of Object.entries(lock.packages || {})) {
      const range = meta.engines && meta.engines.node;
      if (!range) continue;
      if (!admits(range, maj, min)) violations.push(`${name}: ${range}`);
    }
    isEmpty(violations, `packages that exclude our declared minimum:\n  ${violations.join('\n  ')}`);
  });
  test('and the OLD declaration would have failed this check', () => {
    // the regression that shipped: >=18 with a Babel 8 lockfile
    const violations = [];
    for (const [name, meta] of Object.entries(lock.packages || {})) {
      const range = meta.engines && meta.engines.node;
      if (!range) continue;
      if (!admits(range, 18, 0)) violations.push(name);
    }
    assert.ok(violations.length > 0,
      'if nothing excludes Node 18, the original bug could not have existed');
  });
  test('the current runtime satisfies the declaration', () => {
    const [maj, min] = process.versions.node.split('.').map(Number);
    assert.ok(admits(pkg.engines.node, maj, min),
      `running Node ${process.versions.node}, which the declaration excludes`);
  });
});

// ============================================================================
describe('Dependencies come from the public registry', () => {
  test('nothing resolves outside registry.npmjs.org', () => {
    const foreign = [];
    for (const [name, meta] of Object.entries(lock.packages || {})) {
      if (!meta.resolved) continue;
      if (!/^https:\/\/registry\.npmjs\.org\//.test(meta.resolved)) {
        foreign.push(`${name} -> ${meta.resolved}`);
      }
    }
    isEmpty(foreign, `not installable from an ordinary registry:\n  ${foreign.join('\n  ')}`);
  });
  test('no dependency is a git or file reference', () => {
    const odd = Object.entries(lock.packages || {})
      .filter(([, m]) => m.resolved && /^(git|file|link):/.test(m.resolved))
      .map(([n]) => n);
    isEmpty(odd);
  });
  test('the lockfile is version 2 or later, so `npm ci` is deterministic', () => {
    assert.ok((lock.lockfileVersion || 0) >= 2, `lockfileVersion ${lock.lockfileVersion}`);
  });
});

// ============================================================================
describe('The test script is honest about what it does', () => {
  test('pretest rebuilds before testing', () => {
    assert.match(pkg.scripts.pretest, /build\.sh/,
      'tests could run against a stale bundle');
  });
  test('and checks the bundle is fresh afterwards', () => {
    assert.match(pkg.scripts.pretest, /verify-build/,
      'the compiled-bundle freshness check must be retained');
  });
  test('and checks the runtime FIRST, so failures name their cause', () => {
    const steps = pkg.scripts.pretest.split('&&').map(s => s.trim());
    assert.match(steps[0], /check-engines/,
      `the engine check runs at step ${steps.findIndex(s => /check-engines/.test(s)) + 1}, not first`);
  });
  test('a report generator exists, so totals are not hand-typed', () => {
    assert.ok(pkg.scripts.report, 'no report script');
    assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'generate-report.js')));
  });
});

// ============================================================================
describe('The integration report carries no hand-typed totals', () => {
  const md = fs.readFileSync(path.join(ROOT, 'INTEGRATION-GATE-REPORT.md'), 'utf8');

  test('the generated block is present', () => {
    assert.match(md, /BEGIN GENERATED TOTALS/);
    assert.match(md, /END GENERATED TOTALS/);
  });
  test('no total outside that block claims a test count', () => {
    const generated = md.slice(md.indexOf('BEGIN GENERATED TOTALS'), md.indexOf('END GENERATED TOTALS'));
    const rest = md.replace(generated, '');
    const claims = rest.match(/\b\d{3,5}\s+tests\b/g) || [];
    isEmpty(claims, `hand-typed totals remain: ${claims.join(', ')}`);
  });
  test('the generated total agrees with the test-file count on disk', () => {
    const files = fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.test.js')).length;
    const m = md.match(/\| Test files \| (\d+) \|/);
    assert.ok(m, 'no generated file count');
    assert.equal(Number(m[1]), files,
      'the report was generated before the current test files existed - run `npm run report`');
  });
});
