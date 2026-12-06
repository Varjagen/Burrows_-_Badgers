#!/usr/bin/env node
'use strict';
// check-ruleset-branches.js - the engine never branches on an edition (v26.108).
//
// One engine, two rulesets: every rule that the 2014 and 2024 rules do
// differently is a module of a ruleset object in rulesets.js, and the engine
// asks the table's ruleset (`rules(state)`, `activeRules()`). A comparison
// against an edition anywhere else is a second, hidden place a rule lives, so
// this check fails the build on one. Outside rulesets.js it rejects:
//   * reading `.rulesVersion`, `.ruleset` or `.edition` (or `['rulesVersion']`)
//     off anything - writing one is allowed;
//   * an edition literal ('2014', '2024', 'dnd5e-2014', 'dnd5e-2024', in any
//     quotes) beside ===, !==, == or !=, after `case`, or inside .includes(
//     or .test( / a regex like /2014/.
// A line that must do one of these anyway says why with `// ruleset-ok: <why>`.
// Run on source text only: app.js (not its build), game-data.js,
// spell-schema.js and index.html. `--text <file>` checks one file as if it
// were app.js, which is how the test proves the check fails on a planted
// comparison.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILES = ['app.js', 'game-data.js', 'spell-schema.js', 'index.html'];
const ED = String.raw`(?:dnd5e-)?20(?:14|24)`;
const Q = String.raw`['"\x60]`;
const RULES = [
  { what: 'reads an edition field', re: /\??\.(rulesVersion|ruleset|edition)\b(?!\s*=(?!=))/ },
  { what: 'reads an edition field', re: /\[\s*['"`](rulesVersion|ruleset|edition)['"`]\s*\](?!\s*=(?!=))/ },
  { what: 'compares an edition literal', re: new RegExp(String.raw`(===|!==|==|!=)\s*${Q}${ED}${Q}`) },
  { what: 'compares an edition literal', re: new RegExp(String.raw`${Q}${ED}${Q}\s*(===|!==|==|!=)`) },
  { what: 'switches on an edition literal', re: new RegExp(String.raw`\bcase\s+${Q}${ED}${Q}`) },
  { what: 'tests for an edition', re: new RegExp(String.raw`\.includes\(\s*${Q}${ED}${Q}`) },
  { what: 'tests for an edition', re: new RegExp(String.raw`/${ED}/[gimsuy]*\.test\(`) },
];
const ALLOW = /\/\/\s*ruleset-ok:\s*\S/;

// Comments are blanked before the scan, so a comment that names an edition is
// not a branch. JavaScript is parsed (the same @babel/parser the build uses),
// so a `/*` inside a string or a regex cannot hide the code after it; any
// other file has its // line comments dropped.
function blankComments(text, name) {
  if (!/\.js$/.test(name)) return text.split('\n').map((l) => l.replace(/(^|[^:'"`\\])\/\/.*$/, '$1')).join('\n');
  const { parse } = require('@babel/parser');
  const ast = parse(text, { sourceType: 'script', plugins: ['jsx'], errorRecovery: true });
  const chars = text.split('');
  for (const c of ast.comments || []) {
    for (let i = c.start; i < c.end; i++) if (chars[i] !== '\n') chars[i] = ' ';
  }
  return chars.join('');
}

function checkText(text, name) {
  const problems = [];
  const rawLines = text.split('\n');
  blankComments(text, name).split('\n').forEach((code, i) => {
    const raw = rawLines[i] || '';
    if (ALLOW.test(raw)) return;
    for (const r of RULES) {
      if (r.re.test(code)) { problems.push(`${name}:${i + 1}: ${r.what}: ${raw.trim().slice(0, 120)}`); break; }
    }
  });
  return problems;
}

function main(argv) {
  const ti = argv.indexOf('--text');
  const targets = ti >= 0 ? [[argv[ti + 1], 'app.js']] : FILES.map((f) => [path.join(ROOT, f), f]);
  const problems = [];
  for (const [file, name] of targets) {
    if (!fs.existsSync(file)) continue;
    problems.push(...checkText(fs.readFileSync(file, 'utf8'), name));
  }
  if (problems.length) {
    console.error(`check-ruleset-branches: ${problems.length} place(s) branch on an edition outside rulesets.js.`);
    console.error('Ask the ruleset instead (rules(state) / activeRules()); see CONTRACT 11mz.');
    for (const p of problems) console.error('  ' + p);
    return 1;
  }
  console.log(`check-ruleset-branches: OK (${targets.length} file(s); editions are named only in rulesets.js)`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { checkText };
