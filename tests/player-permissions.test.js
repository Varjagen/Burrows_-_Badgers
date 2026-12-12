'use strict';
// ============================================================================
// PLAYER FIELD PERMISSIONS (v9.09)
// ----------------------------------------------------------------------------
// Three categories, one decision function, and the invariant that makes the UI
// honest: a field is rendered read-only EXACTLY when a write would be refused.
// `fieldIsEditable` and the write path call the same function, so the two
// cannot drift.
//
// The last block is adversarial: a modified client sending writes it should not
// be allowed to make. These are the writes that would matter.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  FIELD_CATEGORY, LIVE_FIELDS, BUILD_FIELDS, DM_FIELDS, DERIVED_FIELDS, COSMETIC_FIELDS,
  LEGACY_PLAYER_FIELD_WHITELIST, fieldCategory, canPlayerWriteField, filterPlayerPatch,
  fieldIsEditable, fieldReadOnlyReason, auditSheetFields,
  PLAYER_PERMISSIONS_DEFAULT, playerPermissions, validateLiveAction,
  reducer, spellSlotsMaxFor, featureUsesLeft, resolveArmorClass, damageModsOf,
  autoMitigationForType, effectiveStat,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 30 }, tempHp: 0, speeds: { walk: 30 }, items: [], skillProfs: {},
  spellSlotsUsed: {}, hitDicePools: [{ sides: 6, max: 5, used: 0 }],
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const S = (e = PC(), over = {}) => ({ entities: { pc: e }, chat: [], claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, ...over });
// the ordinary player: owns their character, sheet in play mode
const PLAY = (state = S()) => ({ isDM: false, owns: true, sheetMode: 'play', state });
const EDIT = (state = S()) => ({ isDM: false, owns: true, sheetMode: 'edit', state });
const DM = (state = S()) => ({ isDM: true, owns: true, sheetMode: 'edit', state });

// ============================================================================
describe('Every field has exactly one category', () => {
  test('the categories do not overlap', () => {
    const groups = { live: Object.keys(LIVE_FIELDS), build: [...BUILD_FIELDS], dm: [...DM_FIELDS], derived: [...DERIVED_FIELDS], cosmetic: [...COSMETIC_FIELDS] };
    const seen = new Map();
    const clashes = [];
    for (const [g, list] of Object.entries(groups)) {
      for (const f of list) {
        if (seen.has(f)) clashes.push(`${f} in both ${seen.get(f)} and ${g}`);
        seen.set(f, g);
      }
    }
    isEmpty(clashes, clashes.join('; '));
  });
  test('an unknown field has no category and is refused', () => {
    assert.equal(fieldCategory('__hax'), null);
    const v = canPlayerWriteField('__hax', PLAY());
    assert.equal(v.ok, false);
    assert.match(v.reason, /not a recognised field/);
  });
  test('every field the legacy whitelist allowed now has an explicit category', () => {
    const uncategorised = [...LEGACY_PLAYER_FIELD_WHITELIST].filter(f => fieldCategory(f) === null);
    isEmpty(uncategorised, `uncategorised: ${uncategorised.join(', ')}`);
  });
  test('the audit lists every field with a category and a verdict', () => {
    const rows = auditSheetFields(PLAY());
    assert.ok(rows.length > 50);
    for (const r of rows) {
      assert.ok(r.category, `${r.field} has no category`);
      assert.equal(typeof r.editable, 'boolean');
      if (!r.editable) assert.ok(r.reason, `${r.field} is read-only with no reason given`);
    }
  });
});

