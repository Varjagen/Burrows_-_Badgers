'use strict';
// ============================================================================
// REDUCER REACHABILITY (v17.3)
// ----------------------------------------------------------------------------
// `ITEM_ACTIVATE` was 55 correct lines with zero dispatchers, while three worse
// paths grew around it doing the same job badly. Entity delete and duplicate
// were unreachable for nine versions. Neither is a logic bug and no test could
// see either, because a reducer case and its caller are a SEAM.
//
// The analysis lives in tools/check-orphans.js, which already does this shape
// for functions, components and CSS classes. This file asserts the result so a
// regression fails the suite rather than printing a note nobody reads.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

const cases = [...new Set([...APP.matchAll(/case '([A-Z][A-Z_0-9]+)':/g)].map(m => m[1]))];
// v19.2: match the TOOL's rule - names quoted inside a `type:` value, which
// covers `type: cond ? 'A' : 'B'` and excludes `action.type === 'A'`. A test
// with its own looser or tighter detector measures a different set than the
// table it is checking.
const dispatched = new Set();
for (const m of APP.matchAll(/\btype:\s*([^,;\n}]{0,120})/g)) {
  for (const q of m[1].matchAll(/'([A-Z][A-Z_0-9]{3,})'/g)) dispatched.add(q[1]);
}
const dead = cases.filter(c => !dispatched.has(c));

