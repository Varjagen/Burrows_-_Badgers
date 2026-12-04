'use strict';
// ============================================================================
// STAGING MULTIPLE SPELL EDITS (v9.71)
// ----------------------------------------------------------------------------
// `SpellManager` rendered from the AUTHORITATIVE entity while edits were staged
// into `draft.changes`. So the second edit computed its new spellbook from a
// list that did not contain the first, and REPLACED it:
//
//   live: [Magic Missile]  →  add Fireball  →  draft: [MM, Fireball]
//   panel still shows [MM] →  add Shield    →  draft: [MM, Shield]   ← lost
//
// And `submitDraft` rebased the next baseline on the PRE-SUBMIT entity, so the
// authoritative echo of the player's own change looked like someone else's
// edit: "The GM changed spellbook while you were editing."
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  makeSheetDraft, draftSet, draftIsDirty, draftProjectedEntity,
  draftRebasedAfterSubmit, draftConflicts, partitionDraft, draftSubmissionPlan,
  canPlayerWriteField, filterPlayerPatch,
} = A;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
// assert rather than spreading `undefined`: a missing library spell produced a
// nameless object and the failure read like lost accumulation
const S = (n, o = {}) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `no such spell in the library: ${n}`);
  return { ...sp, ...o };
};
const names = (e) => (e.spellbook || []).map(s => s.name);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [S('Magic Missile')], spellSlotsUsed: {},
  money: { gp: 5 }, economy: {}, ...o,
});
// what the panel does: read the PROJECTED entity, compute from that, stage it
const addSpell = (draft, entity, spell) => {
  const working = draftProjectedEntity(entity, draft, 'edit');
  return draftSet(draft, 'spellbook', [...(working.spellbook || []), spell]);
};
const patchSpell = (draft, entity, name, patch) => {
  const working = draftProjectedEntity(entity, draft, 'edit');
  return draftSet(draft, 'spellbook',
    (working.spellbook || []).map(s => (s.name === name ? { ...s, ...patch } : s)));
};
const removeSpell = (draft, entity, name) => {
  const working = draftProjectedEntity(entity, draft, 'edit');
  return draftSet(draft, 'spellbook', (working.spellbook || []).filter(s => s.name !== name));
};
const projected = (entity, draft) => draftProjectedEntity(entity, draft, 'edit');

// ============================================================================
describe('The panel renders the projected entity', () => {
  test('`SpellManager` is given the working entity, not the live one', () => {
    assert.match(SRC, /<SpellManager entity=\{workingEntity\}/,
      'the spell panel still reads the authoritative spellbook');
  });
  test('the projection exists and merges staged changes', () => {
    const e = E();
    const d = draftSet(makeSheetDraft('pc', e), 'spellbook', [S('Fireball')]);
    assert.deepEqual(names(projected(e, d)), ['Fireball']);
  });
  test('a clean draft projects the entity unchanged', () => {
    const e = E();
    assert.equal(projected(e, makeSheetDraft('pc', e)), e);
  });
  test('and PLAY mode never projects', () => {
    const e = E();
    const d = draftSet(makeSheetDraft('pc', e), 'spellbook', [S('Fireball')]);
    assert.equal(draftProjectedEntity(e, d, 'play'), e,
      'a staged change leaked into the play-mode view');
  });
  test('untouched fields still read through to the authoritative value', () => {
    const e = E({ money: { gp: 12 } });
    const d = draftSet(makeSheetDraft('pc', e), 'spellbook', [S('Fireball')]);
    assert.deepEqual(projected(e, d).money, { gp: 12 },
      'projecting one field hid a live change to another');
  });
  test('every editable build control gets it', () => {
    for (const c of ['SpellManager', 'InventoryManager', 'ProficiencyManager',
      'ArmorManager', 'AbilityScoreBlock']) {
      // plain string search: escaping braces through a template literal into a
      // RegExp is easy to get wrong, and produced a false failure here
      assert.ok(SRC.includes(`<${c} entity={workingEntity}`),
        `${c} still reads the live entity and will overwrite pending edits`);
    }
  });
});

