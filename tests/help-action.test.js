'use strict';
// ============================================================================
// THE HELP ACTION GIVES ADVANTAGE (v26.9)
// ----------------------------------------------------------------------------
// 2014 Help: the ally "gains advantage on the next ability check it makes to
// perform the task you are helping with", or, if you help it attack a creature
// within 5 feet of you, "the first attack roll is made with advantage" - in
// both cases before the start of your next turn.
//
// `STANDARD_ACTION` spent the helper's action and wrote `helpedBy` on the
// ally. Nothing ever read `helpedBy`, so the ally rolled exactly as before.
// Help is now a roll modifier through the framework Bless uses. A check is
// rolled in the player's browser, which also never told the host what it had
// spent, so Guidance stayed armed after its one check; the player now reports
// it and the host spends it (`ROLL_MODIFIERS_SPEND`). (CONTRACT 11jd)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } }], ...o });

// helper Hal next to the orc (2 ft edge to edge), ally Ana beside it, a goblin
// next to Ana but 11 ft from Hal. `combat` orders Ana, Orc, Hal, Goblin and
// starts on Hal's turn, so the round turns over BETWEEN Hal's help and Ana's
// next chance to use it.
const world = ({ combat = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { h: E('h', { name: 'Hal' }), a: E('a', { name: 'Ana' }),
    orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs', ac: 12 }),
    gob: E('gob', { name: 'Goblin', type: 'Monster', faction: 'orcs', ac: 12 }) };
  st.tokens = { th: { id: 'th', entityId: 'h', mapId: 'm', x: 0, y: 0 }, ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 0, y: 100 },
    to: { id: 'to', entityId: 'orc', mapId: 'm', x: 50, y: 50 }, tg: { id: 'tg', entityId: 'gob', mapId: 'm', x: 0, y: 160 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.claims = { p1: { pc: 'a', familiars: [], playerName: 'Ana' }, p2: { pc: 'h', familiars: [], playerName: 'Hal' } };
  st.initiative = combat
    ? { active: true, entries: [{ entityId: 'a' }, { entityId: 'orc' }, { entityId: 'h' }, { entityId: 'gob' }], turn: 2, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  st.movement = combat ? { entityId: 'h', mode: 'walk', usedFt: 0, dashCount: 0 } : null;
  return st;
};
const help = (st, details) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'h', actionId: 'help', isDM: true,
  details: { targetId: 'a', purpose: 'the fight', ...details } });
const attackAdv = (st, target = 'orc') =>
  get('prepareWeaponAttack')(st, { attackerId: 'a', targetId: target, weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 }).plan.attack.advMode;
const atAttack = (st) => help(st, { mode: 'an attack', foeId: 'orc' });

// --------------------------------------------------------------- attacks ---
describe('Help with an attack', () => {
  test('the ally\'s attack on that enemy has advantage', () => {
    assert.equal(attackAdv(world()), 'normal', 'fixture: there is advantage before Help');
    assert.equal(attackAdv(atAttack(world())), 'advantage', 'Help gave no advantage');
  });
  test('on the FIRST attack only: the roll spends it', () => {
    const st = atAttack(world());
    const out = A.reducer(st, { type: 'WEAPON_ATTACK',
      request: { attackerId: 'a', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 } });
    assert.equal((out.rollModifiers || []).filter(m => m.sourceId === 'help:h').length, 0, 'still armed after the attack');
    assert.equal(attackAdv(out), 'normal');
  });
  test('not against a different enemy', () => {
    assert.equal(attackAdv(atAttack(world()), 'gob'), 'normal');
  });
  test('the enemy must be within 5 ft of the helper', () => {
    const out = help(world(), { mode: 'an attack', foeId: 'gob' });
    assert.match(out.chat.at(-1).text, /not within 5 ft of Hal/);
    assert.equal(out.entities.h.economy.action, false, 'the action was spent on a refused Help');
    assert.equal((out.rollModifiers || []).length, 0);
  });
  test('and must be named', () => {
    assert.match(help(world(), { mode: 'an attack' }).chat.at(-1).text, /choose the enemy/);
  });
});

// ---------------------------------------------------------------- checks ---
describe('Help with an ability check', () => {
  const option = (st, key = 'Athletics') => get('rollOptionsFor')(st, 'a', { kinds: ['skill'] }).find(o => o.key === key);
  test('it is OFFERED on the ally\'s checks, and taking it rolls with advantage', () => {
    const st = help(world(), { mode: 'an ability check' });
    const o = option(st);
    assert.equal(o.offered.length, 1, 'Help was not offered');
    assert.equal(o.offered[0].label, 'Help (Hal)');
    const without = get('performRoll')(st, 'a', o, { rng: () => 0.5 });
    assert.notEqual(without.advMode, 'advantage', 'it applied itself without being taken');
    const taken = get('performRoll')(st, 'a', o, { rng: () => 0.5, accepted: [o.offered[0].id] });
    assert.deepEqual([...taken.usedModifierIds], [o.offered[0].id]);
    assert.equal(taken.advMode, 'advantage', 'taking Help did not give advantage');
  });
  test('not offered on a saving throw', () => {
    const st = help(world(), { mode: 'an ability check' });
    const save = get('rollOptionsFor')(st, 'a', { kinds: ['save'] })[0];
    assert.equal(save.offered.length, 0);
  });
  test('a Help with no mode is a check, as Help always was', () => {
    const st = help(world(), {});
    assert.equal(option(st).offered.length, 1);
  });
});

// ------------------------------------------------------------ spending -----
describe('A player\'s check spends what it used', () => {
  test('ROLL_MODIFIERS_SPEND removes the once-only bonus', () => {
    const st = help(world(), { mode: 'an ability check' });
    const id = st.rollModifiers[0].id;
    const out = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'a', ids: [id] });
    assert.equal(out.rollModifiers.length, 0);
  });
  test('but only a modifier on that creature', () => {
    const st = help(world(), { mode: 'an ability check' });
    const out = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'h', ids: [st.rollModifiers[0].id] });
    assert.equal(out.rollModifiers.length, 1, 'a player spent another creature\'s bonus');
  });
  test('and only a check bonus - an attack bonus is spent by the attack', () => {
    const st = atAttack(world());
    const out = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'a', ids: [st.rollModifiers[0].id] });
    assert.equal(out.rollModifiers.length, 1);
  });
  // `performPlayerRoll` forwards `usedModifierIds` to the host as
  // `roll_modifiers_spent`; it lives inside PlayerInterface and is not driven
  // here. This pins what it forwards.
  test('performRoll reports the once-only bonus it used', () => {
    const st = help(world(), { mode: 'an ability check' });
    const o = get('rollOptionsFor')(st, 'a', { kinds: ['skill'] })[0];
    const res = get('performRoll')(st, 'a', o, { accepted: [st.rollModifiers[0].id] });
    assert.equal(res.usedModifierIds.length, 1);
  });
});

