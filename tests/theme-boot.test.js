'use strict';
// ============================================================================
// FOUR THEMES FLASHED ON EVERY LOAD (v14.4)
// ----------------------------------------------------------------------------
// index.html's no-FOUC boot script validated the saved theme against a
// HAND-TYPED list of eight ids. `THEMES` in app.js and the `[data-theme]`
// blocks in styles.css both defined twelve.
//
// Sketchbook, Charcoal, Accessible Dark and Accessible Light were not on the
// list, so the boot script discarded the saved value and painted `dark` until
// React mounted - a visible flash on every load. Two of the four are the
// colourblind-safe palettes, whose entire purpose is contrast.
//
// The whitelist is GENERATED from THEMES now. Adding a thirteenth theme cannot
// reintroduce this, because the build regenerates it and the gate refuses a
// mismatch.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

const themeIds = [...SRC.match(/const THEMES = \[([\s\S]*?)\n\];/)[1]
  .matchAll(/id: '([^']+)'/g)].map(m => m[1]);
const whitelist = [...(HTML.match(/var valid = \{[^}]*\};/)[0])
  .matchAll(/(\w+): 1/g)].map(m => m[1]);

// ============================================================================
describe('Every theme survives the boot script', () => {
  test('the parse found both lists', () => {
    assert.ok(themeIds.length >= 12, `only ${themeIds.length} themes parsed`);
    assert.ok(whitelist.length >= 12, `only ${whitelist.length} whitelisted`);
  });

  test('no theme is missing from the whitelist', () => {
    const missing = themeIds.filter(id => !whitelist.includes(id));
    assert.deepEqual(missing, [],
      `these would flash default dark on every load: ${missing.join(', ')}`);
  });

  test('the four that used to flash are present', () => {
    for (const id of ['paperlight', 'paperdark', 'cbdark', 'cblight']) {
      assert.ok(whitelist.includes(id), `${id} still flashes`);
    }
  });

  test('the colourblind-safe palettes especially', () => {
    // a contrast palette that paints the wrong colours first is worse than
    // useless to the people who chose it
    assert.ok(whitelist.includes('cbdark'));
    assert.ok(whitelist.includes('cblight'));
  });

  test('and the whitelist holds nothing that no longer exists', () => {
    const extra = whitelist.filter(id => !themeIds.includes(id));
    assert.deepEqual(extra, [], `stale ids: ${extra.join(', ')}`);
  });

  test('every theme also has a stylesheet block', () => {
    // a whitelisted theme with no CSS would boot into an unstyled page
    const missing = themeIds.filter(id =>
      !new RegExp(`\\[data-theme=["']?${id}["']?\\]`).test(CSS));
    assert.deepEqual(missing, [], `no [data-theme] block for: ${missing.join(', ')}`);
  });

  test('the default is one of them', () => {
    assert.match(HTML, /var theme = 'dark';/);
    assert.ok(themeIds.includes('dark'));
  });
});

describe('The list is generated, not maintained', () => {
  test('the build regenerates it', () => {
    const build = fs.readFileSync(path.join(ROOT, 'build.sh'), 'utf8');
    assert.match(build, /sync-theme-whitelist\.js/);
  });

  test('and the gate refuses a mismatch', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /sync-theme-whitelist\.js --check/);
  });

  test('--check passes on the committed tree', () => {
    const out = execFileSync('node', ['tools/sync-theme-whitelist.js', '--check'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.match(out, /OK: boot whitelist matches THEMES/);
  });

  test('and --check FAILS when a theme is dropped', () => {
    // the gate is only worth having if it actually catches the drift
    const html = path.join(ROOT, 'index.html');
    const original = fs.readFileSync(html, 'utf8');
    try {
      fs.writeFileSync(html, original.replace(/cbdark: 1, /, ''));
      let failed = false, stderr = '';
      try {
        execFileSync('node', ['tools/sync-theme-whitelist.js', '--check'],
          { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });
      } catch (e) { failed = true; stderr = String(e.stderr || ''); }
      assert.equal(failed, true, 'a dropped theme passed the check');
      assert.match(stderr, /cbdark/, 'the failure did not name the theme');
    } finally {
      fs.writeFileSync(html, original);
    }
  });
});
