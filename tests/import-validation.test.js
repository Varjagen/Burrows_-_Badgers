'use strict';
// Importing a session file must be structurally validated: a file that parses as
// JSON but isn't a plausible session (wrong container types, malformed entities/
// tokens, or unrelated JSON) is rejected before it can replace the live session.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const { validateSessionImport, migrateState } = loadApp();

test('a real-looking session passes', () => {
  const full = {
    entities: { e1: { id: 'e1', name: 'Hero', hp: { current: 10, max: 10 } } },
    tokens: { t1: { id: 't1', entityId: 'e1', x: 1, y: 2, mapId: 'm1' } },
    maps: { m1: { id: 'm1', name: 'Cavern' } },
    chat: [], claims: {},
  };
  assert.equal(validateSessionImport(full).ok, true);
});

test('an empty-but-shaped session passes (no entities yet)', () => {
  assert.equal(validateSessionImport({ entities: {}, maps: { m1: { id: 'm1' } } }).ok, true);
});

test('non-objects are rejected', () => {
  for (const bad of [null, undefined, 'hello', 42, true, []]) {
    assert.equal(validateSessionImport(bad).ok, false, `${JSON.stringify(bad)} should be rejected`);
  }
});

test('unrelated JSON without a session shape is rejected', () => {
  assert.equal(validateSessionImport({}).ok, false, 'empty object');
  assert.equal(validateSessionImport({ foo: 'bar', baz: [1, 2] }).ok, false, 'random object');
  assert.equal(validateSessionImport({ maps: { m1: {} } }).ok, false, 'no entities');
});

test('core containers of the wrong type are rejected', () => {
  assert.equal(validateSessionImport({ entities: 'x', maps: { m1: {} } }).ok, false, 'entities as string');
  assert.equal(validateSessionImport({ entities: [], maps: { m1: {} } }).ok, false, 'entities as array');
  assert.equal(validateSessionImport({ entities: {}, tokens: [] }).ok, false, 'tokens as array (and no maps)');
  assert.equal(validateSessionImport({ entities: {}, maps: { m1: {} }, chat: {} }).ok, false, 'chat as object');
});

test('malformed entities / tokens / maps are rejected', () => {
  assert.equal(validateSessionImport({ entities: { e1: 'nope' }, maps: { m1: {} } }).ok, false, 'entity is a string');
  assert.equal(validateSessionImport({ entities: { e1: 5 }, maps: { m1: {} } }).ok, false, 'entity is a number');
  assert.equal(validateSessionImport({ entities: {}, tokens: { t1: 42 } }).ok, false, 'token is a number');
  assert.equal(validateSessionImport({ entities: {}, maps: { m1: null } }).ok, false, 'map is null');
});

test('rejections carry a human-readable reason', () => {
  const r = validateSessionImport({});
  assert.equal(r.ok, false);
  assert.equal(typeof r.reason, 'string');
  assert.ok(r.reason.length > 0);
});

test('a validated session still survives migrateState (fields backfilled)', () => {
  const minimal = { entities: { e1: { id: 'e1', name: 'Hero' } }, maps: { m1: { id: 'm1' } } };
  assert.equal(validateSessionImport(minimal).ok, true);
  const migrated = migrateState(minimal);
  assert.equal(typeof migrated, 'object');
  assert.ok(migrated.entities.e1, 'entity survives migration');
  assert.equal(migrated.entities.e1.deathSaves.successes, 0, 'missing fields backfilled');
});
