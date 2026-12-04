#!/usr/bin/env node
'use strict';
// check-orphans.js - find things that are defined and never used, and things
// that are used and never defined.
//
// WHY THIS EXISTS. Five bugs in one session were the same shape: a producer
// with no consumer. `build_change` requests were created and never applied
// (§ 11ca). `end_turn` appeared exactly once in the codebase - the line that
// created it (§ 11ce). `pendingOpportunityFor` was written, correct, and never
// called, while the movement preview advertised the rule it did not enforce
// (§ 11cf). The dock's spell panel shipped with no stylesheet at all (§ 11cd).
// Three copies of one status comparison were all wrong the same way (§ 11cg).
//
// Every one was found by a player hitting it. None was findable by a test,
// because a test asserts that code which RUNS does the right thing, and this
// class of defect is code that never runs.
//
// The checks are deliberately conservative: this reports, and the reviewer
// decides. An "unused" helper may be a deliberate API; a "missing" style may
// come from a library. It exits non-zero only for the category that is always
// a bug - an action dispatched with no reducer case to receive it.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const GAME = fs.readFileSync(path.join(ROOT, 'game-data.js'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const TEST_DIR = path.join(ROOT, 'tests');
const TESTS = fs.readdirSync(TEST_DIR).filter(f => f.endsWith('.js'))
  .map(f => fs.readFileSync(path.join(TEST_DIR, f), 'utf8')).join('\n');

// Comments hide real usage and fake it in equal measure: a name in a comment is
// not a call. Strip them before counting references.
// Deliberately LINE-BASED and conservative. A regex-based strip destroyed 32%
// of app.js on the first run: a `/*` inside a string or a regex literal opened
// a comment that ran until the next `*/` somewhere far below, and 151 reducer
// cases vanished. Only whole comment lines are removed, so a trailing comment
// can still hide an orphan - a false negative, which is the safe direction.
function stripComments(src) {
  const out = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    const t = line.trim();
    if (inBlock) { if (t.endsWith('*/')) inBlock = false; out.push(''); continue; }
    if (t.startsWith('/*')) { if (!t.includes('*/')) inBlock = true; out.push(''); continue; }
    if (t.startsWith('//') || t.startsWith('*')) { out.push(''); continue; }
    out.push(line);
  }
  return out.join('\n');
}
const CODE = stripComments(APP);
const CODE_GAME = stripComments(GAME);
const ALL_CODE = CODE + '\n' + CODE_GAME;

const count = (hay, name) => {
  const m = hay.match(new RegExp(`\\b${name.replace(/[$]/g, '\\$')}\\b`, 'g'));
  return m ? m.length : 0;
};

const report = { sections: [], hardFailures: 0 };
function section(title, items, { fatal = false, note = '' } = {}) {
  report.sections.push({ title, items, fatal, note });
  if (fatal) report.hardFailures += items.length;
}

