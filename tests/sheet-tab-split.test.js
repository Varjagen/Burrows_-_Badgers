'use strict';
// ============================================================================
// A CHARACTER'S OVERVIEW IS SPLIT INTO COMBAT, IDENTITY AND GM (v26.125,
// CONTRACT 11nq)
// ----------------------------------------------------------------------------
// Sheet step 2d. A character's Overview mixed who they are (name, class,
// level, portrait), what fights (AC, speeds, hit point maximum, defences,
// senses) and the GM's own fields, and repeated the ability scores and
// languages that other tabs also had. The approved layout gives each its own
// tab: Combat, Identity (which takes in the Level & background tab) and GM,
// the last for the GM only. A monster, object or label keeps Overview until
// its own layout (sheet step 3).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const PC = (o = {}) => A.applyLevelUp({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 2, class: 'Fighter',
  classes: [{ class: 'Fighter', level: 2 }], race: 'Human', stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 },
  hp: { current: 20, max: 20 }, items: [], weapons: [], spellbook: [], money: { gp: 5 }, darkvision: 0, ...o }, { level: 2 });
const ORC = () => A.makeEntity({ id: 'orc', name: 'Orc', type: 'Monster', stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 }, hp: { current: 15, max: 15 } });
const STATE = () => A.migrateState(A.makeDefaultState());
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const cls = (n, c) => String(n.props?.className || '').split(' ').includes(c);

function sheet({ entity = PC(), isDM = true, tab, sheetMode = 'edit', ...over } = {}) {
  const calls = [];
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode, campaignState: STATE(), initialTab: tab,
    onField: (p) => calls.push(['field', p]), onRequest: (r) => calls.push(['request', r]), onMaxHp: () => {}, ...over });
  const all = (p) => t.root.findAll(p, { deep: true });
  return { t, calls, all,
    tabs: () => all(n => n.props?.role === 'tab').map(n => n.props['data-tab']),
    selected: () => all(n => n.props?.role === 'tab' && n.props['aria-selected'] === true).map(n => n.props['data-tab'])[0],
    labels: () => all(n => n.type === 'label').map(l => textOf(l).trim()),
    done: () => t.unmount() };
}

const PLAYER_TABS = ['resources', 'abilities', 'combat', 'spells', 'inventory', 'features', 'identity', 'biography'];

describe('a character has Combat, Identity and, for the GM, GM', () => {
  test('the player sees eight tabs, with no Overview and no Level & background', () => {
    const m = sheet({ isDM: false, sheetMode: 'play' });
    assert.deepEqual(m.tabs(), PLAYER_TABS);
    m.done();
  });
  test('the GM sees the same tabs and a GM tab last', () => {
    const m = sheet();
    assert.deepEqual(m.tabs(), [...PLAYER_TABS, 'gm']);
    m.done();
  });
  test('a player who asks for the GM tab gets a tab they have', () => {
    const m = sheet({ isDM: false, tab: 'gm' });
    assert.ok(PLAYER_TABS.includes(m.selected()), m.selected());
    assert.equal(m.all(n => cls(n, 'csheet-gm-block')).length, 0);
    m.done();
  });
  test('a monster keeps Overview (its own layout is step 3)', () => {
    const m = sheet({ entity: ORC() });
    assert.equal(m.tabs()[0], 'overview');
    assert.equal(m.tabs().includes('identity'), false);
    m.done();
  });
});

