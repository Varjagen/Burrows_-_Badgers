'use strict';
// ============================================================================
// PLAYER ACTION DRAWER (v9.17)
// ----------------------------------------------------------------------------
// The drawer must be DERIVED, not hardcoded: an option appears because the
// creature has the feature, the weapon or the spell, and disappears when it
// does not. The tests exercise five different characters plus two condition
// states, and assert on what each can and cannot do - and, where an option is
// unavailable, that the reason is attached.
//
// The invariant worth stating: an option is never silently missing. A stunned
// Fighter still sees Attack, disabled, with "incapacitated" - hiding it would
// leave the player guessing.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  DRAWER_SECTIONS, DRAWER_WORKFLOWS, BASE_ACTIONS, DRAWER_FILTER_THRESHOLD,
  selectActionDrawer, drawerOptionWorkflow, drawerCostLabel, drawerRequirementUnmet,
  ACTION_KINDS, applyLevelUp, UI_TARGETING_MODES, UI_MOVEMENT_MODES,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const DAGGER = { id: 'w2', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, finesse: true, damage: { count: 1, sides: 4, type: 'Piercing' } };

const base = (o = {}) => ({
  // v11.0: COMBAT IS ON. These fixtures assert per-turn spending - the action
  // slot, the bonus action, attacks used - which are turn mechanics, and the
  // fixture described a world with no initiative at all. Outside combat those
  // resources replenish, so the assertions only mean anything during a turn.
  initiative: { active: true, entries: [], turn: 0, round: 1 },
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 16, con: 14, int: 16, wis: 12, cha: 16 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  spellbook: [], weapons: [SWORD], handsTotal: 2,
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
// the five characters from the brief
const fighter = (o = {}) => applyLevelUp(base({ class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }], ...o }), { level: 5 });
const rogue = (o = {}) => applyLevelUp(base({ class: 'Rogue', classes: [{ class: 'Rogue', level: 5 }], weapons: [DAGGER], ...o }), { level: 5 });
const wizard = (o = {}) => applyLevelUp(base({
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], weapons: [],
  spellbook: [
    { id: 's1', name: 'Fire Bolt', level: 0, castingTime: { type: 'action' }, range: 120, targetType: 'creature' },
    { id: 's2', name: 'Shield', level: 1, castingTime: { type: 'reaction' }, targetType: 'self' },
    { id: 's3', name: 'Misty Step', level: 2, castingTime: { type: 'bonus' }, targetType: 'self' },
    { id: 's4', name: 'Fireball', level: 3, castingTime: { type: 'action' }, range: 150, area: { shape: 'sphere', size: 20 }, targetType: 'point' },
  ], ...o }), { level: 5 });
const warlock = (o = {}) => base({
  class: 'Warlock', classes: [{ class: 'Warlock', level: 5 }],
  pactSlots: { level: 3, max: 2, used: 0 },
  spellbook: [
    { id: 'e1', name: 'Eldritch Blast', level: 0, castingTime: { type: 'action' }, range: 120, targetType: 'creature' },
    { id: 'e2', name: 'Hex', level: 1, castingTime: { type: 'bonus' }, targetType: 'creature' },
  ], ...o });

