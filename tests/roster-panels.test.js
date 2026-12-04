'use strict';
// ============================================================================
// PARTY AND FOE ROSTERS (v9.54)
// ----------------------------------------------------------------------------
// The Party cards were clickable `<div>`s - no role, no accessible name, no
// keyboard route - and the Foes panel aggregated identical creatures into one
// row, so a player who had hurt one goblin could not say which.
//
// The visibility tests here matter most: a leak tells a player something the
// table meant to hide.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const { partyRosterModel, foeRosterModel, visibleConditionsFor, tokensForEntityHere } = A;

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  stats: { str: 14, dex: 14, con: 14, int: 12, wis: 12, cha: 10 },
  hp: { current: 20, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], size: 'Medium', economy: {}, ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm',
  maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: {
    pc: E(),
    mate: E({ id: 'mate', name: 'Brann', hp: { current: 30, max: 30 } }),
    fam: E({ id: 'fam', name: 'Sparrow', type: 'Familiar', size: 'Tiny' }),
    g1: E({ id: 'g1', name: 'Goblin', type: 'Monster', hp: { current: 2, max: 7 },
      conditions: ['Prone', 'Poisoned', 'Blinded', 'Deafened'] }),
    g2: E({ id: 'g2', name: 'Goblin', type: 'Monster', hp: { current: 7, max: 7 } }),
    lurker: E({ id: 'lurker', name: 'Lurker', type: 'Monster' }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tMate: { id: 'tMate', entityId: 'mate', mapId: 'm', x: ft(5), y: 0 },
    tA: { id: 'tA', entityId: 'g1', mapId: 'm', x: ft(10), y: 0 },
    tB: { id: 'tB', entityId: 'g2', mapId: 'm', x: ft(20), y: 0 },
    tHid: { id: 'tHid', entityId: 'lurker', mapId: 'm', x: ft(30), y: 0, visible: false },
  },
  claims: { p1: { pc: 'pc', familiars: ['fam'], controlledPcs: [] },
    p2: { pc: 'mate', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {},
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'g1' }], turn: 0, round: 1 },
  ...over,
});
const owned = new Set(['pc', 'fam']);
const party = (s = world()) => partyRosterModel(s, { peerId: 'p1', viewerId: 'pc' });
const foes = (s = world(), o = {}) => foeRosterModel(s,
  { viewerId: 'pc', actorId: 'pc', ownedIds: owned, ...o });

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
  return { tree, text: () => textOf(tree),
    find: (p) => tree.root.findAll(p, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    // v20.2: a RegExp is accepted too - a name that now carries a reason is no
    // longer a fixed string, and exact-match-only pushed the test back towards
    // asserting the tooltip instead
    byLabel: (s) => tree.root.findAll((n) => {
      const label = n.props?.['aria-label'];
      return typeof s === 'string' ? label === s
        : (typeof label === 'string' && s.test(label));
    }, { deep: true })[0],
    options: () => tree.root.findAll(n => n.props?.role === 'option', { deep: true }),
    done: () => tree.unmount() };
}

