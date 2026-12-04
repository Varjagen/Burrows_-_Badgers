#!/usr/bin/env node
'use strict';
// check-test-collection.js - a green suite that is lying.
//
// WHY THIS EXISTS. A `describe` callback that throws during COLLECTION loses
// every test inside it. node --test marks the SUITE `not ok` in the TAP stream,
// the tests inside it never register, and `# fail` DOES NOT MOVE. v25.3
// appended six tests that used a helper the file did not import, and the full
// suite reported 6,389 passing with ZERO failures while those six did not
// exist.
//
// That is worse than a failing test. A failing test is a message; a test that
// silently never ran is a green suite that is lying, and nothing else here could
// see it - the ratchets count reducer cases, the orphan audit counts
// dispatchers, and every one of them was satisfied.
//
// The check: run the suite once and read the TAP stream rather than the
// counters. Any `not ok` that the counters did not account for is a collection
// failure. Counting `test(` declarations per file was the first design and is
// kept as the LOCATOR (--locate), because it names the file; it spawns one
// process per file and takes about two minutes, which is why it is not the
// default.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TEST_DIR = path.join(ROOT, 'tests');

function runSuite(args) {
  try {
    // The reporter is FORCED and the runner's own env cleared. `NODE_TEST_CONTEXT`
    // is the one that matters: `node --test` sets it, and a nested runner that
    // sees it reports over an internal channel instead of stdout, so the capture
    // comes back EMPTY - which this tool would read as "nothing wrong". Exactly
    // the failure it exists to catch, one level up.
    const env = { ...process.env, NODE_OPTIONS: '' };
    delete env.NODE_TEST_CONTEXT;
    return execFileSync(process.execPath, ['--test', '--test-reporter=tap', ...args],
      { cwd: ROOT, encoding: 'utf8', stdio: 'pipe', timeout: 1800000, env });
  } catch (e) {
    return String(e.stdout || '') + String(e.stderr || '');
  }
}

// `test('...'` / `it('...'` starting a statement, outside line comments.
// Deliberately line-based: a multi-line regex matched calls inside the
// template-literal fixtures that some tests build, which are not declarations.
function declaredTests(src) {
  let n = 0;
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('//') || line.startsWith('*')) continue;
    if (/^(?:await\s+)?(?:test|it)\s*\(\s*(['"`])/.test(line)) n += 1;
  }
  return n;
}

const files = fs.readdirSync(TEST_DIR).filter(f => f.endsWith('.test.js')).sort();

if (process.argv.includes('--locate')) {
  const bad = [];
  for (const f of files) {
    const declared = declaredTests(fs.readFileSync(path.join(TEST_DIR, f), 'utf8'));
    const out = runSuite([path.join('tests', f)]);
    const m = out.match(/^# tests (\d+)$/m);
    const ran = m ? Number(m[1]) : null;
    // `ran` may exceed `declared` when tests are generated in a loop, which is
    // why the totals across the whole suite cannot be compared directly
    if (ran == null || ran < declared) bad.push({ f, declared, ran: ran == null ? '?' : ran });
  }
  if (!bad.length) { console.log(`OK: every declared test runs, across ${files.length} files`); process.exit(0); }
  console.error('TEST COLLECTION FAILED:');
  for (const b of bad) console.error(`      - ${b.f}: declared ${b.declared}, ran ${b.ran}`);
  process.exit(1);
}

const out = runSuite([path.join('tests', '*.test.js')].length ? files.map(f => path.join('tests', f)) : []);
const failCount = Number((out.match(/^# fail (\d+)$/m) || [])[1] || 0);
// top-level TAP failures; a lost suite appears here and not in `# fail`
const notOk = out.split('\n').filter(l => /^not ok \d+ - /.test(l));
if (notOk.length > failCount) {
  console.error('TEST COLLECTION FAILED: the TAP stream reports more failures than');
  console.error(`the counters do (${notOk.length} "not ok" against "# fail ${failCount}").`);
  console.error('A describe() callback that threw during collection loses every test');
  console.error('inside it and still reports the file as passing. Run with --locate');
  console.error('to find the file.');
  for (const l of notOk.slice(0, 12)) console.error(`      ${l}`);
  process.exit(1);
}
console.log(`OK: TAP failures (${notOk.length}) match the counters (# fail ${failCount}); `
  + 'no suite was lost during collection');