// -------------------------------------------------------------- expiry -----
describe('It lasts until the start of the helper\'s next turn', () => {
  const advance = (st) => A.reducer(st, { type: 'INIT_ADVANCE' });
  test('it survives the round turning over, and ends when Hal\'s turn comes round', () => {
    let st = atAttack(world({ combat: true }));
    st = advance(st);                       // Goblin
    st = advance(st);                       // Ana - round 2
    assert.equal(st.initiative.round, 2, 'fixture: the round did not turn');
    assert.equal(st.rollModifiers.length, 1, 'gone when the round turned, before Ana could use it');
    st = advance(st);                       // Orc
    assert.equal(st.rollModifiers.length, 1);
    st = advance(st);                       // Hal again
    assert.equal(st.initiative.entries[st.initiative.turn].entityId, 'h', 'fixture: not Hal\'s turn');
    assert.equal(st.rollModifiers.length, 0, 'it outlasted the start of Hal\'s next turn');
  });
  test('a second Help from the same helper replaces the first', () => {
    let st = atAttack(world());
    st = { ...st, entities: { ...st.entities, h: { ...st.entities.h, economy: A.baseEconomy() } } };
    st = help(st, { mode: 'an ability check' });
    assert.equal(st.rollModifiers.length, 1);
    assert.equal(st.rollModifiers[0].applies.kind, 'check');
  });
});

// -------------------------------------------------------------- the form ---
describe('The form asks for the enemy only when it matters', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  test('the enemy picker appears for an attack and lists only foes within 5 ft', () => {
    const tree = H.renderTree(get('WorkflowHost'), { state: world(), entityId: 'h', peerId: 'p2',
      active: { flow: 'standard', props: { actionId: 'help' } }, onSubmit: () => {}, onCancel: () => {} });
    const selects = () => tree.root.findAll(n => n.type === 'select', { deep: true });
    assert.equal(selects().some(s => s.props['aria-label'] === 'Which enemy, within 5 ft of you?'), false,
      'the enemy picker shows before the help is for an attack');
    const mode = selects().find(s => s.props['aria-label'] === 'Help with');
    H.act(() => { mode.props.onChange({ target: { value: 'an attack' } }); });
    const foe = selects().find(s => s.props['aria-label'] === 'Which enemy, within 5 ft of you?');
    assert.ok(foe, 'no enemy picker for an attack');
    const names = label(foe);
    assert.match(names, /Orc/);
    assert.doesNotMatch(names, /Goblin/, 'a foe 30 ft away was offered');
    assert.doesNotMatch(names, /Ana/, 'an ally was offered as the enemy');
    tree.unmount();
  });
});
