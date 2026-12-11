'use strict';
// ============================================================================
// THE SHEET SUMMARY (v26.122, CONTRACT 11nn)
// ----------------------------------------------------------------------------
// Sheet step 2a. Who this is, AC, initiative, speed, hit points with temporary
// hit points, damage and healing, conditions and concentration, and for a
// character Inspiration and the three passives, in one place that stays put
// while the tabs change. Current and temporary hit points, Inspiration and
// conditions moved here from Overview: each has one home, not two.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const PC = (extra = {}) => ({ ...A.applyLevelUp({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 3, class: 'Druid',
  classes: [{ class: 'Druid', level: 3 }], race: 'Elf', stats: { str: 8, dex: 14, con: 13, int: 10, wis: 17, cha: 10 },
  hp: { current: 19, max: 24 }, items: [], weapons: [], spellbook: [], money: { gp: 10 } }, { level: 3 }), ...extra });
const OBJECT = () => ({ id: 'chest', type: 'Object', name: 'Chest', conditions: [], hp: { current: 5, max: 5 }, items: [], ac: 15 });
const LABEL = () => A.makeEntity({ type: 'Label', name: 'Ruined gate' });
const TABS = ['overview', 'abilities', 'spells', 'inventory', 'features', 'biography', 'build'];

function render(entity, props = {}) {
  const calls = [];
  const rec = (k) => (...a) => calls.push([k, ...a]);
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: true, sheetMode: 'edit',
    campaignState: A.migrateState(A.makeDefaultState()),
    onField: rec('field'), onHpAdjust: rec('hp'), onTempHp: rec('temp'), onMaxHp: rec('max'), onSetHp: rec('set'),
    onToggleCondition: rec('cond'), onInspiration: rec('insp'), onDropConcentration: rec('drop'), ...props });
  const all = (pred) => t.root.findAll(n => typeof n.type === 'string' && pred(n), { deep: true });
  const cls = (n, c) => String(n.props?.className || '').split(' ').includes(c);
  const summary = () => all(n => n.type === 'aside' && cls(n, 'csheet-summary'))[0];
  const text = (n) => (n ? n.findAll(x => typeof x.type === 'string', { deep: true }).flatMap(x => x.children.filter(c => typeof c === 'string')).join(' ') : '');
  const byAria = (aria, root = t.root) => root.findAll(n => n.props?.['aria-label'] === aria && typeof n.type === 'string', { deep: true });
  return { t, calls, all, cls, summary, text, byAria, done: () => t.unmount() };
}

describe('the summary is on every sheet but a map label', () => {
  test('a character: name, the build line, AC, Init, Speed, hit points, Inspiration and the passives', () => {
    const m = render(PC());
    const s = m.summary();
    assert.ok(s, 'no summary');
    const tx = m.text(s);
    assert.match(tx, /Wren/);
    assert.match(tx, /Elf Druid 3/);
    assert.match(tx, /Medium humanoid/);
    for (const k of ['ac', 'init', 'speed', 'hp']) assert.equal(s.findAll(n => n.props?.['data-vital'] === k).length, 1, k);
    assert.match(tx, /Passive Perception/);
    assert.match(tx, /Passive Insight/);
    assert.match(tx, /Passive Investigation/);
    assert.equal(String(m.byAria('Current hit points', s)[0].props.value), '19');
    assert.match(tx, /\/\s+24/);
    m.done();
  });
  test('the passive scores are the ones the rules compute', () => {
    const e = PC();
    const m = render(e);
    const tx = m.text(m.summary());
    assert.match(tx, new RegExp(`Passive Perception ${A.passivePerceptionOf(e, {}).score}`));
    assert.match(tx, new RegExp(`Passive Insight ${A.passiveCheckOf(e, 'Insight')}`));
    m.done();
  });
  test('an object: AC and hit points, no initiative, speed or conditions', () => {
    const m = render(OBJECT());
    const s = m.summary();
    assert.ok(s);
    assert.equal(s.findAll(n => n.props?.['data-vital'] === 'ac').length, 1);
    assert.equal(s.findAll(n => n.props?.['data-vital'] === 'init').length, 0);
    assert.equal(s.findAll(n => n.props?.['data-vital'] === 'speed').length, 0);
    assert.doesNotMatch(m.text(s), /Conditions|Passive/);
    m.done();
  });
  test('a map label has none', () => {
    const m = render(LABEL());
    assert.equal(m.summary(), undefined);
    m.done();
  });
  test('the summary stays the same on every tab', () => {
    for (const tab of TABS) {
      const m = render(PC(), { initialTab: tab });
      assert.ok(m.summary(), tab);
      m.done();
    }
  });
});

