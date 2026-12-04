'use strict';
// ============================================================================
// ONE OWNER PER SETTING (v12.4)
// ----------------------------------------------------------------------------
// Three conflicts, all of the same kind: a control that does not own what it
// claims to.
//
//   - "Hide exact HP" existed in device settings AND in Table configuration.
//     The device copy wrote `settings.obfuscateHp`, which is per-machine, while
//     the rule reads the TABLE's value - so the DM could toggle it and see
//     nothing happen.
//   - "Physical Dice" was a DM checkbox saying "players follow this setting
//     automatically". They did not: `effectivePhysicalDice` consults it only
//     when the table is on "Both", and then only for its own owner.
//   - `density`, `reducedMotion` and `radialMenu` were read on every load and
//     settable by nobody.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const open = (mode, diceMode = 'digital', uiPrefs = { density: 'comfortable', radialMenu: true, reducedMotion: null }) => {
  const changes = [], prefs = [];
  const tree = H.renderTree(get('SettingsModal'), {
    settings: { theme: 'dark', physicalDice: false }, onChange: (p) => changes.push(p),
    onClose: () => {}, mode, mapScale: 1, onMapScaleChange: () => {},
    table: { diceMode }, onTableChange: () => {},
    uiPrefs, onUiPrefs: (p) => prefs.push(p) });
  const tabs = tree.root.findAll(n => n.type === 'button'
    && String(n.props?.className || '').includes('settings-tab'), { deep: true });
  const gameplay = tabs.find(t => JSON.stringify(t.props.children).includes('Gameplay'));
  H.act(() => { gameplay.props.onClick(); });
  const html = () => JSON.stringify(tree.toJSON() ?? '');
  const segs = () => tree.root.findAll(n => n.type === 'button'
    && String(n.props?.className || '').includes('tcfg-seg'), { deep: true });
  return { tree, html, segs, changes, prefs, done: () => tree.unmount() };
};

// ============================================================================
describe('HP obfuscation has one owner', () => {
  test('the device duplicate is gone', () => {
    const m = open('dm');
    assert.equal(/Player HP Display/.test(m.html()), false,
      'the per-device copy is still offered');
    m.done();
  });

  test('the SettingsModal no longer writes the per-device copy', () => {
    // the table config legitimately still writes `obfuscateHp` - it owns it -
    // so the assertion has to be scoped to the modal that duplicated it
    const i = SRC.indexOf('function SettingsModal');
    const modal = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    // Strip comments properly: the explanation of the removal names the field,
    // and its CONTINUATION lines carry no marker of their own, so a
    // per-line filter misses them.
    let inBlock = false;
    const code = modal.split('\n').filter((l) => {
      const t = l.trim();
      if (inBlock) { if (t.includes('*/') || t.endsWith('*/}')) inBlock = false; return false; }
      if (t.startsWith('//')) return false;
      if (t.startsWith('/*') || t.startsWith('{/*')) {
        if (!t.includes('*/')) inBlock = true;
        return false;
      }
      return true;
    }).join('\n');
    assert.equal(/obfuscateHp/.test(code), false,
      'the device settings still write the per-machine copy');
  });

  test('the table still owns it', () => {
    const i = SRC.indexOf('function TableConfigControls');
    assert.match(SRC.slice(i, i + 3000), /obfuscateHp: e\.target\.checked/);
  });

  test('and the rule reads the table, which is why the duplicate did nothing', () => {
    assert.match(SRC, /obfuscateHp=\{state\.obfuscateHp\}/);
  });
});