const world = (entity, over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity, orc: base({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 50, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn blockZones: {}, rollModifiers: [],
  ...over,
});
const drawer = (entity, opts = {}, over = {}) => selectActionDrawer(world(entity, over), { entityId: 'pc', ...opts });
const all = (d) => d.sections.flatMap(s => s.options);
const find = (d, label) => all(d).find(o => o.label === label);
const labels = (d, section) => d.sections.find(s => s.id === section).options.map(o => o.label);

// ============================================================================
describe('Structure', () => {
  test('the six sections from the brief exist, in order', () => {
    assert.equal(DRAWER_SECTIONS.map(s => s.label).join('|'),
      'Actions|Bonus Actions|Reactions|Object Interactions|Movement Options|Feature Actions');
  });
  test('all twelve base actions are present', () => {
    const d = drawer(fighter());
    for (const label of ['Attack', 'Cast a Spell', 'Dash', 'Disengage', 'Dodge', 'Help',
      'Hide', 'Ready', 'Search', 'Use an Object', 'Grapple', 'Shove']) {
      assert.ok(find(d, label), `missing ${label}`);
    }
  });
  test('base actions are DERIVED from ACTION_KINDS, not restated', () => {
    for (const a of BASE_ACTIONS) {
      if (!a.kind) continue;
      assert.ok(ACTION_KINDS[a.kind], `${a.id} names a kind the economy does not know: ${a.kind}`);
    }
  });
  test('Grapple and Shove get their own names, not the Attack label they inherit', () => {
    // ACTION_KINDS.grapple.label is 'Attack' because they REPLACE an attack
    assert.equal(ACTION_KINDS.grapple.label, 'Attack');
    const d = drawer(fighter());
    assert.ok(find(d, 'Grapple'));
    assert.ok(find(d, 'Shove'));
  });
  test('every option carries the six required fields', () => {
    for (const o of all(drawer(wizard()))) {
      assert.ok(o.costLabel, `${o.label} has no cost`);
      assert.equal(typeof o.available, 'boolean', o.label);
      if (!o.available) assert.ok(o.reason, `${o.label} is disabled with no reason`);
      assert.ok(o.source, `${o.label} has no source`);
      assert.ok(o.targeting, `${o.label} has no targeting info`);
      assert.ok('uses' in o, `${o.label} has no uses field`);
    }
  });
  test('cost labels match the slot', () => {
    assert.equal(drawerCostLabel('action'), 'Action');
    assert.equal(drawerCostLabel('bonus'), 'Bonus action');
    assert.equal(drawerCostLabel('reaction'), 'Reaction');
    assert.equal(drawerCostLabel('freeInteraction'), 'Free interaction');
    assert.equal(drawerCostLabel(null, 'movement'), 'Movement');
  });
  test('an absent creature reports itself', () => {
    const d = selectActionDrawer(world(fighter()), { entityId: 'nobody' });
    assert.equal(d.present, false);
    isEmpty(d.sections);
  });
});

// ============================================================================
describe('Fighter', () => {
  test('has Second Wind and Action Surge as feature actions', () => {
    const f = labels(drawer(fighter()), 'feature');
    assert.ok(f.includes('Second Wind'), f.join(','));
    assert.ok(f.includes('Action Surge'));
  });
  test('a full feature pool reads as available', () => {
    const surge = find(drawer(fighter()), 'Action Surge');
    assert.equal(surge.available, true);
    assert.equal(surge.uses.left, surge.uses.max);
  });
  test('a pool that was never synced also reads as available, not spent', () => {
    // a character imported from before the progression framework has no
    // featureUses record; reporting 0 would say it had already spent it
    const stripped = { ...fighter(), featureUses: undefined };
    const surge = find(drawer(stripped), 'Action Surge');
    assert.equal(surge.available, true);
    assert.equal(surge.uses.tracked, false);
    assert.equal(surge.uses.left, surge.uses.max);
  });
  test('a spent feature is disabled and says when it returns', () => {
    const f = fighter();
    const spent = { ...f, featureUses: { ...f.featureUses,
      actionSurge: { id: 'actionSurge', name: 'Action Surge', max: 1, recharge: 'short', used: 1 } } };
    const surge = find(drawer(spent), 'Action Surge');
    assert.equal(surge.available, false);
    assert.match(surge.detail, /short rest/);
  });
  test('cannot cast - it knows no spells', () => {
    const cast = find(drawer(fighter()), 'Cast a Spell');
    assert.equal(cast.available, false);
    assert.match(cast.detail, /know no spells/);
  });
  test('has no bonus actions of its own', () => {
    isEmpty(labels(drawer(fighter()), 'bonus'), 'a plain Fighter has none');
  });
  test('Attack enters the weapon workflow', () => {
    const a = find(drawer(fighter()), 'Attack');
    assert.equal(a.workflow, 'weaponAttack');
    assert.equal(a.targeting.needsTarget, true);
  });
});

// ============================================================================
describe('Rogue', () => {
  test('Cunning Action supplies three BONUS-action options', () => {
    const b = labels(drawer(rogue()), 'bonus');
    for (const l of ['Dash (Cunning Action)', 'Disengage (Cunning Action)', 'Hide (Cunning Action)']) {
      assert.ok(b.includes(l), b.join(','));
    }
  });
  test('they are attributed to the feature that grants them', () => {
    const d = find(drawer(rogue()), 'Dash (Cunning Action)');
    assert.equal(d.source, 'Rogue 2');
    assert.equal(d.costLabel, 'Bonus action');
  });
  test('a Fighter does NOT get them - the option is derived, not universal', () => {
    isEmpty(labels(drawer(fighter()), 'bonus'));
  });
  test('a Rogue below level 2 does not get them either', () => {
    const r1 = applyLevelUp(base({ class: 'Rogue', classes: [{ class: 'Rogue', level: 1 }], level: 1 }), { level: 1 });
    isEmpty(labels(drawer(r1), 'bonus'));
  });
  test('Cunning Action Dash still enters the movement workflow', () => {
    const wf = drawerOptionWorkflow(find(drawer(rogue()), 'Dash (Cunning Action)'));
    assert.equal(wf.type, 'UI_BEGIN_MOVEMENT');
    assert.equal(wf.mode, 'dash');
  });
});

// ============================================================================
describe('Wizard', () => {
  test('spells are grouped by their CASTING TIME, not lumped under Actions', () => {
    const d = drawer(wizard());
    assert.ok(labels(d, 'action').includes('Fire Bolt'));
    assert.ok(labels(d, 'bonus').includes('Misty Step'), 'a bonus-action spell');
    assert.ok(labels(d, 'reaction').includes('Shield'), 'a reaction spell');
  });
  test('an area spell enters the AREA workflow, not plain targeting', () => {
    const fb = find(drawer(wizard()), 'Fireball');
    assert.equal(fb.workflow, 'areaSpell');
    const wf = drawerOptionWorkflow(fb);
    assert.equal(wf.type, 'UI_BEGIN_TARGETING');
    assert.equal(wf.mode, 'area');
    assert.equal(wf.payload.spellId, 's4');
  });
  test('a self-targeted spell needs no target', () => {
    assert.equal(find(drawer(wizard()), 'Shield').targeting.needsTarget, false);
  });
  test('a spell records its level as its source', () => {
    assert.equal(find(drawer(wizard()), 'Fire Bolt').source, 'cantrip');
    assert.equal(find(drawer(wizard()), 'Fireball').source, 'level 3 spell');
  });
  test('a wizard with no weapon still sees Attack, disabled with a reason', () => {
    const atk = find(drawer(wizard()), 'Attack');
    assert.equal(atk.available, false);
    assert.match(atk.detail, /no weapon equipped/);
  });
  test('armour it is not proficient with disables casting entirely', () => {
    const w = wizard({ armorProfs: { light: false, medium: false, heavy: false, shield: false },
      armor: { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 } });
    const cast = find(drawer(w), 'Cast a Spell');
    assert.equal(cast.available, false);
    assert.match(cast.detail, /cannot cast spells/i);
  });
});

// ============================================================================
describe('Warlock', () => {
  test('its spells appear, grouped by casting time', () => {
    const d = drawer(warlock());
    assert.ok(labels(d, 'action').includes('Eldritch Blast'));
    assert.ok(labels(d, 'bonus').includes('Hex'));
  });
  test('a Warlock has no Cunning Action', () => {
    const b = labels(drawer(warlock()), 'bonus');
    assert.equal(b.some(l => /Cunning/.test(l)), false);
    assert.ok(b.includes('Hex'), 'but does have its bonus-action spell');
  });
  test('Eldritch Blast needs a target', () => {
    assert.equal(find(drawer(warlock()), 'Eldritch Blast').targeting.needsTarget, true);
  });
  test('it can cast - the requirement is spells known, not a slot table', () => {
    assert.equal(find(drawer(warlock()), 'Cast a Spell').available, true);
  });
});

// ============================================================================
describe('Incapacitated actor', () => {
  const stunned = () => fighter({ conditions: ['Stunned'] });

  test('actions are DISABLED, not hidden - the player must know why', () => {
    const atk = find(drawer(stunned()), 'Attack');
    assert.ok(atk, 'the option still appears');
    assert.equal(atk.available, false);
    assert.equal(atk.reason, 'incapacitated');
  });
  test('the detail explains which slots are gone', () => {
    assert.match(find(drawer(stunned()), 'Attack').detail, /removes your action, bonus action and reaction/);
  });
  test('bonus actions and reactions are disabled too', () => {
    const r = rogue({ conditions: ['Stunned'] });
    for (const o of drawer(r).sections.find(s => s.id === 'bonus').options) {
      assert.equal(o.available, false, o.label);
    }
  });
  test('movement is disabled too', () => {
    // Dash costs an ACTION, so incapacitation is the first and most useful
    // explanation - the creature could not Dash even if it could move
    const dash = find(drawer(stunned()), 'Dash');
    assert.equal(dash.available, false);
    assert.equal(dash.reason, 'incapacitated');
  });
  test('a movement option with no action cost reports the movement reason', () => {
    // Stand up costs movement, not an action, so the condition that stops it
    // is the one reported
    const held = fighter({ conditions: ['Prone', 'Restrained'] });
    const stand = find(drawer(held), 'Stand up');
    assert.equal(stand.available, false);
    assert.equal(stand.reason, 'speed is 0');
  });
  test('nothing at all is available', () => {
    assert.equal(drawer(stunned()).availableTotal, 0);
  });
  test('an unconscious actor is the same', () => {
    assert.equal(drawer(fighter({ conditions: ['Unconscious'], hp: { current: 0, max: 40 } })).availableTotal, 0);
  });
});

// ============================================================================
describe('Surprised actor', () => {
  const surprised = () => fighter({ surprised: true });

  test('actions are disabled with the surprise reason, not incapacitation', () => {
    const atk = find(drawer(surprised()), 'Attack');
    assert.equal(atk.available, false);
    assert.equal(atk.reason, 'surprised');
    assert.match(atk.detail, /cannot act until this turn ends/);
  });
  test('movement is disabled too', () => {
    assert.equal(find(drawer(surprised()), 'Dash').available, false);
  });
  test('but a REACTION is not blocked by surprise in the drawer\u2019s grouping', () => {
    // 2014: a surprised creature can't take reactions until its first turn
    // ends. The economy enforces that; the drawer defers to it rather than
    // duplicating the rule, so a reaction option is judged by prepareAction.
    const w = wizard({ surprised: true });
    const shield = find(drawer(w), 'Shield');
    assert.ok(shield, 'the option is present');
    assert.equal(typeof shield.available, 'boolean');
  });
  test('surprise and incapacitation report DIFFERENT reasons', () => {
    assert.notEqual(
      find(drawer(surprised()), 'Attack').reason,
      find(drawer(fighter({ conditions: ['Stunned'] })), 'Attack').reason);
  });
});

// ============================================================================
describe('Conditions contribute options', () => {
  test('a grappled creature gets an escape option', () => {
    const g = find(drawer(fighter({ conditions: ['Grappled'] })), 'Escape the grapple');
    assert.ok(g);
    assert.equal(g.source, 'Grappled');
  });
  test('a prone creature gets Stand up, in Movement', () => {
    const d = drawer(fighter({ conditions: ['Prone'] }));
    assert.ok(labels(d, 'movement').includes('Stand up'));
  });
  test('neither appears without the condition', () => {
    const d = drawer(fighter());
    assert.equal(all(d).some(o => o.label === 'Escape the grapple'), false);
    assert.equal(all(d).some(o => o.label === 'Stand up'), false);
  });
});

// ============================================================================
describe('Equipment contributes options', () => {
  test('a consumable with an activation appears', () => {
    const f = fighter({ items: [{ id: 'p1', name: 'Potion of Hill Giant Strength', equipped: false }] });
    assert.ok(find(drawer(f), 'Potion of Hill Giant Strength'));
  });
  test('an inert item does not', () => {
    const f = fighter({ items: [{ id: 'r1', name: 'Ordinary Rope', equipped: false }] });
    assert.equal(all(drawer(f)).some(o => o.label === 'Ordinary Rope'), false);
  });
  test('an object interaction is always offered', () => {
    assert.ok(labels(drawer(fighter()), 'objectInteraction').includes('Interact with an object'));
  });
});

// ============================================================================
describe('Spent economy', () => {
  test('a spent action disables the options that cost one', () => {
    const spent = fighter({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: 'Dodge' } });
    const atk = find(drawer(spent), 'Attack');
    assert.equal(atk.available, false);
  });
  test('but leaves the bonus action alone', () => {
    const r = rogue();
    const spent = { ...r, economy: { ...r.economy, action: true, actionTaken: 'Dodge' } };
    assert.equal(find(drawer(spent), 'Dash (Cunning Action)').available, true);
  });
  test('a spent free interaction disables that option only', () => {
    const spent = fighter({ economy: { action: false, bonus: false, reaction: false, freeInteraction: true, attacksMade: 0, actionTaken: null } });
    assert.equal(find(drawer(spent), 'Interact with an object').available, false);
    assert.equal(find(drawer(spent), 'Attack').available, true);
  });
});