describe('one home: each of these is in the summary and nowhere else', () => {
  for (const aria of ['Current hit points', 'Temporary hit points', 'Damage or healing amount']) {
    test(`"${aria}" appears once, in the summary, on every tab`, () => {
      for (const tab of TABS) {
        const m = render(PC(), { initialTab: tab });
        const hits = m.all(n => ['input'].includes(n.type) && n.props['aria-label'] === aria);
        assert.equal(hits.length, 1, `${tab}: ${hits.length}`);
        assert.ok(m.byAria(aria, m.summary()).length === 1, `${tab}: not in the summary`);
        m.done();
      }
    });
  }
  test('Overview no longer has its own Conditions or Inspiration block', () => {
    const m = render(PC({ inspiration: true }), { initialTab: 'combat' });
    const body = m.all(n => m.cls(n, 'csheet-body'))[0];
    const labels = body.findAll(n => n.type === 'label', { deep: true }).map(l => m.text(l));
    assert.equal(labels.some(l => /^Conditions/.test(l)), false, labels.join('|'));
    assert.equal(labels.some(l => /^Inspiration/.test(l)), false, labels.join('|'));
    assert.equal(body.findAll(n => n.props?.className === 'insp-toggle', { deep: true }).length, 0);
    m.done();
  });
});

describe('one number for one fact', () => {
  // v26.128: the box is a worked-out value with a GM override (11nt); the
  // player's view shows the number
  test('a character\'s AC on Combat is the AC the summary shows, not the stored number', () => {
    // the stored \`ac\` is not read for a PC: armour, Dexterity and shield are
    const e = PC({ ac: 3 });
    const m = render(e, { initialTab: 'combat', isDM: false, sheetMode: 'play' });
    const want = String(A.resolveArmorClass(e).ac);
    assert.notEqual(want, '3');
    const rail = m.summary().findAll(n => n.props?.['data-vital'] === 'ac')[0];
    assert.match(m.text(rail), new RegExp(`^${want} `));
    const box = m.all(n => n.props?.['data-derived'] === 'ac')[0];
    assert.ok(box, 'Overview still edits the stored ac');
    const val = box.findAll(n => n.props?.className === 'csheet-combatval mono', { deep: true })[0];
    assert.equal(m.text(val), want);
    m.done();
  });
});

describe('one number for one fact: a monster with no AC typed in', () => {
  test('its Overview AC box shows the AC the summary shows, not 0', () => {
    const e = { ...PC(), id: 'gob', type: 'Monster', name: 'Goblin', classes: [], class: null, ac: undefined, armor: { name: 'Leather', baseAc: 11, type: 'light' } };
    const m = render(e, { initialTab: 'overview' });
    const want = String(A.resolveArmorClass(e).ac);
    assert.notEqual(want, '0');
    const rail = m.summary().findAll(n => n.props?.['data-vital'] === 'ac')[0];
    assert.match(m.text(rail), new RegExp(`^${want} `));
    const box = m.byAria('AC')[0];
    assert.equal(String(box.props.value), want);
    m.done();
  });
});

