'use strict';
// ============================================================================
// LIVE RESOURCE CONTROLS (v9.59)
// ----------------------------------------------------------------------------
// Sheet controls for hit points, temporary hit points, spell slots and
// concentration all wrote through `onField` - a generic patch the host REFUSES
// for live fields. Each control looked functional and did nothing.
//
// And `money` was reinserted from the RAW patch after `filterPlayerPatch` had
// already refused it, so a player in play mode could set their purse to
// anything by sending a patch the filter had thrown away.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const { canPlayerWriteField, filterPlayerPatch, reducer } = A;

// Every field the rules treat as LIVE state. None may travel through a generic
// field patch: each has a dedicated, validated transaction.
const LIVE_FIELDS = [
  'hp', 'tempHp', 'spellSlotsUsed', 'pactSlotsUsed', 'featureUses',
  'hitDiceUsed', 'deathSaves', 'concentratingOn', 'conditions', 'exhaustion',
];
const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 20, max: 40 }, tempHp: 0, speeds: { walk: 30 },
  skillProfs: {}, items: [], weapons: [], spellbook: [], spellSlotsUsed: {},
  money: { gp: 5 }, size: 'Medium', economy: {}, ...o,
});

// ============================================================================
describe('SOURCE GUARD: no live field goes through field_set', () => {
  // this is the test the prompt asks for: it FAILS if anyone reintroduces a
  // generic patch for a live resource, wherever in the file they put it
  test('no `onField({ <live field>: ... })` call exists', () => {
    const offenders = [];
    for (const f of LIVE_FIELDS) {
      const re = new RegExp(`onField\\(\\{\\s*${f}\\s*:`, 'g');
      const hits = [...SRC.matchAll(re)];
      for (const h of hits) {
        const line = SRC.slice(0, h.index).split('\n').length;
        offenders.push(`${f} at line ${line}`);
      }
    }
    isEmpty(offenders, `live fields sent through a generic patch:\n  ${offenders.join('\n  ')}`);
  });
  test('nor a spread that smuggles one in', () => {
    const offenders = [];
    for (const f of LIVE_FIELDS) {
      const re = new RegExp(`onField\\(\\{[^}]{0,80}\\b${f}\\b`, 'g');
      for (const h of [...SRC.matchAll(re)]) {
        offenders.push(`${f} at line ${SRC.slice(0, h.index).split('\n').length}`);
      }
    }
    isEmpty(offenders, `live fields inside a generic patch:\n  ${offenders.join('\n  ')}`);
  });
  test('and the host would refuse them anyway', () => {
    // belt and braces: the guard above is about the UI not LYING to the player
    for (const f of LIVE_FIELDS) {
      for (const mode of ['play', 'edit']) {
        const v = canPlayerWriteField(f, { owns: true, sheetMode: mode });
        assert.equal(v.ok, false, `${f} is writable through a patch in ${mode} mode`);
      }
    }
  });
  test('each live field names its dedicated action', () => {
    const withAction = LIVE_FIELDS
      .map(f => [f, canPlayerWriteField(f, { owns: true, sheetMode: 'play' }).action])
      .filter(([, a]) => a);
    assert.ok(withAction.length >= 2,
      'no live field points the caller at its transaction');
  });
});

// ============================================================================
describe('Each control uses its transaction', () => {
  const has = (op) => new RegExp(`op: '${op}'`).test(SRC);

  test('temporary HP', () => {
    assert.ok(has('player_temp_hp'), 'temp HP has no dedicated call');
    assert.match(SRC, /onTempHp=\{\(amount\) =>/);
  });
  test('current HP goes through the HP pipeline', () => {
    assert.match(SRC, /if \(delta && onHpAdjust\) onHpAdjust\(delta/);
  });
  test('and has NO generic fallback', () => {
    // the old `else` branch wrote `hp` directly, which the host refuses - so
    // the control silently did nothing whenever no adjuster was supplied
    const i = SRC.indexOf("onHpAdjust(delta, { source: 'sheet edit' })");
    const after = SRC.slice(i, i + 200);
    assert.equal(/else if \(delta\) onField/.test(after), false,
      'the silent fallback is back');
  });
  test('spell slots', () => {
    assert.ok(has('player_spend_slot'));
    assert.match(SRC, /onUseSlot=\{\(l\) => onSpendSlot\?\.\(l\)\}/);
  });
  test('pact slots have their own op', () => {
    assert.ok(has('player_spend_pact_slot') || /PACT_SLOT_SPEND/.test(SRC));
  });
  test('feature uses', () => {
    assert.ok(has('player_feature_use'), 'feature use has no dedicated call');
  });
  test('hit dice', () => {
    assert.ok(has('player_spend_hit_die'));
  });
  test('conditions', () => {
    assert.ok(has('toggle_condition'));
  });
  // v26.123: it was sent as a 'Concentrating' CONDITION toggle, which added
  // that condition and left the spell running. `end_concentration` is the
  // owner-gated op the host already had, and it runs CONCENTRATION_END (11no)
  test('concentration is dropped with end_concentration, not a condition or a field write', () => {
    const i = SRC.lastIndexOf('onDropConcentration={() => playerActionSender');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 300);
    assert.match(block, /op: 'end_concentration'/);
    assert.equal(/player_condition|Concentrating/.test(block), false, 'still a condition toggle');
    assert.equal(/concentratingOn:/.test(block), false, 'it writes the field directly');
    assert.match(SRC, /if \(op === 'end_concentration'\) \{\s*dispatch\(\{ type: 'CONCENTRATION_END', id: targetId \}\)/);
  });
  test('every op named by the sheet EXISTS on the host', () => {
    // v9.59: three of these were invented and the host had no handler, so the
    // control would have failed silently in a different way
    const i = SRC.indexOf('const liveOps = {');
    assert.ok(i > 0, 'the host op table moved');
    const table = SRC.slice(i, i + 1600);
    const named = [...SRC.matchAll(/op: '(player_[a-z_]+)'/g)].map(m => m[1]);
    const missing = [...new Set(named)].filter(op => !table.includes(`${op}:`) && !table.includes(`'${op}'`));
    isEmpty(missing, `the sheet calls ops the host does not implement: ${missing.join(', ')}`);
  });
});

// ============================================================================
describe('Slot boxes do not spend by being clicked', () => {
  test('the display calls a transaction, not a pool write', () => {
    const i = SRC.indexOf('onUseSlot={(l) =>');
    const block = SRC.slice(i, i + 160);
    assert.equal(/spellSlotsUsed/.test(block), false,
      'clicking a display box writes the whole pool');
  });
  test('restoring a slot asks rather than writing', () => {
    const i = SRC.indexOf('onRestoreSlot={(level) =>');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 300);
    assert.match(block, /submit_request/, 'a player can un-spend a slot at will');
  });
  test('and a long rest is a request too', () => {
    // the PLAYER's handler specifically - the DM sheet has a `() => {}` stub
    // further down the file, which `lastIndexOf` would otherwise find
    const i = SRC.indexOf("onLongRest={() => playerActionSender(");
    assert.ok(i > 0, 'the player has no long-rest handler');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /submit_request/, 'a player can refill every slot unilaterally');
  });
  test('the correction path still exists for a genuine mistake', () => {
    // slot correction lives on the Spells panel behind a toggle (v9.49)
    assert.match(SRC, /Correct slots manually/);
  });
});

