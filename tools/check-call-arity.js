#!/usr/bin/env node
'use strict';
// check-call-arity.js - a call that passes MORE arguments than the function
// declares.
//
// WHY THIS EXISTS. Two versions running found the same mistake in a new place
// each time: a function called as if it had a different signature.
//
//   v25.7  spellRequirementsCheck(state, { casterId, spell })
//          against      spellRequirementsCheck(caster, spell, opts)
//   v25.8  coverBetween(state, from, to, token)          (twice)
//          against      coverBetween(origin, target, opts)
//          entitySaveAdvMode(entity, ability)
//          against      entitySaveAdvMode(entity)
//
// None of them threw. JavaScript drops a surplus argument and fills a missing
// one with undefined, and every one of these functions defends itself against
// odd input, so each returned a plausible, wrong answer: requirements always
// met, cover always "none", a save never at disadvantage. The cover calls hid
// behind total cover for a fireball, the save call hid a Restrained creature's
// disadvantage, and nothing was ever red.
//
// A name-based check (an argument called `state` landing on a parameter called
// `caster`) was tried first and was the wrong tool: it reported 43 false
// positives and missed all three cover calls, because a parameter named
// `origin` says nothing about what kind of thing it is. Counting is blunt but
// it is objective, and on this codebase it is almost silent. Of the four
// mistakes above it catches three - every one that passed a SURPLUS argument.
// The v25.7 call passed too FEW, which this deliberately does not flag: an
// omitted trailing parameter is how optional arguments work, and flagging it
// would bury the signal.
//
// Scope, deliberately narrow so every report is worth reading:
//   - top-level `function NAME(...)` declarations in app.js only
//   - a declaration with a rest parameter takes any number, so is skipped
//   - commas are counted at the top level of the argument list only, so
//     `f(a, { b, c }, [d, e])` is three arguments
//   - a call whose name sits inside a `//` comment is ignored
//
// Exits non-zero on any finding. There is no allowlist: a call that means to
// pass more arguments than the function reads is a call to fix, not to excuse.
// (CONTRACT 11is)
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'app.js');
const src = fs.readFileSync(FILE, 'utf8');

// Split a parameter or argument list on TOP-LEVEL commas, respecting nesting
// and string / template literals.
function splitTop(str) {
  const out = [];
  let depth = 0, cur = '', q = null;
  for (let i = 0; i < str.length; i += 1) {
    const c = str[i];
    if (q) {
      cur += c;
      if (c === '\\') { cur += str[i + 1] || ''; i += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; cur += c; continue; }
    if ('([{'.includes(c)) depth += 1;
    if (')]}'.includes(c)) depth -= 1;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out.map(s => s.trim()).filter(Boolean);
}

// The text between a `(` at index i and its matching `)`.
function balanced(str, i) {
  let depth = 0, q = null;
  for (let j = i; j < str.length; j += 1) {
    const c = str[j];
    if (q) {
      if (c === '\\') { j += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '(') depth += 1;
    if (c === ')') {
      depth -= 1;
      if (depth === 0) return str.slice(i + 1, j);
    }
  }
  return null;
}

// Is column `col` of this line inside a `//` comment? Quotes are tracked from
// the start of the line, which is enough for the one-line comments this needs.
function inLineComment(line, col) {
  let q = null;
  for (let i = 0; i < col && i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '\\') { i += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && line[i + 1] === '/') return true;
  }
  return false;
}

function scan(text) {
  const fns = new Map();
  for (const m of text.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
    const inner = balanced(text, m.index + m[0].length - 1);
    if (inner == null) continue;
    const params = splitTop(inner);
    fns.set(m[1], { n: params.length, rest: params.some(p => p.startsWith('...')) });
  }
  const lines = text.split('\n');
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') lineStarts.push(i + 1);
  const lineOf = (idx) => {
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= idx) lo = mid; else hi = mid - 1;
    }
    return lo;
  };
  const hits = [];
  for (const m of text.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const f = fns.get(m[1]);
    if (!f || f.rest) continue;
    if (/function\s*$/.test(text.slice(Math.max(0, m.index - 9), m.index))) continue;
    const li = lineOf(m.index);
    if (inLineComment(lines[li], m.index - lineStarts[li])) continue;
    const inner = balanced(text, m.index + m[0].length - 1);
    if (inner == null) continue;
    const got = splitTop(inner).length;
    if (got > f.n) {
      hits.push({ line: li + 1, name: m[1], got, want: f.n, text: lines[li].trim().slice(0, 140) });
    }
  }
  return { hits, declared: fns.size };
}

const { hits, declared } = scan(src);
if (hits.length) {
  console.error(`FAIL: ${hits.length} call(s) pass more arguments than the function declares`);
  console.error('      (the surplus is silently dropped - it usually means the caller expects a');
  console.error('       different signature, and gets a plausible wrong answer instead of an error)');
  for (const h of hits) {
    console.error(`      - ${path.basename(FILE)}:${h.line}  ${h.name} takes ${h.want}, given ${h.got}`);
    console.error(`        ${h.text}`);
  }
  process.exit(1);
}
console.log(`OK: no call passes more arguments than its function declares (${declared} functions checked)`);