// ---------------------------------------------------------------------------
// 1. Top-level functions that nothing calls.
const declared = [];
for (const m of CODE.matchAll(/^function ([A-Za-z_$][\w$]*)\s*\(/gm)) declared.push(m[1]);
for (const m of CODE.matchAll(/^const ([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/gm)) declared.push(m[1]);

const unusedFns = [];
for (const name of [...new Set(declared)]) {
  // one occurrence is the definition itself
  const inApp = count(CODE, name);
  if (inApp > 1) continue;
  if (count(CODE_GAME, name) > 0) continue;
  const inTests = count(TESTS, name) > 0;
  unusedFns.push({ name, testedOnly: inTests });
}

// ---------------------------------------------------------------------------
// 2. React components never mounted. A component is a capitalised function; a
//    mount is `<Name`. Being called as a plain function counts too.
const components = [...new Set(declared.filter(n => /^[A-Z]/.test(n)))];
const unmounted = components.filter(n =>
  !new RegExp(`<${n}[\\s/>]`).test(CODE) && count(CODE, n) <= 1);

// ---------------------------------------------------------------------------
// 3. Reducer cases with no dispatcher, and dispatchers with no case.
//    The second is ALWAYS a bug: the action goes nowhere.
const cases = new Set([...CODE.matchAll(/case '([A-Z][A-Z0-9_]*)':/g)].map(m => m[1]));
// An action name must contain an underscore. `type: 'PC'` and `type: 'NPC'` are
// ENTITY types, not actions, and matching them reported two phantom bugs on the
// first run. The cost is that a single-word action with no case would be missed;
// none exists today, and the reducer-case list below would still show it as
// unreachable from the other direction.
const isActionName = (n) => /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(n);
// v26.89: a dispatch may choose its type with a ternary -
// `type: on ? 'ITEM_ATTUNE' : 'ITEM_UNATTUNE'` - and the plain pattern saw
// neither name, so both live actions were reported as unreachable. Both arms
// of a one-level conditional count; a nested or computed type still does not,
// and would show up as unreachable for a human to check.
function dispatchedNames(text) {
  const out = [...text.matchAll(/type:\s*'([A-Z][A-Z0-9_]*)'/g)].map(m => m[1]);
  for (const m of text.matchAll(/type:\s*[^,'{}\n?]{1,80}\?\s*'([A-Z][A-Z0-9_]*)'\s*:\s*'([A-Z][A-Z0-9_]*)'/g)) {
    out.push(m[1], m[2]);
  }
  return out;
}
const dispatched = new Set(dispatchedNames(ALL_CODE).filter(isActionName));
const dispatchedInTests = new Set([...stripComments(TESTS).matchAll(/type:\s*'([A-Z][A-Z0-9_]*)'/g)].map(m => m[1]));

const neverDispatched = [...cases].filter(c => !dispatched.has(c)).sort();
const neverHandled = [...dispatched].filter(d => !cases.has(d)).sort();

// ---------------------------------------------------------------------------
// 3b. The SAME check, pointed at tests/ and tools/ (v24.1).
//
// WHY. This category was fatal from the day it was written and it still missed
// the worst instance of it in the repo, because it only ever scanned app.js and
// game-data.js. Integration-gate condition 10 drove `GRAPPLE_ATTEMPT` and
// `SHOVE_ATTEMPT` for six versions after § 11ft DELETED them. A deleted action
// is a no-op, so the condition tested nothing; `npm test` failed from a clean
// checkout the whole time and nobody read the one line that said so.
//
// A test or a gate that drives a deleted action is strictly worse than one in
// app.js: app.js is where the symptom shows up for a player, but a dead
// dispatch in a CHECK silently removes the check. It must be fatal here too.
//
// Deliberately-unreal names are DECLARED, and every declaration is scoped to the
// one file allowed to use it. Scoping matters: an unscoped list would excuse the
// same name anywhere, which is how an allowlist becomes the thing it was meant
// to catch. The tool fails if a declaration stops being used, so the list cannot
// rot unread the way the gate condition did.
//
// One file is declared whole, not name by name: `orphan-audit.test.js` exists to
// build fake mini-projects that prove THIS checker fails when it should, so it
// will always contain unreal names and listing them would be churn with no
// signal.
const FIXTURE_FILES = {
  'tests/orphan-audit.test.js':
    'builds fake projects to prove this checker still fails on a dispatch with no case',
  // v24.7: the same thing one tool over - it builds a fake project to prove
  // list-dead-actions fails on a verdict for a deleted case, and those fixtures
  // name actions that deliberately do not exist. (CONTRACT 11ih)
  'tests/reducer-reachability.test.js':
    'builds fake projects to prove the triage tool fails on a stale verdict',
};
const UNREAL_ACTIONS = {
  DEFINITELY_NOT_A_REAL_ACTION: { file: 'tests/security-filter.test.js',
    why: 'the host must reject an action it does not know' },
  NOT_A_UI_ACTION: { file: 'tests/player-ui-state.test.js',
    why: 'an unknown action must leave the player UI state untouched' },
};
const CHECK_DIRS = ['tests', 'tools'];
const checkDispatch = new Map();   // action -> Set of files that dispatch it
for (const dir of CHECK_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs)) {
    if (!f.endsWith('.js')) continue;
    const rel = `${dir}/${f}`;
    if (rel in FIXTURE_FILES) continue;
    const text = stripComments(fs.readFileSync(path.join(abs, f), 'utf8'));
    for (const m of text.matchAll(/type:\s*'([A-Z][A-Z0-9_]*)'/g)) {
      const a = m[1];
      if (!isActionName(a)) continue;        // `type: 'NPC'` is an entity type
      if (!checkDispatch.has(a)) checkDispatch.set(a, new Set());
      checkDispatch.get(a).add(rel);
    }
  }
}
const declaredFor = (a, file) => UNREAL_ACTIONS[a] && UNREAL_ACTIONS[a].file === file;
const deletedInChecks = [];
for (const [a, files] of checkDispatch) {
  if (cases.has(a)) continue;
  const undeclared = [...files].filter(f => !declaredFor(a, f));
  if (!undeclared.length) continue;
  deletedInChecks.push(`${a} - dispatched by ${undeclared.join(', ')} with no reducer case`);
}
deletedInChecks.sort();
const staleUnreal = [];
for (const [a, d] of Object.entries(UNREAL_ACTIONS)) {
  if (!fs.existsSync(path.join(ROOT, d.file))) continue;   // not this project
  if (!(checkDispatch.get(a) || new Set()).has(d.file)) {
    staleUnreal.push(`${a} - declared unreal in ${d.file}, which no longer dispatches it`);
  }
}
for (const f of Object.keys(FIXTURE_FILES)) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;        // not this project
  const text = stripComments(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  if (!/type:\s*'[A-Z][A-Z0-9_]*'/.test(text)) {
    staleUnreal.push(`${f} - exempted as a fixture file but dispatches nothing; drop the exemption`);
  }
}
staleUnreal.sort();

// ---------------------------------------------------------------------------
// 4. Request kinds: created, displayed, applied. The § 11ca / § 11ce shape.
const kindsCreated = new Set([...CODE.matchAll(/kind:\s*'([a-z][a-z0-9_]*)'/g)].map(m => m[1]));
const summaryFn = (() => {
  const i = CODE.indexOf('function requestSummary');
  return i < 0 ? '' : CODE.slice(i, CODE.indexOf('\nfunction ', i + 10));
})();
const resolveFn = (() => {
  const i = CODE.indexOf('const resolve = (r, status)');
  return i < 0 ? '' : CODE.slice(i, i + 6000);
})();
const REQUEST_KINDS = ['new_character', 'join_request', 'hp_change', 'build_change',
  'place_token', 'stat_change', 'level_change', 'turn_correction', 'end_turn'];
const requestGaps = [];
for (const k of REQUEST_KINDS) {
  if (!kindsCreated.has(k)) continue;
  const shown = summaryFn.includes(`'${k}'`);
  const applied = resolveFn.includes(`'${k}'`) || CODE.includes(`r.kind === '${k}'`);
  if (!shown || !applied) requestGaps.push(`${k}: ${shown ? '' : 'no summary; '}${applied ? '' : 'no apply branch'}`);
}

// ---------------------------------------------------------------------------
// 5. CSS classes used in markup with no rule anywhere (the § 11cd shape).
const usedClasses = new Set();
for (const m of CODE.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
  const raw = (m[1] || m[2] || '').replace(/\$\{[^}]*\}/g, ' ');
  // A trailing `-` is the stub of an interpolated class (`exh-level-${n}`), not
  // a class anyone wrote a rule for. Reporting those buried the real findings.
  for (const c of raw.split(/\s+/)) {
    if (c && /^[a-z][\w-]*$/.test(c) && !c.endsWith('-')) usedClasses.add(c);
  }
}
const cssText = CSS.replace(/\/\*[\s\S]*?\*\//g, ' ');
const styledClasses = new Set([...cssText.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m => m[1]));
// v26.89: a class with no rule is not always a defect. These are HOOKS, each
// with its reason: an SVG layer drawn entirely with presentation attributes,
// or a modifier on a base class that carries the style. A hook that gains a
// rule, or leaves the markup, is reported so this list cannot rot.
const CLASS_HOOKS = {
  'area-preview-layer': 'SVG overlay; positioned and drawn with attributes',
  'movement-overlay-layer': 'SVG overlay; positioned and drawn with attributes',
  'range-hl-layer': 'SVG overlay; positioned and drawn with attributes',
  'spell-aim-layer': 'SVG overlay; positioned and drawn with attributes',
  'spell-template-layer': 'SVG overlay; positioned and drawn with attributes',
  'req-map-cross': 'SVG group in the request minimap; drawn with attributes',
  'req-map-token': 'SVG circle in the request minimap; drawn with attributes',
  foe: 'modifier on .roster-row; names the row kind for tests and selectors',
  'hud-identity': 'modifier on .hud-row, which carries the style',
  'hud-vitals': 'modifier on .hud-row, which carries the style',
  'off-turn-toggle': 'modifier on .btn, which carries the style',
  'watk-range': 'modifier on .btn, which carries the style',
  'roll-part': 'base of the roll-part-<source> rules, which carry the colour',
};
const unstyled = [...usedClasses].filter(c => !styledClasses.has(c) && !(c in CLASS_HOOKS)).sort();
const staleHooks = Object.keys(CLASS_HOOKS)
  .filter(c => styledClasses.has(c) || !usedClasses.has(c))
  .map(c => `${c} - ${styledClasses.has(c) ? 'now has a rule' : 'no longer in the markup'}; drop it from CLASS_HOOKS`);

// ---------------------------------------------------------------------------
// 6. Tool scripts nobody runs.
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const scriptText = Object.values(pkg.scripts || {}).join(' ');
const toolFiles = fs.readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('.js'));
const unrunTools = toolFiles.filter(f => !scriptText.includes(f) && !TESTS.includes(f));

// ---------------------------------------------------------------------------
section('Actions dispatched with NO reducer case (always a bug)', neverHandled, { fatal: true });
section('Tests or tools driving a DELETED action (the check tests nothing)', deletedInChecks,
  { fatal: true });
section('Declared-unreal actions nobody dispatches any more', staleUnreal, { fatal: true });
section('Reducer cases nothing dispatches', neverDispatched.filter(c => !dispatchedInTests.has(c)),
  { note: 'may be reachable only from a peer message; check before deleting' });
section('Request kinds missing a summary or an apply branch', requestGaps, { fatal: true });
// v10.9: a function the APP never calls but the TESTS do is the worst case, not
// a milder one. It looks covered - there is a green test next to it - while the
// feature it implements does nothing. `drainHealAmount`, `drainHealTarget` and
// `attackUnavailableReason` all sat in this category for a version, reported as
// a NOTE nobody read, while the drain they implement healed no one.
// NOT fatal, deliberately: there are ~80 of these today, most of them pure
// helpers that are genuinely exercised through another entry point, and a gate
// that red-lines on day one gets switched off. It is its own section with its
// own name so the category is visible, and reviewing it is a standing task
// rather than a build break.
section('Functions ONLY the tests call (a tested feature may never run)',
  unusedFns.filter(u => u.testedOnly).map(u => u.name),
  { note: 'a green test beside a function nobody calls proves only that the function works' });
section('Functions defined and never called at all',
  unusedFns.filter(u => !u.testedOnly).map(u => u.name));
section('Components never mounted', unmounted);
section('classNames with no CSS rule', unstyled,
  { note: 'a panel with no stylesheet renders as browser defaults (§ 11cd)' });
section('Declared class hooks that are no longer hooks', staleHooks,
  { note: 'drop the CLASS_HOOKS entry; tests/design-system.test.js fails on any in the real app' });
section('Tool scripts not wired into package.json', unrunTools);

// v17.3: REDUCER ACTIONS WITH NO DISPATCHER. This tool already finds functions
// nobody calls and components nobody mounts; it could not see a `case` nobody
// dispatches, which is how ITEM_ACTIVATE sat correct and unreachable for
// versions while its job was done badly by three worse paths. (CONTRACT 11fj)
//
// Each opt-out needs a REASON. A bare list is where dead code hides.
const ACTION_OPT_OUT = {
  ENTITY_TEMP_HP_SET: 'reducer-only: applied by rest and spell effects, not a control',
  ENTITY_TEMP_HP_GRANT: 'reducer-only: granted by spell effects',
  ENTITY_RESURRECT: 'planned control; tracked in CONTRACT 11en',
  ENTITY_REPAIR: 'planned control; tracked in CONTRACT 11en',
};
const reducerCases = [...new Set([...APP.matchAll(/case '([A-Z][A-Z_0-9]+)':/g)]
  .map(m => m[1]))];
// a dispatcher is any `type: 'X'` OUTSIDE the reducer's own case labels
const actionDispatched = new Set(dispatchedNames(APP));
const deadActions = reducerCases
  .filter(c => !actionDispatched.has(c))
  .filter(c => !(c in ACTION_OPT_OUT));
// v18.8: RULES-MATRIX cites source symbols in its Source cells. One of 79 -
// `CONCENTRATION_CHECK` in the Concentration row - named code that does not
// exist, and had cited it long enough that the row's Limitation cell described
// a version of the feature that no longer existed either. A doc that cites a
// symbol can be checked against the code for free. (CONTRACT 11ga)
const MATRIX = path.join(ROOT, 'RULES-MATRIX.md');
const matrixDangling = [];
if (fs.existsSync(MATRIX)) {
  const md = fs.readFileSync(MATRIX, 'utf8');
  for (const line of md.split('\n')) {
    if (!/^\|\s*\*\*Source\*\*/.test(line)) continue;
    for (const m of line.matchAll(/`([A-Za-z_$][\w$.]*)`/g)) {
      const sym = m[1].split('.')[0];
      // prose in backticks is common in these cells; only check things that
      // LOOK like identifiers, and allow a dotted path's head to match
      if (sym.length < 4) continue;
      if (!new RegExp(`\\b${sym}\\b`).test(APP)) matrixDangling.push(sym);
    }
  }
}
// v25.0: the Source check above asks whether a symbol EXISTS. Existence is not
// reachability, and it only reads the Source cell - so three rows in two passes
// claimed behaviour nothing could reach, with the claim in Implemented, Manual
// or GM override:
//
//   row 7   described a concentration check that did not exist (§ 11hx)
//   row 6   listed stabilising, citing a case with no dispatcher (§ 11ii)
//   row 21  said legendary actions were "offered" when nothing offered them (§ 11ij)
//
// A row that names a reducer action is making a REACHABILITY claim wherever it
// sits, so every cell is scanned and every cited action checked against the
// dispatcher list. A row may legitimately cite an unreachable case - to explain
// that it is unreachable - so those are declared, with the reason, and a
// declaration that stops being true is itself reported. (CONTRACT 11ik)
const MATRIX_UNREACHABLE_OK = {
  // v25.5: the `SPELL_SLEEP` entry was dropped here. Row 18 no longer names the
  // case, because the case is deleted - it describes the ungated duration
  // without citing an action that does not exist.
  // v26.89: the `ITEM_ATTUNE` entry was dropped. The sheet's attune toggle
  // dispatches it through a ternary, which this checker now reads, so the
  // citation in row 24 is simply true. (CONTRACT 11mf)
};
const matrixUnreachable = [];
const matrixStaleOk = [];
if (fs.existsSync(MATRIX)) {
  const md = fs.readFileSync(MATRIX, 'utf8');
  const citedDead = new Map();   // action -> line numbers
  md.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/`([A-Z][A-Z_0-9]{3,})`/g)) {
      const a = m[1];
      if (!reducerCases.includes(a) || actionDispatched.has(a)) continue;
      if (!citedDead.has(a)) citedDead.set(a, []);
      citedDead.get(a).push(i + 1);
    }
  });
  for (const [a, lines] of citedDead) {
    if (a in MATRIX_UNREACHABLE_OK) continue;
    matrixUnreachable.push(`${a} - cited on line${lines.length > 1 ? 's' : ''} ${lines.join(', ')} `
      + 'but nothing dispatches it, so the row claims behaviour no user can reach');
  }
  for (const a of Object.keys(MATRIX_UNREACHABLE_OK)) {
    // v25.5: a declaration for a case that no longer EXISTS used to be skipped
    // here, on the grounds that list-dead-actions' BUCKET check (§ 11ih) is
    // already fatal for deleted-case bookkeeping. That is true of BUCKET
    // entries and of nothing else: this is a separate table, so deleting
    // SPELL_SLEEP's case left its declaration here with no alarm anywhere -
    // precisely the rot both checks exist to catch.
    //
    // The reason given for the skip was that reporting it fired in every
    // fixture, which was true, and the fix was in the fixture rather than
    // here: it copied this tool verbatim and so inherited these declarations
    // while supplying a two-case app that cannot possibly contain them. It now
    // rewrites the table, the way the BUCKET fixture already did.
    if (!reducerCases.includes(a)) {
      matrixStaleOk.push(`${a} - declared as a deliberate dead citation but the `
        + 'reducer case is gone; drop the declaration');
      continue;
    }
    if (citedDead.has(a)) continue;
    matrixStaleOk.push(`${a} - declared as a deliberate dead citation but `
      + (actionDispatched.has(a)
        ? 'it is now REACHABLE; drop the declaration'
        : 'RULES-MATRIX no longer cites it; drop the declaration'));
  }
}
section('RULES-MATRIX claims behaviour nothing dispatches', matrixUnreachable, { fatal: true });
section('Declared dead citations that are no longer true', matrixStaleOk, { fatal: true });
section('RULES-MATRIX Source symbols not found in app.js', [...new Set(matrixDangling)],
  { note: 'a matrix row citing code that does not exist is a row nobody has re-read' });

section('Reducer actions nobody dispatches', deadActions,
  { note: 'correct code nobody can reach is worse than missing code (\u00a7 11fd)' });

let printed = 0;
for (const s of report.sections) {
  if (!s.items.length) continue;
  printed++;
  console.log(`\n${s.fatal ? 'FAIL' : 'NOTE'}: ${s.title} - ${s.items.length}`);
  if (s.note) console.log(`      (${s.note})`);
  for (const item of s.items) console.log(`      - ${item}`);
}
if (!printed) console.log('OK: no orphans found');
else console.log('');

if (report.hardFailures > 0) {
  console.error(`ORPHAN CHECK FAILED: ${report.hardFailures} item(s) in a category that is always a bug.`);
  process.exit(1);
}
console.log('OK: nothing in a always-a-bug category');