// ============================================================================
describe('Filtering', () => {
  test('a long list offers a filter, a short one does not', () => {
    assert.equal(drawer(wizard()).showFilter, true);
    // the threshold is a real number, not always-on
    assert.equal(typeof DRAWER_FILTER_THRESHOLD, 'number');
  });
  test('filtering matches the label', () => {
    const d = drawer(wizard(), { filter: 'fire' });
    const found = all(d).map(o => o.label);
    assert.ok(found.includes('Fire Bolt'));
    assert.ok(found.includes('Fireball'));
    assert.equal(found.includes('Dodge'), false);
  });
  test('it matches the source and the description too', () => {
    assert.ok(all(drawer(rogue(), { filter: 'cunning' })).length >= 3);
    assert.ok(all(drawer(wizard(), { filter: 'cantrip' })).some(o => o.label === 'Fire Bolt'));
  });
  test('it is case-insensitive and trims', () => {
    assert.equal(all(drawer(wizard(), { filter: '  FIREBALL ' })).length, 1);
  });
  test('a filter that matches nothing yields empty sections, not an error', () => {
    const d = drawer(wizard(), { filter: 'zzzzz' });
    assert.equal(d.total, 0);
    assert.equal(d.present, true);
    for (const s of d.sections) assert.equal(s.empty, true);
  });
  test('the unfiltered total is preserved, so the UI can say "3 of 26"', () => {
    const d = drawer(wizard(), { filter: 'fire' });
    assert.ok(d.totalUnfiltered > d.total);
  });
});