// ============================================================================
describe('LIVE fields: dedicated transactions only', () => {
  test('every live field names the action that changes it', () => {
    for (const [field, action] of Object.entries(LIVE_FIELDS)) {
      assert.ok(action, field);
      const v = canPlayerWriteField(field, PLAY());
      assert.equal(v.ok, false, `${field} must not be patchable`);
      assert.equal(v.action, action, `${field} should redirect to ${action}`);
    }
  });
  test('a generic patch touching hit points is refused, and says how instead', () => {
    const { allowed, refused } = filterPlayerPatch({ hp: { current: 999 } }, PLAY());
    assert.equal('hp' in allowed, false);
    assert.equal(refused[0].action, 'player_hp');
  });
  test('the same in edit mode - live state is never a build edit', () => {
    assert.equal(canPlayerWriteField('spellSlotsUsed', EDIT()).ok, false);
  });
  test('spending a slot you have is allowed', () => {
    assert.equal(validateLiveAction(PC(), 'player_spend_slot', { level: 1 }).ok, true);
  });
  test('spending a slot you do not have is refused with a reason', () => {
    const drained = PC({ spellSlotsUsed: { 1: 99 } });
    const v = validateLiveAction(drained, 'player_spend_slot', { level: 1 });
    assert.equal(v.ok, false);
    assert.match(v.reason, /no level 1 slots left/);
  });
  test('an out-of-range slot level is refused', () => {
    assert.equal(validateLiveAction(PC(), 'player_spend_slot', { level: 12 }).ok, false);
  });
  test('a Pact slot is refused when you have none', () => {
    const v = validateLiveAction(PC(), 'player_spend_pact_slot', {});
    assert.equal(v.ok, false);
    assert.match(v.reason, /no Pact Magic slots/);
  });
  test('a Hit Die of a size you do not have is refused', () => {
    const v = validateLiveAction(PC(), 'player_spend_hit_die', { sides: 12 });
    assert.equal(v.ok, false);
    assert.match(v.reason, /no d12 Hit Dice/);
  });
  test('an exhausted Hit Die pool is refused', () => {
    const spent = PC({ hitDicePools: [{ sides: 6, max: 5, used: 5 }] });
    assert.match(validateLiveAction(spent, 'player_spend_hit_die', { sides: 6 }).reason, /no d6 Hit Dice left/);
  });
  test('a feature use you do not have is refused', () => {
    assert.equal(validateLiveAction(PC(), 'player_feature_use', { featureId: 'rage' }).ok, false);
  });
  test('an implausible hit point swing is refused', () => {
    assert.equal(validateLiveAction(PC(), 'player_hp', { delta: -999999 }).ok, false);
    assert.equal(validateLiveAction(PC(), 'player_hp', { delta: -12 }).ok, true);
  });
  test('an unknown condition is refused', () => {
    assert.equal(validateLiveAction(PC(), 'player_condition', { condition: 'Awesome' }).ok, false);
    assert.equal(validateLiveAction(PC(), 'player_condition', { condition: 'Prone' }).ok, true);
  });
  test('a player cannot clear a condition the GM imposed', () => {
    const e = PC({ conditions: ['Charmed'], gmImposedConditions: ['Charmed'] });
    const v = validateLiveAction(e, 'player_condition', { condition: 'Charmed', remove: true });
    assert.equal(v.ok, false);
    assert.match(v.reason, /only the GM can remove it/);
  });

  // --- through the reducer -------------------------------------------------
  test('SPELL_SLOT_SPEND decrements and logs', () => {
    const out = reducer(S(), { type: 'SPELL_SLOT_SPEND', id: 'pc', level: 1 });
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1);
    assert.equal(out.chat.some(m => /spends a level 1 slot/.test(m.text)), true);
  });
  test('and refuses when the pool is empty', () => {
    const max = spellSlotsMaxFor(PC())[1];
    const drained = PC({ spellSlotsUsed: { 1: max } });
    const out = reducer(S(drained), { type: 'SPELL_SLOT_SPEND', id: 'pc', level: 1 });
    assert.equal(out.entities.pc.spellSlotsUsed[1], max, 'not incremented past the maximum');
    assert.equal(out.chat.some(m => /no level 1 slots left/.test(m.text)), true);
  });
  test('PACT_SLOT_SPEND refuses past the maximum', () => {
    const lock = PC({ pactSlots: { level: 3, max: 2, used: 2 } });
    const out = reducer(S(lock), { type: 'PACT_SLOT_SPEND', id: 'pc' });
    assert.equal(out.entities.pc.pactSlots.used, 2);
    assert.equal(out.chat.some(m => /no Pact Magic slots left/.test(m.text)), true);
  });
  test('ENTITY_TEMP_HP does not stack a lower grant', () => {
    let out = reducer(S(), { type: 'ENTITY_TEMP_HP', id: 'pc', amount: 8 });
    out = reducer(out, { type: 'ENTITY_TEMP_HP', id: 'pc', amount: 5 });
    assert.equal(out.entities.pc.tempHp, 8);
  });
});

