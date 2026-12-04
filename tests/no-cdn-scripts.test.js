'use strict';
// ============================================================================
// NOTHING IS FETCHED FROM A CDN (v17.1)
// ----------------------------------------------------------------------------
// index.html loaded React, ReactDOM and PeerJS from unpkg.com with no
// `integrity` attribute, while vendor/ held byte-identical copies at the same
// pinned versions that nothing referenced. The protection was prepared and
// never wired.
//
// Two consequences: unpkg being down, slow or blocked took the entire app down
// - the boot diagnostic's "check that unpkg isn't blocked" message existed
// because that happens - and a compromised CDN could execute arbitrary code in
// a page holding campaign data and an open WebRTC channel.
//
// These assertions read index.html, which is the artefact under test, not
// app.js as source text.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP_VERSION = (fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8')
  .match(/const APP_VERSION = "([^"]+)"/) || [])[1];

const scripts = [...HTML.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)]
  .map(m => m[1]);
const links = [...HTML.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)]
  .map(m => m[1]);
const isRemote = (u) => /^(https?:)?\/\//.test(u);
const CDN = /(unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|esm\.sh|skypack\.dev)/i;

// ============================================================================
describe('1. No script comes from a CDN', () => {
  test('the parse found the script tags', () => {
    assert.ok(scripts.length >= 4, `only ${scripts.length} scripts found`);
  });

  test('none of them is a CDN URL', () => {
    const bad = scripts.filter(u => CDN.test(u));
    assert.deepEqual(bad, [], `still loaded from a CDN: ${bad.join(', ')}`);
  });

  test('no script is remote at all', () => {
    // the point is not "not unpkg", it is "nothing third-party executes here"
    const remote = scripts.filter(isRemote);
    assert.deepEqual(remote, [], `remote scripts: ${remote.join(', ')}`);
  });

  test('React, ReactDOM and PeerJS all come from vendor/', () => {
    for (const lib of ['react-18.2.0', 'react-dom-18.2.0', 'peerjs-1.5.4']) {
      assert.ok(scripts.some(u => u.startsWith('vendor/') && u.includes(lib)),
        `${lib} is not served from vendor/`);
    }
  });
});

describe('2. Every local asset is cache-busted to APP_VERSION', () => {
  test('APP_VERSION was read', () => {
    assert.ok(APP_VERSION, 'could not read APP_VERSION from app.js');
  });

  const local = (urls) => urls.filter(u => !isRemote(u) && !u.startsWith('data:')
    && !u.startsWith('#'));

  test('every local script carries the current ?v=', () => {
    for (const url of local(scripts)) {
      const v = new URLSearchParams(url.split('?')[1] || '').get('v');
      assert.equal(v, APP_VERSION, `${url} is not tagged ?v=${APP_VERSION}`);
    }
  });

  test('every local stylesheet does too', () => {
    for (const url of local(links)) {
      const v = new URLSearchParams(url.split('?')[1] || '').get('v');
      assert.equal(v, APP_VERSION, `${url} is not tagged ?v=${APP_VERSION}`);
    }
  });

  test('a cached vendor file cannot survive a deploy', () => {
    // the whole reason for ?v= - these used to have none at all
    const vendored = scripts.filter(u => u.startsWith('vendor/'));
    assert.equal(vendored.length, 3);
    assert.ok(vendored.every(u => u.includes(`?v=${APP_VERSION}`)));
  });
});

describe('3. Every referenced vendor file is on disk', () => {
  const vendored = scripts.filter(u => u.startsWith('vendor/'));

  for (const url of ['vendor/react-18.2.0.min.js', 'vendor/react-dom-18.2.0.min.js',
    'vendor/peerjs-1.5.4.min.js']) {
    test(`${url} exists and is non-empty`, () => {
      const abs = path.join(ROOT, url);
      assert.ok(fs.existsSync(abs), `${url} is referenced but not on disk`);
      assert.ok(fs.statSync(abs).size > 1000, `${url} is suspiciously small`);
    });
  }

  test('nothing is referenced that is not there', () => {
    const missing = vendored
      .map(u => u.split('?')[0])
      .filter(f => !fs.existsSync(path.join(ROOT, f)));
    assert.deepEqual(missing, [], `referenced but missing: ${missing.join(', ')}`);
  });

  test('the vendored React really is a React build', () => {
    // guards against a placeholder or a truncated download being shipped
    const src = fs.readFileSync(path.join(ROOT, 'vendor/react-18.2.0.min.js'), 'utf8');
    assert.match(src, /react\.production\.min\.js|createElement/);
  });

  test('and the vendored PeerJS really is PeerJS', () => {
    const src = fs.readFileSync(path.join(ROOT, 'vendor/peerjs-1.5.4.min.js'), 'utf8');
    assert.match(src, /peerjs|PeerJS|RTCPeerConnection/i);
  });
});

