#!/usr/bin/env node
'use strict';
// check-design-tokens.js - the stylesheet must theme, and it must be legible.
//
// Two rules, both learned from drift that had already happened:
//
// 1. NO PALETTE LITERALS. Newer combat, dock, workflow and mobile rules hard
//    coded the DARK theme's gold (#c9a34a, and rgba(201,163,74,...)). A literal
//    cannot be recoloured, so the other 11 themes only half applied - the
//    surfaces a player looks at most stayed gold whatever they picked.
//    Semantic tokens (--accent, --critical, --warning ...) are derived per
//    theme, so a rule that uses them themes for free.
//
// 2. NO TINY FAINT TEXT. 81 rules set type below 10px and 85 combined type
//    under 12px with opacity under 0.75. Either alone is a choice; together
//    they are unreadable on a projector, a tablet or any light theme.
//
// The check is on styles.css only. Inline styles in app.js are a separate and
// larger problem, recorded in CONTRACT rather than enforced here.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// v26.94: the files can be pointed elsewhere so the tests can plant a
// literal in a copy and watch this check fail on it.
const CSS_PATH = process.env.DESIGN_TOKENS_CSS || path.join(ROOT, 'styles.css');
const APP_PATH = process.env.DESIGN_TOKENS_APP || path.join(ROOT, 'app.js');
const CSS = fs.readFileSync(CSS_PATH, 'utf8');
// A stylesheet-only fixture has no app.js; section 5 then has nothing to read.
const APP = fs.existsSync(APP_PATH) ? fs.readFileSync(APP_PATH, 'utf8') : null;

// Everything above the type scale is the token DEFINITIONS: literals are the
// point there. Everything below is rules, which must use the tokens.
const defsEnd = CSS.indexOf('--fs-xs:');
const bodyStart = defsEnd > 0 ? CSS.indexOf('\n', defsEnd) : 0;
const body = CSS.slice(bodyStart);
const lineOf = (idx) => CSS.slice(0, bodyStart + idx).split('\n').length;

const problems = [];

