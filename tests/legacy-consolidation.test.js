'use strict';
// ============================================================================
// LEGACY CONSOLIDATION (v26.89)
// ----------------------------------------------------------------------------
// Unreachable components, cases and helpers were removed or folded into the
// live path. Each removal was diffed clause by clause against the survivor
// first, and two diffs found a live defect, both fixed here:
//   - `standUpCostFt` read the BASE walking speed, so a creature at exhaustion
//     2 paid 15 ft to stand from a 15 ft speed. The retired STAND_UP case used
//     the effective speed.
//   - the DM's vision overlay read `entity.darkvision` raw, so darkvision from
//     Goggles of Night drew nothing. `effectiveDarkvision`, a test-only helper,
//     said every consumer should ask the sense model.
// (CONTRACT 11mf)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const A = require('./load-app.js').loadApp();
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

describe('Removed, and nothing still names them', () => {
  for (const name of ['SpellCastSection_UNUSED', 'RevealedMonstersSidebar', 'legacySpellsNode',
    'rollMagicMissile', 'auraClauses', 'makeReminder', 'makeBlockZone', 'rollAbilitySet',
    'level1HpForClass', 'timeOfDayGlyph']) {
    test(name, () => {
      const code = APP.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
      assert.equal(new RegExp(`\\b${name}\\b`).test(code), false, `${name} is still in the code`);
    });
  }
  for (const c of ["case 'STAND_UP'", "case 'SPELL_MAGIC_MISSILE'", "case 'EXHAUSTION_SET'"]) {
    test(c, () => assert.equal(APP.includes(c), false));
  }
  test('the retired sidebar\'s stylesheet went with it', () => {
    assert.equal(/\.revealed-(list|card|header|name|desc|conditions|type-badge)\b/.test(CSS), false);
    assert.equal(/\.dock-tab \{/.test(CSS), false, 'the v1 dock tab rule has no element left');
    assert.match(CSS, /\.dock-tab-v2/, 'the live dock tab is untouched');
  });
});

describe('Standing up costs half the EFFECTIVE speed', () => {
  const E = (o = {}) => ({ id: 'e', name: 'Pib', type: 'PC', conditions: ['Prone'], hp: { current: 9, max: 9 },
    stats: {}, speeds: { walk: 30 }, ...o });
  test('30 ft: 15', () => assert.equal(A.standUpCostFt(E()), 15));
  test('exhaustion 2 halves the speed, so standing costs 7', () => assert.equal(A.standUpCostFt(E({ exhaustion: 2 })), 7));
  test('the refusal quotes the same figure', () => {
    const st = { entities: { e: E({ exhaustion: 2 }) }, chat: [],
      initiative: { active: true, entries: [{ entityId: 'e', initiative: 1 }], turn: 0, round: 1 },
      movement: { entityId: 'e', mode: 'walk', usedFt: 10, dashCount: 0 } };
    const out = A.reducer(st, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'stand' });
    assert.equal(out.entities.e.conditions.includes('Prone'), true, '5 ft left of 15 cannot pay 7');
    assert.match(out.chat.at(-1).text, /costs 7 ft and Pib has 5 ft left/);
  });
});

describe('The DM vision overlay reads the sense model', () => {
  const world = (e) => ({ entities: { e }, tokens: { t: { id: 't', entityId: 'e', mapId: 'm', x: 0, y: 0 } } });
  test('darkvision from Goggles of Night draws a source', () => {
    const goggled = { id: 'e', name: 'Ana', type: 'PC', conditions: [], color: '#fff',
      items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] };
    const src = A.computeVisionSources(world(goggled), 'm');
    assert.equal(src.length, 1, 'no source for item darkvision');
    assert.equal(src[0].radius, 60 * A.PX_PER_FOOT);
  });
  test('and extends a native darkvision', () => {
    const e = { id: 'e', name: 'Dwarf', type: 'PC', conditions: [], darkvision: 60,
      items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] };
    assert.equal(A.computeVisionSources(world(e), 'm')[0].radius, 120 * A.PX_PER_FOOT);
  });
});

describe('One roller, one mount rule', () => {
  test('the host\'s stat pool comes from rollAbilityScore', () => {
    assert.ok(/statPool = Array\.from\(\{ length: 6 \}, \(\) => rollAbilityScore\(\)\)/.test(APP));
    for (let i = 0; i < 50; i += 1) {
      const v = A.rollAbilityScore();
      assert.ok(v >= 3 && v <= 18, `4d6 drop lowest gave ${v}`);
    }
  });
  test('the mover asks mountMovesOnRiderTurn', () => {
    assert.match(APP, /pushed \|\| mountMovesOnRiderTurn\(movedEnt\)/);
    assert.equal(A.mountMovesOnRiderTurn({}), true, 'controlled by default');
    assert.equal(A.mountMovesOnRiderTurn({ mountControlled: false }), false);
  });
});
