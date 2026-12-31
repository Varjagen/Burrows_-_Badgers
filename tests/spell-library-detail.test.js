'use strict';
// ============================================================================
// READING A SPELL BEFORE YOU CAST IT (v9.87)
// ----------------------------------------------------------------------------
// The library listed a name, a school and a one-line summary. Everything else - // casting time, range, components, duration, the save, what happens at a higher
// slot - was in the record and shown nowhere, except the description, which was
// hung on a `title` tooltip. A tooltip does not exist on a touchscreen, so on a
// phone there was no way to read a spell at all before adding it.
//
// The rows expand now. The derivations are pure functions because there is no
// browser in this suite: anything that has to be CORRECT is asserted here
// against the real STANDARD_SPELLS records, not against hand-written fixtures
// that would agree with whatever the code happens to do.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');
const fs = require('fs');
const path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const H = loadRender();
const get = H.get;
const SPELLS = get('STANDARD_SPELLS');
const byName = (n) => {
  const s = SPELLS.find(x => x.name === n);
  assert.ok(s, `${n} is not in STANDARD_SPELLS; the fixture has drifted`);
  return s;
};

const card = get('spellReferenceCard');
const rowsOf = (c) => Object.fromEntries(c.rows.map(([k, v]) => [k, v]));

// ============================================================================
describe('The card states the things a player forgets', () => {
  test('Fireball: casting time, range, components, duration, area', () => {
    const r = rowsOf(card(byName('Fireball')));
    assert.equal(r['Casting time'], '1 action');
    assert.equal(r.Range, '150 ft');
    assert.match(r.Components, /^V, S, M/);
    assert.match(r.Components, /bat guano/, 'the material component is not named');
    assert.equal(r.Duration, 'Instantaneous');
    assert.equal(r.Target, '20 ft sphere');
  });

  test('and what it actually does, with the save spelled out', () => {
    const c = card(byName('Fireball'));
    const dmg = c.effects.find(e => e.k === 'Damage');
    assert.ok(dmg, 'the damage line is missing');
    assert.match(dmg.v, /8d6 Fire/);
    assert.match(dmg.v, /DEX save for half/, 'the save is the whole question at the table');
  });

  test('at higher levels is derived from the scaling block, not retyped', () => {
    const c = card(byName('Fireball'));
    assert.match(c.higherLevels, /\+1d6 damage for each slot level above 3rd/);
  });

  test('the heading names the level and school', () => {
    assert.equal(card(byName('Fireball')).heading, '3rd level Evocation');
    assert.match(card(SPELLS.find(s => s.level === 0)).heading, /^Cantrip/);
  });
});

// ============================================================================
describe('Concentration and duration are not guessed', () => {
  test('Hold Person is concentration, up to its real duration', () => {
    // effect.turns is 10 rounds = 1 minute; the card must do that arithmetic
    const r = rowsOf(card(byName('Hold Person')));
    assert.equal(r.Duration, 'Concentration, up to 1 minute');
  });

  test('and it is tagged, so the tag is visible without reading the row', () => {
    assert.ok(card(byName('Hold Person')).tags.includes('Concentration'));
  });

  test('a spell with an explicit duration string uses it', () => {
    assert.equal(rowsOf(card(byName('Aid'))).Duration, '8 hours');
  });

  test('a MACHINE marker in `duration` never reaches the player', () => {
    // Witch Bolt carries duration: "startTurn" - a scheduler key, not English.
    // v26.107: it left the built-ins (not SRD 5.1); a spellbook copy of it
    // keeps the marker, so the copy is the fixture (CONTRACT 11my)
    const witch = { ...byName('Fire Bolt'), name: 'Witch Bolt', level: 1, concentration: true, duration: 'startTurn' };
    assert.equal(witch.duration, 'startTurn', 'the fixture changed; re-check the filter');
    const shown = rowsOf(card(witch)).Duration;
    assert.equal(/startTurn/.test(shown), false, `"${shown}" is not a duration a player can read`);
  });

  test('an instantaneous spell says so rather than showing nothing', () => {
    assert.equal(rowsOf(card(byName('Cure Wounds'))).Duration, 'Instantaneous');
  });
});