// ============================================================================
describe('P16: the party is a real listbox', () => {
  const panel = (over = {}) => mount('PlayerPartyPanel', { state: world(), peerId: 'p1',
    viewerId: 'pc', onSelectActor: () => {}, onFocusToken: () => {},
    onOpenSummary: () => {}, onOpenSheet: () => {}, onPlace: () => {}, ...over });

  test('it has a listbox role and a name', () => {
    const m = panel();
    const box = m.find(n => n.props?.role === 'listbox')[0];
    assert.ok(box, 'the panel is still a pile of clickable divs');
    assert.ok(box.props['aria-label']);
    m.done();
  });
  test('each member is an option with a spoken name', () => {
    const m = panel();
    const opts = m.options();
    assert.ok(opts.length >= 2);
    for (const o of opts) assert.ok(o.props['aria-label'], 'an option with no accessible name');
    m.done();
  });
  test('the label says whose it is, and whose turn', () => {
    const m = panel();
    const you = m.options().find(o => /Wren/.test(o.props['aria-label']));
    assert.match(you.props['aria-label'], /yours/);
    assert.match(you.props['aria-label'], /taking its turn/);
    m.done();
  });
  test('exactly one option is tabbable', () => {
    const m = panel();
    assert.equal(m.options().filter(o => o.props.tabIndex === 0).length, 1);
    m.done();
  });
  test('arrow keys move the roving focus', () => {
    const m = panel();
    const box = m.find(n => n.props?.role === 'listbox')[0];
    let prevented = false;
    box.props.onKeyDown({ key: 'ArrowDown', preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true, 'the arrows are not handled');
    m.done();
  });
  test('Home and End are handled too', () => {
    const m = panel();
    const box = m.find(n => n.props?.role === 'listbox')[0];
    for (const key of ['Home', 'End']) {
      let prevented = false;
      box.props.onKeyDown({ key, preventDefault: () => { prevented = true; } });
      assert.equal(prevented, true, `${key} is not handled`);
    }
    m.done();
  });
  test('an unrelated key is left alone', () => {
    const m = panel();
    const box = m.find(n => n.props?.role === 'listbox')[0];
    let prevented = false;
    box.props.onKeyDown({ key: 'a', preventDefault: () => { prevented = true; } });
    assert.equal(prevented, false, 'the listbox swallowed a normal keystroke');
    m.done();
  });
  test('every action is a BUTTON with a label', () => {
    const m = panel();
    for (const b of m.buttons()) {
      const named = b.props['aria-label'] || textOf(b).trim();
      assert.ok(named, 'a control with no accessible name');
    }
    m.done();
  });
});

// ============================================================================
describe('P16: the party card shows its state', () => {
  test('hit points and temporary hit points', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, hp: { current: 20, max: 40, temp: 5 } };
    const m = mount('PlayerPartyPanel', { state: s, peerId: 'p1', viewerId: 'pc',
      onSelectActor: () => {} });
    assert.match(m.text(), /20\s*\/\s*40/);
    assert.match(m.text(), /\+\s*5/);
    m.done();
  });
  test('concentration is named', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, concentratingOn: 'Bless' };
    const m = mount('PlayerPartyPanel', { state: s, peerId: 'p1', viewerId: 'pc',
      onSelectActor: () => {} });
    assert.match(m.text(), /Bless/);
    m.done();
  });
  test('the current turn is marked', () => {
    assert.equal(party()[0].isCurrentTurn || party().some(r => r.isCurrentTurn), true);
  });
  test('an off-map member says so', () => {
    const r = party().find(x => x.entityId === 'fam');
    assert.equal(r.onMap, false);
    assert.equal(r.canPlace, true, 'your own off-map familiar cannot be placed');
  });
  test('and someone else\u2019s off-map character cannot be placed by you', () => {
    const s = world();
    delete s.tokens.tMate;
    assert.equal(party(s).find(x => x.entityId === 'mate').canPlace, false);
  });
  test('a whisper is offered for others, not yourself', () => {
    assert.equal(party().find(x => x.entityId === 'pc').canWhisper, false);
    assert.equal(party().find(x => x.entityId === 'mate').canWhisper, true);
  });
});

