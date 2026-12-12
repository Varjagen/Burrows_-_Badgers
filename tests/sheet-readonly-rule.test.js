'use strict';
// ============================================================================
// A PLAYER'S CONTROL IS READ-ONLY EXACTLY WHEN THE HOST WOULD REFUSE IT
// (v26.119, CONTRACT 11nk)
// ----------------------------------------------------------------------------
// In play mode the player's Overview offered AC, Prof, five speeds, Max HP,
// Hit Dice, Class, Race and the damage-defence chips as live controls. The
// host refused every one of them (canPlayerWriteField) and the value snapped
// back, explained only by a private chat line. The sheet now asks the same
// gate: each control names the fields it writes in `data-field`, and is
// editable exactly when every one of them would be accepted (or staged as a
// request to the GM). Live values (hit points) go through their own ops and
// say so with `data-op`. The walk below fails if a control writes without
// naming its fields, or if any named control disagrees with the gate.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const PC = () => A.applyLevelUp({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 3,
  class: 'Druid', classes: [{ class: 'Druid', level: 3 }], race: 'Elf',
  stats: { str: 8, dex: 14, con: 13, int: 10, wis: 17, cha: 10 },
  hp: { current: 19, max: 24 }, speeds: { walk: 30 }, items: [], weapons: [], spellbook: [],
  spellSlotsUsed: {}, money: { pp: 0, gp: 10, ep: 0, sp: 0, cp: 0 }, economy: {},
}, { level: 3 });
const STATE = () => A.migrateState(A.makeDefaultState());

function render({ isDM, sheetMode, tab = 'overview' }) {
  const noop = () => {};
  const tree = H.renderTree(get('CharacterSheet'), {
    entity: PC(), canEdit: true, isDM, sheetMode, campaignState: STATE(), initialTab: tab,
    onField: noop, onHpAdjust: noop, onTempHp: noop, onMaxHp: noop, onSpendSlot: noop,
    onToggleCondition: noop, onRequest: noop,
  });
  return tree;
}
const isHost = (n) => typeof n.type === 'string';
const editable = (n) => !n.props.readOnly && !n.props.disabled && !insideDisabledFieldset(n);
function insideDisabledFieldset(n) {
  for (let p = n.parent; p; p = p.parent) if (p.type === 'fieldset' && p.props.disabled) return true;
  return false;
}
// v26.138: a locked field (submit_request) is read only until the player
// presses its Request change, so with nothing requested the rule is `ok` (11od)
const gateSays = (fields, ctx) => fields.every(f => get('canPlayerWriteField')(f, ctx).ok);

// v26.125: a character's Overview is Combat and Identity; Level & background
// is part of Identity; the GM tab is the GM's only (11nq)
const TABS = ['resources', 'abilities', 'combat', 'spells', 'inventory', 'features', 'identity', 'biography'];
// the named controls across every tab, as one list
function acrossTabs(opts, pick) {
  const out = [];
  for (const tab of TABS) { const tree = render({ ...opts, tab }); out.push(...pick(tree)); tree.unmount(); }
  return out;
}
const nearestNamed = (n) => { for (let p = n; p; p = p.parent) if (typeof p.type === 'string' && (p.props['data-field'] || p.props['data-op'])) return p; return null; };
const FORM = (n) => isHost(n) && ['input', 'select', 'textarea'].includes(n.type);

for (const sheetMode of ['play', 'edit']) {
  const ctx = { isDM: false, owns: true, sheetMode, state: STATE() };
  describe(`the player's sheet in ${sheetMode} mode`, () => {
    for (const tab of TABS) {
      test(`${tab}: every control agrees with the host`, () => {
        const tree = render({ isDM: false, sheetMode, tab });
        const wrong = [];
        for (const n of tree.root.findAll(FORM, { deep: true })) {
          const owner = nearestNamed(n);
          const what = `${n.type} ${n.props['aria-label'] || n.props.placeholder || n.props.className || ''}`;
          if (!owner) { if (editable(n)) wrong.push(`${what} names no field`); continue; }
          if (owner.props['data-op']) continue; // a live op (hit points, casting): validated by its own action
          const fields = owner.props['data-field'].split(',');
          const may = gateSays(fields, ctx);
          // a control may be read-only for its own reason (no slot to spend,
          // a managed list's closed editor); it may never be editable when
          // the host would refuse the write
          if (editable(n) && !may) wrong.push(`${what} offers ${fields.join('+')}, which the host refuses`);
          if (owner === n && !editable(n) && may) wrong.push(`${what} is read-only, but the host accepts ${fields.join('+')}`);
        }
        tree.unmount();
        assert.deepEqual(wrong, []);
      });
    }
    test('the sheet names the fields from the findings', () => {
      const fields = new Set(acrossTabs({ isDM: false, sheetMode }, (tree) => tree.root.findAll(n => isHost(n) && n.props['data-field'], { deep: true }).flatMap(n => n.props['data-field'].split(','))));
      // v26.122: a character's AC is a read-out, not a control (11nn)
      // v26.124: money is on Inventory only (11np)
      for (const f of ['name', 'class', 'race', 'speeds', 'hpMax', 'hitDice', 'proficiencyBonus', 'resist', 'darkvision', 'stats', 'languages']) {
        assert.ok(fields.has(f), `no control names ${f}`);
      }
    });
  });
}

describe('the findings that were refused now show read-only', () => {
  const byField = (f) => acrossTabs({ isDM: false, sheetMode: 'play' }, (tree) => tree.root.findAll(n => isHost(n) && n.props['data-field'] === f, { deep: true }).map(n => ({ props: n.props, parent: n.parent, type: n.type, editable: editable(n) })));
  const derivedAc = () => acrossTabs({ isDM: false, sheetMode: 'play' }, (tree) => tree.root.findAll(n => isHost(n) && n.props['data-derived'] === 'ac', { deep: true }));
  test('ac: a read-out, never an input (v26.122, 11nn)', () => {
    assert.equal(byField('ac').length, 0);
    assert.equal(derivedAc().length, 1);
  });
  for (const f of ['proficiencyBonus', 'speeds', 'hpMax', 'hitDice', 'class', 'race', 'resist,immune,vulnerable']) {
    test(f, () => {
      const nodes = byField(f);
      assert.ok(nodes.length > 0, `no ${f} control`);
      for (const n of nodes) assert.equal(n.editable, false, `${f} still offered`);
    });
  }
  test('what the player may write stays editable: name and token colour', () => {
    for (const f of ['name', 'color']) for (const n of byField(f)) assert.equal(n.editable, true, f);
  });
});

describe("the GM's sheet is not gated", () => {
  for (const tab of TABS) {
    test(`${tab}: every named control is editable for the GM`, () => {
      const tree = render({ isDM: true, sheetMode: 'edit', tab });
      const ro = tree.root.findAll(n => FORM(n) && n.props['data-field'] && !editable(n), { deep: true })
        .map(n => n.props['data-field']);
      tree.unmount();
      assert.deepEqual(ro, []);
    });
  }
});