// ============================================================================
describe('BUILD fields: edit mode and campaign permission', () => {
  // v26.136: an unlocked group's build field (inventory); proficiencies are
  // locked by default now (CONTRACT 11ob)
  test('a build field is not writable in play mode', () => {
    const v = canPlayerWriteField('items', PLAY());
    assert.equal(v.ok, false);
    assert.match(v.reason, /edit mode/);
  });
  test('and is writable in edit mode', () => {
    assert.equal(canPlayerWriteField('items', EDIT()).ok, true);
  });
  test('every listed build example is categorised as BUILD', () => {
    for (const f of ['classes', 'subclass', 'stats', 'saveProfs', 'skillProfs', 'expertise',
      'weaponProfs', 'armorProfs', 'toolProfs', 'background', 'feats', 'asiChoices',
      'preparedSpells', 'spellSlotsMax', 'hitDicePools']) {
      assert.equal(fieldCategory(f), FIELD_CATEGORY.BUILD, f);
    }
  });
  test('a campaign can lock builds entirely', () => {
    const locked = EDIT(S(PC(), { playerPermissions: { buildEditing: false } }));
    const v = canPlayerWriteField('items', locked);
    assert.equal(v.ok, false);
    assert.match(v.reason, /locks character builds/);
  });
  test('ability scores are locked by default, and say so; the change can be asked for', () => {
    const v = canPlayerWriteField('stats', EDIT());
    assert.equal(v.ok, false);
    assert.match(v.reason, /the GM has locked ability scores/);
    assert.equal(v.action, 'submit_request');
  });
  test('a campaign may allow ability scores outright', () => {
    const open = EDIT(S(PC(), { playerPermissions: { abilityScores: 'allow' } }));
    assert.equal(canPlayerWriteField('stats', open).ok, true);
  });
  // v26.136: Locked and the old Ask are one state (11ob)
  test('or lock them, which still lets the player ask', () => {
    const closed = EDIT(S(PC(), { playerPermissions: { abilityScores: 'deny' } }));
    const v = canPlayerWriteField('stats', closed);
    assert.equal(v.ok, false);
    assert.match(v.reason, /locked/);
    assert.equal(v.action, 'submit_request');
  });
  test('multiclassing and levelling have their own policies', () => {
    assert.equal(canPlayerWriteField('classes', EDIT()).action, 'submit_request');
    assert.equal(canPlayerWriteField('level', EDIT()).action, 'submit_request');
  });
  test('spell preparation and inventory are allowed by default', () => {
    assert.equal(canPlayerWriteField('preparedSpells', EDIT()).ok, true);
    assert.equal(canPlayerWriteField('items', EDIT()).ok, true);
  });
  test('the defaults are conservative', () => {
    assert.equal(PLAYER_PERMISSIONS_DEFAULT.derivedOverrides, false);
    isEmpty(PLAYER_PERMISSIONS_DEFAULT.dmDelegated);
    assert.equal(playerPermissions({}).buildEditing, true);
  });
});

// ============================================================================
describe('DM fields: DM-only unless delegated', () => {
  test('every listed DM example is categorised as DM', () => {
    for (const f of ['resist', 'immune', 'vulnerable', 'conditionImmunities',
      'dmNotes', 'acOverride', 'saveBonuses', 'magicResistance', 'legendaryActions']) {
      assert.equal(fieldCategory(f), FIELD_CATEGORY.DM, f);
    }
  });
  test('a player cannot write one, even in edit mode', () => {
    for (const ctx of [PLAY(), EDIT()]) {
      const v = canPlayerWriteField('dmNotes', ctx);
      assert.equal(v.ok, false);
      assert.match(v.reason, /set by the GM/);
      // v26.136: damage defences are a lock group, locked by default (11ob)
      const d = canPlayerWriteField('immune', ctx);
      assert.equal(d.ok, false);
      assert.match(d.reason, ctx.sheetMode === 'edit' ? /the GM has locked damage defences/ : /edit mode to ask the GM/);
      assert.equal(d.action, ctx.sheetMode === 'edit' ? 'submit_request' : null);
    }
  });
  test('the DM can', () => {
    assert.equal(canPlayerWriteField('immune', DM()).ok, true);
  });
  test('a DM may explicitly delegate a specific field', () => {
    const delegated = EDIT(S(PC(), { playerPermissions: { dmDelegated: ['resist'] } }));
    assert.equal(canPlayerWriteField('resist', delegated).ok, true);
    assert.equal(canPlayerWriteField('immune', delegated).ok, false, 'only what was delegated');
  });
});

