'use strict';
// Smoke-render tests: render real gameplay components with the REAL React, so
// render-time errors (undefined identifiers inside a JSX branch, bad props)
// throw and fail the build. The plain loader stubs React.createElement, so
// component bodies never execute there and such bugs go unnoticed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const render = H.renderToString;

const spell = (over = {}) => ({
  id: 's1', name: 'Spell', level: 1, prepared: true, range: 60,
  dmg: { on: false, parts: [], save: { on: false } }, heal: { on: false },
  effect: { on: false }, area: { shape: 'none', size: 0 },
  components: {}, uses: null, consumes: null, summon: null, ...over,
});
const caster = (over = {}) => ({
  id: 'c', name: 'Mage', type: 'PC', level: 5, class: 'Wizard', stats: { int: 16, dex: 12, str: 10 },
  conditions: [], hp: { current: 20, max: 20 }, spellSlotsUsed: {}, items: [], weapons: [],
  spellbook: [], economy: undefined, ...over,
});
const castProps = (c) => ({ casterEntity: c, spellSaveDc: 14, onArea: () => {}, onNeedTarget: () => {}, onSelf: () => {}, onSummonOnly: () => {} });

test('SpellCastSection renders for a caster with no spells', () => {
  const html = render(get('SpellCastSection'), castProps(caster()));
  assert.match(html, /has no spells/);
});

test('SpellCastSection renders a DAMAGING spell and shows scaled dice', () => {
  // this is the exact path where `caster` was referenced instead of `casterEntity`
  const fireBolt = spell({ id: 'fb', name: 'Fire Bolt', level: 0, range: 120,
    dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], save: { on: false } } });
  const html = render(get('SpellCastSection'), castProps(caster({ spellbook: [fireBolt] })));
  assert.match(html, /Fire Bolt/);
  assert.match(html, /2d10 Fire/, 'a level-5 caster gets the 2-die cantrip step');
  assert.match(html, /range 120 ft/);
});

test('SpellCastSection renders a HEALING spell', () => {
  const cure = spell({ id: 'cw', name: 'Cure Wounds', level: 1, heal: { on: true, count: 1, sides: 8, flat: 0 } });
  const c = caster({ spellbook: [cure], spellSlotsUsed: {} });
  const html = render(get('SpellCastSection'), castProps(c));
  assert.match(html, /Cure Wounds/);
  assert.match(html, /heals/);
  assert.match(html, /on self/, 'a healing spell offers the self-cast button');
});

test('SpellCastSection renders an AREA spell and offers aiming', () => {
  const fireball = spell({ id: 'fb3', name: 'Fireball', level: 3, range: 150,
    dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 0, half: true } },
    area: { shape: 'sphere', size: 20 },
    scaling: { damagePerSlot: { count: 1, sides: 6 } } });
  const html = render(get('SpellCastSection'), castProps(caster({ spellbook: [fireball] })));
  assert.match(html, /Fireball/);
  assert.match(html, /sphere 20ft/);
  assert.match(html, /Aim/, 'an area spell aims on the map');
  assert.match(html, /DEX save for half/);
});

test('SpellCastSection renders for a WARLOCK using Pact Magic', () => {
  const eb = spell({ id: 'eb', name: 'Eldritch Blast', level: 0, range: 120,
    dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Force' }], save: { on: false } } });
  const hex = spell({ id: 'hx', name: 'Hex', level: 1, effect: { on: true, condition: 'Hexed', ability: 'wis', dc: 14 } });
  const warlock = caster({ id: 'w', name: 'Warlock', class: 'Warlock', level: 5, stats: { cha: 16 },
    pactSlots: { used: 0 }, spellbook: [eb, hex] });
  const html = render(get('SpellCastSection'), castProps(warlock));
  assert.match(html, /Eldritch Blast/);
  assert.match(html, /2d10 Force/, 'cantrip scaling applies to a Warlock too');
  // and a leveled pact spell renders without a slot error
  const html2 = render(get('SpellCastSection'), castProps({ ...warlock, spellbook: [hex] }));
  assert.match(html2, /Hex/);
  assert.ok(!/slots depleted/i.test(html2), 'the pact slot is available, so casting is not blocked');
});

test('a spell with no slots left renders the depleted state instead of crashing', () => {
  const magicMissile = spell({ id: 'mm', name: 'Magic Missile', level: 1,
    dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 1, type: 'Force' }], save: { on: false } } });
  // a level-1 Wizard with its only slots spent
  const drained = caster({ level: 1, spellbook: [magicMissile], spellSlotsUsed: { 1: 2 } });
  const html = render(get('SpellCastSection'), castProps(drained));
  assert.match(html, /slots depleted/i);
});

test('ActionEconomyBar renders every slot, including a surprised creature', () => {
  const Bar = get('ActionEconomyBar');
  const base = get('baseEconomy');
  const html = render(Bar, { entity: { id: 'e', conditions: [], economy: base() }, canEdit: true, onToggleSlot: () => {}, onStandardAction: () => {} });
  for (const label of ['Action', 'Bonus', 'Reaction', 'Free']) assert.match(html, new RegExp(label));
  const surprised = render(Bar, { entity: { id: 'e', conditions: [], economy: base(), surprised: true }, canEdit: true, onToggleSlot: () => {}, onStandardAction: () => {} });
  assert.match(surprised, /Surprised/);
});

test('ActionEconomyBar shows remaining attacks during an Attack action', () => {
  const Bar = get('ActionEconomyBar');
  const base = get('baseEconomy');
  const econ = { ...base(), action: true, actionTaken: 'Attack', attacksMade: 1 };
  const html = render(Bar, { entity: { id: 'e', conditions: [], economy: econ, extraAttacks: 1 }, canEdit: true, onToggleSlot: () => {}, onStandardAction: () => {} });
  assert.match(html, /1\/2/, 'one of two attacks remains');
});