// ============================================================================
describe('P16: token scoping and multiple instances', () => {
  test('tokens come from the CURRENT map only', () => {
    const s = world();
    s.tokens.tElsewhere = { id: 'tElsewhere', entityId: 'fam', mapId: 'other', x: 0, y: 0 };
    const r = party(s).find(x => x.entityId === 'fam');
    assert.equal(r.onMap, false, 'a token on another map counted as being here');
    isEmpty(r.tokens);
  });
  test('two instances yield TWO focus controls', () => {
    const s = world();
    s.tokens.tPcB = { id: 'tPcB', entityId: 'pc', mapId: 'm', x: ft(40), y: 0 };
    const r = party(s).find(x => x.entityId === 'pc');
    assert.equal(r.tokens.length, 2);
    const m = mount('PlayerPartyPanel', { state: s, peerId: 'p1', viewerId: 'pc',
      onSelectActor: () => {}, onFocusToken: () => {} });
    assert.ok(m.byLabel('Focus Wren, instance 1'));
    assert.ok(m.byLabel('Focus Wren, instance 2'));
    m.done();
  });
  test('and each focuses its OWN token', () => {
    const s = world();
    s.tokens.tPcB = { id: 'tPcB', entityId: 'pc', mapId: 'm', x: ft(40), y: 0 };
    const picked = [];
    const m = mount('PlayerPartyPanel', { state: s, peerId: 'p1', viewerId: 'pc',
      onSelectActor: () => {}, onFocusToken: (id) => picked.push(id) });
    m.byLabel('Focus Wren, instance 1').props.onClick();
    m.byLabel('Focus Wren, instance 2').props.onClick();
    assert.notEqual(picked[0], picked[1], 'both controls focused the same token');
    m.done();
  });
  test('a creature on another map offers NO focus control', () => {
    const s = world();
    s.tokens.tElsewhere = { id: 'tElsewhere', entityId: 'fam', mapId: 'other', x: 0, y: 0 };
    const m = mount('PlayerPartyPanel', { state: s, peerId: 'p1', viewerId: 'pc',
      onSelectActor: () => {}, onFocusToken: () => {} });
    assert.equal(m.byLabel('Focus Sparrow'), undefined,
      'a control that would focus a token on another map');
    m.done();
  });
  test('`tokensForEntityHere` never crosses maps', () => {
    const s = world();
    s.tokens.tElsewhere = { id: 'tElsewhere', entityId: 'pc', mapId: 'other', x: 0, y: 0 };
    for (const t of tokensForEntityHere(s, 'pc')) assert.equal(t.mapId, 'm');
  });
});

// ============================================================================
describe('P16 + P17: conditions are limited and respect visibility', () => {
  test('at most three are shown, with an overflow count', () => {
    const c = visibleConditionsFor(world(), { viewerId: 'pc', targetId: 'g1' });
    assert.equal(c.shown.length, 3);
    assert.equal(c.overflow, 1, 'four conditions, three shown');
    assert.equal(c.total, 4);
  });
  test('the overflow renders as +N', () => {
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', onSelectToken: () => {} });
    assert.match(m.text(), /\+\s*1/);
    m.done();
  });
  test('a viewer who cannot see conditions is told nothing', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, conditions: ['Blinded'] };
    const c = visibleConditionsFor(s, { viewerId: 'pc', targetId: 'g1' });
    assert.equal(c.hidden, true);
    isEmpty(c.shown, 'a blinded viewer was shown conditions');
  });
  test('and your OWN conditions are always known to you', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, conditions: ['Blinded', 'Prone'] };
    const c = visibleConditionsFor(s, { viewerId: 'pc', targetId: 'pc' });
    assert.equal(c.hidden, false);
    assert.equal(c.total, 2);
  });
  test('a creature with none shows none', () => {
    assert.equal(visibleConditionsFor(world(), { viewerId: 'pc', targetId: 'g2' }).total, 0);
  });
});

// ============================================================================
describe('P17: foes are token instances', () => {
  test('two goblins are TWO rows', () => {
    assert.equal(foes().filter(r => r.baseName === 'Goblin').length, 2);
  });
  test('numbered so they can be told apart', () => {
    const names = foes().filter(r => r.baseName === 'Goblin').map(r => r.name);
    assert.deepEqual(names.slice().sort().join(','), 'Goblin 1,Goblin 2');
  });
  test('a lone creature is NOT numbered', () => {
    const s = world();
    delete s.tokens.tB;
    assert.equal(foes(s).find(r => r.baseName === 'Goblin').name, 'Goblin');
  });
  test('each row carries its own token id', () => {
    const ids = foes().map(r => r.tokenId);
    assert.equal(new Set(ids).size, ids.length, 'two rows share a token id');
  });
  test('the player\u2019s own creatures are not foes', () => {
    isEmpty(foes().filter(r => owned.has(r.entityId)));
  });
  test('nor are other players\u2019 characters', () => {
    isEmpty(foes().filter(r => r.entityId === 'mate'));
  });
});

