'use strict';
// ============================================================================
// THE ARMOURY (v9.95)
// ----------------------------------------------------------------------------
// Weapons were a flat `<select>` of 19 names with NO properties at all - no
// versatile, thrown, light, heavy, loading or ammunition - so a longsword and a
// greatsword differed only in their dice and nothing told a player why they
// might pick one. Adding a weapon and browsing for one were also the same
// undifferentiated row of controls.
//
// The picker is now built like the spell library, and the table is the full
// simple/martial list. The derivations are pure so they can be asserted over
// EVERY preset rather than the three a test author would pick by hand.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

// `const` declarations are not on the sandbox global, so the table is read from
// source. The parse is asserted first: a regex that silently matched nothing
// would make every count test below vacuously pass.
const TABLE = SRC.match(/const WEAPON_PRESETS = \[([\s\S]*?)\n\];/)[1];
const PRESET_NAMES = [...TABLE.matchAll(/name: '([^']+)',\s+category: '([^']+)'/g)]
  .map(m => ({ name: m[1], category: m[2] }));

const card = get('weaponReferenceCard');
const fromPreset = get('weaponFromPreset');
const groupOf = get('weaponGroupOf');
const dmgLabel = get('weaponDamageLabel');

const ENTITY = (o = {}) => ({
  id: 'e', name: 'Bramble', type: 'PC', stats: { str: 16, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
  proficiencyBonus: 3, weaponProfs: { simple: true, martial: true, specific: [] }, ...o,
});
// the preset objects themselves, rebuilt here from the shapes the app uses
const P = {
  longsword: { name: 'Longsword', category: 'martial-melee', hands: 1, cost: '15 gp', weight: 3,
    props: ['versatile'], versatile: [1, 10], atk: { name: 'Slash', range: 5, dmg: [[1, 8, 0, 'Slashing']] } },
  dagger: { name: 'Dagger', category: 'simple-melee', hands: 1, finesse: true, cost: '2 gp', weight: 1,
    props: ['finesse', 'light', 'thrown'], thrownRange: 20, atk: { name: 'Stab', range: 5, dmg: [[1, 4, 0, 'Piercing']] } },
  longbow: { name: 'Longbow', category: 'martial-ranged', hands: 2, ranged: true, cost: '50 gp', weight: 2,
    props: ['ammunition', 'heavy', 'two-handed'], atk: { name: 'Shoot', range: 150, dmg: [[1, 8, 0, 'Piercing']] } },
  greatsword: { name: 'Greatsword', category: 'martial-melee', hands: 2, cost: '50 gp', weight: 6,
    props: ['heavy', 'two-handed'], atk: { name: 'Hew', range: 5, dmg: [[2, 6, 0, 'Slashing']] } },
};

// ============================================================================
describe('The table is the real one now', () => {
  test('the parse actually found the table', () => {
    // guards every count below from passing on an empty match
    assert.ok(PRESET_NAMES.length > 5, 'the WEAPON_PRESETS regex matched nothing');
  });

  test('it is substantially longer than the 19 it replaced', () => {
    assert.ok(PRESET_NAMES.length >= 35,
      `only ${PRESET_NAMES.length} weapons; the old flat list had 19`);
  });

  test('all four groups are populated', () => {
    const counts = {};
    for (const p of PRESET_NAMES) counts[p.category] = (counts[p.category] || 0) + 1;
    for (const k of ['simple-melee', 'simple-ranged', 'martial-melee', 'martial-ranged']) {
      assert.ok(counts[k] > 0, `${k} is empty`);
    }
  });

  test('every preset belongs to a group that exists', () => {
    const orphans = PRESET_NAMES.filter(p => !groupOf({ category: p.category }));
    assert.equal(orphans.length, 0, `unknown groups: ${orphans.map(o => o.name).join(', ')}`);
  });

  test('no weapon is listed twice', () => {
    const seen = new Set(); const dupes = [];
    for (const p of PRESET_NAMES) { if (seen.has(p.name)) dupes.push(p.name); seen.add(p.name); }
    assert.equal(dupes.length, 0, `duplicates: ${dupes.join(', ')}`);
  });

  test('the weapons the old list had are all still there', () => {
    // an expanded list that drops entries breaks existing characters
    const old = ['Dagger', 'Club', 'Handaxe', 'Shortsword', 'Mace', 'Spear', 'Quarterstaff',
      'Rapier', 'Longsword', 'Battleaxe', 'Warhammer', 'Greatsword', 'Greataxe', 'Maul',
      'Halberd', 'Shortbow', 'Longbow', 'Light Crossbow', 'Sling'];
    const names = new Set(PRESET_NAMES.map(p => p.name));
    const lost = old.filter(n => !names.has(n));
    assert.equal(lost.length, 0, `dropped from the old list: ${lost.join(', ')}`);
  });

  test('the group key is NOT the proficiency vocabulary', () => {
    // `WEAPON_CATEGORIES` already means ['simple','martial']; reusing the name
    // was a redeclaration the build caught
    assert.match(SRC, /const WEAPON_CATEGORIES = \['simple', 'martial'\]/);
    assert.match(SRC, /const WEAPON_GROUPS = \[/);
  });
});

// ============================================================================
describe('The card describes what the list could not', () => {
  test('a versatile weapon shows BOTH grips', () => {
    const rows = Object.fromEntries(card(P.longsword).rows);
    assert.equal(rows.Damage, '1d8 Slashing');
    assert.equal(rows['Two-handed'], '1d10 Slashing');
  });

  test('a thrown weapon reports its throwing range separately from its reach', () => {
    const rows = Object.fromEntries(card(P.dagger).rows);
    assert.equal(rows.Reach, '5 ft');
    assert.equal(rows.Thrown, '20 ft');
  });

  test('a ranged weapon says Range, not Reach', () => {
    const rows = Object.fromEntries(card(P.longbow).rows);
    assert.ok(rows.Range, 'a bow has no Range row');
    assert.equal(rows.Reach, undefined);
  });

  test('every property carries an explanation, not just a keyword', () => {
    for (const pr of card(P.longbow).props) {
      assert.ok(pr.note, `${pr.key} is printed with no explanation of what it does`);
    }
  });

  test('the ability the app will actually use is stated', () => {
    // the builder folds a modifier in at creation; the card says which
    assert.match(card(P.greatsword).abilityNote, /Strength/);
    assert.match(card(P.dagger).abilityNote, /whichever is higher/);
    assert.match(card(P.longbow).abilityNote, /Dexterity/);
  });

  test('non-proficiency is flagged, and proficiency is not nagged about', () => {
    assert.equal(card(P.longsword, ENTITY()).proficient, true);
    assert.equal(card(P.longsword, ENTITY({ weaponProfs: { simple: true, martial: false, specific: [] } })).proficient, false);
  });

  test('a creature with no declared proficiencies gets no claim either way', () => {
    assert.equal(card(P.longsword, ENTITY({ weaponProfs: null })).proficient, null,
      'a monster would be told it is not proficient with its own weapon');
  });

  test('it delegates to the existing weaponProficient rather than reimplementing it', () => {
    assert.match(SRC, /function weaponProficiencyFor[\s\S]{0,400}return weaponProficient\(/);
  });

  test('nothing throws on junk', () => {
    assert.equal(card(null), null);
    assert.ok(card({ name: 'Bare', category: 'simple-melee' }));
  });
});

// ============================================================================
describe('Properties become real attack modes where the app can honour them', () => {
  test('a versatile weapon arrives with both grips as attack modes', () => {
    const w = fromPreset(P.longsword, ENTITY());
    assert.equal(w.attacks.length, 2, 'the two-handed grip has to be typed in by hand');
    assert.match(w.attacks[1].name, /two-handed/i);
    assert.equal(w.attacks[1].damage[0].sides, 10);
  });

  test('a thrown weapon arrives with a thrown mode at the right range', () => {
    const w = fromPreset(P.dagger, ENTITY());
    const thrown = w.attacks.find(a => /thrown/i.test(a.name));
    assert.ok(thrown, 'no thrown mode');
    assert.equal(thrown.range, 20);
  });

  test('a plain weapon still gets exactly one mode', () => {
    assert.equal(fromPreset(P.greatsword, ENTITY()).attacks.length, 1);
  });

  test('every mode keeps the same to-hit - the grip does not change the bonus', () => {
    const w = fromPreset(P.dagger, ENTITY());
    const hits = new Set(w.attacks.map(a => a.toHit));
    assert.equal(hits.size, 1, 'the modes disagree about the attack bonus');
  });

  test('the ability modifier still lands in the damage of every mode', () => {
    const w = fromPreset(P.longsword, ENTITY());       // STR 16 -> +3
    for (const a of w.attacks) {
      assert.equal(a.damage[0].modifier, 3, `${a.name} lost the ability modifier`);
    }
  });

  test('and each attack has its own id', () => {
    const w = fromPreset(P.dagger, ENTITY());
    assert.equal(new Set(w.attacks.map(a => a.id)).size, w.attacks.length);
  });
});

// ============================================================================
describe('The armoury picker', () => {
  const mount = (props = {}) => {
    const added = [];
    const tree = H.renderTree(get('WeaponLibraryModal'), {
      known: [], entity: ENTITY(), onAdd: (p) => added.push(p), onClose: () => {}, ...props });
    const find = (pred) => tree.root.findAll(pred, { deep: true });
    const textIn = (n) => {
      if (n == null) return '';
      if (typeof n === 'string' || typeof n === 'number') return String(n);
      return (n.children || []).map(textIn).join(' ');
    };
    const discloseFor = (name) => find(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('wpn-lib-info')
      && textIn(n).includes(name))[0];
    return { tree, find, added, discloseFor, html: () => JSON.stringify(tree.toJSON() ?? ''),
      done: () => tree.unmount() };
  };

  test('weapons are grouped, not one flat run', () => {
    const m = mount();
    const heads = m.find(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('wpn-lib-group-label'));
    assert.ok(heads.length >= 3, `only ${heads.length} group heading(s)`);
    m.done();
  });

  test('collapsed, no detail is rendered', () => {
    const m = mount();
    assert.equal(/wpn-detail/.test(m.html()), false, 'every weapon is expanded at once');
    m.done();
  });

  test('the disclosure is a real button with aria-expanded', () => {
    const m = mount();
    const b = m.discloseFor('Longsword');
    assert.ok(b, 'Longsword has no disclosure control');
    assert.equal(b.type, 'button');
    assert.equal(b.props['aria-expanded'], false);
    m.done();
  });

  test('opening one shows its properties explained', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Longsword').props.onClick(); });
    assert.match(m.html(), /wpn-detail/);
    assert.match(m.html(), /one- or two-handed/, 'the property is named but not explained');
    m.done();
  });

  test('two can be open at once, for comparing them', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Longsword').props.onClick(); });
    H.act(() => { m.discloseFor('Greatsword').props.onClick(); });
    assert.equal(m.discloseFor('Longsword').props['aria-expanded'], true,
      'opening one closed the other');
    m.done();
  });

  test('expanding does NOT add the weapon', () => {
    const m = mount();
    H.act(() => { m.discloseFor('Longsword').props.onClick(); });
    assert.equal(m.added.length, 0, 'reading a weapon added it');
    m.done();
  });

  test('Add hands over the whole preset, not just a name', () => {
    const m = mount();
    const add = m.find(n => typeof n.type === 'string' && typeof n.props?.onClick === 'function'
      && String(n.props?.className || '').includes('btn'))
      .filter(n => !String(n.props.className).includes('icon-btn'));
    H.act(() => { add[0].props.onClick(); });
    assert.equal(m.added.length, 1);
    assert.ok(m.added[0].atk, 'only a name was passed; the properties would be lost');
    m.done();
  });

  test('a weapon already carried is marked rather than blocked', () => {
    // unlike spells, carrying two daggers is legitimate
    const m = mount({ known: [{ name: 'Dagger' }] });
    assert.match(m.html(), /Again/, 'a duplicate is silently indistinguishable');
    m.done();
  });
});

// ============================================================================
describe('Selecting and building are visibly separate', () => {
  test('the add controls are their own titled section', () => {
    assert.match(SRC, /className="wpn-add-section"/);
    assert.match(SRC, /className="wpn-add-title">Add a weapon</);
  });

  test('with a rule between them and the carried weapons', () => {
    assert.match(SRC, /className="wpn-section-sep"/);
    assert.match(CSS, /\.wpn-section-sep \{[^}]*background:/);
  });

  test('the flat preset `<select>` is gone', () => {
    assert.equal(/wpn-preset-select/.test(SRC), false,
      'the old flat dropdown is still there beside the new picker');
  });

  test('custom-building is still offered - the armoury does not replace it', () => {
    assert.match(SRC, /\+ Custom weapon/);
  });

  test('the picker follows the same modal convention as the spell library', () => {
    // v17.4: the convention IS <Modal> now - it supplies the portal, the
    // backdrop click and useEscClose, so asserting the hand-rolled markup was
    // asserting the thing that got replaced. (CONTRACT 11fk)
    assert.match(SRC, /function WeaponLibraryModal[\s\S]{0,3000}<Modal/);
  });

  test('and its styles exist', () => {
    for (const cls of ['.wpn-lib-modal', '.wpn-lib-group-head', '.wpn-detail-rows', '.wpn-lib-row']) {
      assert.ok(CSS.includes(`${cls} {`), `${cls} has no rule`);
    }
  });
});
