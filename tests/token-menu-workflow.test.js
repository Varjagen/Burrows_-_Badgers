'use strict';
// Workflow tests: open the token menu for real and drive the callbacks it wires
// up (cast target / cast area / cast self / summon), rather than only calling
// exported helpers. Rendering happens with the REAL React, so a render-time
// error anywhere along the path fails the test.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const render = H.renderToString;
const clickHandlers = H.clickHandlers;
const React = H.React;

const spell = (over = {}) => ({
  id: 's1', name: 'Spell', level: 1, prepared: true, range: 60,
  dmg: { on: false, parts: [], save: { on: false } }, heal: { on: false },
  effect: { on: false }, area: { shape: 'none', size: 0 },
  components: {}, uses: null, consumes: null, summon: null, ...over,
});
const mage = (over = {}) => ({
  id: 'c', name: 'Mage', type: 'PC', level: 5, class: 'Wizard', stats: { int: 16, dex: 12, str: 10 },
  conditions: [], hp: { current: 20, max: 20 }, spellSlotsUsed: {}, items: [], weapons: [], spellbook: [], ...over,
});

// Collect the calls a component makes into its callbacks.
function recorder() {
  const calls = [];
  const make = (name) => (...args) => calls.push({ name, args });
  return { calls, make };
}

test('the token menu renders a spell section and wires the cast callbacks', () => {
  const rec = recorder();
  const fireBolt = spell({ id: 'fb', name: 'Fire Bolt', level: 0, range: 120,
    dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], save: { on: false } } });
  const caster = mage({ spellbook: [fireBolt] });
  // render the section exactly as the token menu does
  const html = render(get('SpellCastSection'), {
    casterEntity: caster, spellSaveDc: 14,
    onArea: rec.make('onArea'), onNeedTarget: rec.make('onNeedTarget'),
    onSelf: rec.make('onSelf'), onSummonOnly: rec.make('onSummonOnly'),
  });
  assert.match(html, /Fire Bolt/);
  assert.match(html, /pick a target/, 'a single-target spell asks for a target');
});

test('the cast callback fires with the caster and spell ids (single target)', () => {
  // Drive the component's own `go` handler by rendering with a spy element type
  // that captures props, then invoking the onClick the component built.
  const rec = recorder();
  const fireBolt = spell({ id: 'fb', name: 'Fire Bolt', level: 0,
    dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], save: { on: false } } });
  const caster = mage({ spellbook: [fireBolt] });
  const handlers = clickHandlers(get('SpellCastSection'), {
    casterEntity: caster, spellSaveDc: 14,
    onArea: rec.make('onArea'), onNeedTarget: rec.make('onNeedTarget'),
    onSelf: rec.make('onSelf'), onSummonOnly: rec.make('onSummonOnly'),
  });
  const onClick = handlers[0];
  assert.equal(typeof onClick, 'function', 'the cast button has a click handler');
  onClick();
  assert.equal(rec.calls.length, 1);
  assert.equal(rec.calls[0].name, 'onNeedTarget');
  assert.deepEqual(rec.calls[0].args.map(String), ['c', 'fb'], 'called with (casterId, spellId)');
});

test('an area spell routes to the area callback instead of target selection', () => {
  const rec = recorder();
  const fireball = spell({ id: 'fb3', name: 'Fireball', level: 3,
    dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 0, half: true } },
    area: { shape: 'sphere', size: 20 } });
  const caster = mage({ spellbook: [fireball] });
  const handlers = clickHandlers(get('SpellCastSection'), {
    casterEntity: caster, spellSaveDc: 14,
    onArea: rec.make('onArea'), onNeedTarget: rec.make('onNeedTarget'),
    onSelf: rec.make('onSelf'), onSummonOnly: rec.make('onSummonOnly'),
  });
  handlers[0]();
  assert.equal(rec.calls[0].name, 'onArea');
  assert.deepEqual(rec.calls[0].args.map(String), ['c', 'fb3']);
});

test('a depleted spell refuses to fire any cast callback', () => {
  const rec = recorder();
  const mm = spell({ id: 'mm', name: 'Magic Missile', level: 1,
    dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 1, type: 'Force' }], save: { on: false } } });
  const drained = mage({ level: 1, spellbook: [mm], spellSlotsUsed: { 1: 2 } });
  const handlers = clickHandlers(get('SpellCastSection'), {
    casterEntity: drained, spellSaveDc: 14,
    onArea: rec.make('onArea'), onNeedTarget: rec.make('onNeedTarget'),
    onSelf: rec.make('onSelf'), onSummonOnly: rec.make('onSummonOnly'),
  });
  const onClick = handlers[0];
  if (onClick) onClick();
  assert.equal(rec.calls.length, 0, 'no cast callback fires with no slots');
});

test('the self-cast callback is wired for a healing spell', () => {
  const rec = recorder();
  const cure = spell({ id: 'cw', name: 'Cure Wounds', level: 1, heal: { on: true, count: 1, sides: 8, flat: 0 } });
  const caster = mage({ spellbook: [cure] });
  const handlers = clickHandlers(get('SpellCastSection'), {
    casterEntity: caster, spellSaveDc: 14,
    onArea: rec.make('onArea'), onNeedTarget: rec.make('onNeedTarget'),
    onSelf: rec.make('onSelf'), onSummonOnly: rec.make('onSummonOnly'),
  });
  assert.ok(handlers.length >= 2, 'cast + cast-on-self buttons both present');
  handlers[handlers.length - 1](); // the self-cast button is rendered last
  assert.equal(rec.calls[0].name, 'onSelf');
  assert.deepEqual(rec.calls[0].args.map(String), ['c', 'cw']);
});

test('the action-economy bar invokes its real slot and action callbacks', () => {
  const rec = recorder();
  const base = get('baseEconomy');
  const handlers = clickHandlers(get('ActionEconomyBar'), {
    entity: { id: 'e', conditions: [], economy: base() }, canEdit: true,
    onToggleSlot: rec.make('onToggleSlot'), onStandardAction: rec.make('onStandardAction'),
  });
  assert.ok(handlers.length >= 5, 'four slot pips plus the standard actions');
  handlers[0](); // first pip = Action
  assert.equal(rec.calls[0].name, 'onToggleSlot');
  assert.equal(rec.calls[0].args[0], 'action');
  // a standard action button forwards its action descriptor
  handlers[4]();
  const std = rec.calls.find(c => c.name === 'onStandardAction');
  assert.ok(std, 'a standard action callback fired');
  assert.ok(std.args[0] && typeof std.args[0] === 'object', 'it receives the action descriptor');
});
