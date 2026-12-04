'use strict';
// ============================================================================
// THE DIGIT THE SPINNER ATE (v9.84)
// ----------------------------------------------------------------------------
// On the Abilities tab a DEX of 13 rendered as "1".
//
// `.ability-score` set `width: 46px` and left the global input padding of
// 7px 10px in place. Border-box, that is 24px of content. A number input's
// spin buttons live INSIDE that content box and reserve ~15px whether or not
// they are painted - Chrome only draws them on hover but always keeps the
// room. 9px remained, which is one digit at 0.9rem monospace.
//
// The arithmetic is the bug, so these tests do the arithmetic. A future width
// or padding change that leaves a numeric field unable to hold its own maximum
// value fails here rather than in a DM's session.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const RAW = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
// comments carry stray words and would be swallowed into the selector
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, '');

// --- a very small CSS reader: last declaration of a property for a selector --
function ruleBodies(selector) {
  const out = [];
  const re = /([^{}]+)\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(CSS))) {
    const sels = m[1].split(',').map(s => s.trim());
    if (sels.includes(selector)) out.push(m[2]);
  }
  return out;
}
function declared(selector, prop) {
  let value = null;
  for (const body of ruleBodies(selector)) {
    const re = new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`, 'g');
    let d;
    while ((d = re.exec(body))) value = d[1].replace('!important', '').trim();
  }
  return value;
}
const px = (v) => {
  const m = v == null ? null : String(v).match(/(-?\d+(?:\.\d+)?)px/);
  return m ? Number(m[1]) : null;   // null, not NaN, so `??` can fall through
};

// The global input rule is the default every field inherits.
const GLOBAL_PAD_X = px(declared('input', 'padding')?.split(/\s+/)[1]) ?? 10;
const GLOBAL_BORDER = 1;

// Horizontal padding actually in force for a selector.
function padX(selector) {
  const p = declared(selector, 'padding');
  if (!p) return GLOBAL_PAD_X;
  const parts = p.split(/\s+/);
  return px(parts.length > 1 ? parts[1] : parts[0]);
}
// A number input's spin buttons sit inside the content box. Chrome paints them
// only on hover but reserves the room always, so they cost ~15px unless the
// stylesheet suppresses them.
const SPINNERS_SUPPRESSED =
  /input\[type="number"\]::-webkit-inner-spin-button \{[^}]*-webkit-appearance: none/.test(CSS);
const SPINNER_COST = SPINNERS_SUPPRESSED ? 0 : 15;

// Room left for text, in px, given border-box sizing.
function contentBox(selector, widthPx) {
  return widthPx - 2 * GLOBAL_BORDER - 2 * padX(selector) - SPINNER_COST;
}
// Monospace digits are ~0.6em; 1rem is 16px.
const remPx = (v) => (String(v).includes('rem') ? parseFloat(v) * 16 : px(v));
function digitsFit(selector, widthPx, fontSize) {
  return contentBox(selector, widthPx) / (0.6 * remPx(fontSize));
}

describe('A number field is wide enough for the number', () => {
  test('the global input padding is what a narrow field must budget for', () => {
    assert.equal(Number.isFinite(GLOBAL_PAD_X), true, 'no global input padding found');
    assert.ok(GLOBAL_PAD_X >= 6, 'the premise has changed - re-check the field widths below');
  });

  test('an ability score holds two digits - scores run to 30', () => {
    const w = px(declared('.ability-score', 'width')) ?? px(declared('.ability-score', 'max-width'));
    const fits = digitsFit('.ability-score', w, declared('.ability-score', 'font-size'));
    assert.ok(fits >= 2, `only ${fits.toFixed(1)} digits fit in the ability score field`);
  });

  test('and it did NOT before the padding was cut', () => {
    // the shipped-before geometry, kept as the record of what failed
    const before = 46 - 2 * GLOBAL_BORDER - 2 * GLOBAL_PAD_X;   // 24px content
    const afterSpinner = before - 15;                            // ~9px
    assert.ok(afterSpinner < 0.6 * 14.4 * 2,
      'the original geometry would have fitted two digits, so this was not the bug');
  });

  test('a proficiency bonus field holds two digits', () => {
    const w = px(declared('.prof-pb', 'width'));
    const fits = digitsFit('.prof-pb', w, '12px');
    assert.ok(fits >= 2, `only ${fits.toFixed(1)} digits fit in the proficiency bonus field`);
  });

  test('the ability score width flexes rather than being pinned', () => {
    assert.equal(declared('.ability-score', 'width'), '100%',
      'a fixed width cannot adapt to a narrow sheet');
    assert.ok(px(declared('.ability-score', 'max-width')) >= 46, 'the cap is tighter than before');
    assert.equal(declared('.ability-score', 'min-width'), '0', 'the field cannot shrink in its grid');
  });
});

describe('Spin buttons no longer eat the content box', () => {
  test('number inputs are suppressed globally, not one rule at a time', () => {
    assert.match(CSS, /input\[type="number"\] \{[^}]*appearance: textfield/,
      'nothing stops Firefox reserving spinner space');
    assert.match(CSS, /input\[type="number"\]::-webkit-inner-spin-button \{[^}]*-webkit-appearance: none/,
      'nothing stops WebKit reserving spinner space');
  });

  test('the suppression is global, so a narrow field cannot reintroduce the bug', () => {
    // the rule must not be nested behind a component class
    const global = /(?:^|\n)\s*input\[type="number"\]::-webkit-inner-spin-button/.test(CSS);
    assert.equal(global, true, 'the spinner rule is scoped to one component');
  });
});

describe('The read-only score matches the editable one', () => {
  test('a span is given a box, or its width declaration does nothing', () => {
    assert.match(CSS, /span\.ability-score \{[^}]*display: inline-block/,
      'width on an inline span is ignored, so the two forms differ in size');
  });
});

describe('The other narrow numeric fields on the sheet still fit', () => {
  const cases = [
    ['.spell-num', 52, '12px', 2],
    ['.csheet-ability-score', 44, '12px', 2],
  ];
  for (const [sel, w, font, need] of cases) {
    test(`${sel} holds ${need} digits`, () => {
      const width = px(declared(sel, 'width')) ?? w;
      const fits = digitsFit(sel, width, declared(sel, 'font-size') || font);
      assert.ok(fits >= need, `${sel}: only ${fits.toFixed(1)} digits fit`);
    });
  }
});
