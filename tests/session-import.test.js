'use strict';
// ============================================================================
// "DRAWINGS SHOULD BE A LIST" (v12.5)
// ----------------------------------------------------------------------------
// Importing a session failed outright. `validateSessionImport` listed
// `drawings` and `blockZones` among its ARRAY keys; both are keyed by mapId -
// `{ [mapId]: [...] }` - exactly like `hazards` and `layers` beside them in the
// object list.
//
// An EMPTY session imported fine, because the check only bites once the key is
// present. So it survived until somebody exported a table they had actually
// drawn on, which is every real table.
//
// `migrateState` has always written `{}` for both. The validator and the
// migrator disagreed about the format, and the migrator is the one that
// defines it - so the last test here compares the two directly rather than
// checking the two keys that happened to be wrong.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const validate = A.validateSessionImport;

const session = (over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { e1: { id: 'e1', name: 'Wren', type: 'PC' } };
  st.maps = { m: { id: 'm', name: 'The Warren' } };
  return JSON.parse(JSON.stringify({ ...st, ...over }));
};

// ============================================================================
describe('A session that has been drawn on imports', () => {
  test('the reported case', () => {
    const r = validate(session({ drawings: { m: [{ id: 'd1', owner: 'dm', points: [[0, 0], [1, 1]] }] } }));
    assert.equal(r.ok, true, `import still refused: ${r.reason}`);
  });

  test('a session with block zones imports', () => {
    const r = validate(session({ blockZones: { m: [{ id: 'b1', x: 0, y: 0, w: 5, h: 5 }] } }));
    assert.equal(r.ok, true, r.reason);
  });

  test('both together', () => {
    const r = validate(session({
      drawings: { m: [{ id: 'd1', points: [] }] },
      blockZones: { m: [{ id: 'b1' }] },
    }));
    assert.equal(r.ok, true, r.reason);
  });

  test('an empty session still imports, as it always did', () => {
    assert.equal(validate(session()).ok, true);
  });

  test('a full round trip survives migration', () => {
    // validating is only half of it: the state has to come back usable
    const exported = session({ drawings: { m: [{ id: 'd1', owner: 'dm', points: [[0, 0]] }] } });
    assert.equal(validate(exported).ok, true);
    const back = A.migrateState(JSON.parse(JSON.stringify(exported)));
    assert.equal(back.drawings.m.length, 1, 'the drawing was lost on the way in');
    assert.equal(back.entities.e1.name, 'Wren');
  });
});

// ============================================================================
describe('It still rejects genuinely wrong shapes', () => {
  test('drawings as an array is refused', () => {
    const r = validate(session({ drawings: [] }));
    assert.equal(r.ok, false, 'the fix loosened the check into accepting anything');
    assert.match(r.reason, /should be an object/);
  });

  test('chat as an object is refused', () => {
    const r = validate(session({ chat: {} }));
    assert.equal(r.ok, false);
    assert.match(r.reason, /should be a list/);
  });

  test('a file that is not a session at all', () => {
    assert.equal(validate(null).ok, false);
    assert.equal(validate([]).ok, false);
    assert.equal(validate('nope').ok, false);
  });

  test('no entities', () => {
    assert.equal(validate({ maps: { m: {} } }).ok, false);
  });

  test('a malformed entity', () => {
    assert.equal(validate({ entities: { e1: 'not an object' }, maps: { m: {} } }).ok, false);
  });
});

// ============================================================================
describe('The validator and the migrator agree about every key', () => {
  // the actual invariant. Checking only `drawings` and `blockZones` would
  // re-fix today's bug and miss tomorrow's.
  const declared = (name) => {
    const i = SRC.indexOf(`const ${name} = [`);
    if (i < 0) return [];
    const body = SRC.slice(i, SRC.indexOf(']', i));
    return [...body.matchAll(/'([^']+)'/g)].map(x => x[1]);
  };

  test('both lists were found in source', () => {
    assert.ok(declared('objectKeys').length > 5, 'objectKeys did not parse');
    assert.ok(declared('arrayKeys').length > 0, 'arrayKeys did not parse');
  });

  test('every key the validator calls an object really is one', () => {
    const st = A.migrateState(A.makeDefaultState());
    const wrong = declared('objectKeys')
      .filter(k => k in st && Array.isArray(st[k]));
    assert.deepEqual(wrong, [], `declared as objects but actually arrays: ${wrong.join(', ')}`);
  });

  test('and every key it calls a list really is one', () => {
    const st = A.migrateState(A.makeDefaultState());
    const wrong = declared('arrayKeys')
      .filter(k => k in st && st[k] != null && !Array.isArray(st[k]));
    assert.deepEqual(wrong, [], `declared as lists but actually objects: ${wrong.join(', ')}`);
  });

  test('a freshly migrated session validates as importable', () => {
    // the strongest form: what the app PRODUCES, the app must ACCEPT
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'A', type: 'PC' } };
    st.maps = { m: { id: 'm' } };
    const r = validate(JSON.parse(JSON.stringify(st)));
    assert.equal(r.ok, true, `the app cannot import its own export: ${r.reason}`);
  });
});