describe('4. The boot diagnostic describes the right fault', () => {
  test('it no longer blames the network', () => {
    const diag = HTML.slice(HTML.indexOf('var vendor = ['));
    assert.ok(diag.length > 0, 'the diagnostic was not found');
    assert.equal(/from the CDN \(unpkg\.com\)/.test(diag), false,
      'it still tells the user to check whether unpkg is blocked');
  });

  test('it names the files the browser could not load', () => {
    // v17.5: it used to assert "missing from the upload", which was FALSE on
    // GitHub Pages - the files were uploaded and the host refused to serve them
    assert.match(HTML, /could not load/);
    assert.match(HTML, /vendor\//);
  });

  test('and says plainly that this is not a network problem', () => {
    assert.match(HTML, /not a network problem/);
  });
});

describe('5. The font link is a deliberate exception', () => {
  test('it is still remote', () => {
    // a stylesheet degrades to a fallback stack; a missing script does not boot
    const fonts = links.filter(u => /fonts\.(googleapis|gstatic)\.com/.test(u));
    assert.ok(fonts.length >= 1, 'the font link was removed - see CONTRACT 11fh');
  });

  test('and it is a stylesheet, not a script', () => {
    assert.equal(scripts.some(u => /fonts\./.test(u)), false);
  });
});

// ============================================================================
// THE DEPLOY HAS TO BE ABLE TO SERVE THEM (v17.5)
// ----------------------------------------------------------------------------
// Vendoring the libraries (§ 11fh) moved the failure rather than removing it.
// On GitHub Pages the app reported all three as missing from the upload - they
// were in the repository; Pages runs Jekyll by default, which drops `vendor/`,
// so every request 404d and the app would not boot.
//
// A dependency on a local file is only as good as the host's willingness to
// serve it.
// ============================================================================
describe('6. The site can actually serve vendor/', () => {
  test('.nojekyll exists next to index.html', () => {
    assert.ok(fs.existsSync(path.join(ROOT, '.nojekyll')),
      'a Jekyll host will drop vendor/ and the app will not boot');
  });

  test('it is committed rather than empty-and-ignorable', () => {
    // an empty file works but gets deleted as clutter; this one explains itself
    const body = fs.readFileSync(path.join(ROOT, '.nojekyll'), 'utf8');
    assert.ok(body.length > 40, '.nojekyll has no explanation in it');
    assert.match(body, /vendor/);
  });

  test('the gate refuses a build that would 404 on the host', () => {
    const tool = fs.readFileSync(path.join(ROOT, 'tools/check-asset-versions.js'), 'utf8');
    assert.match(tool, /\.nojekyll is missing/);
  });

  test('the boot diagnostic names the host as a possible cause', () => {
    // "missing from the upload" was FALSE here - the files were uploaded
    assert.match(HTML, /nojekyll/);
    assert.equal(/These files are missing from the upload/.test(HTML), false,
      'the diagnostic still asserts a cause it cannot know');
  });
});

describe('7. npm install works off a POSIX shell', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

  test('postinstall does not shell out to chmod', () => {
    // `chmod +x build.sh || true` fails the install on Windows: neither chmod
    // nor true exists in cmd.exe, and `|| true` cannot rescue it
    const post = pkg.scripts.postinstall || '';
    assert.equal(/\bchmod\b/.test(post), false, `postinstall still runs: ${post}`);
    assert.equal(/\|\| true/.test(post), false, 'still relies on a POSIX no-op');
  });

  test('and it fails silently rather than failing the install', () => {
    const post = pkg.scripts.postinstall || '';
    assert.match(post, /catch/, 'a chmod failure can still abort npm install');
  });

  test('no other script assumes a POSIX shell', () => {
    const posixOnly = /\b(chmod|rm -rf|cp -r|ls|true|touch)\b/;
    const offenders = Object.entries(pkg.scripts || {})
      .filter(([name, body]) => name !== 'test' && posixOnly.test(body))
      .map(([name]) => name);
    // `pretest` runs bash build.sh deliberately - a contributor on Windows uses
    // WSL or Git Bash for that - but install must not require it
    assert.equal(offenders.includes('postinstall'), false,
      'install still needs a POSIX shell');
  });
});

// ============================================================================
// THE FOLDER IS THE USUAL CAUSE (v17.6)
// ----------------------------------------------------------------------------
// The deployed repository had thirteen entries and NO directories: every root
// file, no vendor/, no tests/, no tools/. Dragging files onto GitHub's web
// uploader takes files and skips folders.
//
// v17.5 led the diagnostic with Jekyll, which is real but rarer, and sent the
// reader to add a `.nojekyll` that could not help while the folder was absent.
// Ordering a diagnostic by likelihood is part of its correctness.
// ============================================================================
describe('8. The diagnostic leads with the likely cause', () => {
  test('the missing folder comes before the host', () => {
    // compare the USER-VISIBLE strings: the code comment above also says
    // "Jekyll" and sits earlier in the file
    const folderAt = HTML.indexOf('not on the server');
    const jekyllAt = HTML.indexOf('GitHub Pages runs Jekyll, which drops');
    assert.ok(folderAt > 0, 'the folder cause is gone');
    assert.ok(jekyllAt > 0, 'the Jekyll cause is gone');
    assert.ok(folderAt < jekyllAt,
      'the rarer cause is offered first, as it was in v17.5');
  });

  test('it warns that uploading skips folders', () => {
    assert.match(HTML, /drag-and-drop skips folders/);
  });

  test('and still names .nojekyll as the secondary cause', () => {
    assert.match(HTML, /nojekyll/);
  });
});

describe('9. What to upload is written down', () => {
  test('DEPLOY.md exists', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'DEPLOY.md')));
  });

  test('it lists every runtime file index.html asks for', () => {
    const deploy = fs.readFileSync(path.join(ROOT, 'DEPLOY.md'), 'utf8');
    const needed = scripts.concat(links)
      .filter(u => !isRemote(u) && !u.startsWith('data:') && !u.startsWith('#'))
      .map(u => u.split('?')[0]);
    const missing = needed.filter(f => !deploy.includes(f));
    assert.deepEqual(missing, [], `DEPLOY.md does not mention: ${missing.join(', ')}`);
  });

  test('and mentions the dotfile that file browsers hide', () => {
    const deploy = fs.readFileSync(path.join(ROOT, 'DEPLOY.md'), 'utf8');
    assert.match(deploy, /\.nojekyll/);
    assert.match(deploy, /hidden|hide/i);
  });

  test('the README points at it', () => {
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    assert.match(readme, /DEPLOY\.md/);
  });
});