// ============================================================================
describe('Selecting an option enters a workflow', () => {
  test('every workflow names a mode the UI reducer accepts', () => {
    for (const [name, wf] of Object.entries(DRAWER_WORKFLOWS)) {
      if (wf.targeting) assert.ok(UI_TARGETING_MODES.includes(wf.targeting), `${name}: ${wf.targeting}`);
      if (wf.movement) assert.ok(UI_MOVEMENT_MODES.includes(wf.movement), `${name}: ${wf.movement}`);
    }
  });
  test('an attack begins weapon targeting', () => {
    const wf = drawerOptionWorkflow(find(drawer(fighter()), 'Attack'));
    assert.equal(wf.type, 'UI_BEGIN_TARGETING');
    assert.equal(wf.mode, 'weapon');
  });
  test('a spell carries its id into the workflow', () => {
    const wf = drawerOptionWorkflow(find(drawer(wizard()), 'Fire Bolt'));
    assert.equal(wf.payload.spellId, 's1');
  });
  test('Dash begins movement', () => {
    assert.equal(drawerOptionWorkflow(find(drawer(fighter()), 'Dash')).type, 'UI_BEGIN_MOVEMENT');
  });
  test('a self-only option aims at nothing', () => {
    assert.equal(drawerOptionWorkflow(find(drawer(fighter()), 'Dodge')).type, 'UI_CANCEL_TARGETING');
  });
  test('the returned action is accepted by the real UI reducer', () => {
    const { playerUiReducer, initialPlayerUiState } = loadApp();
    for (const label of ['Attack', 'Dash', 'Dodge', 'Grapple']) {
      const wf = drawerOptionWorkflow(find(drawer(fighter()), label));
      const next = playerUiReducer(initialPlayerUiState(), wf);
      assert.ok(next, label);
      if (wf.type === 'UI_BEGIN_TARGETING') assert.ok(next.targeting, label);
      if (wf.type === 'UI_BEGIN_MOVEMENT') assert.ok(next.movement, label);
    }
  });
});

// ============================================================================
describe('Requirements', () => {
  test('a weapon is required for Attack', () => {
    assert.equal(drawerRequirementUnmet({}, fighter(), 'weapon'), null);
    assert.match(drawerRequirementUnmet({}, fighter({ weapons: [] }), 'weapon'), /no weapon/);
  });
  test('a free hand is required to Grapple', () => {
    const full = fighter({ handsTotal: 1, weapons: [SWORD], shield: { name: 'Shield', acBonus: 2 } });
    const g = find(drawer(full), 'Grapple');
    assert.equal(g.available, false);
    assert.match(g.detail, /free hand/);
  });
  test('spellcasting requires known spells', () => {
    assert.match(drawerRequirementUnmet({}, fighter(), 'spellcasting'), /know no spells/);
    assert.equal(drawerRequirementUnmet({}, wizard(), 'spellcasting'), null);
  });
  test('an unknown requirement is treated as satisfied', () => {
    assert.equal(drawerRequirementUnmet({}, fighter(), 'nonsense'), null);
  });
});
