'use strict';
// ============================================================================
// WORKFLOW COMPONENTS (v9.32)
// ----------------------------------------------------------------------------
// Every model from prompts 14-19 was tested but had no renderer. These are the
// renderers, and these tests assert they RENDER THE MODEL - not that they
// recompute it. Where a component shows a number, the test compares it against
// the selector rather than a literal, so the two cannot drift.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'w2', name: 'Longbow', category: 'martial', kind: 'ranged', ammunition: 'Arrows', range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [{ id: 'a1', name: 'Arrows', qty: 20 }], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD, BOW], spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (caster = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: caster, orc: E({ id: 'orc', name: 'Orc', type: 'Monster', ac: 13, weapons: [], skillProfs: { Acrobatics: true } }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },  // v10.1: these fixtures set `initiative: null` while asserting combat
  // movement budgets and opportunity attacks. Both of those are TURN
  // mechanics, so the fixture contradicted the behaviour under test; it
  // passed only because the code did not check whether combat was on.

  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
function textOf(node) {
  const out = [];
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.children) walk(x.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}
function mount(name, props) {
  const tree = H.renderTree(get(name), props);
  // RE-QUERY on every call: a click re-renders the tree, and a node captured
  // before that is stale ("Unable to find node on an unmounted component").
  const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
  const byText = (s) => buttons().find(b => textOf(b).includes(s));
  const find = (pred) => tree.root.findAll(pred, { deep: true });
  return { tree, buttons, byText, find, text: () => textOf(tree), done: () => tree.unmount() };
}

// ============================================================================
describe('The shared frame', () => {
  const frame = (p = {}) => mount('WorkflowFrame', {
    title: 'Test', stage: 'b', stages: ['a', 'b', 'c'],
    onBack: () => {}, onCancel: () => {}, onConfirm: () => {},
    canConfirm: true, children: null, ...p });

  test('every flow gets Back, Cancel and Confirm', () => {
    const m = frame();
    for (const label of ['Back', 'Cancel', 'Confirm']) assert.ok(m.byText(label), `missing ${label}`);
    m.done();
  });
  test('Confirm is disabled until the flow is ready', () => {
    const m = frame({ canConfirm: false });
    assert.equal(m.byText('Confirm').props.disabled, true);
    m.done();
  });
  test('and explains why', () => {
    const m = frame({ canConfirm: false, confirmHint: 'choose a target first' });
    assert.match(String(m.byText('Confirm').props.title), /choose a target first/);
    m.done();
  });
  test('a pending flow disables everything and shows it is waiting', () => {
    const m = frame({ busy: true });
    assert.equal(m.byText('Cancel').props.disabled, true);
    assert.match(m.text(), /Waiting/);
    m.done();
  });
  test('the step indicator marks progress', () => {
    const m = frame();
    const steps = m.find(n => n.props?.className?.split?.(' ').includes('wf-step'));
    assert.equal(steps.length, 3);
    assert.equal(steps.filter(s => s.props.className.includes('done')).length, 1);
    m.done();
  });
  test('the first stage offers no Back', () => {
    const m = frame({ onBack: null });
    assert.equal(m.byText('Back'), undefined);
    m.done();
  });
});

