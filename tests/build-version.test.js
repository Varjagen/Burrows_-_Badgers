'use strict';
// ============================================================================
// THE BUILD MARKER (v9.62)
// ----------------------------------------------------------------------------
// Beta testers reported two issues that were ALREADY FIXED in v9.61 - the level
// stepper and the roll-to-reveal animation. Both were implemented, documented
// and covered by 27 passing tests before the report arrived.
//
// Neither they nor I could tell which build they were running, because nothing
// in the interface said. That ambiguity cost a round trip, and would have cost
// more if I had "fixed" working code on the strength of the report.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const CONTRACT = fs.readFileSync(path.join(__dirname, '..', 'CONTRACT.md'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

function textOf(node) {
  const out = [];
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.children) walk(x.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}

// ============================================================================
describe('The build says what it is', () => {
  test('a version constant exists', () => {
    assert.match(SRC, /const APP_VERSION = "[0-9]+\.[0-9]+"/,
      'nothing identifies the build');
  });
  test('and it is shown beside the app name', () => {
    assert.match(SRC, /v\{APP_VERSION\}/, 'the version is not displayed anywhere');
  });
  test('in every interface, not just one', () => {
    const shown = (SRC.match(/v\{APP_VERSION\}/g) || []).length;
    assert.ok(shown >= 2, `only ${shown} interface shows the version`);
  });
  test('it is styled to be unobtrusive but present', () => {
    assert.match(CSS, /\.app-version \{/);
  });
  test('and titled, so a tester knows to quote it', () => {
    assert.match(SRC, /title="Build version[^"]*report/);
  });
  test('the constant matches the newest documented version', () => {
    // v10.0: this matched `v(9\.[0-9]+)` and compared only the MINOR number, so
    // the first major rollover failed it - 10.0 read as minor 0, "less than"
    // 9.99. Versions are compared as (major, minor) pairs now.
    const parse = (v) => v.split('.').map(Number);
    const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]);
    const declared = parse(SRC.match(/const APP_VERSION = "([0-9]+\.[0-9]+)"/)[1]);
    const documented = [...CONTRACT.matchAll(/\(v([0-9]+\.[0-9]+)\)/g)]
      .map(m => parse(m[1]))
      .sort(cmp)
      .pop();
    assert.ok(documented, 'no versioned CONTRACT entries found at all');
    assert.ok(cmp(declared, documented) >= 0,
      `APP_VERSION is ${declared.join('.')} but CONTRACT documents up to ${documented.join('.')}`);
  });

  test('and the newest CONTRACT entry is not left behind by a bump', () => {
    const parse = (v) => v.split('.').map(Number);
    const declared = parse(SRC.match(/const APP_VERSION = "([0-9]+\.[0-9]+)"/)[1]);
    const documented = [...CONTRACT.matchAll(/\(v([0-9]+\.[0-9]+)\)/g)].map(m => parse(m[1]));
    assert.ok(documented.some(d => d[0] === declared[0] && d[1] === declared[1]),
      `nothing in CONTRACT.md documents v${declared.join('.')}`);
  });

  test('the comparison survives a major rollover', () => {
    // the bug this replaced, asserted directly
    const parse = (v) => v.split('.').map(Number);
    const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]);
    assert.ok(cmp(parse('10.0'), parse('9.99')) > 0, '10.0 must outrank 9.99');
    assert.ok(cmp(parse('9.9'), parse('9.10')) < 0, '9.10 must outrank 9.9');
  });
});

// ============================================================================
describe('The two reported issues were ALREADY fixed', () => {
  // re-verified here so a future regression is caught, and so the record shows
  // what was checked rather than asserted
  const builder = (over = {}) => {
    const tree = H.renderTree(get('NewCharacterBuilder'), {
      playerName: 'Rowan', busy: false, onCancel: () => {}, onCreate: () => {},
      onRoll: () => {}, ...over });
    return { tree, text: () => textOf(tree),
      find: (p) => tree.root.findAll(p, { deep: true }), done: () => tree.unmount() };
  };

  test('the level control is a stepper, not a bare number field', () => {
    const m = builder();
    const steps = m.find(n => n.props?.className === 'level-step');
    assert.equal(steps.length, 2, 'there are no stepper buttons');
    m.done();
  });
  test('its buttons are 44px - a real tap target', () => {
    assert.match(CSS, /\.level-step \{[^}]*min-width: 44px/);
    assert.match(CSS, /\.level-step \{[^}]*min-height: 44px/);
  });
  test('the field asks for a numeric keypad', () => {
    const m = builder();
    const input = m.find(n => String(n.props?.className || '').includes('level-value'))[0];
    assert.equal(input.props.inputMode, 'numeric');
    assert.equal(input.props.type, 'text', 'a number input brings tiny spinner arrows');
    m.done();
  });
  test('both stepper buttons are labelled', () => {
    const m = builder();
    for (const b of m.find(n => n.props?.className === 'level-step')) {
      assert.ok(b.props['aria-label'], 'a stepper button with no accessible name');
    }
    m.done();
  });
  test("the DM's pre-rolled values are NOT shown before rolling", () => {
    const m = builder({ statPool: [15, 14, 13, 12, 10, 8] });
    const shown = m.text();
    const leaked = [15, 14, 13, 12, 10, 8].filter(v => new RegExp(`\\b${v}\\b`).test(shown));
    isEmpty(leaked, `values handed over without a roll: ${leaked.join(', ')}`);
    m.done();
  });
  test('an unrevealed slot offers a Roll button instead', () => {
    const tree = H.renderTree(get('RollSlot'),
      { label: 'Value 1', value: null, reveal: 15, onResult: () => {}, locked: false });
    assert.match(textOf(tree), /Roll/);
    assert.equal(/\b15\b/.test(textOf(tree)), false, 'the total is visible before rolling');
    tree.unmount();
  });
  test('and a self-rolled slot starts empty too', () => {
    const tree = H.renderTree(get('RollSlot'),
      { label: 'Value 1', value: null, onResult: () => {}, locked: false });
    assert.match(textOf(tree), /Roll/);
    tree.unmount();
  });
  test('the roll animation is honest about its total', () => {
    // `diceForTotal` works backwards, so the faces shown really do add up
    for (const total of [8, 10, 12, 15, 17, 18]) {
      const dice = A.diceForTotal(total);
      const top3 = [...dice].sort((a, b) => a - b).slice(1);
      assert.equal(top3.reduce((a, b) => a + b, 0), total,
        `the dice for ${total} do not add up`);
    }
  });
});