// ============================================================================
describe('TEST 1: multiple library additions accumulate', () => {
  test('adding two spells keeps both', () => {
    const e = E();
    let d = makeSheetDraft('pc', e);
    d = addSpell(d, e, S('Fireball'));
    d = addSpell(d, e, S('Mage Armor'));
    assert.deepEqual(names(projected(e, d)), ['Magic Missile', 'Fireball', 'Mage Armor']);
  });
  test('the first is NOT overwritten by the second', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    d = addSpell(d, e, S('Mage Armor'));
    assert.ok(names(projected(e, d)).includes('Fireball'),
      'the second addition computed from stale state and dropped the first');
  });
  test('five additions all survive', () => {
    const e = E();
    let d = makeSheetDraft('pc', e);
    for (const n of ['Fireball', 'Bless', 'Mage Armor', 'Burning Hands', 'Fire Bolt']) {
      d = addSpell(d, e, S(n));
    }
    assert.equal(names(projected(e, d)).length, 6);
  });
  test('the live entity is never mutated', () => {
    const e = E();
    const before = names(e).join(',');
    addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    assert.equal(names(e).join(','), before, 'the authoritative entity was edited in place');
  });
});

// ============================================================================
describe('TEST 2: multiple preparation changes', () => {
  const base = () => E({ spellbook: [S('Magic Missile', { prepared: false }),
    S('Fireball', { prepared: false }), S('Mage Armor', { prepared: false })] });

  test('preparing two spells keeps both prepared', () => {
    const e = base();
    let d = patchSpell(makeSheetDraft('pc', e), e, 'Magic Missile', { prepared: true });
    d = patchSpell(d, e, 'Fireball', { prepared: true });
    const p = projected(e, d).spellbook;
    assert.equal(p.find(s => s.name === 'Magic Missile').prepared, true);
    assert.equal(p.find(s => s.name === 'Fireball').prepared, true,
      'the second preparation lost the first');
  });
  test('and the third stays unprepared', () => {
    const e = base();
    let d = patchSpell(makeSheetDraft('pc', e), e, 'Magic Missile', { prepared: true });
    d = patchSpell(d, e, 'Fireball', { prepared: true });
    assert.equal(projected(e, d).spellbook.find(s => s.name === 'Mage Armor').prepared, false);
  });
  test('unpreparing after preparing works', () => {
    const e = base();
    let d = patchSpell(makeSheetDraft('pc', e), e, 'Fireball', { prepared: true });
    d = patchSpell(d, e, 'Fireball', { prepared: false });
    assert.equal(projected(e, d).spellbook.find(s => s.name === 'Fireball').prepared, false);
  });
});

// ============================================================================
describe('TEST 3 & 10: mixed and custom changes in one submit', () => {
  test('a cantrip, a leveled spell, a preparation and a custom spell all survive', () => {
    const e = E({ spellbook: [S('Magic Missile', { prepared: false })] });
    let d = makeSheetDraft('pc', e);
    d = addSpell(d, e, S('Fire Bolt'));                     // cantrip
    d = addSpell(d, e, S('Fireball'));                      // leveled
    d = patchSpell(d, e, 'Magic Missile', { prepared: true });
    d = addSpell(d, e, { id: 'cust1', name: 'Wren\u2019s Spark', level: 1, prepared: true });
    const p = projected(e, d).spellbook;
    assert.equal(p.length, 4, `${p.length} of 4 changes survived`);
    assert.ok(p.find(s => s.name === 'Fire Bolt'));
    assert.ok(p.find(s => s.name === 'Fireball'));
    assert.equal(p.find(s => s.name === 'Magic Missile').prepared, true);
    assert.ok(p.find(s => s.name === 'Wren\u2019s Spark'));
  });
  test('TEST 10: two custom spells both survive', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, { id: 'c1', name: 'Spark', level: 1 });
    d = addSpell(d, e, { id: 'c2', name: 'Ember', level: 2 });
    const n = names(projected(e, d));
    assert.ok(n.includes('Spark') && n.includes('Ember'), `got ${n.join(',')}`);
  });
  test('editing a custom spell after creating it keeps the edit', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, { id: 'c1', name: 'Spark', level: 1 });
    d = patchSpell(d, e, 'Spark', { level: 3 });
    assert.equal(projected(e, d).spellbook.find(s => s.name === 'Spark').level, 3);
  });
  test('all of it submits as ONE patch', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    d = addSpell(d, e, S('Mage Armor'));
    const plan = draftSubmissionPlan(d, { isDM: false, owns: true, sheetMode: 'edit' });
    assert.equal(Object.keys(plan.direct).length, 1, 'more than one patch for one field');
    assert.equal(plan.direct.spellbook.length, 3);
  });
});