describe('the summary\'s controls use the same validated actions', () => {
  test('Damage and Heal send a signed amount through onHpAdjust', () => {
    const m = render(PC());
    const amt = m.byAria('Damage or healing amount')[0];
    H.act(() => amt.props.onChange({ target: { value: '7' } }));
    const btn = (label) => m.all(n => n.type === 'button' && n.children.includes(label))[0];
    H.act(() => btn('Damage').props.onClick());
    H.act(() => m.byAria('Damage or healing amount')[0].props.onChange({ target: { value: '3' } }));
    H.act(() => btn('Heal').props.onClick());
    assert.deepEqual(m.calls.filter(c => c[0] === 'hp').map(c => c[1]), [-7, 3]);
    m.done();
  });
  test('a condition chip removes that condition; + Add opens the picker and Done closes it', () => {
    const m = render(PC({ conditions: ['Poisoned'] }));
    const chip = m.byAria('Remove Poisoned')[0];
    assert.ok(chip, 'no chip');
    H.act(() => chip.props.onClick());
    assert.deepEqual(m.calls.filter(c => c[0] === 'cond').map(c => c[1]), ['Poisoned']);
    assert.equal(m.all(n => m.cls(n, 'csheet-condpanel')).length, 0);
    const add = m.all(n => n.type === 'button' && n.children.includes('+ Add'))[0];
    H.act(() => add.props.onClick());
    assert.equal(m.all(n => m.cls(n, 'csheet-condpanel')).length, 1);
    assert.ok(m.all(n => m.cls(n, 'cond-sections')).length >= 1, 'the picker did not open');
    const done = m.all(n => n.type === 'button' && n.children.includes('Done'));
    H.act(() => done[done.length - 1].props.onClick());
    assert.equal(m.all(n => m.cls(n, 'csheet-condpanel')).length, 0);
    m.done();
  });
  test('concentration shows with a Drop control', () => {
    const m = render(PC({ concentratingOn: { name: 'Faerie Fire', effectId: 'fx' } }));
    assert.match(m.text(m.summary()), /Faerie Fire/);
    H.act(() => m.byAria('Drop concentration on Faerie Fire')[0].props.onClick());
    assert.equal(m.calls.filter(c => c[0] === 'drop').length, 1);
    m.done();
  });
  test('temporary hit points commit through onTempHp', () => {
    const m = render(PC());
    const i = m.byAria('Temporary hit points')[0];
    H.act(() => i.props.onFocus?.());
    H.act(() => i.props.onChange({ target: { value: '5' } }));
    H.act(() => i.props.onBlur?.());
    assert.deepEqual(m.calls.filter(c => c[0] === 'temp').map(c => c[1]), [5]);
    m.done();
  });
});

describe('what a player cannot do, the summary does not offer', () => {
  test('without a condition handler the chips are text and there is no + Add', () => {
    const m = render(PC({ conditions: ['Poisoned'] }), { isDM: false, onToggleCondition: null });
    assert.equal(m.byAria('Remove Poisoned').length, 0);
    assert.equal(m.all(n => n.type === 'button' && n.children.includes('+ Add')).length, 0);
    assert.match(m.text(m.summary()), /Poisoned/);
    m.done();
  });
  test('a hidden-HP sheet shows the band, never the numbers', () => {
    const m = render(PC({ hp: { current: 3, max: 24 }, tempHp: 4 }), { obfuscateHp: true });
    const s = m.summary();
    assert.equal(m.byAria('Current hit points').length, 0);
    assert.equal(m.byAria('Temporary hit points').length, 0);
    assert.equal(m.byAria('Damage or healing amount').length, 0);
    assert.doesNotMatch(m.text(s), /\b24\b|\/ 3\b/);
    assert.match(m.text(s), new RegExp(A.hpLabel(3 / 24 * 100).text));
    m.done();
  });
  test('a sheet opened only to read offers no Damage, Heal or condition controls', () => {
    const m = render(PC({ conditions: ['Prone'] }), { readOnly: true });
    assert.equal(m.byAria('Remove Prone').length, 0);
    m.done();
  });
});

describe('the frame', () => {
  test('a rail beside the tabs on a wide screen, a strip above them at 900px and below', () => {
    assert.match(CSS, /\.csheet\.has-summary\s*\{[^}]*grid-template-columns:\s*272px minmax\(0, 1fr\)/);
    const at900 = CSS.slice(CSS.indexOf('@media (max-width: 900px)', CSS.indexOf('.csheet-summary')));
    assert.match(at900.slice(0, 600), /\.csheet\.has-summary\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  });
  test('the summary and the tab body scroll on their own', () => {
    assert.match(CSS, /\.csheet-summary\s*\{[^}]*overflow-y:\s*auto/);
    assert.match(CSS, /\.csheet\.has-summary \.csheet-body\s*\{[^}]*overflow-y:\s*auto/);
  });
});