// ============================================================================
describe('SECURITY: the money bypass', () => {
  test('money is a build field, refused in play mode', () => {
    assert.equal(canPlayerWriteField('money', { owns: true, sheetMode: 'play' }).ok, false);
  });
  test('and the filter refuses it', () => {
    const r = filterPlayerPatch({ money: { gp: 99999 } }, { owns: true, sheetMode: 'play' });
    assert.equal(Object.keys(r.allowed).length, 0);
    assert.equal(r.refused[0].field, 'money');
  });
  test('the host reads the FILTERED patch, not the raw one', () => {
    // it read `raw.money` and wrote it back into `patch` AFTER the filter had
    // thrown it away, so a refusal refused nothing
    const i = SRC.indexOf('// v7.6: coin purse');
    assert.ok(i > 0, 'the money block moved');
    const block = SRC.slice(i, i + 1400);
    // strip comment lines first: the comment explaining this fix names the
    // very expression it forbids, and matched itself
    const code = block.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.equal(/raw\.money/.test(code), false,
      'money is still reinserted from the unfiltered patch');
    assert.match(block, /patch\.money/);
  });
  test('NO field is read from the raw patch after filtering', () => {
    const i = SRC.indexOf('const { allowed: patch, refused } = filterPlayerPatch');
    const block = SRC.slice(i, i + 4000);
    const code = block.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    const raws = [...code.matchAll(/\braw\.[a-zA-Z]+/g)].map(m => m[0]);
    isEmpty([...new Set(raws)], `reinserted after filtering: ${[...new Set(raws)].join(', ')}`);
  });
  test('an empty money object does not survive as a write', () => {
    const i = SRC.indexOf('// v7.6: coin purse');
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /else delete patch\.money/,
      'a patch with no valid denominations still writes an empty purse');
  });
  test('money IS writable in edit mode, so the fix did not break it', () => {
    const r = filterPlayerPatch({ money: { gp: 12 } }, { owns: true, sheetMode: 'edit' });
    assert.deepEqual(Object.keys(r.allowed), ['money']);
  });
});

// ============================================================================
describe('The transactions themselves still validate', () => {
  const world = (over = {}) => ({
    currentMapId: 'm', maps: { m: {} }, entities: { pc: E() }, tokens: {},
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, chat: [], ...over,
  });

  test('temporary HP takes the higher value, it does not stack', () => {
    let s = reducer(world(), { type: 'ENTITY_TEMP_HP', id: 'pc', amount: 5 });
    s = reducer(s, { type: 'ENTITY_TEMP_HP', id: 'pc', amount: 3 });
    assert.equal(s.entities.pc.tempHp, 5, 'temporary hit points stacked');
  });
  test('spending a slot you do not have is refused', () => {
    const s = world();
    const v = A.validateLiveAction(s.entities.pc, 'player_spend_slot', { level: 9 });
    assert.equal(v.ok, false);
    assert.ok(v.reason);
  });
  test('and one you do have is allowed', () => {
    const e = E({ classes: [{ class: 'Wizard', level: 5 }] });
    assert.equal(A.validateLiveAction(e, 'player_spend_slot', { level: 1 }).ok, true);
  });
  test('an HP change must be a delta, not a total', () => {
    assert.equal(A.validateLiveAction(E(), 'player_hp', { hp: { current: 999 } }).ok, false);
    assert.equal(A.validateLiveAction(E(), 'player_hp', { delta: -5 }).ok, true);
  });
  test('a feature with no uses left is refused', () => {
    const spent = E({ featureUses: { secondWind: { id: 'secondWind', name: 'Second Wind',
      max: 1, used: 1, recharge: 'short' } } });
    const v = A.validateLiveAction(spent, 'player_feature_use', { featureId: 'secondWind' });
    assert.equal(v.ok, false);
  });
});