// ============================================================================
describe('DERIVED fields: writable by nobody', () => {
  test('every derived field is refused for a player', () => {
    for (const f of DERIVED_FIELDS) {
      const v = canPlayerWriteField(f, EDIT());
      assert.equal(v.ok, false, f);
      assert.match(v.reason, /calculated|computed/, f);
    }
  });
  test('and refused for the DM too, because the write would be lost', () => {
    const v = canPlayerWriteField('ac', DM());
    assert.equal(v.ok, false);
    assert.match(v.reason, /set its inputs instead/);
  });
  test('AC really is derived - a written value does not survive', () => {
    const e = PC({ ac: 30 });
    assert.notEqual(resolveArmorClass(e).ac, 30, 'the formula ignores the stored field');
  });
  test('a campaign may opt into derived overrides', () => {
    const loose = EDIT(S(PC(), { playerPermissions: { derivedOverrides: true } }));
    assert.equal(canPlayerWriteField('ac', loose).ok, true);
  });
  test('the DM sets a monster AC through acOverride, which is a DM field', () => {
    assert.equal(canPlayerWriteField('acOverride', DM()).ok, true);
    assert.equal(resolveArmorClass(PC({ acOverride: 21 })).ac, 21);
  });
});

// ============================================================================
describe('COSMETIC fields', () => {
  test('are always writable by the owner', () => {
    for (const f of ['name', 'color', 'backstory', 'playerDescription']) {
      assert.equal(canPlayerWriteField(f, PLAY()).ok, true, f);
    }
  });
  test('the GM\'s notes are not one of them, even on your own character (v26.79, 11lv)', () => {
    assert.equal(canPlayerWriteField('notes', PLAY()).ok, false);
  });
  test('but not on a creature you do not control', () => {
    const other = { isDM: false, owns: false, sheetMode: 'edit', state: S() };
    const v = canPlayerWriteField('name', other);
    assert.equal(v.ok, false);
    assert.match(v.reason, /do not control/);
  });
});

// ============================================================================
describe('The UI and the write path agree', () => {
  test('fieldIsEditable matches canPlayerWriteField for every field', () => {
    for (const ctx of [PLAY(), EDIT(), DM()]) {
      for (const row of auditSheetFields(ctx)) {
        assert.equal(fieldIsEditable(row.field, ctx), row.editable, row.field);
      }
    }
  });
  test('a read-only field always has a reason to display', () => {
    for (const row of auditSheetFields(PLAY())) {
      if (!row.editable) assert.ok(fieldReadOnlyReason(row.field, PLAY()), row.field);
    }
  });
  test('an editable field has no read-only reason', () => {
    for (const row of auditSheetFields(EDIT())) {
      if (row.editable) assert.equal(fieldReadOnlyReason(row.field, EDIT()), null, row.field);
    }
  });
  test('no field is both editable and refused - the two can never drift', () => {
    for (const row of auditSheetFields(EDIT())) {
      const v = canPlayerWriteField(row.field, EDIT());
      assert.equal(v.ok, row.editable, row.field);
    }
  });
});