// The count on the day this guard was written. It is a CEILING, not a target:
// the house rule is that the suite stays green, and asserting zero today would
// leave a permanently red suite for 63 actions this task was told not to fix.
// Lowering it is the work; raising it is a regression.
// v18.0: 66, down one - ITEM_RECHARGE and the test that was keeping it alive
// are gone. A CEILING, lowered as the backlog in TRIAGE-DEAD-ACTIONS.md is
// worked. Raising it is a regression; lowering it is the job.
// v18.1: 64 - GRAPPLE_ATTEMPT and SHOVE_ATTEMPT deleted once their scenario
// tests had been moved onto CONTEST_RESOLVE and passed there.
// v24.3: 45. It had sat at 64 for six versions while the real count fell to 45,
// which is a ratchet holding nothing: nineteen cases could have lost their
// dispatcher with the suite still green. "Lowering it is the job" was written
// here in v18.0 and then not done, so this pass lowers it by the six it cleared
// AND by the thirteen earlier passes had already earned.
//   UI_HOVER, UI_SET_SHEET_MODE, UI_CHAT_RECOUNT, UI_UPDATE_MOVEMENT, UI_RESET
//   and UI_WORKFLOW_CLEAR_RESULT deleted; see CONTRACT 11id.
// v24.4: 40. ECONOMY_TAKE_ACTION, ECONOMY_TAKE_ACTION_LEGACY, ECONOMY_ATTACK,
//   ECONOMY_USE_SLOT and ECONOMY_CAST_SPELL deleted; see CONTRACT 11ie. The
//   equality assertion below is what made this a one-line edit instead of a
//   discovery five versions later.
// v24.4: 39. ECONOMY_TRIGGER_READY gained a door - the GM can unleash a readied
//   action from the token menu - so it left the set by being FINISHED rather
//   than deleted. The ceiling does not care which.
// v24.5: 37. SPELL_APPLY_MODIFIERS and MODIFIER_REMOVE both gained doors; see
//   CONTRACT 11if. The roll-modifier engine had no producer at all, so four
//   library spells did nothing in any real game.
// v24.7: 36. MODIFIER_CONSUME deleted; see CONTRACT 11ih.
// v24.8: 35. MEDICINE_STABILIZE gained a door - select the medic, right-click
//   the dying creature. Nobody could stabilise anybody before it, while
//   RULES-MATRIX row 6 said they could. See CONTRACT 11ii.
// v24.9: 34. MONSTER_ABILITY gained a door. The turn boundary already refilled
//   legendary actions and rerolled recharges, so the budget refreshed every
//   round and nothing could draw on it. See CONTRACT 11ij.
// v25.0: 33. WAKE_CREATURE gained a door, found by the new check that fails when
//   RULES-MATRIX claims behaviour nothing dispatches - row 18 had been telling
//   the GM to use it. See CONTRACT 11ik.
// v25.1: 29. TOKEN_FORCE_MOVE, EFFECT_CLEAR_FIRES, TOKEN_GROUP_SET_MEMBERS and
//   REMINDER_MOVE deleted as superseded, and CORRECTION_UNDO given a verdict.
//   UNTRIAGED IS NOW ZERO: every unreachable case carries a bucket and a
//   reason. See CONTRACT 11il.
// v25.3: 23. Six superseded cases deleted after their field diffs: ECONOMY_RESET,
//   MAP_PATCH, UI_SET_FOCUS, OPPORTUNITY_PENDING, SPELL_CONSUME_MATERIAL and
//   EFFECT_CLEAR_CASTER. The diffs found two live-path bugs on the way - healing
//   without the spellcasting modifier, and no target cap at all.
//   See CONTRACT 11in.
// v25.5: 18. The last five superseded spell cases deleted after their clause
//   diffs: SPELL_HEAL, SPELL_AID, SPELL_MAGE_ARMOR, SPELL_SLEEP and
//   SPELL_VAMPIRIC_TOUCH. The diffs found four clauses the live paths had lost
//   along the way - a heal that printed no amount, a Sleep that printed no
//   pool and no leftover, and a drain that moved the caster's bar in silence -
//   and all four were ported rather than deleted with the cases. Two clauses
//   were deliberately NOT ported, both of them appearances without
//   enforcement: Sleep's `expiresAtRound` and `lastSleepResult`.
//   EVERY SUPERSEDED CASE IS NOW GONE; what is left is unfinished work, three
//   partial survivors and the internal cases. See CONTRACT 11ip.
// v25.6: 17. TOKEN_TELEPORT deleted. Its bucket said "unfinished - no spell or
//   control teleports a token", which conflated two facts: the CASE was
//   superseded by `MOVE_TOKEN` kind 'teleport' (measured: two clauses against
//   seven), and separately nothing teleported anybody at all. The second half
//   was the real work - `spell.teleport` was read only to print a label, so
//   casting Misty Step spent a 2nd-level slot and a bonus action and moved no
//   one. Wiring it found a second bug next door: the player cast intent passed
//   `slotLevel` to an action that reads `castAtLevel`, so every upcast through
//   that path was charged correctly and resolved at base level.
//   See CONTRACT 11iq.
// v26.54: 15. ENTITY_RESURRECT and ENTITY_REPAIR are offered by the DM's
//   token menu on a dead creature and a broken object, where "+ Heal" did
//   nothing and said nothing. See CONTRACT 11kw.
// v26.55: 13. ENTITY_TEMP_HP_GRANT is the token menu's "+ Temp", and
//   CHAT_CLEAR the DM chat's "Clear log" (11kx).
// v26.56: 11. CORRECTION_UNDO is the DM token menu's "Undo: ...", and
//   INTENT_CLEAR_SETTLED prunes the player's tracker after every result (11ky).
// v26.61: 8. UI_DRAFT_REQUEST, UI_SUBMIT_DRAFT and UI_DISCARD_DRAFT are the
//   player's "Ask the GM" window: draft, send, discard (11ld).
// v26.64: 7. MODIFIER_CLEAR_SOURCE deleted: no producer needed it (11lg).
// v26.65: 5. INTENT_CANCEL is the HUD's Withdraw, honoured by the host;
//   INTENT_FORGET deleted (11lh).
// A ceiling is only a ceiling while it sits ON the count. Lower it in the same
// commit that removes a case.
// v26.89: 1. STAND_UP and SPELL_MAGIC_MISSILE deleted as superseded,
//   EXHAUSTION_SET's unused label removed, and the orphan checker taught the
//   ternary dispatch the sheet's attune toggle uses (11mf).
// v26.139: 0. SPELL_DELAYED_BLAST_DETONATE is the Hazards panel's Detonate and
//   what ending concentration on a held bead does (11oe).
const KNOWN_DEAD = 0;

describe('No new reducer action loses its dispatcher', () => {
  test('the scan found the reducer', () => {
    assert.ok(cases.length > 200, `only ${cases.length} cases found - the scan broke`);
  });

  test('the count of unreachable actions has not risen', () => {
    assert.ok(dead.length <= KNOWN_DEAD,
      `unreachable reducer actions rose from ${KNOWN_DEAD} to ${dead.length}: `
      + dead.slice(0, 6).join(', '));
  });

  test('the actions fixed in v16.x stay reachable', () => {
    // each of these was dead and is now wired; a regression here is the exact
    // defect this guard exists for
    for (const action of ['ITEM_ACTIVATE', 'ENTITY_DELETE', 'ENTITY_DUPLICATE',
      'ENTITY_HP_ADJUST']) {
      assert.ok(dispatched.has(action), `${action} has no dispatcher again`);
    }
  });

  test('and the ones a player reaches through the live ops do too', () => {
    for (const action of ['SPELL_CAST', 'TOKEN_REMOVE', 'INIT_SET']) {
      assert.ok(dispatched.has(action), `${action} is unreachable`);
    }
  });
});