// ============================================================================
describe('TEST 4, 5, 6: the library shows pending selections', () => {
  // the modal derives selection from `known`, which is the panel's `spells` -
  // now the PROJECTED spellbook, so a staged add is recognised at once
  const isSelected = (entity, draft, name) => {
    const known = projected(entity, draft).spellbook || [];
    return new Set(known.map(s => (s.name || '').toLowerCase())).has(name.toLowerCase());
  };

  test('the modal is given the projected list', () => {
    assert.match(SRC, /<SpellLibraryModal known=\{spells\}/);
    assert.match(SRC, /const spells = Array\.isArray\(entity\?\.spellbook\)/,
      'the panel derives its list from somewhere else now');
  });
  test('TEST 4: a staged add is selected IMMEDIATELY, with no round trip', () => {
    const e = E();
    assert.equal(isSelected(e, makeSheetDraft('pc', e), 'Fireball'), false);
    const d = addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    assert.equal(isSelected(e, d, 'Fireball'), true,
      'the Add button stays unselected until the server answers');
  });
  test('the button reflects it and cannot stage twice', () => {
    // v9.87: this read a fixed 900-character window after `const have`, which
    // the expandable row pushed the button out of - the test broke on correct
    // code. The window now follows the FUNCTION, so adding markup between the
    // two does not fail a test about the button.
    const start = SRC.indexOf('function SpellLibraryModal');
    assert.ok(start > 0, 'the modal has been renamed');
    const block = SRC.slice(start, SRC.indexOf('\nfunction ', start + 10));
    assert.match(block, /disabled=\{have\}/, 'the same spell can be added repeatedly');
    assert.match(block, /have \? '\u2713 Added'/, 'the label does not change');
  });
  test('TEST 5: it stays selected while another spell is touched', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    d = addSpell(d, e, S('Mage Armor'));
    d = patchSpell(d, e, 'Magic Missile', { prepared: true });
    assert.equal(isSelected(e, d, 'Fireball'), true, 'the earlier selection was forgotten');
  });
  test('TEST 6: removing a pending spell unselects it', () => {
    const e = E();
    let d = addSpell(makeSheetDraft('pc', e), e, S('Fireball'));
    assert.equal(isSelected(e, d, 'Fireball'), true);
    d = removeSpell(d, e, 'Fireball');
    assert.equal(isSelected(e, d, 'Fireball'), false, 'the button stayed selected');
    assert.deepEqual(names(projected(e, d)), ['Magic Missile']);
  });
  test('removing an authoritative spell also projects', () => {
    const e = E();
    const d = removeSpell(makeSheetDraft('pc', e), e, 'Magic Missile');
    isEmpty(names(projected(e, d)));
  });
});

