'use strict';
// ============================================================================
// "LEVEL 23 OF 3" (v9.89)
// ----------------------------------------------------------------------------
// The dock's spell panel shipped in v9.52 with NO STYLESHEET. Not a thin one - // `.spellbook`, `.spellbook-row`, `.spellbook-group-head`, `.spellbook-meta`
// and `.tag` had no rule anywhere in styles.css.
//
// Two things followed. `.spellbook-row` is a bare <button>, so it rendered with
// the browser's default light-grey chrome inside a dark panel. And the group
// header put "Level 2" and "3 of 3" in adjacent spans with no gap and no
// styling, so they abutted: a player read "Level 23 of 3".
//
// A test that asserts a class name exists in the CSS would have passed against
// the broken panel the moment anyone added one empty rule. These assert the
// properties that actually prevent the collision - a separating layout, and a
// readout that carries its own words so it cannot be misread wherever it lands.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const label = get('spellSlotSummaryLabel');
const model = get('spellListModel');

// A level-3 Wizard: 4 first-level and 2 second-level slots by the 2014 table.
// One second-level slot is spent, so the readout must read "1 of 2".
const CASTER = (over = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', level: 3, class: 'Wizard',
  classes: [{ class: 'Wizard', level: 3 }],
  stats: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
  hp: { current: 18, max: 18 }, conditions: [], exhaustion: 0,
  spellSlotsUsed: { 2: 1 },
  spellbook: [
    { id: 's0', name: 'Fire Bolt', level: 0, school: 'Evocation', range: 120,
      castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' }, components: { verbal: true, somatic: true } },
    { id: 's2', name: 'Misty Step', level: 2, school: 'Conjuration', range: 0,
      castingTime: { type: 'bonus', amount: 1, unit: 'bonus action', trigger: '' }, components: { verbal: true } },
  ],
  ...over,
});
const state = (e = CASTER()) => ({ entities: { pc: e }, tokens: {}, chat: [] });

const groupOf = (m, level) => m.groups.find(g => g.level === level);

// ============================================================================
describe('The slot readout says what the numbers mean', () => {
  test('a full set reads as a sentence, not a pair of numbers', () => {
    assert.equal(label(3, 3), '3 of 3 slots left');
  });

  test('one slot is singular', () => {
    assert.equal(label(1, 1), '1 of 1 slot left');
  });

  test('an exhausted level still names the total', () => {
    assert.equal(label(0, 3), '0 of 3 slots left',
      'a player needs to know how many come back on a rest');
  });

  test('a level with no slots at all does not claim "0 of 0"', () => {
    assert.equal(label(0, 0), 'no slots');
  });

  test('the readout can never be mistaken for part of the level label', () => {
    // this is the actual regression: "Level 2" + "3 of 3" = "Level 23 of 3"
    for (const [l, m] of [[3, 3], [1, 3], [0, 3], [1, 1]]) {
      const joined = `Level 2${label(l, m)}`;
      assert.match(joined, /Level 2[a-z0-9]/i);
      assert.ok(/^Level 2(no|\d+ of)/.test(joined) === false || /slot/.test(joined),
        'the readout carries no words to disambiguate it');
    }
    // concretely: whatever it is jammed against, "slots left" is still there
    assert.match(`Level 2${label(3, 3)}`, /slots left$/);
  });
});

// ============================================================================
describe('The model hands the panel a ready-made label', () => {
  test('a leveled group carries one', () => {
    const g = groupOf(model(state(), 'pc', { query: '' }), 2);
    assert.ok(g, 'the level 2 group is missing');
    assert.equal(g.slots.label, '1 of 2 slots left', 'one of the two slots was spent');
  });

  test('cantrips have no slot readout at all', () => {
    const g = groupOf(model(state(), 'pc', { query: '' }), 0);
    assert.equal(g.slots, null, 'cantrips do not consume slots');
  });

  test('the raw numbers are still there for anything that wants them', () => {
    const g = groupOf(model(state(), 'pc', { query: '' }), 2);
    assert.equal(g.slots.left, 1);
    assert.equal(g.slots.max, 2);
  });
});

// ============================================================================
describe('The row no longer prints raw internal values', () => {
  const rowFor = (name) => {
    const m = model(state(), 'pc', { query: '' });
    for (const g of m.groups) {
      const r = g.spells.find(s => s.name === name);
      if (r) return r;
    }
    return null;
  };

  test('a bonus-action spell says so, not the bare key "bonus"', () => {
    assert.equal(rowFor('Misty Step').castingTimeLabel, 'bonus action');
  });

  test('a range of 0 does not render as "0 ft"', () => {
    assert.equal(/^0 ft/.test(rowFor('Misty Step').rangeLabel), false);
  });

  test('and a MISSING range does not render as "null ft"', () => {
    const e = CASTER();
    e.spellbook = [{ id: 'x', name: 'Odd', level: 1, school: 'Evocation',
      castingTime: { type: 'action' }, components: {} }];
    const m = model(state(e), 'pc', { query: '' });
    const r = m.groups[0].spells[0];
    assert.equal(/null|undefined|NaN/.test(r.rangeLabel), false, `got "${r.rangeLabel}"`);
  });
});