describe('The triage list stays honest', () => {
  test('it is generated, not maintained by hand', () => {
    const out = execFileSync('node', ['tools/list-dead-actions.js'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.match(out, /unreachable of \d+ cases/);
  });

  test('and matches what is in the tree right now', () => {
    // a stale triage list is worse than none: it reports work as done
    execFileSync('node', ['tools/list-dead-actions.js'], { cwd: ROOT });
    const doc = fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    assert.match(doc, new RegExp(`${dead.length} of \\d+ reducer cases`));
  });

  test('every action in the list is genuinely undispatched', () => {
    const doc = fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    const listed = [...doc.matchAll(/^\| `([A-Z_0-9]+)` \|/gm)].map(m => m[1]);
    const wrong = listed.filter(a => dispatched.has(a));
    assert.deepEqual(wrong, [], `listed as dead but dispatched: ${wrong.join(', ')}`);
  });
});

describe('The orphan tool reports it', () => {
  const run = () => {
    try {
      return execFileSync('node', ['tools/check-orphans.js'],
        { cwd: ROOT, encoding: 'utf8' });
    } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); }
  };

  // v26.139: the tool prints only sections with something in them, and the
  // count is 0, so the section is checked where it is declared, and in the
  // output whenever there is anything to report (11oe)
  test('it has a section for undispatched actions', () => {
    assert.match(fs.readFileSync(path.join(ROOT, 'tools/check-orphans.js'), 'utf8'),
      /section\('Reducer actions nobody dispatches', deadActions/);
    if (dead.length) assert.match(run(), /Reducer actions nobody dispatches/);
  });

  test('and every opt-out carries a reason', () => {
    // a bare allowlist is where dead code hides
    const tool = fs.readFileSync(path.join(ROOT, 'tools/check-orphans.js'), 'utf8');
    const block = tool.slice(tool.indexOf('const ACTION_OPT_OUT'),
      tool.indexOf('};', tool.indexOf('const ACTION_OPT_OUT')));
    const entries = [...block.matchAll(/(\w+):\s*'([^']*)'/g)];
    assert.ok(entries.length >= 1, 'the opt-out list was removed');
    const bare = entries.filter(([, , reason]) => !reason || reason.length < 12)
      .map(([, k]) => k);
    assert.deepEqual(bare, [], `opt-outs with no reason: ${bare.join(', ')}`);
  });

  test('it runs in the pretest chain', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-orphans\.js/);
  });
});