// ============================================================================
describe('The awkward shapes render', () => {
  test('a reaction spell states its trigger - the point of a reaction', () => {
    const r = rowsOf(card(byName('Shield')));
    assert.match(r['Casting time'], /^1 reaction/);
    assert.match(r['Casting time'], /when you are hit/);
  });

  test('a self-targeted spell says Self, not 0 ft', () => {
    assert.equal(rowsOf(card(byName('Shield'))).Range, 'Self');
  });

  test('but range 0 on ANOTHER creature is Touch, not Self', () => {
    // Mage Armor is range 0 and may be cast on an ally; "Self" states the
    // opposite of the rule
    const m = byName('Mage Armor');
    assert.equal(m.range, 0, 'the fixture changed');
    assert.equal(m.targetType, 'creature');
    assert.equal(rowsOf(card(m)).Range, 'Touch');
  });

  // v26.154: with the utility spells of Spell plan PR 10a it is 68 of 151;
  // still on a large part of the list, so still noise (11ot). v26.155: 88 of
  // 233 with the 2nd level spells of PR 10b, over a third, still noise (11ou).
  // v26.156: 96 of 293 with the 3rd level spells of PR 10c, near a third (11ov)
  test('a badge that appears on most of the list is not shown', () => {
    const withSight = SPELLS.filter(s => s.requiresSight).length;
    assert.ok(withSight > SPELLS.length * 0.3, 'the data changed; re-check the tag');
    // .filter on a sandbox array returns a sandbox array, which deepEqual
    // rejects on prototype alone - assert on the contents
    const tagged = [...SPELLS].filter(s => card(s).tags.some(t => /sight/i.test(t)));
    assert.equal(tagged.length, 0, `the noise badge is back on ${tagged.length} spells`);
  });

  test('a spell that does not scale says so instead of going blank', () => {
    const c = card(byName('Shield'));
    assert.ok(c.higherLevels, 'the player is left wondering whether upcasting helps');
    assert.match(c.higherLevels, /does not increase|does not change/i);
  });

  test('a healing spell reports the healing, not a damage line', () => {
    const c = card(byName('Cure Wounds'));
    assert.equal(c.effects.some(e => e.k === 'Damage'), false);
    const heal = c.effects.find(e => e.k === 'Healing');
    assert.match(heal.v, /1d8/);
    assert.match(heal.v, /modifier/, 'the spellcasting modifier is part of the number');
  });

  test('a multi-target spell reports how many', () => {
    assert.equal(rowsOf(card(byName('Bless'))).Target, 'Up to 3 creatures');
  });
});

// ============================================================================
describe('Every spell in the library produces a usable card', () => {
  // the real value of a derivation is that it holds for all 52 records, not the
  // five a test author happened to pick
  test('none of them throws', () => {
    for (const s of SPELLS) assert.ok(card(s), `${s.name} produced no card`);
  });

  test('every card has a casting time, a range and a duration', () => {
    const missing = [];
    for (const s of SPELLS) {
      const r = rowsOf(card(s));
      for (const k of ['Casting time', 'Range', 'Duration']) {
        if (!r[k]) missing.push(`${s.name}: ${k}`);
      }
    }
    assert.deepEqual(missing.slice(0, 5), [], `${missing.length} cards are missing a core row`);
  });

  test('no card leaks a raw object or an undefined into its text', () => {
    const bad = [];
    for (const s of SPELLS) {
      const c = card(s);
      const text = [...c.rows.flat(), ...c.effects.map(e => e.v), c.higherLevels, c.heading]
        .filter(Boolean).join(' | ');
      if (/\[object Object\]|undefined|NaN/.test(text)) bad.push(`${s.name}: ${text}`);
    }
    assert.deepEqual(bad.slice(0, 3), [], `${bad.length} cards render a placeholder`);
  });

  test('a card with no data at all does not crash the modal', () => {
    assert.equal(card(null), null);
    assert.ok(card({ name: 'Bare', level: 1 }), 'a minimal record must still render');
  });
});

// ============================================================================
describe('The library rows expand', () => {
  const mount = (props = {}) => {
    const added = [];
    const tree = H.renderTree(get('SpellLibraryModal'), {
      known: [], onAdd: (s) => added.push(s), onClose: () => {}, ...props });
    const find = (pred) => tree.root.findAll(pred, { deep: true });
    const text = () => JSON.stringify(tree.toJSON() ?? '');
    // walk the rendered instance for its text; JSON.stringify on props.children
    // hits React fibers and throws on the circular structure
    const textIn = (node) => {
      if (node == null) return '';
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      const kids = node.children || [];
      return kids.map(textIn).join(' ');
    };
    const discloseFor = (name) => find(n =>
      typeof n.type === 'string'
      && String(n.props?.className || '').includes('spell-lib-info')
      && textIn(n).includes(name))[0];
    return { tree, find, text, added, discloseFor, done: () => tree.unmount() };
  };

  test('collapsed, the detail is not rendered', () => {
    const m = mount();
    assert.equal(/spell-detail/.test(m.text()), false, 'every spell is expanded at once');
    m.done();
  });

  test('the disclosure is a real button with aria-expanded', () => {
    const m = mount();
    const b = m.discloseFor('Fireball');
    assert.ok(b, 'Fireball has no disclosure control');
    assert.equal(b.type, 'button', 'a div cannot be reached by keyboard');
    assert.equal(b.props['aria-expanded'], false);
    m.done();
  });

  test('clicking one opens its detail', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Fireball').props.onClick(); });
    assert.match(m.text(), /spell-detail/, 'nothing expanded');
    assert.match(m.text(), /bat guano/, 'the detail is empty');
    assert.equal(m.discloseFor('Fireball').props['aria-expanded'], true);
    m.done();
  });

  test('clicking it again closes it', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Fireball').props.onClick(); });
    H.act(() => { m.discloseFor('Fireball').props.onClick(); });
    assert.equal(/spell-detail/.test(m.text()), false, 'the row will not close');
    m.done();
  });

  test('two can be open at once, for comparing them', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Fireball').props.onClick(); });
    const second = SPELLS.find(s => s.name !== 'Fireball' && s.level === 3);
    H.act(() => { m.discloseFor(second.name).props.onClick(); });
    assert.equal(m.discloseFor('Fireball').props['aria-expanded'], true,
      'opening one closed the other');
    m.done();
  });

  test('expanding does NOT add the spell - they are separate controls', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Fireball').props.onClick(); });
    assert.equal(m.added.length, 0, 'reading a spell added it to the spellbook');
    m.done();
  });

  test('Add still works, and still reports what is already known', () => {
    const m = mount({ known: [{ name: 'Fireball' }] });
    assert.match(m.text(), /Added/, 'a known spell is not marked');
    m.done();
  });

  test('the description no longer hides in a title tooltip', () => {
    const m = mount();
    const rows = m.find(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('spell-lib-row'));
    for (const r of rows) {
      assert.equal(r.props.title, undefined,
        'the row still relies on a tooltip, which no touchscreen has');
    }
    m.done();
  });
});