// --- 1. palette literals ----------------------------------------------------
const BANNED = [
  [/#c9a34a/gi, '#c9a34a', 'var(--accent)'],
  [/#d9b45a/gi, '#d9b45a', 'var(--accent)'],
  [/#f0c98a/gi, '#f0c98a', 'var(--accent-strong)'],
  [/rgba\(201, ?163, ?74/gi, 'rgba gold', 'color-mix(in srgb, var(--accent) N%, transparent)'],
];
for (const [re, name, fix] of BANNED) {
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(body)) !== null) {
    problems.push(`styles.css:${lineOf(m.index)}  hardcoded ${name} - use ${fix}`);
  }
}

// --- 2. font sizes come from the scale --------------------------------------
// 723 declarations carried 44 distinct values. They are rungs now. Display type
// above 24px stays literal: a hero number is bespoke by nature and a scale that
// tried to cover it would stop being small.
const FS_TOKENS = new Set(
  [...CSS.matchAll(/(--fs-[\w-]+):/g)].map((m) => m[1]));
for (const m of body.matchAll(/font-size:\s*([0-9.]+)(px|rem)/g)) {
  const px = parseFloat(m[1]) * (m[2] === 'px' ? 1 : 16);
  if (px > 24) continue;
  problems.push(`styles.css:${lineOf(m.index)}  font-size: ${m[1]}${m[2]} is a literal - use a --fs-* rung`);
}
for (const m of body.matchAll(/font-size:\s*var\((--fs-[\w-]+)\)/g)) {
  if (!FS_TOKENS.has(m[1])) {
    problems.push(`styles.css:${lineOf(m.index)}  ${m[1]} is not a defined rung`);
  }
}

// --- 3. tiny and faint ------------------------------------------------------
for (const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const decls = m[2];
  const lit = decls.match(/font-size:\s*([0-9.]+)(px|rem)/);
  const tok = decls.match(/font-size:\s*var\((--fs-[\w-]+)\)/);
  if (!lit && !tok) continue;
  // a rung has to be resolved back to pixels before it can be judged
  const px = lit
    ? parseFloat(lit[1]) * (lit[2] === 'px' ? 1 : 16)
    : (() => {
      const d = CSS.match(new RegExp(`${tok[1]}:\\s*([0-9.]+)rem`));
      return d ? parseFloat(d[1]) * 16 : 16;
    })();
  const sel = m[1].trim().replace(/\s+/g, ' ').slice(0, 48);
  const line = lineOf(m.index);
  // v26.89: the floor is 12px. The 10px and 11px rungs are retired.
  if (px < 12) {
    problems.push(`styles.css:${line}  ${sel} is ${px}px - nothing goes below 12px (var(--fs-xs))`);
  }
  const om = decls.match(/opacity:\s*([0-9.]+)/);
  if (px < 12 && om && parseFloat(om[1]) < 0.75) {
    problems.push(`styles.css:${line}  ${sel} is ${px}px at opacity ${om[1]} - tiny AND faint`);
  }
}

// --- 4. counters, badges and pips theme (v26.94) ---------------------------
// HP bars, spell-slot pips, condition pills, the temp-HP and concentration
// badges and the HUD's action-economy pips were the dark theme's hex in every
// theme. A counter is the thing a player reads most, so in a counter, badge
// or pip rule every colour is a token. Two exceptions: black depth in a
// shadow (it is depth, not palette), and a rule that says
// `/* token-exempt: why */`, for colour that sits on something the theme does
// not own (a token's own colour).
const COUNTER_SELECTOR = /(hp|slot|pip|init|move|cond|econ|badge|count|resource|charge|exh|death|conc|turn|temp|hud-|status-|res-pill|hd-die|sb-spent|roster-|tok-pending|acin-die)/i;
const COLOUR_PROP = /^(color|background(-color|-image)?|border(-[a-z]+)*(-color)?|outline(-color)?|fill|stroke|box-shadow|text-shadow)$/;
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;
const isBlack = (lit) => /^#0{3}(0{3})?$/.test(lit) || /^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*[,)]/.test(lit);
for (const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (!COUNTER_SELECTOR.test(sel) || sel.startsWith('@')) continue;
  if (/token-exempt/.test(m[2])) continue;
  const decls = m[2].replace(/\/\*[\s\S]*?\*\//g, '');
  for (const d of decls.split(';')) {
    const i = d.indexOf(':');
    if (i < 0) continue;
    const prop = d.slice(0, i).trim();
    if (!COLOUR_PROP.test(prop)) continue;
    for (const lit of d.slice(i + 1).match(COLOUR_LITERAL) || []) {
      if (/shadow/.test(prop) && isBlack(lit)) continue;
      problems.push(`styles.css:${lineOf(m.index)}  ${sel.replace(/\s+/g, ' ').slice(0, 48)} { ${prop} } has ${lit} - counters use tokens (--critical, --positive, --cond-* ...)`);
    }
  }
}

// --- 5. condition colours and inline counter colours (v26.94) ---------------
// CONDITION_COLORS paints every condition pill and token chip; each value is a
// `--cond-*` token that styles.css defines. And a counter element in app.js
// may not carry a colour literal in its inline style.
const condBlock = APP === null ? 'skip' : APP.match(/const CONDITION_COLORS = \{([\s\S]*?)\n\};/);
if (condBlock === 'skip') {
  // nothing to check
} else if (!condBlock) {
  problems.push('app.js  CONDITION_COLORS not found');
} else {
  for (const m of condBlock[1].matchAll(/'([^']+)':\s*'([^']*)'/g)) {
    const tok = m[2].match(/^var\((--cond-[\w-]+)\)$/);
    if (!tok) problems.push(`app.js  CONDITION_COLORS['${m[1]}'] is ${m[2]} - use var(--cond-*)`);
    else if (!new RegExp(`${tok[1]}:`).test(CSS)) problems.push(`app.js  CONDITION_COLORS['${m[1]}'] uses ${tok[1]}, which styles.css does not define`);
  }
}
(APP || '').split('\n').forEach((line, i) => {
  const cls = line.match(/className=(?:"([^"]*)"|\{`([^`]*)`\})/);
  if (!cls || !COUNTER_SELECTOR.test(cls[1] || cls[2])) return;
  const st = line.match(/style=\{\{([^}]*)\}\}/);
  if (!st) return;
  for (const lit of st[1].match(COLOUR_LITERAL) || []) {
    problems.push(`app.js:${i + 1}  inline ${lit} on a counter (${(cls[1] || cls[2]).slice(0, 32)}) - use a token`);
  }
});

if (problems.length) {
  console.error(`FAIL: ${problems.length} design-token problem(s).\n`);
  for (const p of problems.slice(0, 30)) console.error(`  ${p}`);
  if (problems.length > 30) console.error(`  ... and ${problems.length - 30} more`);
  process.exit(1);
}
console.log('OK: palette and type both come from tokens');
