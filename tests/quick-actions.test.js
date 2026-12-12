'use strict';
// v26.144: the turn-resources row's standard actions go through the action
// rules (CONTRACT 11oj). A player's Hide there toggled the Hidden condition
// itself, and the GM's (ACTION_TAKE) added it in commitAction: either way a
// creature was hidden with no Stealth roll, at both rulesets. Hide now goes
// through STANDARD_ACTION from every route, and a player's row asks the host
// (take_action) instead of writing its own action slot and conditions.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const face = (n) => () => (n - 1) / 20 + 0.001;
const lines = (before, after) => (after.chat || []).slice((before.chat || []).length).map(m => m.text);

const world = (id, { orc = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014' };
  st.entities = {
    pc: { id: 'pc', name: 'Bryn', type: 'PC', class: 'Fighter', level: 5, classes: [{ class: 'Fighter', level: 5 }],
      stats: { str: 16, dex: 14, wis: 12 }, skillProfs: { Stealth: 'proficient' },
      conditions: [], hp: { current: 40, max: 40 }, economy: A.baseEconomy(), speed: 30, weapons: [], items: [] },
    orc: { id: 'orc', name: 'Orc', type: 'Monster', stats: { wis: 11 }, conditions: [], hp: { current: 15, max: 15 },
      economy: A.baseEconomy(), speed: 30, ...orc },
  };
  st.tokens = { tp: { id: 'tp', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    to: { id: 'to', entityId: 'orc', mapId: 'm', x: 50, y: 0, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 };
  st.claims = { p1: { pc: 'pc', familiars: [] } };
  return st;
};
const take = (st, extra = {}, rng = face(15)) => A.reducer(st, { type: 'ACTION_TAKE', request: { entityId: 'pc', kind: 'hide', isDM: true, ...extra }, rng });

describe('Hide through the action service', () => {
  test('in an enemy\'s plain sight it does not hide, under either ruleset', () => {
    for (const id of ['2014', '2024']) {
      const st = world(id);
      const out = take(st);
      assert.ok(!out.entities.pc.conditions.includes('Hidden'), id);
      assert.match(lines(st, out).join('\n'), id === '2014' ? /Orc can see them clearly/ : /out of every enemy's sight/, id);
    }
  });
  test('unseen, it rolls Stealth and follows the table\'s rules', () => {
    const run = (id, n) => { const st = world(id, { orc: { conditions: ['Blinded'] } }); const out = take(st, {}, face(n)); return { out, log: lines(st, out).join('\n') }; };
    const a = run('2014', 3);
    assert.deepEqual(J(a.out.entities.pc.conditions), ['Hidden']);
    assert.match(a.log, /Stealth 8\./);
    assert.equal(a.out.entities.pc.economy.action, true, 'the action is spent');
    const b = run('2024', 3);
    assert.deepEqual(J(b.out.entities.pc.conditions), [], '8 is below 15');
    const c = run('2024', 15);
    assert.deepEqual(J(c.out.entities.pc.conditions), ['Hidden', 'Invisible']);
  });
  test('a player\'s own request is checked: not another\'s creature', () => {
    const st = world('2014', { orc: { conditions: ['Blinded'] } });
    const out = take(st, { isDM: false, actorPeerId: 'p2' });
    assert.ok(!out.entities.pc.conditions.includes('Hidden'));
    const mine = take(st, { isDM: false, actorPeerId: 'p1' });
    assert.ok(mine.entities.pc.conditions.includes('Hidden'));
  });
});

describe('The player\'s turn-resources row asks the host', () => {
  const press = (id, label) => {
    const st = world(id);
    const sent = [];
    const tree = H.renderTree(get('TokenDetailPanel'), { state: st, token: st.tokens.tp, entity: st.entities.pc, mode: 'player',
      dispatch: () => {}, onClose: () => {}, claimedEntityId: 'pc', myPeerId: 'p1', playerActionSender: (m) => sent.push(m) });
    const btn = tree.root.findAll(n => n.type === 'button' && String(n.props.className || '').includes('econ-act')
      && n.props.title && n.props.title.startsWith(label), { deep: true })[0];
    assert.ok(btn, `no ${label} button`);
    H.act(() => btn.props.onClick());
    tree.unmount();
    return sent;
  };
  test('Hide and Dodge send take_action, and nothing that writes the slot or the condition', () => {
    for (const label of ['Hide', 'Dodge']) {
      const sent = press('2014', label);
      assert.deepEqual(J(sent.map(m => [m.type, m.payload?.kind])), [['take_action', label.toLowerCase()]], label);
    }
  });
  test('Dash also sets the movement mode', () => {
    assert.deepEqual(J(press('2024', 'Dash').map(m => m.type)), ['take_action', 'movement_mode']);
  });
});