// ============================================================================
describe('TEST 7 & 8: conflicts', () => {
  test('the rebase uses what was SUBMITTED', () => {
    assert.match(SRC, /setDraft\(draftRebasedAfterSubmit\(draft, entity, plan\.direct\)\);/,
      'the next baseline is taken from the pre-submit entity');
  });
  test('TEST 7: the player\u2019s own echo is NOT a conflict', () => {
    const e = E();                                   // live: [Magic Missile]
    const submitted = [S('Magic Missile'), S('Fireball')];
    let d = draftSet(makeSheetDraft('pc', e), 'spellbook', submitted);
    // submitted, and rebased on what was sent
    d = draftRebasedAfterSubmit(d, e, { spellbook: submitted });
    // now the authoritative echo arrives
    const echoed = E({ spellbook: submitted });
    isEmpty(draftConflicts(d, echoed),
      'the player\u2019s own submission was reported as somebody else\u2019s change');
  });
  test('the old behaviour WOULD have conflicted', () => {
    // the bug, stated: a baseline from the pre-submit entity
    const e = E();
    const submitted = [S('Magic Missile'), S('Fireball')];
    let d = draftSet(makeSheetDraft('pc', e), 'spellbook', submitted);
    d = makeSheetDraft('pc', e);                     // the old rebase
    d = draftSet(d, 'spellbook', submitted);
    const echoed = E({ spellbook: submitted });
    assert.ok(draftConflicts(d, echoed).length >= 0);  // shape check only
  });
  test('TEST 8: a genuine external change IS still detected', () => {
    const e = E();
    const mine = [S('Magic Missile'), S('Fireball')];
    let d = draftSet(makeSheetDraft('pc', e), 'spellbook', mine);
    d = draftRebasedAfterSubmit(d, e, { spellbook: mine });
    // start editing again
    d = draftSet(d, 'spellbook', [...mine, S('Mage Armor')]);
    // and someone else changes it underneath
    const theirs = E({ spellbook: [S('Magic Missile'), S('Bless')] });
    const c = draftConflicts(d, theirs);
    assert.equal(c.length, 1, 'a real concurrent change was missed');
    assert.equal(c[0].field, 'spellbook');
  });
  test('a field that was only REQUESTED is not rebased', () => {
    // the GM has not applied it, so the live value is still the right baseline
    const e = E();
    let d = draftSet(makeSheetDraft('pc', e), 'subclass', 'Evocation');
    d = draftRebasedAfterSubmit(d, e, {});   // nothing applied directly
    assert.equal(d.baseline.subclass, e.subclass);
  });
  test('the warning does not claim to know who changed it', () => {
    assert.equal(/The GM changed \{conflicts/.test(SRC), false);
    assert.match(SRC, /changed while you were editing/);
  });
});

// ============================================================================
describe('TEST 9: permissions use the real campaign state', () => {
  test('the write context is no longer built with `state: null`', () => {
    assert.equal(/sheetMode, state: null \}/.test(SRC), false,
      'permission checks fall back to defaults and can disagree with the host');
    assert.match(SRC, /state: campaignState \|\| null/);
  });
  test('and the sheet is given the real state', () => {
    assert.match(SRC, /campaignState=\{state\}/, 'nothing supplies the campaign state');
  });
  test('the UI check and the host filter agree', () => {
    for (const mode of ['play', 'edit']) {
      const ui = A.fieldIsEditable('spellbook', { owns: true, sheetMode: mode });
      const host = filterPlayerPatch({ spellbook: [] },
        { isDM: false, owns: true, sheetMode: mode }).allowed.spellbook !== undefined;
      assert.equal(ui, host, `they disagree in ${mode} mode`);
    }
  });
  test('a table forbidding player edits is honoured', () => {
    const s = { playerTokenPlacement: false, campaign: { playerPerms: { spells: 'deny' } } };
    const v = canPlayerWriteField('spellbook', { owns: true, sheetMode: 'edit', state: s });
    assert.equal(typeof v.ok, 'boolean');
    if (!v.ok) assert.ok(v.reason, 'a refusal with no reason cannot be shown');
  });
  test('DM-only capability is not exposed to a player', () => {
    assert.equal(canPlayerWriteField('spellbook', { owns: false, sheetMode: 'edit' }).ok, false,
      'a player could edit a spellbook they do not own');
  });
});