// ============================================================================
// A TELEPORT'S RANGE IS NOT ITS RANGE (v10.6)
// ----------------------------------------------------------------------------
// Misty Step reported "0 ft" while aiming, and no destination was legal.
//
// The record is right: `range: 0`, because you do not target a creature at a
// distance - you name a point - and the real 30 ft lives in
// `teleport.rangeFt`. Nothing read it. `spell.teleport` was consulted exactly
// once, to print "teleports the target", and `teleport.rangeFt` had no consumer
// anywhere, so every range display and every targeting check took the 0 at face
// value.
// ============================================================================
describe('A teleport reports the distance it actually covers', () => {
  const reach = get('spellReachFt');
  const label = get('spellRangeLabel');
  const misty = () => byName('Misty Step');

  test('the record still says range 0 - the data was never wrong', () => {
    assert.equal(misty().range, 0);
    assert.equal(misty().teleport.rangeFt, 30);
  });

  test('the reach is the teleport distance', () => {
    assert.equal(reach(misty()), 30, 'the spell still reaches nowhere');
  });

  test('an ordinary spell still reports its own range', () => {
    assert.equal(reach(byName('Fireball')), 150);
  });

  test('a genuinely rangeless spell is still rangeless', () => {
    assert.equal(reach(byName('Shield')), null);
    assert.equal(reach(null), null);
  });

  test('the label says how far, not just "Self"', () => {
    // "Self" is true of Misty Step and useless: the question is how far
    assert.match(label(misty()), /30 ft/);
    assert.match(label(misty()), /teleport/i);
  });

  test('and the reference card shows that', () => {
    const rows = Object.fromEntries(card(misty()).rows);
    assert.match(rows.Range, /30 ft/);
  });

  test('a teleport that moves someone ELSE is not labelled Self', () => {
    const other = { ...misty(), teleport: { rangeFt: 60, self: false } };
    assert.equal(/self/i.test(label(other)), false);
    assert.match(label(other), /60 ft/);
  });

  test('targeting is given the teleport distance, so a destination is legal', () => {
    const st = { entities: { pc: { id: 'pc', name: 'W', type: 'PC' } }, tokens: {} };
    const ctx = get('targetingContextForSpell')(st, { casterId: 'pc', spell: misty(), castLevel: 2 });
    assert.equal(ctx.rangeFt, 30, 'nothing within 0 ft is reachable, so no point could be picked');
  });

  test('the dock row agrees with the card', () => {
    const e = { id: 'pc', name: 'W', type: 'PC', level: 5, class: 'Wizard',
      classes: [{ class: 'Wizard', level: 5 }], stats: { int: 16 }, hp: { current: 10, max: 10 },
      conditions: [], exhaustion: 0, spellSlotsUsed: {}, spellbook: [misty()] };
    const row = get('spellListModel')({ entities: { pc: e } }, 'pc', { query: '' })
      .groups[0].spells[0];
    assert.match(row.rangeLabel, /30 ft/);
  });

  test('every range consumer reads the shared helper', () => {
    // four sites each did `spell.range || null` independently
    assert.equal(/rangeFt: Number\(spell\?\.range\) \|\| null/.test(SRC), false);
    assert.equal(/rangeFt: sp\.range \?\? null, area/.test(SRC), false);
    assert.ok((SRC.match(/spellReachFt\(/g) || []).length >= 5,
      'some range site still reads spell.range directly');
  });

  test('a zero teleport range does not override a real range', () => {
    const odd = { name: 'Odd', level: 1, range: 60, teleport: { rangeFt: 0 } };
    assert.equal(reach(odd), 60);
  });
});
