'use strict';
// ============================================================================
// ONE NOUN PER CONCEPT (v14.7)
// ----------------------------------------------------------------------------
// The same object was an Entity (sidebar modals, Delete Entity), a Character
// (context menu, claim flow), a Token (map, Remove token), a Creature (stat
// block copy) and a Preset (bestiary). The DM had to keep a translation table
// in their head.
//
// There IS a real distinction underneath - an entity versus its map token - and
// the labels now track it instead of obscuring it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

describe('The two destructive actions read differently', () => {
  test('removing a token says it is the map it leaves', () => {
    assert.match(SRC, /Remove token from map/);
  });

  test('and its confirm says the entity survives', () => {
    assert.match(SRC, /The entity stays in the Roster/);
  });

  test('deleting an entity says it takes the tokens with it', () => {
    // v15.1 names the entity in the prompt: "Delete Orc? All of its tokens
    // will be removed." The point is unchanged - it says the tokens go too.
    assert.match(SRC, /All of its tokens will be removed/);
    assert.match(SRC, /title="Removes the entity and all of its tokens"/);
  });

  test('the bare "Remove token" label is gone', () => {
    // it read as "delete this creature" to anyone who had not learned the
    // difference, which was the whole complaint
    assert.equal(/> Remove token\s*</.test(SRC), false);
  });
});

describe('The bestiary deals in stat blocks', () => {
  test('no user-facing string calls one a preset', () => {
    assert.equal(/Delete this preset\?/.test(SRC), false);
    assert.equal(/title="Delete preset"/.test(SRC), false);
  });

  test('and deleting one says what it does not touch', () => {
    assert.match(SRC, /Entities already created from it are unaffected/);
  });
});

describe('A player still has a character', () => {
  test('the claim flow keeps the player word', () => {
    // "your entity" would be jargon aimed at the person least equipped for it
    assert.match(SRC, /Create your character|Create a character/);
    assert.match(SRC, /Open your character sheet/);
  });

  test('and the sheet is still a character sheet', () => {
    assert.match(SRC, /Character sheet/);
  });

  test('the rule is written down where the terms are defined', () => {
    assert.match(SRC, /ENTITY\s+the thing with stats/);
    assert.match(SRC, /TOKEN\s+an entity's representation ON a map/);
    assert.match(SRC, /STAT BLOCK\s+a bestiary template/);
    assert.match(SRC, /CHARACTER\s+a PLAYER'S entity/);
  });
});

describe('The gate holds the line', () => {
  test('it passes on the committed tree', () => {
    const out = execFileSync('node', ['tools/check-vocabulary.js'],
      { cwd: ROOT, encoding: 'utf8' });
    assert.match(out, /OK: vocabulary consistent/);
  });

  test('it runs in the pretest chain', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /check-vocabulary\.js/);
  });

  test('and it FAILS when a label drifts back', () => {
    // a gate nobody has watched fail is a gate nobody knows works
    const app = path.join(ROOT, 'app.js');
    const original = fs.readFileSync(app, 'utf8');
    try {
      // the confirm copy contains the same phrase, so target the LABEL
      fs.writeFileSync(app, original.replace(
        '</span> Remove token from map', '</span> Remove token'));
      let failed = false, stderr = '';
      try {
        execFileSync('node', ['tools/check-vocabulary.js'],
          { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });
      } catch (e) { failed = true; stderr = String(e.stderr || ''); }
      assert.equal(failed, true, 'a drifted label passed the gate');
      assert.match(stderr, /Remove token/);
    } finally {
      fs.writeFileSync(app, original);
    }
  });

  test('it checks user-facing strings, not code identifiers', () => {
    // `entity`, `token` and `preset` are fine as variable names; the gate would
    // be unusable if it policed those
    const tool = fs.readFileSync(path.join(ROOT, 'tools/check-vocabulary.js'), 'utf8');
    assert.match(tool, /title="/);
    assert.match(tool, /confirm\\\(/);
  });
});