// ============================================================================
describe('The panel has a stylesheet at all', () => {
  // it had none; every assertion here failed before v9.89
  for (const sel of ['.spellbook', '.spellbook-group-head', '.spellbook-meta',
    '.spellbook-slots', '.spellbook-name']) {
    test(`${sel} is styled`, () => {
      assert.ok(CSS.includes(`${sel} {`) || CSS.includes(`${sel}\n`),
        `${sel} has no rule; the panel falls back to browser defaults`);
    });
  }

  test('the row undoes the browser button chrome', () => {
    const rule = CSS.match(/button\.spellbook-row \{([^}]*)\}/);
    assert.ok(rule, 'the row is a <button> with no rule - it renders light grey on dark');
    for (const prop of ['background', 'border', 'color', 'font', 'text-align', 'cursor']) {
      assert.match(rule[1], new RegExp(`${prop}:`), `${prop} is left at the browser default`);
    }
  });

  test('the header SEPARATES its two ends rather than trusting them not to meet', () => {
    const rule = CSS.match(/\.spellbook-group-head \{([^}]*)\}/)[1];
    assert.match(rule, /display: flex/);
    assert.match(rule, /justify-content: space-between/);
    assert.match(rule, /gap:/, 'with no gap, a wrap puts the two spans back together');
  });

  test('the meta values are separated too', () => {
    assert.match(CSS, /\.spellbook-meta > span \+ span::before \{[^}]*content: '·'/,
      'four adjacent spans with no separator is the same bug in a different row');
  });

  test('the row is keyboard-focusable in a visible way', () => {
    assert.match(CSS, /button\.spellbook-row:focus-visible \{[^}]*outline:/);
  });
});

// ============================================================================
describe('It renders', () => {
  test('the panel mounts and shows the readout in words', () => {
    const tree = H.renderTree(get('SpellListPanel'), {
      state: state(), entityId: 'pc', onCast: () => {} });
    const html = JSON.stringify(tree.toJSON() ?? '');
    assert.match(html, /1 of 2 slots left/, 'the readout is not rendered');
    assert.match(html, /spellbook-group-label/, 'the label has no element of its own');
    tree.unmount();
  });

  test('the level label and the readout are in SEPARATE elements', () => {
    const tree = H.renderTree(get('SpellListPanel'), {
      state: state(), entityId: 'pc', onCast: () => {} });
    const heads = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('spellbook-group-head'), { deep: true });
    assert.ok(heads.length > 0);
    for (const h of heads) {
      const kids = (h.children || []).filter(c => typeof c !== 'string');
      assert.ok(kids.length >= 1, 'the header collapsed into one text node');
    }
    tree.unmount();
  });
});

// ============================================================================
// THE NAMELESS SPELL (v10.3)
// ----------------------------------------------------------------------------
// A spell made on the sheet showed as a blank row in the player's dock.
//
// Two causes stacked. `newSpell()` set `name: ''`, and the spell is added to
// the sheet the instant the button is pressed while the name only commits on
// blur - so a nameless spell genuinely existed in state, and if the rename was
// never committed (sheet closed, edit staged into an unsubmitted draft) it
// stayed that way. And the dock rendered `{sp.name}` raw, so a blank name drew
// an empty span: a row with nothing to read and nothing to aim at. The sheet's
// read-only path had said 'Unnamed spell' for exactly this case all along.
// ============================================================================
describe('A spell always has something to read', () => {
  const caster = (spellbook) => ({
    id: 'pc', name: 'Wren', type: 'PC', level: 3, class: 'Wizard',
    classes: [{ class: 'Wizard', level: 3 }],
    stats: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
    hp: { current: 18, max: 18 }, conditions: [], exhaustion: 0, spellSlotsUsed: {},
    spellbook,
  });
  const rowsFor = (spellbook) => {
    const m = model({ entities: { pc: caster(spellbook) }, tokens: {}, chat: [] }, 'pc', { query: '' });
    return m.groups.flatMap(g => g.spells);
  };
  const BARE = (over = {}) => ({ id: 's1', name: 'Frost Lance', level: 1, school: 'Evocation',
    range: 60, castingTime: { type: 'action' }, components: { verbal: true }, ...over });

  test('a freshly made spell is not created nameless', () => {
    assert.notEqual(get('newSpell')().name.trim(), '',
      'a spell exists in state before its name is committed');
  });

  test('and a real name is still used verbatim', () => {
    assert.equal(rowsFor([BARE()])[0].name, 'Frost Lance');
  });

  test('a blank name falls back rather than drawing an empty row', () => {
    assert.equal(rowsFor([BARE({ name: '' })])[0].name, 'Unnamed spell');
  });

  test('so does a missing one', () => {
    const s = BARE(); delete s.name;
    assert.equal(rowsFor([s])[0].name, 'Unnamed spell');
  });

  test('the fallback matches the wording the sheet already used', () => {
    assert.match(SRC, /spell-name-ro"\s*>\s*\{s\.name \|\| 'Unnamed spell'\}/,
      'the two surfaces disagree about what a nameless spell is called');
  });

  test('the row renders that name, not an empty span', () => {
    const tree = H.renderTree(get('SpellListPanel'), {
      state: { entities: { pc: caster([BARE({ name: '' })]) }, tokens: {}, chat: [] },
      entityId: 'pc', onCast: () => {} });
    assert.match(JSON.stringify(tree.toJSON() ?? ''), /Unnamed spell/);
    tree.unmount();
  });

  test('and the row is still clickable - the cast target is the spell, not the label', () => {
    const cast = [];
    const tree = H.renderTree(get('SpellListPanel'), {
      state: { entities: { pc: caster([BARE({ name: '' })]) }, tokens: {}, chat: [] },
      entityId: 'pc', onCast: (s) => cast.push(s) });
    const row = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('spellbook-row'), { deep: true })[0];
    H.act(() => { row.props.onClick(); });
    assert.equal(cast.length, 1, 'a nameless spell could not be cast');
    assert.equal(cast[0].id, 's1', 'the fallback label was passed instead of the spell');
    tree.unmount();
  });
});