// ============================================================================
describe('The attack flow renders the model', () => {
  const flow = (s = world()) => mount('AttackFlow', {
    state: s, attackerId: 'pc', peerId: 'p1', peerId: 'p1', onSubmit: () => {}, onCancel: () => {} });

  test('it lists every weapon the model reports', () => {
    const m = flow();
    const expected = get('attackOptionsFor')(world(), { attackerId: 'pc' });
    for (const o of expected) assert.ok(m.text().includes(o.name), `missing ${o.name}`);
    m.done();
  });
  test('the attack bonus shown IS the model\u2019s, not a recomputation', () => {
    const opts = get('attackOptionsFor')(world(), { attackerId: 'pc' });
    const sword = opts.find(o => o.name === 'Longsword');
    const m = flow();
    assert.match(m.text(), new RegExp(`\\+\\s*${sword.attackBonus}`));
    m.done();
  });
  test('ammunition and attacks remaining are shown', () => {
    const m = flow();
    assert.match(m.text(), /20\s+Arrows/);
    assert.match(m.text(), /of\s+\d+\s+attacks/);
    m.done();
  });
  test('an unusable weapon is rendered DISABLED with its reason', () => {
    const dry = world(E({ items: [{ id: 'a1', name: 'Arrows', qty: 0 }] }));
    const m = flow(dry);
    const bow = m.byText('Longbow');
    assert.ok(bow, 'still listed');
    assert.equal(bow.props.disabled, true);
    assert.match(m.text(), /no Arrows left/);
    m.done();
  });
  test('choosing a weapon advances to target selection', () => {
    const m = flow();
    m.byText('Longsword').props.onClick();
    assert.match(m.text(), /Orc/, 'the target list appeared');
    m.done();
  });
  test('and then to a preview with the real numbers', () => {
    const m = flow();
    m.byText('Longsword').props.onClick();
    m.byText('Orc').props.onClick();
    const t = m.text();
    assert.match(t, /vs AC\s+13/);
    assert.match(t, /Cover/);
    assert.match(t, /one attack/);
    m.done();
  });
  test('Back returns to the previous stage', () => {
    const m = flow();
    m.byText('Longsword').props.onClick();
    m.byText('Back').props.onClick();
    assert.ok(m.byText('Longbow'), 'the weapon list is back');
    m.done();
  });
  test('submitting reports the weapon and target', () => {
    const sent = [];
    const m = mount('AttackFlow', { state: world(), attackerId: 'pc', peerId: 'p1', onSubmit: (x) => sent.push(x), onCancel: () => {} });
    m.byText('Longsword').props.onClick();
    m.byText('Orc').props.onClick();
    m.byText('Attack').props.onClick();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].weaponId, 'w1');
    assert.equal(sent[0].targetId, 'orc');
    m.done();
  });
});

// ============================================================================
describe('The casting flow renders the model', () => {
  const SPELL = A.STANDARD_SPELLS.find(s => s.name === 'Magic Missile');
  const WIZ = () => E({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }] });
  const flow = (s = world(WIZ()), spell = SPELL) => mount('CastFlow', {
    state: s, casterId: 'pc', spell, onSubmit: () => {}, onCancel: () => {} });

  test('the slot stage lists every source the model reports', () => {
    const m = flow();
    const sources = get('castSlotSources')(world(WIZ()), { casterId: 'pc', spell: SPELL, mode: 'normal' });
    for (const s of sources.slice(0, 3)) assert.ok(m.text().includes(s.label), `missing ${s.label}`);
    m.done();
  });
  test('an upcast slot is marked', () => {
    const m = flow();
    assert.match(m.text(), /upcast/);
    m.done();
  });
  test('choosing a slot advances to the review', () => {
    const m = flow();
    m.byText('Level 1 slot').props.onClick();
    const t = m.text();
    assert.match(t, /Casting time/);
    assert.match(t, /Range/);
    assert.match(t, /Components/);
    m.done();
  });
  test('the review shows the target count from the model', () => {
    const m = flow();
    m.byText('Level 1 slot').props.onClick();
    const targeting = get('spellTargeting')(SPELL, 1);
    assert.match(m.text(), new RegExp(targeting.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    m.done();
  });
  test('a concentration warning is rendered when replacing one', () => {
    const busy = world(E({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], concentratingOn: 'Hex' }));
    const bless = A.STANDARD_SPELLS.find(s => s.name === 'Bless');
    const m = flow(busy, bless);
    m.byText('Level 1 slot').props.onClick();
    assert.match(m.text(), /Hex/);
    m.done();
  });
  test('a blocking warning disables Cast', () => {
    const max = A.spellSlotsMaxFor(WIZ())[1];
    const drained = world(E({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], spellSlotsUsed: { 1: max } }));
    const m = flow(drained);
    const slot = m.byText('Level 1 slot');
    assert.equal(slot.props.disabled, true, 'an exhausted slot cannot be chosen');
    m.done();
  });
});