describe('each part of the old Overview has one tab', () => {
  // [what, how to find it, the one tab it is on]
  const facts = [
    ['the name', (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'Name').length, 'identity'],
    ['the class', (m) => m.all(n => n.props?.['data-field'] === 'class' && n.type === 'select').length, 'identity'],
    ['the portrait', (m) => m.all(n => n.type === 'button' && n.props['data-field'] === 'imageUrl').length, 'identity'],
    ['levelling', (m) => m.all(n => n.type === 'div' && n.props['data-field'] === 'level' && cls(n, 'csheet-fieldgroup')).length, 'identity'],
    ['the background box', (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'Background').length + m.all(n => n.type === 'div' && n.props['data-field'] === 'background' && cls(n, 'csheet-fieldgroup')).length, 'identity'],
    ['the background picker', (m) => m.all(n => n.type === 'div' && n.props['data-field'] === 'background' && cls(n, 'csheet-fieldgroup')).length, 'identity'],
    ['the AC read-out', (m) => m.all(n => n.props?.['data-derived'] === 'ac' && cls(n, 'derived-box')).length, 'combat'],
    ['the walk speed', (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'Walk speed').length, 'combat'],
    ['the hit point maximum', (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'Maximum hit points').length, 'combat'],
    ['the damage defences', (m) => m.all(n => n.type === 'button' && cls(n, 'dmgmod-chip') && n.props['aria-label'].startsWith('Fire')).length, 'combat'],
    ['darkvision', (m) => m.all(n => n.type === 'input' && n.props['data-field'] === 'darkvision').length, 'combat'],
    // v26.134 (11nz)
    ['every sense', (m) => m.all(n => n.props?.['data-senses-block']).length, 'combat'],
    ['the creature type', (m) => m.all(n => n.type === 'select' && n.props['aria-label'] === 'Creature type').length, 'identity'],
    ['the passive scores', (m) => m.all(n => n.props?.['data-passives-block']).length, 'abilities'],
    ['carry weight', (m) => m.all(n => n.props?.['data-carrying-block']).length, 'inventory'],
    ['the languages', (m) => m.all(n => n.type === 'fieldset' && n.props['data-field'] === 'languages').length, 'features'],
    ['the STR score', (m) => m.all(n => n.type === 'input' && n.props['aria-label'] === 'STR score').length, 'abilities'],
    ['the type', (m) => m.all(n => n.type === 'select' && n.props.id === 'csheet-type-pc').length, 'gm'],
    ['sickness', (m) => m.labels().filter(l => l.startsWith('Sickness')).length, 'gm'],
    ['the GM-only block', (m) => m.all(n => n.type === 'section' && cls(n, 'csheet-gm-block')).length, 'gm'],
  ];
  for (const [what, count, home] of facts) {
    test(`${what}: once, on ${home}`, () => {
      const on = [];
      for (const tab of [...PLAYER_TABS, 'gm']) {
        const m = sheet({ tab });
        const n = count(m);
        m.done();
        if (n) on.push(`${tab}${n > 1 ? ` x${n}` : ''}`);
      }
      assert.deepEqual(on, [home]);
    });
  }
  test('the hand-entered note is the GM\'s, on the GM tab', () => {
    const at = (tab) => { const m = sheet({ entity: PC({ handEntered: true }), tab }); const n = m.all(n => cls(n, 'csheet-hand-entered')).length; m.done(); return n; };
    assert.equal(at('gm'), 1);
    assert.equal(at('identity'), 0);
  });
});

describe('a player still asks the GM to change a score', () => {
  test('the ± buttons are on Abilities and send the request', () => {
    const m = sheet({ isDM: false, sheetMode: 'play', requestMode: true, tab: 'abilities' });
    const up = m.all(n => n.type === 'button' && n.props['aria-label'] === 'Ask to raise STR to 17')[0];
    assert.ok(up, 'no request button');
    H.act(() => up.props.onClick());
    assert.deepEqual(JSON.parse(JSON.stringify(m.calls.at(-1))), ['request', { kind: 'stat_change', data: { stat: 'str', to: 17 } }]);
    m.done();
  });
  test('and not on Combat or Identity', () => {
    for (const tab of ['combat', 'identity']) {
      const m = sheet({ isDM: false, sheetMode: 'play', requestMode: true, tab });
      assert.equal(m.all(n => n.type === 'button' && /^Ask to (raise|lower)/.test(String(n.props['aria-label'] || ''))).length, 0, tab);
      m.done();
    }
  });
  test('the GM has no request buttons, only the scores', () => {
    const m = sheet({ tab: 'abilities' });
    assert.equal(m.all(n => n.type === 'button' && /^Ask to/.test(String(n.props['aria-label'] || ''))).length, 0);
    m.done();
  });
});

describe('old tab names still open something sensible', () => {
  const norm = get('normalizeSheetTab');
  const tabs = PLAYER_TABS.map(t => [t, t]);
  test('Level & background and Overview open Identity', () => {
    assert.equal(norm('build', tabs), 'identity');
    assert.equal(norm('overview', tabs), 'identity');
    assert.equal(norm('core', tabs), 'identity');
  });
  test('Combat opens a character\'s Combat tab, and a monster\'s attacks', () => {
    assert.equal(norm('combat', tabs), 'combat');
    assert.equal(norm('combat', [['overview', 'O'], ['abilities', 'A']]), 'abilities');
  });
  test('the sheet opens the Combat tab when asked for it by name', () => {
    const m = sheet({ tab: 'combat' });
    assert.equal(m.selected(), 'combat');
    m.done();
  });
  test('the HUD\'s edit reminder opens Identity, where levelling is', () => {
    const m = sheet({ tab: 'build' });
    assert.equal(m.selected(), 'identity');
    m.done();
  });
});

describe('the HUD names the new tabs', () => {
  test('a character\'s HUD offers Combat and Identity', () => {
    const i = SRC.indexOf('<div className="hud-sheet-tabs');
    const block = SRC.slice(i, i + 900);
    assert.match(block, /\['combat', '[^']+', 'Combat'\]/);
    assert.match(block, /\['identity', '[^']+', 'Identity'\]/);
    assert.equal(/\['overview', '[^']+', 'Overview'\], \['spells'/.test(block), false);
  });
});
