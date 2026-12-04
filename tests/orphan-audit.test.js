'use strict';
// ============================================================================
// THE ORPHAN AUDIT (v10.0)
// ----------------------------------------------------------------------------
// Five bugs this session were one shape: a producer with no consumer.
// `build_change` created and never applied (§ 11ca). `end_turn` appearing
// exactly once in the codebase (§ 11ce). `pendingOpportunityFor` written,
// correct, never called, while the movement preview advertised the rule
// (§ 11cf). A dock panel with no stylesheet (§ 11cd). Three copies of one
// status comparison, all wrong the same way (§ 11cg).
//
// Every one was found by a player. None was findable by a test, because a test
// asserts that code which RUNS behaves; this defect is code that never runs.
//
// These tests are about the AUDITOR, not the app - including that it still
// fails when given something broken, since a checker that cannot fail is
// decoration (§ 11bz).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadRender } = require('./load-app-render.js');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
// v24.4: reaches every binding in the bundle, so the absence of one is a fact
// about the built app rather than a match against its source text.
const H = loadRender();

const ROOT = path.join(__dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'check-orphans.js');
const run = (cwd = ROOT) => {
  try {
    return { ok: true, out: execFileSync(process.execPath, [path.join(cwd, 'tools', 'check-orphans.js')],
      { encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    return { ok: false, out: String(e.stdout || ''), err: String(e.stderr || '') };
  }
};

// A minimal fake project, so the failure cases are exercised without breaking
// the real one.
// v24.1: `testJs` and `toolJs` were added because the new always-a-bug category
// is about what the CHECK files dispatch, which no fixture could express while
// tests/x.test.js was hardcoded empty.
function fixture(appJs, { css = '', pkg = null, testJs = '', toolJs = null, matrix = null,
  declare = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orphan-'));
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.mkdirSync(path.join(dir, 'tests'));
  // v25.5: the fixture used to copy the tool verbatim, so every fixture
  // inherited the REAL `MATRIX_UNREACHABLE_OK` declarations - about actions a
  // two-case fixture app has never heard of. That was harmless only while the
  // staleness check ignored a declaration whose case was missing, which is the
  // hole that let SPELL_SLEEP's declaration outlive its case. The sibling
  // BUCKET fixture in reducer-reachability.test.js already rewrites its own
  // table for exactly this reason; this one now does the same, and a fixture
  // declares what it means to test rather than borrowing the project's.
  const tool = fs.readFileSync(TOOL, 'utf8');
  const patched = tool.replace(/const MATRIX_UNREACHABLE_OK = \{[\s\S]*?\n\};/,
    `const MATRIX_UNREACHABLE_OK = {${declare}\n};`);
  assert.notEqual(patched, tool, 'the declaration table was not found, so no fixture controls it');
  fs.writeFileSync(path.join(dir, 'tools', 'check-orphans.js'), patched);
  fs.writeFileSync(path.join(dir, 'app.js'), appJs);
  fs.writeFileSync(path.join(dir, 'game-data.js'), '');
  fs.writeFileSync(path.join(dir, 'styles.css'), css);
  fs.writeFileSync(path.join(dir, 'tests', 'x.test.js'), testJs);
  if (toolJs !== null) fs.writeFileSync(path.join(dir, 'tools', 'extra.js'), toolJs);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg || { scripts: {} }));
  // v25.0: RULES-MATRIX is optional - the checker skips it when absent - so a
  // fixture only writes one when the matrix check is what is under test.
  if (matrix !== null) fs.writeFileSync(path.join(dir, 'RULES-MATRIX.md'), matrix);
  return dir;
}

// ============================================================================
describe('The real project passes the always-a-bug categories', () => {
  test('it runs and reports', () => {
    const r = run();
    assert.match(r.out, /OK: nothing in a always-a-bug category/,
      `the audit found a fatal orphan:\n${r.out}${r.err || ''}`);
  });

  test('it is wired into the gate, not left as an optional script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-orphans/, 'a check nobody runs is not a check');
  });
});

// ============================================================================
describe('It catches an action dispatched into the void', () => {
  // the § 11ca / § 11ce shape, mechanised
  test('a dispatch with no reducer case fails the build', () => {
    const dir = fixture(`
      function go(dispatch) { dispatch({ type: 'MY_MISSING_ACTION', id: 1 }); }
      function reducer(state, action) { switch (action.type) { case 'REAL_ONE': return state; } }
    `);
    const r = run(dir);
    assert.equal(r.ok, false, 'an action with nowhere to go was accepted');
    assert.match(r.out, /MY_MISSING_ACTION/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a matched pair passes', () => {
    const dir = fixture(`
      function go(dispatch) { dispatch({ type: 'REAL_ONE' }); }
      function reducer(state, action) { switch (action.type) { case 'REAL_ONE': return state; } }
    `);
    assert.equal(run(dir).ok, true);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('an ENTITY type is not mistaken for an action', () => {
    // `type: 'PC'` reported two phantom failures on the first run
    const dir = fixture(`const e = { type: 'PC' }; const f = { type: 'NPC' };`);
    const r = run(dir);
    assert.equal(r.ok, true, `entity types were read as actions:\n${r.out}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

// ============================================================================
describe('It catches the other orphan shapes', () => {
  test('a function nobody calls', () => {
    const dir = fixture(`function lonely() { return 1; }\nfunction used() { return 2; }\nused();`);
    const r = run(dir);
    assert.match(r.out, /lonely/);
    assert.equal(/- used/.test(r.out), false, 'a called function was reported as an orphan');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a className with no CSS rule', () => {
    const dir = fixture(`const a = <div className="ghost-panel" />;`, { css: '.real {}' });
    assert.match(run(dir).out, /ghost-panel/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('but NOT an interpolated class stub', () => {
    // `exh-level-${n}` leaves `exh-level-`, which nobody wrote a rule for and
    // which is not a bug; reporting them buried the real findings
    const dir = fixture('const a = <div className={`exh-level-${n} real`} />;', { css: '.real {}' });
    const out = run(dir).out;
    assert.equal(/exh-level-/.test(out), false, 'an interpolation stub was reported');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

// ============================================================================
describe('It reads code, not comments', () => {
  test('a name mentioned only in a comment does not count as a call', () => {
    const dir = fixture(`function lonely() { return 1; }\n// lonely() is called elsewhere, honest\n`);
    assert.match(run(dir).out, /lonely/, 'a comment was accepted as usage');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a block comment does not swallow the code after it', () => {
    // the first version stripped comments with a regex; a `/*` inside a string
    // opened a comment that ran to the next `*/` far below and deleted 32% of
    // app.js, hiding 151 reducer cases and reporting them all as missing
    const dir = fixture(`
      const pattern = "look for /* this */ inside a string";
      function go(dispatch) { dispatch({ type: 'REAL_ONE' }); }
      function reducer(state, action) { switch (action.type) { case 'REAL_ONE': return state; } }
    `);
    const r = run(dir);
    assert.equal(r.ok, true, `code after a string containing a comment marker was lost:\n${r.out}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

// ============================================================================
describe('The findings it made on the real project are fixed', () => {
  const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  test('.icon-btn is styled - it had ten uses and no rule', () => {
    assert.match(CSS, /\.icon-btn \{[^}]*border:/);
  });

  test('.spinner is styled, and spins', () => {
    assert.match(CSS, /\.spinner \{[^}]*animation: spin/);
  });

  // v24.4: two tests here read app.js as TEXT to check the attack payment sat
  // inside `case 'ECONOMY_ATTACK'`. That was always the wrong evidence, and the
  // case is now deleted (CONTRACT 11ie): v10.9 had already copied the payment
  // into WEAPON_ATTACK, the dispatched path, so the text these matched was the
  // copy that never ran. The real coverage is behavioural and lives in
  // `weapon-effects.test.js` - "a recharge attack is marked spent" and "its
  // components are consumed from the inventory" drive an actual attack and then
  // read the charge and the inventory.
  //
  // The finding itself - `payResourceCost` written and called by nothing - was
  // never really fixed either: v10.0 inlined the logic instead of calling the
  // helper, so the orphan survived. It is deleted in this pass, which is the
  // only resolution that leaves one copy.
  test('the helper that had no consumer is gone, not just bypassed', () => {
    assert.equal(typeof H.get('payResourceCost'), 'undefined',
      'payResourceCost is back; either call it or delete it, but not both');
  });
});

// ============================================================================
// A CHECK THAT DRIVES A DELETED ACTION (v24.1)
// ----------------------------------------------------------------------------
// This category was fatal from the day it was written, and it still missed the
// worst instance of it in the repo, because it only scanned app.js and
// game-data.js. Integration-gate condition 10 drove GRAPPLE_ATTEMPT and
// SHOVE_ATTEMPT for six versions after § 11ft deleted them; a deleted action is
// a no-op, so the condition tested nothing and `npm test` failed from a clean
// checkout the whole time.
//
// The checker now scans tests/ and tools/ as well. These tests are about THAT,
// including that it still fails when given something broken - the file's own
// standing rule: a checker that cannot fail is decoration (§ 11bz).
// ============================================================================
describe('It catches a check that drives a deleted action', () => {
  const app = `function reducer(state, action) { switch (action.type) { case 'REAL_ACTION': return state; } }
    function go(dispatch) { dispatch({ type: 'REAL_ACTION' }); }`;

  test('a clean fixture passes, so the failures below mean something', () => {
    const dir = fixture(app, { testJs: `r({ type: 'REAL_ACTION' });` });
    const r = run(dir);
    assert.equal(r.ok, true, `a matched pair in tests/ was rejected:\n${r.out}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a TEST dispatching an action with no case fails the build', () => {
    const dir = fixture(app, { testJs: `r({ type: 'DELETED_ACTION', id: 1 });` });
    const r = run(dir);
    assert.equal(r.ok, false, 'a test driving a deleted action was accepted');
    assert.match(r.out, /DELETED_ACTION/);
    assert.match(r.out, /tests\/x\.test\.js/, 'the report does not say which file to fix');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a TOOL dispatching one fails too - this is the case that got missed', () => {
    const dir = fixture(app, { toolJs: `A.reducer(s, { type: 'GRAPPLE_ATTEMPT', attackerId: 'c' });` });
    const r = run(dir);
    assert.equal(r.ok, false, 'the exact v18.1 regression would still pass');
    assert.match(r.out, /GRAPPLE_ATTEMPT/);
    assert.match(r.out, /tools\/extra\.js/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a name in a comment is not a dispatch', () => {
    const dir = fixture(app, { testJs: `// we used to send { type: 'DELETED_ACTION' } here\nr({ type: 'REAL_ACTION' });` });
    assert.equal(run(dir).ok, true, 'a comment was read as a dispatch, the § 11hv failure again');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('an entity type is not an action', () => {
    // `type: 'NPC'` and `type: 'PC'` appear all over the fixtures; a single-word
    // name has no underscore and is skipped, as in the app-side scan above.
    const dir = fixture(app, { testJs: `mk({ type: 'NPC' }); mk({ type: 'PC' }); r({ type: 'REAL_ACTION' });` });
    assert.equal(run(dir).ok, true, 'entity types reported as phantom actions');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a declared-unreal name is allowed in the file it was declared for', () => {
    const dir = fixture(app, { testJs: `r({ type: 'REAL_ACTION' });` });
    // NOT_A_UI_ACTION is declared against tests/player-ui-state.test.js
    fs.writeFileSync(path.join(dir, 'tests', 'player-ui-state.test.js'),
      `r({ type: 'NOT_A_UI_ACTION' });`);
    assert.equal(run(dir).ok, true, 'the deliberate fakes cannot be declared at all');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('but the SAME name in another file is still fatal - the declaration is scoped', () => {
    // an unscoped allowlist excuses a name everywhere, which is how an allowlist
    // becomes the rot it was added to catch
    const dir = fixture(app, { testJs: `r({ type: 'NOT_A_UI_ACTION' }); r({ type: 'REAL_ACTION' });` });
    const r = run(dir);
    assert.equal(r.ok, false, 'a declaration excused a dispatch from a file it does not cover');
    assert.match(r.out, /NOT_A_UI_ACTION/);
    assert.match(r.out, /tests\/x\.test\.js/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('and a declaration whose file stops using it fails, so the list cannot rot', () => {
    const dir = fixture(app, { testJs: `r({ type: 'REAL_ACTION' });` });
    fs.writeFileSync(path.join(dir, 'tests', 'player-ui-state.test.js'), '// nothing here now\n');
    const r = run(dir);
    assert.equal(r.ok, false, 'an unused unreal declaration was accepted');
    assert.match(r.out, /no longer dispatches it/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the real repo declares every unreal name it uses, and uses every one it declares', () => {
    const r = run();
    assert.equal(r.ok, true, `${r.out}${r.err || ''}`);
    assert.doesNotMatch(r.out, /driving a DELETED action/);
    assert.doesNotMatch(r.out, /no longer dispatches it/);
    assert.doesNotMatch(r.out, /drop the exemption/);
  });
});

// ============================================================================
// A ROW THAT PROMISES WHAT NOTHING DELIVERS (v25.0)
// ----------------------------------------------------------------------------
// The matrix check that existed asked whether a cited SYMBOL EXISTS, and only
// read the Source cell. Existence is not reachability, and claims live in every
// cell - so three rows in two passes promised behaviour nothing could reach:
// row 7's concentration check, row 6's stabilising, row 21's "legendary actions
// are offered". The third was found by reading; the first two by accident.
//
// Every cell is scanned now, and a cited reducer action with no dispatcher is
// fatal. It caught a row I had written myself in the same breath as criticising
// the pattern: row 18 told the GM to end Sleep with `WAKE_CREATURE`, which
// nothing offered. (CONTRACT 11ik)
// ============================================================================
describe('It catches a RULES-MATRIX row claiming unreachable behaviour', () => {
  const app = `function reducer(state, action) {
      switch (action.type) { case 'REAL_ACTION': return state; case 'NO_DOOR': return state; } }
    function go(dispatch) { dispatch({ type: 'REAL_ACTION' }); }`;
  const row = (cells) => `# Rules\n\n## 1. Thing\n\n| | |\n| --- | --- |\n${cells}\n`;

  test('a row citing only reachable actions passes', () => {
    const dir = fixture(app, { matrix: row('| **Implemented** | `REAL_ACTION` does it. |') });
    const r = run(dir);
    assert.equal(r.ok, true, `a legitimate row was rejected:\n${r.out}${r.err || ''}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a row citing an action with no dispatcher fails the build', () => {
    const dir = fixture(app, { matrix: row('| **Implemented** | `NO_DOOR` does it. |') });
    const r = run(dir);
    assert.equal(r.ok, false, 'a row promised behaviour no user can reach');
    assert.match(r.out, /NO_DOOR/);
    assert.match(r.out, /claims behaviour nothing dispatches/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('and it reads EVERY cell, not just Source - where the real ones hid', () => {
    for (const cell of ['**Manual**', '**GM override**', '**Limitation**']) {
      const dir = fixture(app, { matrix: row(`| ${cell} | the GM uses \`NO_DOOR\`. |`) });
      const r = run(dir);
      assert.equal(r.ok, false, `a claim in the ${cell} cell was not checked`);
      assert.match(r.out, /NO_DOOR/);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('it reports the line, so the row can be found', () => {
    const dir = fixture(app, { matrix: row('| **Implemented** | `NO_DOOR` does it. |') });
    assert.match(run(dir).out, /cited on line \d+/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // v25.5: the declaration table, which excuses a row that cites an unreachable
  // case in order to EXPLAIN that it is unreachable. Three ways a declaration
  // stops being true, all three fatal. (CONTRACT 11ip)
  test('a declaration excuses a row that cites an unreachable case', () => {
    const dir = fixture(app, { matrix: row('| **Limitation** | `NO_DOOR` is unreachable. |'),
      declare: "\n  NO_DOOR: 'the row explains that it is unreachable'," });
    const r = run(dir);
    assert.equal(r.ok, true, `a declared citation was rejected:\n${r.out}${r.err || ''}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('but a declaration for a case that was DELETED fails the build', () => {
    // the shape that let SPELL_SLEEP's declaration outlive its case in v25.5
    const dir = fixture(app, { matrix: row('| **Limitation** | nothing cited here. |'),
      declare: "\n  LONG_GONE: 'a case that no longer exists'," });
    const r = run(dir);
    assert.equal(r.ok, false, 'bookkeeping for a deleted case was accepted');
    assert.match(r.out, /LONG_GONE/);
    assert.match(r.out, /the reducer case is gone/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('and one the matrix has stopped citing fails too', () => {
    const dir = fixture(app, { matrix: row('| **Limitation** | nothing cited here. |'),
      declare: "\n  NO_DOOR: 'the row that said this was rewritten'," });
    const r = run(dir);
    assert.equal(r.ok, false, 'a declaration with nothing left to excuse was accepted');
    assert.match(r.out, /no longer cites it/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('and one whose action became REACHABLE fails too', () => {
    const dir = fixture(app, { matrix: row('| **Implemented** | `REAL_ACTION` does it. |'),
      declare: "\n  REAL_ACTION: 'declared dead while something dispatches it'," });
    const r = run(dir);
    assert.equal(r.ok, false, 'a reachable action stayed declared as dead');
    assert.match(r.out, /it is now REACHABLE/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('prose in backticks is not mistaken for an action', () => {
    const dir = fixture(app, { matrix: row('| **Implemented** | `REAL_ACTION`, plus `AC` and `DC 15`. |') });
    assert.equal(run(dir).ok, true, 'a non-action in backticks was read as one');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('no matrix at all is not a failure', () => {
    const dir = fixture(app);
    assert.equal(run(dir).ok, true);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the real project makes no unreachable claim', () => {
    const r = run();
    assert.equal(r.ok, true, `${r.out}${r.err || ''}`);
    assert.doesNotMatch(r.out, /claims behaviour nothing dispatches/);
    assert.doesNotMatch(r.out, /no longer true/);
  });
});

// ============================================================================
// A GREEN SUITE THAT WAS LYING (v25.3)
// ----------------------------------------------------------------------------
// A `describe` callback that throws during COLLECTION loses every test inside
// it. node --test marks the suite `not ok` in the TAP stream, the tests inside
// never register, and `# fail` does not move. Six tests appended in v25.3 used
// a helper their file did not import, and the full suite reported 6,389 passing
// with ZERO failures while those six did not exist.
//
// Nothing else here could see it: the ratchets count reducer cases, the orphan
// audit counts dispatchers, the matrix check reads documentation. All were
// satisfied. (CONTRACT 11io)
// ============================================================================
describe('Tests that are declared must actually run', () => {
  const TOOL = path.join(ROOT, 'tools', 'check-test-collection.js');

  test('the tool exists and is wired to a script', () => {
    assert.ok(fs.existsSync(TOOL), 'the guard is gone');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const wired = Object.values(pkg.scripts || {}).some(v => /check-test-collection/.test(v));
    assert.ok(wired, 'a check nobody can run is not a check');
  });

  test('it reads the TAP stream, not the counters - which is the whole point', () => {
    // the counters are exactly what misses a lost suite, so a guard that read
    // `# fail` would reproduce the bug it exists to catch
    const src = fs.readFileSync(TOOL, 'utf8');
    assert.match(src, /not ok/, 'it does not look at TAP failures at all');
    assert.match(src, /# fail/, 'it does not compare against the counters');
  });

  test('a file whose describe throws loses its tests, which is the premise', () => {
    // the mechanism itself, reproduced in a temp file so the claim is not taken
    // on trust: declare two tests inside a describe that throws, and watch the
    // runner report the file as passing
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collect-'));
    const f = path.join(dir, 'x.test.js');
    fs.writeFileSync(f, "'use strict';\n"
      + "const { test, describe } = require('node:test');\n"
      + "test('this one runs', () => {});\n"
      + "describe('this one throws while collecting', () => {\n"
      + "  const gone = notDefinedAnywhere();\n"
      + "  test('lost a', () => { if (!gone) throw new Error('x'); });\n"
      + "  test('lost b', () => {});\n"
      + "});\n");
    let out = '';
    try {
      // run FROM the temp directory with a relative name: an absolute path
      // outside the project made the runner print no totals at all.
      // `NODE_TEST_CONTEXT` is the one that matters. `node --test` sets it, and a
      // nested runner that sees it reports over an internal channel instead of
      // stdout - so the capture came back EMPTY, which reads exactly like the
      // bug under test. Cleared along with NODE_OPTIONS, and the reporter forced.
      const env = { ...process.env, NODE_OPTIONS: '' };
      delete env.NODE_TEST_CONTEXT;
      out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', 'x.test.js'],
        { cwd: dir, encoding: 'utf8', stdio: 'pipe', env });
    } catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); }
    const ran = Number((out.match(/^# tests (\d+)$/m) || [])[1] || -1);
    const failed = Number((out.match(/^# fail (\d+)$/m) || [])[1] || -1);
    const notOk = out.split('\n').filter(l => /^not ok \d+ - /.test(l)).length;
    assert.equal(ran, 1, `three tests were declared and ${ran} ran`);
    assert.equal(failed, 0,
      'the runner now counts a lost suite as a failure - good, and this guard '
      + 'can be retired if that holds across versions');
    assert.ok(notOk >= 1, 'the TAP stream does not report it either, so nothing could catch it');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
