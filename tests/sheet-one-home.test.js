'use strict';
// ============================================================================
// ONE NAME AND ONE HOME (v26.124, CONTRACT 11np)
// ----------------------------------------------------------------------------
// Sheet step 2c, findings 16 and "also found" of the sheet review:
//   - a save read "STR save +0 STR +0": a breakdown that was only the ability
//     modifier repeated the number beside it;
//   - Thieves' Tools was listed and trainable as a SKILL in every list,
//     monsters' included, and its check ignored tool proficiency;
//   - the Play/Edit switch flipped to Edit when a tab opened;
//   - money was on Overview and on Inventory;
//   - the HUD opened "Core", "Combat", "Gear" and "Story", which the sheet
//     calls something else; "Edit Build" named both a tab and the mode.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const ROGUE = (o = {}) => A.applyLevelUp({ id: 'pc', name: 'Nim', type: 'PC', conditions: [], level: 1, class: 'Rogue',
  classes: [{ class: 'Rogue', level: 1 }], stats: { str: 8, dex: 16, con: 12, int: 12, wis: 10, cha: 14 },
  hp: { current: 9, max: 9 }, items: [], weapons: [], spellbook: [], money: { gp: 15, sp: 3 },
  classTools: ['Thieves’ tools'], saveProfs: { dex: true, int: true }, ...o }, { level: 1 });
const FIGHTER = () => ({ ...ROGUE({ class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], classTools: [] }), id: 'f' });
const world = (e) => ({ ...A.migrateState(A.makeDefaultState()), entities: { [e.id]: e } });
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const cls = (n, c) => String(n.props?.className || '').split(' ').includes(c);

describe('a breakdown that only repeats the number is not shown', () => {
  const surface = (e) => H.renderTree(get('PlayerRollSurface'), { state: world(e), entityId: e.id, onRoll: () => null });
  const rowOf = (t, label) => t.root.findAll(n => n.type === 'button' && cls(n, 'roll-row') && String(n.props['aria-label']).startsWith(`Roll ${label},`), { deep: true })[0];
  test('STR save (not proficient): no breakdown beside the modifier', () => {
    const t = surface(ROGUE());
    const row = rowOf(t, 'STR save');
    assert.ok(row, 'no STR save row');
    assert.equal(row.findAll(n => cls(n, 'roll-breakdown'), { deep: true }).length, 0, textOf(row));
    t.unmount();
  });
  test('DEX save (proficient): the breakdown names the proficiency', () => {
    const t = surface(ROGUE());
    const row = rowOf(t, 'DEX save');
    const bd = row.findAll(n => cls(n, 'roll-breakdown'), { deep: true });
    assert.equal(bd.length, 1);
    assert.match(textOf(bd[0]), /Proficient/);
    t.unmount();
  });
  test('the saving throw chips say what they are to a screen reader', () => {
    const t = H.renderTree(get('ProficiencyManager'), { entity: ROGUE(), canEdit: true, onField: () => {} });
    const chips = t.root.findAll(n => n.type === 'button' && /saving throw/.test(String(n.props['aria-label'] || '')), { deep: true });
    assert.equal(chips.length, 6);
    assert.ok(chips.every(c => c.props['aria-label'].trim().length > 0));
    assert.equal(chips.find(c => /^DEX/.test(c.props['aria-label'])).props['aria-pressed'], true);
    t.unmount();
  });
});