// ============================================================================
describe('Dice are table-owned', () => {
  test('there is no DM checkbox claiming to set everyone', () => {
    const m = open('dm');
    assert.equal(/Let the table enter real-life dice results/.test(m.html()), false);
    m.done();
  });

  test('a Digital table offers no personal choice', () => {
    const m = open('player', 'digital');
    assert.equal(/Your dice/.test(m.html()), false, 'a choice was offered where there is none');
    m.done();
  });

  test('nor does a Physical table', () => {
    const m = open('player', 'physical');
    assert.equal(/Your dice/.test(m.html()), false);
    m.done();
  });

  test('a Both table offers it', () => {
    const m = open('player', 'both');
    assert.match(m.html(), /Your dice/);
    m.done();
  });

  test('to the DM as well, since they roll too', () => {
    const m = open('dm', 'both');
    assert.match(m.html(), /Your dice/);
    m.done();
  });

  test('choosing writes only the personal flag', () => {
    const m = open('player', 'both');
    const seg = m.segs().find(b => JSON.stringify(b.props.children).includes('I roll my own'));
    H.act(() => { seg.props.onClick(); });
    assert.deepEqual({ ...m.changes[0] }, { physicalDice: true });
    m.done();
  });

  test('the resolver is the single answer for everyone', () => {
    const f = get('effectivePhysicalDice');
    assert.equal(f({ diceMode: 'physical' }, { physicalDice: false }), true, 'the table should win');
    assert.equal(f({ diceMode: 'digital' }, { physicalDice: true }), false, 'the table should win');
    assert.equal(f({ diceMode: 'both' }, { physicalDice: true }), true);
    assert.equal(f({ diceMode: 'both' }, { physicalDice: false }), false);
    assert.equal(f({}, {}), false, 'an unconfigured table should not roll physically');
  });

  test('no code reads the raw flag behind the resolver', () => {
    // two player paths read `state.physicalDice`, so a player on a Physical
    // table still got digital rolls
    assert.equal(/state\.physicalDice === true/.test(SRC), false,
      'a surface still bypasses effectivePhysicalDice');
  });

  test('and the player shell is given the table it needs to resolve it', () => {
    // anchor on the SettingsModal mount: `mode="player"` appears on other
    // components earlier in the file
    const i = SRC.indexOf('onClose={onCloseSettings}\n          mode="player"');
    assert.ok(i > 0, 'the player settings mount could not be found');
    assert.match(SRC.slice(i, i + 500), /table=\{state\.table\}/,
      'the player settings had no table, so the choice could never appear');
  });
});

// ============================================================================
describe('The three read-only preferences are settable', () => {
  test('the section appears', () => {
    const m = open('player');
    assert.match(m.html(), /This device/);
    m.done();
  });

  test('density can be changed', () => {
    const m = open('player');
    const seg = m.segs().find(b => JSON.stringify(b.props.children).includes('Compact'));
    H.act(() => { seg.props.onClick(); });
    assert.deepEqual({ ...m.prefs[0] }, { density: 'compact' });
    m.done();
  });

  test('the radial menu can be turned off', () => {
    const m = open('player');
    const box = m.tree.root.findAll(n => n.type === 'input' && n.props.type === 'checkbox', { deep: true })
      .find(b => b.props.checked === true);
    H.act(() => { box.props.onChange({ target: { checked: false } }); });
    assert.deepEqual({ ...m.prefs[0] }, { radialMenu: false });
    m.done();
  });

  test('reduced motion offers a follow-the-system option, not just on and off', () => {
    // the pref is tri-state: null means defer to the OS
    const m = open('player');
    assert.match(m.html(), /Follow system/);
    m.done();
  });

  test('and choosing it writes null rather than false', () => {
    const m = open('player', 'digital', { density: 'comfortable', radialMenu: true, reducedMotion: true });
    const seg = m.segs().find(b => JSON.stringify(b.props.children).includes('Follow system'));
    H.act(() => { seg.props.onClick(); });
    assert.equal(m.prefs[0].reducedMotion, null, 'following the system became an explicit "off"');
    m.done();
  });

  test('the values match what the app actually reads', () => {
    // a control writing a value the reader does not understand is the same
    // class of bug as the one this version removes
    assert.equal(get('prefersReducedMotion')({ reducedMotion: true }), true);
    assert.equal(get('prefersReducedMotion')({ reducedMotion: false }), false);
    assert.equal(get('radialEnabled')({ radialMenu: false }), false);
    assert.equal(get('radialEnabled')({ radialMenu: true }), true);
  });

  test('a shell that passes no prefs simply omits the section', () => {
    const tree = H.renderTree(get('SettingsModal'), {
      settings: { theme: 'dark' }, onChange: () => {}, onClose: () => {}, mode: 'player',
      mapScale: 1, onMapScaleChange: () => {} });
    assert.equal(/This device/.test(JSON.stringify(tree.toJSON() ?? '')), false);
    tree.unmount();
  });
});
