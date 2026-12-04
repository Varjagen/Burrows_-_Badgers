'use strict';
// ============================================================================
// THE BUTTON THAT LOOKED DEAD (v9.83)
// ----------------------------------------------------------------------------
// "＋ Add to map" in the bestiary is async. Before the edit form opens,
// `newFromPreset` calls `resolvePresetImage`, which probes assets/tokens/ for a
// matching file - up to six name slugs across five extensions, sequentially,
// each a 404 round-trip against a static host. Cached afterwards, so it is the
// FIRST add of a session that stalls, which is precisely the add during which
// the DM has no evidence the button works.
//
// Nothing marked the click. These tests assert the button reports its own
// state, and that a second click during the wait cannot start a second
// creature.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');
const TestRenderer = require('react-test-renderer');

// the harness's `act` is sync; an async settle needs the awaiting form
const actAsync = async (fn) => { await TestRenderer.act(async () => { await fn(); }); };

const H = loadRender();
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const BestiaryMenu = H.get('BestiaryMenu');

const PRESETS = [
  { id: 'test:badger', name: 'Badger', category: 'Test', entity: { type: 'Monster', name: 'Badger' } },
  { id: 'test:stoat', name: 'Stoat', category: 'Test', entity: { type: 'Monster', name: 'Stoat' } },
];

// A pick that hangs until the test releases it - standing in for the image probe.
function deferred() {
  let release;
  const promise = new Promise((res) => { release = res; });
  return { promise, release };
}

function mount(onPick) {
  const tree = H.renderTree(BestiaryMenu, {
    builtins: PRESETS, custom: [], onPick,
    onDelete: () => {}, onToggleSummonable: () => {}, summonable: {}, onClose: () => {},
  });
  const adds = () => tree.root.findAll(
    (n) => typeof n.type === 'string' && String(n.props?.className || '').includes('bes-add'),
    { deep: true });
  const label = (i = 0) => {
    const kids = adds()[i].props.children;
    return (Array.isArray(kids) ? kids : [kids]).filter(x => typeof x === 'string').join('');
  };
  return { tree, adds, label, done: () => tree.unmount() };
}

describe('The bestiary add button reports that it took the click', () => {
  test('it reads "＋ Add to map" at rest, and is not disabled', () => {
    const m = mount(async () => {});
    assert.match(m.label(), /Add to map/);
    assert.equal(!!m.adds()[0].props.disabled, false);
    m.done();
  });

  test('while the pick is in flight it says so', async () => {
    const d = deferred();
    const m = mount(() => d.promise);
    H.act(() => { m.adds()[0].props.onClick({ stopPropagation() {} }); });
    assert.match(m.label(), /Adding/, 'the button still reads as idle mid-add');
    assert.equal(m.adds()[0].props.disabled, true, 'a busy button still accepts clicks');
    assert.equal(m.adds()[0].props['aria-busy'], true, 'a screen reader is told nothing');
    d.release();
    m.done();
  });

  test('and returns to rest if the pick settles with the menu still open', async () => {
    const d = deferred();
    const m = mount(() => d.promise);
    H.act(() => { m.adds()[0].props.onClick({ stopPropagation() {} }); });
    await actAsync(async () => { d.release(); await d.promise; });
    assert.match(m.label(), /Add to map/, 'the button is stuck in its busy state');
    assert.equal(!!m.adds()[0].props.disabled, false);
    m.done();
  });

  test('only the pressed card changes label - the state is a preset id, not a flag', () => {
    const d = deferred();
    const m = mount(() => d.promise);
    H.act(() => { m.adds()[0].props.onClick({ stopPropagation() {} }); });
    assert.match(m.label(0), /Adding/);
    assert.match(m.label(1), /Add to map/, 'every card claims to be the one being added');
    d.release();
    m.done();
  });

  test('an impatient second click cannot start a second creature', () => {
    const d = deferred();
    let picks = 0;
    const m = mount(() => { picks += 1; return d.promise; });
    H.act(() => { m.adds()[0].props.onClick({ stopPropagation() {} }); });
    H.act(() => { m.adds()[0].props.onClick({ stopPropagation() {} }); });
    H.act(() => { m.adds()[1].props.onClick({ stopPropagation() {} }); });
    assert.equal(picks, 1, `${picks} creatures queued from one intended add`);
    d.release();
    m.done();
  });

  test('a pick that throws does not strand the button', async () => {
    const m = mount(async () => { throw new Error('probe failed'); });
    await actAsync(async () => {
      m.adds()[0].props.onClick({ stopPropagation() {} });
      await new Promise(r => setTimeout(r, 0));
    });
    assert.equal(!!m.adds()[0].props.disabled, false,
      'a failed add leaves the bestiary permanently unusable');
    m.done();
  });

  test('the busy state stays legible - .btn:disabled would fade it to 40%', () => {
    assert.match(CSS, /\.btn:disabled \{[^}]*opacity: 0\.4/,
      'the premise of this test has changed; re-check the busy styling');
    assert.match(CSS, /\.bes-add\.is-adding:disabled \{[^}]*opacity: 1/,
      'the busy button is dimmer than the idle one, which is the wrong signal');
  });

  test('and its pulse respects prefers-reduced-motion', () => {
    assert.match(CSS, /prefers-reduced-motion: reduce\) \{\s*\.bes-add\.is-adding:disabled \{ animation: none/);
  });
});

describe('The delay this covers for is real, and still there', () => {

  test('resolvePresetImage probes sequentially - the cost is slugs × extensions', () => {
    const exts = (SRC.match(/const ASSET_TOKEN_EXTS = \[([^\]]*)\]/) || [])[1] || '';
    assert.ok(exts.split(',').length >= 4, 'fewer extensions than expected');
    const slugs = H.get('presetAssetSlugs')({ id: 'bnb:robin', name: 'Robin', entity: { name: 'Robin' } });
    assert.ok(slugs.length >= 2, 'a preset should yield several candidate filenames');
    assert.match(SRC, /for \(const slug of presetAssetSlugs\(preset\)\)[\s\S]{0,200}await probeImageExists/,
      'the probe loop has changed shape; re-measure the delay this covers for');
  });

  test('but only once per preset per session', () => {
    assert.match(SRC, /_presetImageCache\.set\(key, job\)/,
      'the probe result is not cached; every add would pay the full cost');
  });
});