// ============================================================================
describe('P17: nothing hidden is leaked', () => {
  test('an invisible token is OMITTED, not blanked out', () => {
    const rows = foes();
    isEmpty(rows.filter(r => r.entityId === 'lurker'),
      'a hidden creature was listed, which reveals that it exists');
  });
  test('its position never appears', () => {
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', actorId: 'pc', onSelectToken: () => {} });
    assert.equal(/Lurker/.test(m.text()), false);
    m.done();
  });
  test('health is a BAND, never a number', () => {
    for (const r of foes()) {
      assert.match(r.health, /unhurt|hurt|bloodied|near death|down/);
    }
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', onSelectToken: () => {} });
    assert.equal(/2 *\/ *7/.test(m.text()), false, 'exact hit points were leaked');
    m.done();
  });
  test('a wounded creature reads as more hurt than an unhurt one', () => {
    const rows = foes();
    const hurt = rows.find(r => r.entityId === 'g1');
    const whole = rows.find(r => r.entityId === 'g2');
    assert.notEqual(hurt.health, whole.health);
    assert.equal(whole.health, 'unhurt');
  });
  test('a token on another map is not listed', () => {
    const s = world();
    s.tokens.tFar = { id: 'tFar', entityId: 'g1', mapId: 'other', x: 0, y: 0 };
    assert.equal(foes(s).filter(r => r.entityId === 'g1').length, 1,
      'a creature on another map appeared in the list');
  });
});

// ============================================================================
describe('P17: distance, cover and workflow entry', () => {
  test('distance from the selected actor is reported', () => {
    const g = foes().find(r => r.entityId === 'g1');
    assert.equal(g.distFt, 10);
  });
  test('with no actor, distance is absent rather than wrong', () => {
    assert.equal(foes(world(), { actorId: null })[0].distFt, null);
  });
  test('cover is reported', () => {
    for (const r of foes()) assert.ok(typeof r.cover === 'string');
  });
  test('a targeting workflow turns rows into target controls', () => {
    const ctx = A.makeTargetingContext({ actorId: 'pc', rangeFt: 60, maxTargets: 2 });
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', actorId: 'pc',
      targetingCtx: ctx, onSelectToken: () => {}, onChooseTarget: () => {} });
    assert.ok(m.byLabel('Target Goblin 1'), 'no way to target from the panel');
    m.done();
  });
  test('an illegal target is disabled, with the reason', () => {
    const ctx = A.makeTargetingContext({ actorId: 'pc', rangeFt: 5, maxTargets: 1 });
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', actorId: 'pc',
      targetingCtx: ctx, onSelectToken: () => {}, onChooseTarget: () => {} });
    // v20.2: the accessible NAME carries the refusal now, so the button is no
    // longer called "Target Goblin 2" when it cannot be targeted. Asserting the
    // reason reaches the name is stronger than asserting a tooltip exists.
    const btn = m.byLabel(/Cannot target Goblin 2/);   // 20 ft away, range 5
    assert.equal(btn.props.disabled, true);
    assert.match(String(btn.props['aria-label']), /Cannot target Goblin 2: .+/);
    assert.ok(btn.props.title);
    m.done();
  });
  test('the panel and the map agree, because both use `evaluateTarget`', () => {
    assert.match(SRC, /const verdict = targetingCtx \? evaluateTarget\(state, targetingCtx, r\.tokenId\)/);
  });
  test('with no workflow, Attack and Cast are offered instead', () => {
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', actorId: 'pc',
      onSelectToken: () => {}, onAttack: () => {}, onCastAt: () => {} });
    assert.ok(m.byLabel('Attack Goblin 1'));
    assert.ok(m.byLabel('Cast at Goblin 1'));
    m.done();
  });
  test('attacking reports the creature AND its token', () => {
    const sent = [];
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc', actorId: 'pc',
      onSelectToken: () => {}, onAttack: (e, t) => sent.push([e, t]) });
    m.byLabel('Attack Goblin 1').props.onClick();
    assert.equal(sent[0][0], 'g1');
    assert.ok(sent[0][1], 'no token id, so the map cannot highlight it');
    m.done();
  });
  test('focus and inspect are distinct actions', () => {
    const focused = [], inspected = [];
    const m = mount('PlayerFoesPanel', { state: world(), currentMapId: 'm',
      ownedEntityIds: owned, peerId: 'p1', viewerId: 'pc',
      onSelectToken: (id) => focused.push(id), onInspect: (id) => inspected.push(id) });
    m.byLabel('Focus Goblin 1 on the map').props.onClick();
    assert.equal(focused.length, 1);
    isEmpty(inspected, 'focusing also opened an inspector');
    m.done();
  });
});
