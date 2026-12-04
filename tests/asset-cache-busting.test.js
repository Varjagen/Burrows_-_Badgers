'use strict';
// ============================================================================
// THE FIX THAT SHIPPED AND DID NOT ARRIVE (v9.85)
// ----------------------------------------------------------------------------
// v9.84 fixed the ability-score field that showed a DEX of 13 as "1". The fix
// was in styles.css, correct, and covered by number-field-width.test.js.
//
// It was reported still broken.
//
// index.html asked for `styles.css` with no version marker. GitHub Pages serves
// static files with a long cache life, so a browser that had loaded the site
// before kept the OLD stylesheet - and there is nothing in a CSS fix that can
// make a browser go and look for it. Every other gate in this project passed:
// app.compiled.js matched app.js, 4319 tests were green, and the deployed page
// still rendered the bug.
//
// The URL is now the version. These tests fail if a deploy could ever be served
// out of a stale cache again.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const VERSION = SRC.match(/const APP_VERSION = "([0-9]+\.[0-9]+)"/)[1];

const localRefs = () => [...HTML.matchAll(/(?:href|src)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((u) => !/^(https?:)?\/\//.test(u) && !u.startsWith('data:') && !u.startsWith('#'));

describe('A deploy cannot be served from a stale cache', () => {
  for (const asset of ['styles.css', 'game-data.js', 'app.compiled.js']) {
    test(`${asset} is requested with the build version in its URL`, () => {
      const found = localRefs().filter((u) => u.split('?')[0] === asset);
      assert.ok(found.length > 0, `${asset} is not referenced by index.html at all`);
      for (const url of found) {
        const v = new URLSearchParams(url.split('?')[1] || '').get('v');
        assert.ok(v, `${asset} has no ?v= - a returning player keeps the old copy`);
        assert.equal(v, VERSION,
          `${asset} is pinned to ${v} while the build is ${VERSION}; the deploy would not reach anyone who has visited before`);
      }
    });
  }

  test('every local asset is covered, not just the three we remembered', () => {
    const bare = localRefs().filter((u) => /\.(css|js)$/.test(u.split('?')[0])
      && !new URLSearchParams(u.split('?')[1] || '').get('v'));
    assert.deepEqual(bare, [], `these load unversioned: ${bare.join(', ')}`);
  });

  test('there are no remote scripts to pin - they are vendored now', () => {
    // v17.1: this asserted the CDN tags were PRESENT and version-pinned. They
    // are served from vendor/ instead, so the property worth checking is that
    // nothing remote executes at all. (CONTRACT 11fh)
    const remote = [...HTML.matchAll(/<script\b[^>]*\bsrc="(https?:\/\/[^"]+)"/g)]
      .map((m) => m[1]);
    assert.deepEqual(remote, [], `remote scripts: ${remote.join(', ')}`);
  });
});

describe('And the marker cannot silently drift from the build', () => {
  test('the check tool passes against the tree as committed', () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'check-asset-versions.js')],
      { encoding: 'utf8' });
    assert.match(out, /OK: index\.html assets are tagged/);
  });

  test('and it FAILS when the version moves without index.html', () => {
    // the check is only worth having if a stale tag actually trips it
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'assetver-'));
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'index.html'));
    fs.writeFileSync(path.join(tmp, 'app.js'),
      SRC.replace(/const APP_VERSION = "[0-9]+\.[0-9]+"/, 'const APP_VERSION = "99.99"'));
    fs.mkdirSync(path.join(tmp, 'tools'));
    fs.copyFileSync(path.join(ROOT, 'tools', 'check-asset-versions.js'),
      path.join(tmp, 'tools', 'check-asset-versions.js'));
    let failed = false;
    try {
      execFileSync(process.execPath, [path.join(tmp, 'tools', 'check-asset-versions.js')],
        { encoding: 'utf8', stdio: 'pipe' });
    } catch (err) {
      failed = true;
      assert.match(String(err.stderr), /APP_VERSION is 99\.99/);
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    assert.ok(failed, 'the check passed a version it should have rejected');
  });

  test('it is wired into the pretest gate, not left as an optional script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-asset-versions/,
      'a check nobody runs is not a check');
  });
});

describe('The v9.84 field fix it was blocking is still correct', () => {
  const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

  test('number inputs do not reserve room for spin buttons', () => {
    assert.match(CSS, /input\[type="number"\]::-webkit-inner-spin-button \{[^}]*-webkit-appearance: none/);
  });

  test('the ability score field is no longer pinned to a one-digit width', () => {
    const rule = CSS.match(/\n\.ability-score \{([^}]*)\}/)[1];
    assert.doesNotMatch(rule, /width: 4[0-9]px/, 'back to a fixed narrow width');
    assert.match(rule, /width: 100%/);
  });
});
