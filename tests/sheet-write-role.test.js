'use strict';
// ============================================================================
// THE GM WAS TREATED AS A PLAYER (v11.5)
// ----------------------------------------------------------------------------
// Money reverted to 0 the moment it was typed, and no ability score could be
// changed. `CharacterSheet` built its permission context as
//
//     writeCtx = { isDM: !isPC, ... }
//
// inferring "am I the GM" from whether the CREATURE was a player character. So
// a GM editing a PC was treated as that PC's player: every BUILD field went
// through the campaign's player permissions. Money was refused (the input then
// re-read the unchanged entity, which is the snap back to 0) and ability scores
// became a GM approval request the GM was sending to themselves.
//
// The role is now passed by the two mount points, which know for certain.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const can = A.canPlayerWriteField;

describe('A GM editing a player character is still the GM', () => {
  const gm = { isDM: true, owns: true, sheetMode: 'edit' };

  test('money is writable', () => {
    assert.equal(can('money', gm).ok, true, 'the GM could not change a purse');
  });

  test('ability scores are writable', () => {
    assert.equal(can('stats', gm).ok, true);
  });

  test('and are not turned into a request to themselves', () => {
    assert.equal(can('stats', gm).action, null);
  });

  test('level, items and skills too', () => {
    for (const f of ['level', 'items', 'skillProfs', 'classes']) {
      assert.equal(can(f, gm).ok, true, `${f} was refused to the GM`);
    }
  });

  test('a derived field is still refused, because the write would be lost', () => {
    assert.equal(can('ac', gm).ok, false);
  });
});

describe('A player is unchanged', () => {
  const player = { isDM: false, owns: true, sheetMode: 'edit' };

  test('money is theirs to spend', () => {
    assert.equal(can('money', player).ok, true);
  });

  test('ability scores still need approval', () => {
    const v = can('stats', player);
    assert.equal(v.ok, false);
    assert.equal(v.action, 'submit_request');
  });

  test('play mode still blocks build edits', () => {
    assert.equal(can('money', { isDM: false, owns: true, sheetMode: 'play' }).ok, false);
  });

  test("someone else's character is refused outright", () => {
    assert.equal(can('money', { isDM: false, owns: false, sheetMode: 'edit' }).ok, false);
  });
});