// ============================================================================
describe('Malicious client writes', () => {
  // A modified client can send anything. These are the writes that would matter.
  const attack = (patch, ctx = PLAY()) => filterPlayerPatch(patch, ctx);

  test('granting yourself damage immunity is refused', () => {
    const r = attack({ immune: 'fire, cold, lightning, poison, psychic' });
    assert.equal('immune' in r.allowed, false);
    assert.match(r.refused[0].reason, /ask the GM to change immune/);  // v26.136 (11ob)
    assert.match(attack({ immune: 'fire' }, EDIT()).refused[0].reason, /the GM has locked damage defences/);
  });
  test('and the sheet value would not have worked anyway - but the refusal is the point', () => {
    const cheat = PC({ immune: 'fire' });
    assert.equal(autoMitigationForType('Fire', damageModsOf(cheat)), 'immune',
      'the rules engine trusts the field, which is exactly why the write must be refused');
  });
  test('setting your own AC to 30 is refused', () => {
    const r = attack({ ac: 30 });
    assert.equal('ac' in r.allowed, false);
  });
  test('setting acOverride is refused', () => {
    assert.equal('acOverride' in attack({ acOverride: 99 }).allowed, false);
  });
  test('giving yourself Legendary Resistances is refused', () => {
    assert.equal('legendaryResistances' in attack({ legendaryResistances: { max: 9, used: 0 } }).allowed, false);
  });
  test('giving yourself Multiattack is refused', () => {
    assert.equal('multiattack' in attack({ multiattack: { routine: [{ name: 'x', count: 9 }] } }).allowed, false);
  });
  test('raising your proficiency bonus is refused', () => {
    assert.equal('proficiencyBonus' in attack({ proficiencyBonus: 20 }).allowed, false);
  });
  test('inflating ability scores in play mode is refused', () => {
    const r = attack({ stats: { str: 30, dex: 30, con: 30, int: 30, wis: 30, cha: 30 } });
    assert.equal('stats' in r.allowed, false);
  });
  test('and still needs approval in edit mode', () => {
    assert.equal('stats' in attack({ stats: { str: 30 } }, EDIT()).allowed, false);
  });
  test('refilling your own spell slots by patch is refused', () => {
    assert.equal('spellSlotsUsed' in attack({ spellSlotsUsed: {} }).allowed, false);
  });
  test('raising your maximum spell slots is refused outside edit mode', () => {
    assert.equal('spellSlotsMax' in attack({ spellSlotsMax: { 9: 9 } }).allowed, false);
  });
  test('healing yourself to full by patch is refused', () => {
    assert.equal('hp' in attack({ hp: { current: 9999, max: 9999 } }).allowed, false);
  });
  test('granting yourself temporary hit points by patch is refused', () => {
    assert.equal('tempHp' in attack({ tempHp: 500 }).allowed, false);
  });
  test('clearing your own exhaustion by patch is refused', () => {
    assert.equal('exhaustion' in attack({ exhaustion: 0 }).allowed, false);
  });
  test('giving yourself truesight is refused', () => {
    assert.equal('truesight' in attack({ truesight: 500 }).allowed, false);
  });
  test('marking yourself a named NPC to gain death saves is refused', () => {
    assert.equal('usesDeathSaves' in attack({ usesDeathSaves: true }).allowed, false);
  });
  test('an unknown field is dropped rather than passed through', () => {
    assert.equal('__proto__pollute' in attack({ __proto__pollute: 1 }).allowed, false);
  });
  test('a mixed patch keeps only the legitimate part', () => {
    const r = attack({ name: 'Wren the Bold', immune: 'fire', ac: 30, playerDescription: 'hi', notes: 'the GM is wrong' });
    assert.deepEqual(Object.keys(r.allowed).sort(), ['name', 'playerDescription']);
    assert.equal(r.refused.length, 3);
    assert.equal(r.anyRefused, true);
  });
  test('every refusal carries an explanation the client can show', () => {
    const r = attack({ immune: 'fire', ac: 30, hp: { current: 1 }, stats: { str: 20 }, __x: 1 });
    for (const f of r.refused) assert.ok(f.reason && f.reason.length > 5, f.field);
  });
  test('a spectator controlling nothing is refused everything', () => {
    const spectator = { isDM: false, owns: false, sheetMode: 'edit', state: S() };
    const r = filterPlayerPatch({ name: 'x', playerDescription: 'y', hp: { current: 1 } }, spectator);
    assert.equal(Object.keys(r.allowed).length, 0);
  });
});
