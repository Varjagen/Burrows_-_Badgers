'use strict';
// ============================================================================
// A MONSTER'S SHEET IS ITS STAT BLOCK (v26.127, CONTRACT 11ns)
// ----------------------------------------------------------------------------
// Sheet step 3b, findings 12 and 13 of the sheet review: a monster's Overview
// was about 3,400px of scrolling and asked for its Class, Race, Background,
// Player, XP and Level; its damage defences were chips and again text; its
// scores, saves and skills were on two tabs. A monster, a familiar, a neutral
// beast and an NPC without a class now get Stat block, Spells (when it
// casts), Loot, Notes and, for the GM, GM.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const cls = (n, c) => String(n.props?.className || '').split(' ').includes(c);

const GOBLIN = (o = {}) => ({ ...A.makeEntity({ ...get('BUILTIN_TOKEN_PRESETS').find(p => p.name === 'Goblin').entity, id: 'gob' }), ...o });
const STATE = (e) => ({ ...A.migrateState(A.makeDefaultState()), entities: { [e.id]: e } });

function sheet(entity, { isDM = true, tab, ...over } = {}) {
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: 'edit', campaignState: STATE(entity),
    initialTab: tab, onField: () => {}, onRoll: () => null, ...over });
  const all = (p) => t.root.findAll(p, { deep: true });
  return { t, all,
    tabs: () => all(n => n.props?.role === 'tab').map(n => [n.props['data-tab'], textOf(n).replace(/^\S+\s/, '').trim()]),
    labels: () => all(n => n.type === 'label').map(l => textOf(l).replace(/\s+/g, ' ').trim()),
    text: () => textOf({ children: [t.toJSON()].flat() }),
    done: () => t.unmount() };
}
const across = (entity, count, opts = {}) => {
  const out = [];
  const tabs = sheet(entity, opts).tabs().map(t => t[0]);
  for (const tab of tabs) { const m = sheet(entity, { ...opts, tab }); const n = count(m); m.done(); if (n) out.push(`${tab}${n > 1 ? ` x${n}` : ''}`); }
  return out;
};

describe('which creatures get the stat block', () => {
  const uses = get('usesStatblockLayout');
  test('a monster, a familiar and a neutral beast', () => {
    for (const type of ['Monster', 'Familiar', 'Neutral Beast']) assert.equal(uses({ type }), true, type);
  });
  test('an NPC without a class, and not one with a class', () => {
    assert.equal(uses({ type: 'NPC' }), true);
    assert.equal(uses({ type: 'NPC', class: 'Fighter', classes: [{ class: 'Fighter', level: 3 }] }), false);
  });
  test('never a character, an object or a label', () => {
    for (const type of ['PC', 'Object', 'Label']) assert.equal(uses({ type }), false, type);
  });
});

describe('the tabs', () => {
  test('a monster that does not cast: Stat block, Loot, Notes, GM', () => {
    const m = sheet(GOBLIN());
    assert.deepEqual(m.tabs(), [['overview', 'Stat block'], ['inventory', 'Loot'], ['biography', 'Notes'], ['gm', 'GM']]);
    m.done();
  });
  test('one that casts also has Spells', () => {
    for (const o of [{ spellcasting: { saveDc: 13 } }, { spellbook: [{ id: 's', name: 'Fire Bolt' }] }, { innateSpellcasting: { atWill: ['Minor Illusion'], perDay: {} } }]) {
      const m = sheet(GOBLIN(o));
      assert.deepEqual(m.tabs().map(t => t[0]), ['overview', 'spells', 'inventory', 'biography', 'gm'], JSON.stringify(o));
      m.done();
    }
  });
  test('a player sees no GM tab on a familiar', () => {
    const m = sheet(GOBLIN({ type: 'Familiar' }), { isDM: false });
    assert.deepEqual(m.tabs().map(t => t[0]), ['overview', 'inventory', 'biography']);
    m.done();
  });
  test('an NPC with a class keeps the character-style tabs', () => {
    const m = sheet(GOBLIN({ type: 'NPC', class: 'Fighter', classes: [{ class: 'Fighter', level: 3 }] }));
    assert.ok(m.tabs().some(t => t[0] === 'abilities'));
    assert.equal(m.tabs().some(t => t[1] === 'Stat block'), false);
    m.done();
  });
  test('old tab names open something it has', () => {
    const tabs = sheet(GOBLIN()).tabs();
    const norm = get('normalizeSheetTab');
    assert.equal(norm('abilities', tabs), 'overview');
    assert.equal(norm('combat', tabs), 'overview');
    assert.equal(norm('features', tabs), 'overview');
    assert.equal(norm('entity', tabs), 'gm');
  });
});

describe('the stat block has no character fields', () => {
  test('no Level, Class, Race, Background, Player or XP; it has Alignment', () => {
    const labels = sheet(GOBLIN()).labels();
    for (const gone of ['Level', 'Class', 'Race / Kin', 'Background', 'Player', 'XP']) {
      assert.equal(labels.some(l => l === gone), false, `a monster has ${gone}`);
    }
    assert.ok(labels.includes('Alignment'));
  });
});

describe('each fact once', () => {
  const g = GOBLIN();
  test('damage defences: one control, the stat block\'s', () => {
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'button' && cls(n, 'dmgmod-chip')).length), []);
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'Resistances').length), ['overview']);
  });
  test('the scores, the languages and the hit dice once', () => {
    // found in this step: they had no tab gate, and showed again on GM
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'STR score').length), ['overview']);
    assert.deepEqual(across(g, (m) => m.labels().filter(l => l === 'Languages').length), ['overview']);
  });
  test('saving throws once: the stat block\'s totals, no second set of chips', () => {
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'input' && (n.props['aria-label'] || '').startsWith('STR saving throw total')).length), ['overview']);
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'button' && /saving throw/.test(String(n.props['aria-label'] || ''))).length), []);
  });
  test('the attacks and the rolls are in the stat block', () => {
    assert.deepEqual(across(g, (m) => m.all(n => typeof n.type === 'string' && cls(n, 'csheet-attacks')).length), ['overview']);
    assert.deepEqual(across(g, (m) => m.all(n => typeof n.type === 'string' && cls(n, 'roll-surface')).length), ['overview']);
  });
  test('the GM-only block is on GM', () => {
    assert.deepEqual(across(g, (m) => m.all(n => n.type === 'section' && n.props['aria-label'] === 'GM only').length), ['gm']);
  });
});

describe('nothing typed before is lost', () => {
  test('text in Features & Traits and in the proficiency notes is on Notes', () => {
    const m = sheet(GOBLIN({ features: 'Ambusher from an old homebrew', proficiencies: 'Thieves’ cant' }), { tab: 'biography' });
    const t = m.all(n => n.type === 'textarea' || n.type === 'input').map(n => String(n.props.value ?? '')).join(' | ');
    assert.match(t, /Ambusher from an old homebrew/);
    assert.match(t, /Thieves’ cant/);
    m.done();
  });
  test('a familiar\'s bond is on its stat block', () => {
    const m = sheet(GOBLIN({ type: 'Familiar', faction: 'Wren' }));
    assert.ok(m.labels().includes('Bonded to'));
    m.done();
  });
});

describe('the HUD names a familiar\'s tabs as its sheet does', () => {
  test('Stat block, Loot, Notes', () => {
    const i = SRC.indexOf('<div className="hud-sheet-tabs');
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /usesStatblockLayout\(claimedEntity\)/);
    assert.match(block, /\['overview', '[^']+', 'Stat block'\], \['inventory', '[^']+', 'Loot'\], \['biography', '[^']+', 'Notes'\]/);
  });
});