// ============================================================================
// THE EVIDENCE COLUMNS COUNTED COMMENTS (v18.5)
// ----------------------------------------------------------------------------
// The triage table's per-row evidence was a substring match over whole files,
// comments included:
//
//   - `CHAT_CLEAR`'s only appearance in a test file was a COMMENT saying it has
//     no dispatcher. That was recorded as a test certifying it alive, and it
//     credited all three actions the comment named.
//   - `ECONOMY_ATTACK` read "2 in app.js" because one of the two was a comment
//     noting it is a case nothing dispatches.
//   - `EXHAUSTION_SET` falls through to `EXHAUSTION_ADJUST`, which IS
//     dispatched. The block is live; only the second NAME is unreachable.
//
// The bucket label is derived from those columns, so the rows that looked most
// load-bearing were the least.
// ============================================================================
describe('The evidence comes from code, not comments', () => {
  const DOC = () => {
    execFileSync('node', ['tools/list-dead-actions.js'], { cwd: ROOT });
    return fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
  };
  const parse = (line) => {
    const [, action, inApp, tests, bucket] = line.split('|').map(c => c.trim());
    return { action: action.replace(/`/g, ''), inApp: Number(inApp), tests, bucket };
  };
  const rows = () => DOC().split('\n').filter(l => /^\| `[A-Z_]+` \|/.test(l)).map(parse);
  const rowFor = (action) => {
    const line = DOC().split('\n').find(l => l.startsWith(`| \`${action}\` |`));
    assert.ok(line, `${action} is not in the table`);
    return parse(line);
  };

  // v26.89: a fixture project for the tool's classification rules, whose live
  // specimens have all been resolved.
  const fixtureTable = () => {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dead-actions-'));
    fs.mkdirSync(path.join(dir, 'tests'));
    fs.writeFileSync(path.join(dir, 'app.js'), [
      'function reducer(state, action) {',
      '  switch (action.type) {',
      "    case 'FX_SET':",
      "    case 'FX_ADJUST': {",
      '      return state;',
      '    }',
      "    case 'FX_LONE_A':",
      "    case 'FX_LONE_B': {",
      '      return state;',
      '    }',
      '    // FX_NOTED has no dispatcher; this comment must not count',
      "    case 'FX_NOTED': return state;",
      '  }',
      '}',
      "dispatch({ type: 'FX_ADJUST', delta: 1 });",
    ].join('\n'));
    fs.writeFileSync(path.join(dir, 'tests', 'x.test.js'), "// names FX_NOTED in a comment only\n");
    // v26.139: and one test that dispatches a dead action, now that the live
    // table has none to credit (11oe)
    fs.writeFileSync(path.join(dir, 'tests', 'y.test.js'), "reducer(s, { type: 'FX_LONE_A' });\n");
    // the tool exits non-zero here because its BUCKET verdicts name real
    // actions the fixture lacks; the table is written before that check
    require('child_process').spawnSync('node', [path.join(ROOT, 'tools/list-dead-actions.js')],
      { env: { ...process.env, DEAD_ACTIONS_ROOT: dir } });
    const doc = fs.readFileSync(path.join(dir, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    fs.rmSync(dir, { recursive: true, force: true });
    const rowFor = (a) => {
      const line = doc.split('\n').find(l => l.startsWith(`| \`${a}\` |`));
      assert.ok(line, `${a} is not in the fixture table`);
      return parse(line);
    };
    return { doc, rowFor };
  };

  test('1. an action named only in a test COMMENT is not credited', () => {
    // the comment in player-use-item.test.js names CHAT_CLEAR, STAND_UP and
    // LEVEL_UP; none of them is dispatched there.
    // v26.89: STAND_UP, the last of the three still listed, left the table when
    // its case was deleted (CONTRACT 11mf). Asserted over EVERY row instead,
    // because any specimen eventually leaves the table.
    for (const row of rows()) {
      assert.equal(/player-use-item/.test(row.tests), false, `${row.action} credited to: ${row.tests}`);
    }
    assert.equal(DOC().split('\n').some(l => l.startsWith('| `CHAT_CLEAR` |')), false, 'CHAT_CLEAR has a door and is still listed');
    assert.equal(DOC().split('\n').some(l => l.startsWith('| `STAND_UP` |')), false, 'STAND_UP is deleted and still listed');
  });

  // v24.4: these two named ECONOMY_ATTACK as the specimen, and it has been
  // deleted (CONTRACT 11ie). Rewritten to assert the PROPERTY over every row
  // instead of one named row, because any specimen eventually leaves the table -
  // which is how a test ends up pinned to something that no longer exists.
  test('2. a comment mention in app.js does not inflate the count', () => {
    // the column counts occurrences in COMMENT-STRIPPED code. It is not a count
    // of case labels: a fall-through block names the action twice, which is why
    // EXHAUSTION_SET legitimately reads 2.
    const lines = APP.split('\n');
    const isComment = (l) => { const t = l.trim(); return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*'); };
    const occurrences = (ls, name) => ls.reduce((n, l) =>
      n + (l.match(new RegExp(`\\b${name}\\b`, 'g')) || []).length, 0);
    const code = lines.filter(l => !isComment(l));
    let inflated = 0;
    for (const row of rows()) {
      assert.equal(row.inApp, occurrences(code, row.action),
        `${row.action}: inApp is ${row.inApp} but code has ${occurrences(code, row.action)} `
        + `occurrence(s) and the whole file has ${occurrences(lines, row.action)}`);
      if (occurrences(lines, row.action) > occurrences(code, row.action)) inflated += 1;
    }
    // v26.89: the live table no longer has a row named in a comment, so the
    // inflation rule is proved on a fixture instead (see FIXTURE below)
    const fx = fixtureTable();
    assert.equal(fx.rowFor('FX_NOTED').inApp, 1, 'a comment mention was counted');
  });

  test('a test that DISPATCHES it is still credited', () => {
    // the fix must not simply stop counting tests: every file that dispatches a
    // dead action must appear in its row, and no file that merely names it may
    const files = fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.js'));
    const texts = new Map(files.map(f => [f, fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8')]));
    let credited = 0;
    for (const row of rows()) {
      const listed = new Set(row.tests === '-' ? [] : row.tests.split(',').map(x => x.trim()));
      for (const [f, t] of texts) {
        const dispatches = new RegExp(`type:\\s*'${row.action}'`).test(t);
        if (dispatches) {
          assert.ok(listed.has(f), `${row.action} is dispatched by ${f} and not credited to it`);
          credited += 1;
        }
      }
    }
    // v26.139: the live table is empty, so the rule is proved on the fixture
    // as well: the dispatching test is credited, the comment is not (11oe)
    const fx = fixtureTable();
    assert.match(fx.rowFor('FX_LONE_A').tests, /y\.test\.js/, 'the dispatching test is credited');
    assert.doesNotMatch(fx.rowFor('FX_NOTED').tests, /x\.test\.js/, 'a comment is not');
    void credited;
  });

  test('3. a fall-through label with a live sibling is SHARED, not dead', () => {
    // v26.89: EXHAUSTION_SET was the live specimen and is deleted (CONTRACT
    // 11mf); the rule is proved on a fixture block `case 'FX_SET': case 'FX_ADJUST':`
    const row = fixtureTable().rowFor('FX_SET');
    assert.match(row.bucket, /shared/);
    assert.match(row.bucket, /FX_ADJUST/);
  });

  test('shared is only claimed when a sibling is genuinely dispatched', () => {
    // a fall-through pair NEITHER of which is dispatched is dead, not shared
    const fx = fixtureTable();
    assert.equal(/shared/.test(fx.rowFor('FX_LONE_A').bucket), false);
    assert.equal(/shared/.test(fx.rowFor('FX_LONE_B').bucket), false);
    // and every shared row in the REAL table names a sibling that is dispatched
    for (const row of DOC().split('\n').filter(l => l.startsWith('| `') && l.includes('**shared**'))) {
      const sibling = (row.match(/falls through with ([A-Z_0-9]+)/) || [])[1];
      assert.ok(sibling && dispatched.has(sibling), `bad shared row: ${row}`);
    }
  });

  test('4. every opt-out still carries a reason', () => {
    const tool = fs.readFileSync(path.join(ROOT, 'tools/list-dead-actions.js'), 'utf8');
    const block = tool.slice(tool.indexOf('const BUCKET = {'),
      tool.indexOf('};', tool.indexOf('const BUCKET = {')));
    const entries = [...block.matchAll(/(\w+):\s*\['(\w+)',\s*'([^']*)'\]/g)];
    assert.ok(entries.length >= 5, `only ${entries.length} buckets declared`);
    const bare = entries.filter(([, , , why]) => !why || why.length < 12)
      .map(([, k]) => k);
    assert.deepEqual(bare, [], `buckets with no reason: ${bare.join(', ')}`);
  });

  test('the unreachable set only ever shrinks', () => {
    // v20.9: was "still about 64", a band that fired when the count fell to 59
    // because MAGE_ARMOR_END and HP_MAX_BONUS_REMOVE gained doors. A band
    // treats progress as a defect; a ceiling does not.
    // v24.3: this hardcoded 64 a second time, so lowering KNOWN_DEAD left a
    // slack duplicate behind. Two numbers answering one question is one too
    // many even when they agree (the § 11hw lesson), so it reads the constant.
    assert.ok(dead.length <= KNOWN_DEAD,
      `the unreachable set GREW to ${dead.length}`);
  });

  test('and the ceiling is not slack - it sits ON the count', () => {
    // a ceiling nineteen above reality is not a ratchet. This fails the moment
    // a case is deleted without lowering KNOWN_DEAD in the same pass, which is
    // what let it drift from 64 to 45 unnoticed.
    assert.equal(dead.length, KNOWN_DEAD,
      `KNOWN_DEAD is ${KNOWN_DEAD} and the real count is ${dead.length}; `
      + 'lower it in this commit');
  });

  test('and the preamble carries both lessons the table has cost', () => {
    const doc = DOC();
    assert.match(doc, /sibling path before choosing a bucket/i);
    assert.match(doc, /CLAUSE BY\s*\n?CLAUSE/i);
  });
});

// ============================================================================
// THE RULES MATRIX CITES CODE THAT EXISTS (v18.8)
// ----------------------------------------------------------------------------
// One Source cell of 79 named `CONCENTRATION_CHECK`, which is in no version of
// app.js. It had cited it long enough that the same row's Limitation cell
// described a version of the feature that no longer existed either - the save
// is auto-rolled, not prompted.
//
// A doc that cites a symbol can be checked against the code for free.
// ============================================================================
describe('Every RULES-MATRIX Source symbol resolves', () => {
  const MD = fs.readFileSync(path.join(ROOT, 'RULES-MATRIX.md'), 'utf8');
  const sourceSymbols = () => {
    const out = [];
    for (const line of MD.split('\n')) {
      if (!/^\|\s*\*\*Source\*\*/.test(line)) continue;
      for (const m of line.matchAll(/`([A-Za-z_$][\w$.]*)`/g)) {
        const sym = m[1].split('.')[0];
        if (sym.length >= 4) out.push(sym);
      }
    }
    return [...new Set(out)];
  };

  test('the matrix cites a meaningful number of symbols', () => {
    assert.ok(sourceSymbols().length > 50,
      `only ${sourceSymbols().length} symbols parsed - the scan broke`);
  });

  test('all of them exist in app.js', () => {
    const missing = sourceSymbols().filter(s => !new RegExp(`\\b${s}\\b`).test(APP));
    assert.deepEqual(missing, [], `cited but absent: ${missing.join(', ')}`);
  });

  test('CONCENTRATION_CHECK specifically is gone', () => {
    assert.equal(/CONCENTRATION_CHECK/.test(MD), false);
  });

  test('and the row cites the path that does exist', () => {
    const row = MD.split('\n').find(l => l.includes('concentratingOn` block'));
    assert.ok(row, 'the Concentration row no longer names the real path');
    assert.match(row, /ENTITY_HP_ADJUST/);
  });

  test('the orphan tool carries the same check', () => {
    const tool = fs.readFileSync(path.join(ROOT, 'tools/check-orphans.js'), 'utf8');
    assert.match(tool, /RULES-MATRIX Source symbols not found/);
  });
});

describe('The concentration save is auto-rolled, as the matrix now says', () => {
  const { loadApp } = require('./load-app.js');
  const A2 = loadApp();

  // the d20 is genuinely random here, so the OUTCOME cannot be asserted without
  // an injection point this path does not offer. What proves the save was
  // rolled rather than prompted is that a roll was recorded at all.
  const damaged = () => {
    const st = A2.migrateState(A2.makeDefaultState());
    st.entities = { c: { id: 'c', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 30, max: 30 }, stats: { con: 8 }, concentratingOn: 'Bless' } };
    return A2.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -22,
      source: 'Fireball' });
  };

  test('a roll is recorded, so the save was rolled and not prompted', () => {
    const save = damaged().entities.c.lastConcentrationSave;
    assert.ok(save, 'no save was rolled - the matrix would be right that it is prompted');
    assert.equal(typeof save.roll, 'number');
  });

  test('at DC max(10, half the damage)', () => {
    assert.equal(damaged().entities.c.lastConcentrationSave.dc, 11);
  });

  test('and the outcome follows the roll rather than being left open', () => {
    const out = damaged();
    const save = out.entities.c.lastConcentrationSave;
    assert.equal(!!out.entities.c.concentratingOn, save.success,
      'concentration state disagrees with the roll it just made');
  });
});

// ============================================================================
// LEVEL_UP IS NOT READY TO DELETE (v19.3)
// ----------------------------------------------------------------------------
// Diffed clause by clause (§ 11fx). The mechanics ARE superseded: the Build tab
// levels through `addClassLevel` and handles ASI and feature choices itself.
// Two things are not:
//
//   - the chat announcement - "reaches Fighter 5", the features gained, the
//     choices still pending - which the live path does not emit
//   - `applyLevelUp`, a second level-up engine reachable only from this case
//
// So it is bucketed `superseded-pending`, not `superseded`. These assertions
// exist so the deletion cannot happen quietly before the announcement is ported.
// ============================================================================
describe('LEVEL_UP is live, and there is one level-up engine', () => {
  // v19.4: this said LEVEL_UP was not ready to delete because the announcement
  // lived only in the dead case. Resolved the other way - the case now uses the
  // LIVE engine and the Build tab dispatches it - so the clause is kept and the
  // second engine is gone from the app path.
  test('it has a dispatcher', () => {
    assert.ok(dispatched.has('LEVEL_UP'), 'LEVEL_UP is unreachable again');
  });

  test('and is no longer in the table', () => {
    execFileSync('node', ['tools/list-dead-actions.js'], { cwd: ROOT });
    const doc = fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    assert.equal(/^\| `LEVEL_UP` \|/m.test(doc), false);
  });

  test('the reducer uses the engine the panel uses', () => {
    // two level-up engines was the real defect; applyLevelUp is called by no
    // app code now
    const i2 = APP.indexOf("case 'LEVEL_UP'");
    const block = APP.slice(i2, APP.indexOf("\n    case '", i2 + 10));
    assert.match(block, /addClassLevel/);
    assert.equal(/applyLevelUp\(/.test(block), false);
  });

  test('and still announces the level, which is why it was kept', () => {
    assert.match(APP.slice(APP.indexOf("case 'LEVEL_UP'"),
      APP.indexOf("case 'CLOCK_ADVANCE'")), /reaches \$\{/);
  });
});

// ============================================================================
// REACHABLE IS NOT THE SAME AS EXERCISED (v19.6)
// ----------------------------------------------------------------------------
// 100 of 190 reachable reducer actions are never dispatched by any test. They
// are covered through their HELPERS instead, which is how § 11gh happened:
// `LEVEL_UP` was rewritten, silently dropped `action.asi`, and nothing failed -
// every ASI test called `applyLevelUp` directly and none went through the
// reducer.
//
// A helper test proves the helper works. It says nothing about whether the
// action still passes its arguments to it.
// ============================================================================
describe('Live actions a test actually dispatches', () => {
  const testSources = () => {
    const out = {};
    for (const f of fs.readdirSync(path.join(ROOT, 'tests')).filter(n => n.endsWith('.js'))) {
      out[f] = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8');
    }
    return out;
  };
  const dispatchedIn = (src) => {
    const found = new Set();
    for (const m of src.matchAll(/\btype:\s*([^,;\n}]{0,120})/g)) {
      for (const q of m[1].matchAll(/'([A-Z][A-Z_0-9]{3,})'/g)) found.add(q[1]);
    }
    return found;
  };
  const allTestDispatched = () => {
    const all = new Set();
    for (const src of Object.values(testSources())) {
      for (const a of dispatchedIn(src)) all.add(a);
    }
    return all;
  };
  const live = [...new Set([...APP.matchAll(/case '([A-Z][A-Z_0-9]+)':/g)].map(m => m[1]))]
    .filter(c => dispatched.has(c));

  // the count on the day this guard was written. A CEILING: lowering it is the
  // work, raising it means a new action shipped with no test through the reducer
  // v20.5: 91 - six scoped clears, death saves and token groups now dispatched
  // v20.7: 87 - the four layer actions now dispatched
  // v23.2: 87 - the two actions the new panel reaches are dispatched in tests
  const KNOWN_UNTESTED = 87;

  test('the scan found the live set', () => {
    assert.ok(live.length > 150, `only ${live.length} live actions found`);
  });

  test('the count of untested live actions has not risen', () => {
    const untested = live.filter(a => !allTestDispatched().has(a));
    assert.ok(untested.length <= KNOWN_UNTESTED,
      `rose from ${KNOWN_UNTESTED} to ${untested.length}: ${untested.slice(0, 6).join(', ')}`);
  });

  test('LEVEL_UP is dispatched by a test, not only its helper', () => {
    // the case that proved the point
    assert.ok(allTestDispatched().has('LEVEL_UP'),
      'the ASI regression could happen again unseen');
  });

  test('and so are the actions recently rewired', () => {
    for (const a of ['ITEM_ACTIVATE', 'ITEM_ATTUNE', 'CONTEST_RESOLVE', 'ENTITY_HP_ADJUST']) {
      assert.ok(allTestDispatched().has(a), `${a} is only covered through a helper`);
    }
  });

  test('the tool reports the same number', () => {
    const out = execFileSync('node', ['tools/list-dead-actions.js'],
      { cwd: ROOT, encoding: 'utf8' });
    const n = Number((out.match(/(\d+) live actions no test dispatches/) || [])[1]);
    const untested = live.filter(a => !allTestDispatched().has(a));
    assert.equal(n, untested.length, 'the tool and the test disagree');
  });

  test('and the table lists them', () => {
    execFileSync('node', ['tools/list-dead-actions.js'], { cwd: ROOT });
    const doc = fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    assert.match(doc, /Live actions no test dispatches/);
  });
});

// ============================================================================
// REPLACE, EXERCISED THROUGH THE REDUCER (v19.6)
// ----------------------------------------------------------------------------
// One of the 100. REPLACE preserves locally hydrated map and layer bytes when a
// broadcast arrives carrying `IMG_SENTINEL` instead of the image - the clause
// its own comment says is "what makes the map layer continue rendering after
// every state_update". A regression there blanks a player's map on every sync,
// and nothing dispatched it.
// ============================================================================
describe('REPLACE keeps hydrated images', () => {
  const { loadApp } = require('./load-app.js');
  const A2 = loadApp();
  const S = '__idb_image__';
  const local = () => ({
    maps: { m: { id: 'm', name: 'Keep', imageUrl: 'data:image/png;base64,AAA' } },
    layers: { m: [{ id: 'l1', imageUrl: 'data:image/png;base64,BBB' }] },
    entities: {}, tokens: {},
  });
  const wire = {
    maps: { m: { id: 'm', name: 'Keep', imageUrl: S } },
    layers: { m: [{ id: 'l1', imageUrl: S }] },
    entities: {}, tokens: {},
  };
  const replace = (from, payload) => A2.reducer(from, { type: 'REPLACE', payload });

  test('a sentinel does not overwrite local map bytes', () => {
    assert.match(replace(local(), wire).maps.m.imageUrl, /^data:/,
      'the player map went blank on a state update');
  });

  test('nor local layer bytes', () => {
    assert.match(replace(local(), wire).layers.m[0].imageUrl, /^data:/);
  });

  test('with no local copy the sentinel is kept as-is', () => {
    const fresh = replace({ maps: {}, layers: {}, entities: {}, tokens: {} }, wire);
    assert.equal(fresh.maps.m.imageUrl, S, 'a sentinel was invented away');
  });

  test('a real incoming url DOES replace the local one', () => {
    // preservation must not mean "never update the image"
    const next = replace(local(), { ...wire,
      maps: { m: { id: 'm', imageUrl: 'data:image/png;base64,CCC' } } });
    assert.match(next.maps.m.imageUrl, /CCC$/);
  });

  test('and the rest of the incoming state is taken', () => {
    const next = replace(local(), { ...wire, entities: { e: { id: 'e', name: 'Pib' } } });
    assert.equal(next.entities.e.name, 'Pib');
  });
});

// ============================================================================
// A VERDICT FOR AN ACTION THAT NO LONGER EXISTS (v24.7)
// ----------------------------------------------------------------------------
// `BUCKET` in list-dead-actions.js holds one triage verdict per dead action.
// ECONOMY_ATTACK's entry outlived its case by a version: a verdict nobody can
// check, reading as triaged work, and nothing noticed. That is the third time
// this shape has turned up - the stale integration-gate condition (§ 11ic) and
// the slack ratchet (§ 11id) were the first two - so it is now fatal.
//
// Tested from a fixture, because a checker that cannot fail is decoration
// (§ 11bz), and this one caught its own author within minutes of being written:
// MODIFIER_CONSUME's entry was left behind when its case was deleted in the
// same pass. (CONTRACT 11ih)
// ============================================================================
describe('The triage table cannot hold a verdict for a deleted case', () => {
  const TOOL = path.join(ROOT, 'tools', 'list-dead-actions.js');
  const run = (dir) => {
    try {
      return { ok: true, out: execFileSync(process.execPath,
        [path.join(dir, 'tools', 'list-dead-actions.js')], { encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) {
      return { ok: false, out: String(e.stdout || ''), err: String(e.stderr || '') };
    }
  };
  // a minimal project the tool can read: app.js, tests/, and a BUCKET we control
  const fixture = (bucketEntries) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'triage-'));
    fs.mkdirSync(path.join(dir, 'tools'));
    fs.mkdirSync(path.join(dir, 'tests'));
    let tool = fs.readFileSync(TOOL, 'utf8');
    tool = tool.replace(/const BUCKET = \{[\s\S]*?\n\};/, `const BUCKET = {${bucketEntries}\n};`);
    fs.writeFileSync(path.join(dir, 'tools', 'list-dead-actions.js'), tool);
    fs.writeFileSync(path.join(dir, 'app.js'),
      "function reducer(s, a) { switch (a.type) { case 'LIVE_ONE': return s; case 'DEAD_ONE': return s; } }\n"
      + "function go(d) { d({ type: 'LIVE_ONE' }); }\n");
    fs.writeFileSync(path.join(dir, 'game-data.js'), '');
    fs.writeFileSync(path.join(dir, 'tests', 'x.test.js'), '');
    return dir;
  };

  test('a clean fixture passes, so the failure below means something', () => {
    const dir = fixture("\n  DEAD_ONE: ['superseded', 'a verdict for a case that exists'],");
    const r = run(dir);
    assert.equal(r.ok, true, `a legitimate verdict was rejected:\n${r.out}${r.err || ''}`);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a verdict for an action with no case fails the build', () => {
    const dir = fixture("\n  NEVER_EXISTED: ['superseded', 'the case this described is gone'],");
    const r = run(dir);
    assert.equal(r.ok, false, 'a verdict nobody can check was accepted');
    assert.match(r.err || r.out, /NEVER_EXISTED/);
    assert.match(r.err || r.out, /no reducer case left/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('and it names every one, not just the first', () => {
    const dir = fixture("\n  GONE_A: ['superseded', 'one'],\n  GONE_B: ['superseded', 'two'],");
    const r = run(dir);
    assert.equal(r.ok, false);
    assert.match(r.err || r.out, /GONE_A/);
    assert.match(r.err || r.out, /GONE_B/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the real project has no stale verdict', () => {
    const r = run(ROOT);
    assert.equal(r.ok, true, `${r.out}${r.err || ''}`);
  });

  test('it is wired into the gate, not left as an optional script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const wired = /list-dead-actions/.test(String(pkg.scripts?.pretest || ''));
    // it is not in pretest today; the suite runs it instead, which is what the
    // tests above rely on. Asserted so the choice is deliberate rather than an
    // oversight: if it moves into pretest, this flips and should be updated.
    assert.equal(wired, false,
      'list-dead-actions is in pretest now - good, but update this test');
  });
});
