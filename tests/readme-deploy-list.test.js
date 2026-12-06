'use strict';
// v26.110: the README's deploy list names every script index.html loads, as
// DEPLOY.md does (no-cdn-scripts checks DEPLOY.md). rulesets.js was missing
// from the README after v26.108, so a deploy that followed it would have
// started with no rules at all.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

test('the README\'s deploy list names every local script index.html loads', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const start = readme.indexOf('## Deploy to GitHub Pages');
  assert.ok(start >= 0, 'the README has a deploy section');
  const section = readme.slice(start, readme.indexOf('\n## ', start + 5));
  const scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]).filter(s => !s.startsWith('vendor/'));
  assert.ok(scripts.includes('rulesets.js') && scripts.includes('app.compiled.js'));
  const missing = scripts.filter(s => !section.includes(`\`${s}\``));
  assert.deepEqual(missing, []);
  assert.match(section, /`vendor\/`/, 'and the vendor folder');
});