describe("Thieves' Tools is a tool, not a skill", () => {
  test('it is not in the skill list', () => {
    assert.equal(get('SKILL_NAMES').includes("Thieves' Tools"), false);
    assert.equal(get('SKILL_NAMES').length, 18);
  });
  test('it is still a check a lock or the GM can ask for', () => {
    assert.ok(get('CHECK_SKILLS').some(([k]) => k === "Thieves' Tools"));
  });
  test('the skills editor does not offer it', () => {
    const t = H.renderTree(get('ProficiencyManager'), { entity: ROGUE(), canEdit: true, onField: () => {} });
    assert.doesNotMatch(textOf(t.root.findAll(n => cls(n, 'prof-skills'), { deep: true })[0]), /Thieves/);
    t.unmount();
  });
  test('a monster\'s stat block skills do not list it', () => {
    const i = SRC.indexOf('<div className="sb-cap">Skills</div>');
    assert.match(SRC.slice(i, i + 200), /SKILL_NAMES\.map/);
  });
  test('a check with it counts tool proficiency', () => {
    const e = ROGUE();
    const dex = 3, prof = get('proficiencyBonusOf')(e);
    assert.equal(get('toolCheckMod')(e, "Thieves' Tools"), dex + prof);
    assert.equal(get('skillCheckMod')(e, "Thieves' Tools"), dex + prof, 'a GM-asked check uses the same number');
    assert.equal(get('toolCheckMod')(FIGHTER(), "Thieves' Tools"), dex, 'without the tool, the ability alone');
  });
  test('expertise in the tool doubles it', () => {
    const e = ROGUE({ toolExpertise: ['Thieves’ tools'] });
    assert.equal(get('toolCheckMod')(e, "Thieves' Tools"), 3 + 2 * get('proficiencyBonusOf')(e));
  });
  test('the roll surface offers it under Tool checks, to the proficient only', () => {
    const r = get('rollOptionsFor')(world(ROGUE()), 'pc').filter(o => o.group === 'tool');
    assert.equal(r.length, 1);
    assert.equal(r[0].modifier, get('toolCheckMod')(ROGUE(), "Thieves' Tools"));
    assert.equal(r[0].kind, 'skill', 'it rolls through the host\'s existing skill path');
    const total = r[0].breakdown.reduce((a, p) => a + p.value, 0);
    assert.equal(total, r[0].modifier, 'the breakdown adds up');
    assert.equal(get('rollOptionsFor')(world(FIGHTER()), 'f').filter(o => o.group === 'tool').length, 0);
    const t = H.renderTree(get('PlayerRollSurface'), { state: world(ROGUE()), entityId: 'pc', onRoll: () => null });
    assert.match(textOf(t.root.findAll(n => cls(n, 'roll-surface'), { deep: true })[0]), /Tool checks/);
    t.unmount();
  });
});

describe('money is on Inventory only', () => {
  const coinInputs = (tab) => {
    const t = H.renderTree(get('CharacterSheet'), { entity: ROGUE(), canEdit: true, isDM: true, onField: () => {}, initialTab: tab });
    const n = t.root.findAll(x => x.type === 'input' && / coins$/.test(String(x.props['aria-label'] || '')), { deep: true }).length;
    t.unmount();
    return n;
  };
  test('Combat and Identity have no coins', () => { assert.equal(coinInputs('combat'), 0); assert.equal(coinInputs('identity'), 0); });
  test('Inventory has the five', () => assert.equal(coinInputs('inventory'), 5));
});

describe('one name for each tab', () => {
  test('the HUD opens the sheet\'s own tabs, by the sheet\'s own names', () => {
    const i = SRC.indexOf('<div className="hud-sheet-tabs');
    const block = SRC.slice(i, i + 900);
    // v26.125: Combat is a real tab again, a character's (11nq)
    for (const gone of ["'Core'", "'Gear'", "'Story'"]) assert.equal(block.includes(gone), false, gone);
    const t = H.renderTree(get('CharacterSheet'), { entity: ROGUE(), canEdit: true, isDM: true, onField: () => {} });
    const tabs = t.root.findAll(n => n.props?.role === 'tab', { deep: true }).map(n => [n.props['data-tab'], textOf(n).replace(/^\S+\s/, '').trim()]);
    t.unmount();
    for (const [id, label] of [['resources', 'Resources'], ['combat', 'Combat'], ['spells', 'Spells'], ['inventory', 'Inventory'], ['identity', 'Identity']]) {
      assert.match(block, new RegExp(`\\['${id}', '[^']+', '${label}'\\]`), `HUD lacks ${label}`);
      assert.ok(tabs.some(([k, l]) => k === id && l === label), `the sheet has no ${label} tab`);
    }
  });
  // v26.125: Level & background is part of Identity (11nq)
  test('"Edit Build" names the mode switch only; no tab is called that', () => {
    assert.equal((SRC.match(/Edit Build'\]/g) || []).length, 0);
    assert.equal(/\['build', '/.test(SRC), false);
    assert.match(SRC, /'\\u2692 Edit Build'/);
  });
});