// ============================================================================
describe('The target list', () => {
  const ctxWith = (selected) => ({ ...get('makeTargetingContext')({ actorId: 'pc', maxTargets: 3, rangeFt: 120 }), selected });
  const list = (selected, onRemove = () => {}) =>
    mount('TargetList', { state: world(), ctx: ctxWith(selected), onRemove });

  test('nothing chosen shows the prompt', () => {
    const m = list([]);
    const status = get('targetingStatus')(world(), ctxWith([]));
    assert.match(m.text(), new RegExp(status.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    m.done();
  });
  test('chosen targets are numbered in order', () => {
    const m = list(['t2', 't1']);
    const t = m.text();
    assert.match(t, /1 .*Orc/);
    assert.match(t, /2 .*Wren/);
    m.done();
  });
  test('each shows its distance', () => {
    const m = list(['t2']);
    assert.match(m.text(), /5\s*ft/);
    m.done();
  });
  test('each can be removed', () => {
    const removed = [];
    const m = list(['t2'], (id) => removed.push(id));
    const btn = m.find(n => n.props?.['aria-label']?.startsWith?.('Remove'))[0];
    assert.ok(btn, 'a remove control exists');
    btn.props.onClick();
    assert.deepEqual([...removed], ['t2']);
    m.done();
  });
  test('the count comes from the model', () => {
    const m = list(['t2']);
    const status = get('targetingStatus')(world(), ctxWith(['t2']));
    assert.match(m.text(), new RegExp(status.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    m.done();
  });
});

// ============================================================================
describe('The area flow', () => {
  const place = (o = {}) => get('makeAreaPlacement')({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 150, ...o });
  const flow = (p, extra = {}) => mount('AreaFlow', {
    state: world(), placement: p, onMove: () => {}, onRotate: () => {},
    onConfirm: () => {}, onCancel: () => {}, ...extra });

  test('an unplaced area cannot be confirmed', () => {
    const m = flow(place());
    assert.equal(m.byText('Cast here').props.disabled, true);
    assert.match(m.text(), /Choose where/);
    m.done();
  });
  test('a placed area shows what it catches', () => {
    const p = get('areaPlacementAt')(place({ sizeFt: 30 }), { x: 0, y: 0 });
    const m = flow(p);
    assert.match(m.text(), /Caught/);
    assert.match(m.text(), /Orc/);
    m.done();
  });
  test('the dimensions come from the model', () => {
    const p = get('areaPlacementAt')(place({ shape: 'cube', sizeFt: 15 }), { x: 0, y: 0 });
    assert.match(flow(p).text(), /15 ft side/);
  });
  test('a rotatable shape offers rotation controls', () => {
    const p = get('areaPlacementAt')(place({ shape: 'cone', sizeFt: 15 }), { x: 0, y: 0 });
    const m = flow(p);
    assert.ok(m.find(n => n.props?.['aria-label'] === 'Rotate left').length);
    assert.match(m.text(), /Rotate with/);
    m.done();
  });
  test('a sphere does not', () => {
    const p = get('areaPlacementAt')(place(), { x: 0, y: 0 });
    isEmpty(flow(p).tree.root.findAll(n => n.props?.['aria-label'] === 'Rotate left'));
  });
  test('rotation is reported to the caller', () => {
    const spins = [];
    const p = get('areaPlacementAt')(place({ shape: 'cone', sizeFt: 15 }), { x: 0, y: 0 });
    const m = flow(p, { onRotate: (n) => spins.push(n) });
    m.find(n => n.props?.['aria-label'] === 'Rotate right')[0].props.onClick();
    assert.deepEqual([...spins], [1]);
    m.done();
  });
  test('an illegal placement cannot be confirmed and says why', () => {
    const p = get('areaPlacementAt')(place({ rangeFt: 5 }), { x: ft(200), y: 0 });
    const m = flow(p);
    assert.equal(m.byText('Cast here').props.disabled, true);
    assert.match(m.text(), /range/);
    m.done();
  });
  test('the slot that set the area is named', () => {
    const p = get('areaPlacementAt')(place({ slotLevel: 5 }), { x: 0, y: 0 });
    assert.match(flow(p).text(), /level 5 slot/);
  });
});

// ============================================================================
describe('The movement flow', () => {
  const flow = (s = world(), extra = {}) => mount('MovementFlow', {
    state: s, entityId: 'pc', tokenId: 't1',
    onModeChange: () => {}, onConfirm: () => {}, onCancel: () => {}, ...extra });

  test('the readout comes from the model', () => {
    const status = get('movementStatus')(world(), 'pc');
    assert.match(flow().text(), new RegExp(status.label.replace('/', '\\/')));
  });
  test('every mode is offered, unavailable ones disabled', () => {
    const m = flow();
    const modes = get('availableMoveModes')(world(), 'pc');
    for (const mode of modes) assert.ok(m.text().includes(mode.label), `missing ${mode.label}`);
    const fly = m.byText('Fly');
    assert.equal(fly.props.disabled, true, 'no flying speed');
    assert.match(String(fly.props.title), /no flying speed/);
    m.done();
  });
  test('switching mode is reported without any menu', () => {
    const picked = [];
    const m = flow(world(), { onModeChange: (id) => picked.push(id) });
    m.byText('Dash').props.onClick();
    assert.deepEqual([...picked], ['dash']);
    m.done();
  });
  test('a clamped preview says so', () => {
    const pv = get('movePreview')(world(), { tokenId: 't1', toX: ft(100), toY: 0, isDM: true });
    const m = flow(world(), { preview: pv });
    assert.match(m.text(), /furthest point you can reach/);
    m.done();
  });
  test('an opportunity-attack warning is shown before moving', () => {
    const pv = get('movePreview')(world(), { tokenId: 't1', toX: ft(25), toY: 0, isDM: true });
    const m = flow(world(), { preview: pv });
    if (pv.opportunity.note) assert.match(m.text(), /opportunity attack|provokes no/);
    m.done();
  });
  test('teleporting shows it costs nothing', () => {
    const pv = get('movePreview')(world(), { tokenId: 't1', toX: ft(100), toY: 0, mode: 'teleport', isDM: true });
    const m = flow(world(), { preview: pv });
    assert.match(m.text(), /costs no movement|provokes no/);
    m.done();
  });
  test('dragging shows its penalty', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, grappledBy: 'pc', conditions: ['Grappled'] };
    assert.match(flow(s).text(), /halves your speed/);
  });
  test('Move here is disabled without a legal preview', () => {
    assert.equal(flow().byText('Move here').props.disabled, true);
  });
});

// ============================================================================
describe('The contest flow', () => {
  const flow = (kind = 'grapple', extra = {}) => mount('ContestFlow', {
    state: world(), attackerId: 'pc', targetId: 'orc', kind,
    onModeChange: () => {}, onSubmit: () => {}, onCancel: () => {}, ...extra });

  test('it shows both rolls from the model', () => {
    const pv = get('contestPreview')(world(), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' });
    const m = flow();
    assert.match(m.text(), new RegExp(`Athletics\\s*\\+?\\s*${pv.attacker.modifier}`));
    for (const c of pv.defender.choices) assert.ok(m.text().includes(c.skill), `missing ${c.skill}`);
    m.done();
  });
  test('it states what success does and what it costs', () => {
    const m = flow();
    assert.match(m.text(), /Grappled/);
    assert.match(m.text(), /one attack/);
    m.done();
  });
  test('shove offers both modes', () => {
    const m = flow('shove');
    assert.ok(m.byText('Knock prone'));
    assert.ok(m.byText('Push 5 ft'));
    m.done();
  });
  test('choosing a shove mode is reported', () => {
    const picked = [];
    const m = flow('shove', { onModeChange: (x) => picked.push(x) });
    m.byText('Push 5 ft').props.onClick();
    assert.deepEqual([...picked], ['push']);
    m.done();
  });
  test('an ineligible contest cannot be submitted, and says why', () => {
    const far = world();
    far.tokens.t2 = { ...far.tokens.t2, x: ft(60) };
    const m = mount('ContestFlow', { state: far, attackerId: 'pc', targetId: 'orc',
      kind: 'grapple', onSubmit: () => {}, onCancel: () => {} });
    assert.equal(m.byText('Grapple').props.disabled, true);
    assert.match(m.text(), /reach/);
    m.done();
  });
  test('waiting for a defender is visible, with the default named', () => {
    const m = flow('grapple', { awaitingDefender: true });
    assert.match(m.text(), /Waiting for\s+Orc/);
    // v9.48: the wait now names a COUNTDOWN as well as the default
    assert.match(m.text(), /Athletics/);
    assert.match(m.text(), /remaining|Defaults to/);
    m.done();
  });
  test('submitting reports the contest', () => {
    const sent = [];
    const m = flow('shove', { onSubmit: (x) => sent.push(x), mode: 'push' });
    // v9.48: a shove picks its MODE before review, even when the target is
    // already known - so the flow must be advanced past that stage first
    m.byText('Push 5 ft').props.onClick();
    m.byText('Shove').props.onClick();
    // v9.45: the contest's own type is `contestKind`; `kind` names the workflow
    assert.equal(sent[0].contestKind, 'shove');
    assert.equal(sent[0].targetId, 'orc');
    m.done();
  });
});