describe('The role is declared, not guessed', () => {
  test('CharacterSheet takes an isDM prop', () => {
    assert.match(SRC, /function CharacterSheet\(\{ entity, canEdit = true, obfuscateHp = false, isDM = null,/);
  });

  test('and uses it in the write context', () => {
    assert.match(SRC, /const viewerIsDM = isDM == null \? !isPC : !!isDM;/);
    assert.match(SRC, /writeCtx = \{ isDM: viewerIsDM,/);
    assert.equal(/writeCtx = \{ isDM: !isPC,/.test(SRC), false,
      'the role is still inferred from the creature type');
  });

  test('the GM modal says it is the GM', () => {
    const i = SRC.indexOf('function DMSheetModal');
    const block = SRC.slice(i, SRC.indexOf('<CharacterSheet', i) + 200);
    assert.match(block, /<CharacterSheet entity=\{entity\} canEdit isDM /);
  });

  test('and the player modal says it is not', () => {
    const i = SRC.indexOf('function EditMySheetModal');
    const block = SRC.slice(i, SRC.indexOf('<CharacterSheet', i) + 200);
    assert.match(block, /<CharacterSheet entity=\{entity\} canEdit isDM=\{false\}/);
  });

  test('the old expression survives only as a fallback', () => {
    // a caller that says nothing gets the previous behaviour rather than a crash
    assert.match(SRC, /isDM == null \? !isPC/);
  });
});

describe('Coins have steppers', () => {
  test('there are four, in both directions', () => {
    assert.match(SRC, /\[\[-5, '\\u22125'\], \[-1, '\\u22121'\], \[1, '\+1'\], \[5, '\+5'\]\]/);
  });

  test('they add to the current amount rather than replacing it', () => {
    assert.match(SRC, /setMoney\(k, Math\.max\(0, \(Number\(money\[k\]\) \|\| 0\) \+ d\)\)/);
  });

  test('they cannot take a purse below zero', () => {
    assert.match(SRC, /d < 0 && \(Number\(money\[k\]\) \|\| 0\) <= 0/);
  });

  test('and they are disabled when money is not writable', () => {
    // the same gate as the input beside them, so the two cannot disagree
    assert.match(SRC, /disabled=\{!fieldOK\('money'\)/);
  });

  test('they are styled', () => {
    assert.match(CSS, /\.coin-step \{/);
    assert.match(CSS, /\.coin-step:disabled \{/);
  });
});

// ============================================================================
// A STAGED EDIT SHOWS BEFORE IT IS SUBMITTED (v11.7)
// ----------------------------------------------------------------------------
// A player typed a new value, it snapped back to the old one, and the new value
// only appeared after submitting the draft.
//
// The draft machinery was all there: `draftProjectedEntity` merges staged
// changes over the entity, and `workingEntity` held the result. The CONTROLS
// did not read it - they read `entity`, the authoritative record, which by
// definition does not have the staged change. So the write went into the draft
// and the input immediately re-rendered from a value that had not moved.
// ============================================================================
const { loadRender } = require('./load-app-render.js');
const H2 = loadRender();

describe('The sheet shows what you have staged', () => {
  const PC = () => ({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
    hp: { current: 10, max: 10 }, level: 3, xp: 100, items: [],
    stats: { str: 12, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
    money: { pp: 0, gp: 5, ep: 0, sp: 0, cp: 0 } });
  const render = (draft, tab = 'overview') => {
    const tree = H2.renderTree(H2.get('CharacterSheet'), {
      entity: PC(), canEdit: true, isDM: false, onField: () => {},
      sheetMode: 'edit', draft, initialTab: tab });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };
  const draftOf = (changes) => ({ entityId: 'pc', baseline: {}, changes });

  test('with no draft it shows the authoritative values', () => {
    const h = render(null);
    assert.ok(h.includes('100'), 'xp is not shown at all');
  });

  test('a staged LEVEL shows immediately', () => {
    assert.ok(render(draftOf({ level: 9 })).includes('9'),
      'the typed value snapped back until submit');
  });

  test('a staged XP shows immediately', () => {
    assert.ok(render(draftOf({ xp: 4242 })).includes('4242'));
  });

  test('a staged ABILITY SCORE shows immediately', () => {
    // v26.125: a character's scores are on Abilities (11nq)
    const h = render(draftOf({ stats: { str: 18, dex: 14, con: 12, int: 10, wis: 10, cha: 10 } }), 'abilities');
    assert.ok(h.includes('18'));
  });

  test('a staged COIN COUNT shows immediately', () => {
    const h = render(draftOf({ money: { pp: 0, gp: 5, ep: 0, sp: 7, cp: 0 } }), 'inventory');
    assert.ok(h.includes('7'), 'money is still read from the unprojected entity');
  });

  test('discarding the draft returns the original values', () => {
    // "cancel" drops the draft, so the sheet re-reads the entity
    const h = render(null);
    assert.ok(h.includes('100'), 'xp did not revert');
    assert.equal(/4242/.test(h), false, 'a cancelled change survived');
  });

  test('the projection is used, not a second copy of the merge', () => {
    assert.match(SRC, /const workingEntity = draftProjectedEntity\(entity, draft, sheetMode\);/);
    assert.match(SRC, /const money = workingEntity\.money/);
  });

  test('money is declared AFTER the projection it depends on', () => {
    // it was declared 47 lines earlier, which is a temporal dead zone: the
    // sheet threw "Cannot access 'workingEntity' before initialization" and
    // rendered nothing at all
    const wi = SRC.indexOf('const workingEntity = draftProjectedEntity');
    const mi = SRC.indexOf('const money = workingEntity.money');
    assert.ok(wi > 0 && mi > wi, 'money reads the projection before it exists');
  });

  test('and the sheet actually renders, which the static check could not tell', () => {
    assert.doesNotThrow(() => render(null));
  });
});
