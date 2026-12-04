'use strict';
// ============================================================================
// ONE-CLICK PLAYER ROLLS (v9.76)
// ----------------------------------------------------------------------------
// Every modifier a player needs was already computed - `skillCheckMod`,
// `savingThrowMod`, `abilityCheckMod` - and displayed as a number you could not
// click. The only routine route was "Request Check", which asks the GM to roll
// on the player's behalf, so a player could not make their own Perception check
// without interrupting someone.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const { rollOptionsFor, performRoll, manualAdvAllowed, ROLL_KINDS } = A;

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Rogue', classes: [{ class: 'Rogue', level: 5 }],
  stats: { str: 10, dex: 18, con: 14, int: 12, wis: 13, cha: 8 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 },
  skillProfs: { Stealth: 'expertise', Perception: 'proficient' },
  saveProfs: { dex: true }, items: [], weapons: [], spellbook: [], economy: {},
  ...o,
});
const world = (ent = E(), table = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, entities: { pc: ent },
  tokens: {}, claims: {}, chat: [], blockZones: {}, table,
});
const opt = (s, id) => {
  const o = rollOptionsFor(s, 'pc').find(x => x.id === id);
  assert.ok(o, `no roll option ${id}`);
  return o;
};
// a die pinned to a value, so a test asserts a number rather than a range
const pinned = (n) => () => (n - 1) / 20 + 0.001;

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
function surface(over = {}) {
  const rolled = [];
  const tree = H.renderTree(get('PlayerRollSurface'), {
    state: world(), entityId: 'pc', onRoll: (o, opts) => rolled.push({ o, opts }), ...over });
  const all = (p) => tree.root.findAll(p, { deep: true });
  return { tree, rolled, all,
    rows: () => all(n => String(n.props?.className || '').includes('roll-row')
      && n.type === 'button'),
    byLabel: (s) => all(n => String(n.props?.['aria-label'] || '').includes(s))[0],
    text: () => textOf(tree), done: () => tree.unmount() };
}

// ============================================================================
describe('The surface offers every roll kind', () => {
  test('checks, saves, skills and initiative', () => {
    assert.deepEqual([...ROLL_KINDS].sort().join(','), 'check,initiative,save,skill');
  });
  test('six ability checks', () => {
    assert.equal(rollOptionsFor(world(), 'pc').filter(o => o.kind === 'check').length, 6);
  });
  test('six saving throws', () => {
    assert.equal(rollOptionsFor(world(), 'pc').filter(o => o.kind === 'save').length, 6);
  });
  test('every skill', () => {
    const skills = rollOptionsFor(world(), 'pc').filter(o => o.kind === 'skill');
    assert.equal(skills.length, A.SKILL_NAMES.length);
  });
  test('and initiative', () => {
    assert.ok(rollOptionsFor(world(), 'pc').some(o => o.kind === 'initiative'));
  });
  test('an unknown creature yields nothing rather than throwing', () => {
    isEmpty(rollOptionsFor(world(), 'nobody'));
  });
});

// ============================================================================
describe('The final modifier is shown BEFORE the roll', () => {
  test('every option carries its modifier', () => {
    for (const o of rollOptionsFor(world(), 'pc')) {
      assert.equal(typeof o.modifier, 'number', `${o.id} has no modifier`);
      assert.ok(Number.isFinite(o.modifier));
    }
  });
  test('and it matches the app\u2019s own calculator', () => {
    const e = E();
    assert.equal(opt(world(), 'skill:Stealth').modifier, A.skillCheckMod(e, 'Stealth'));
    assert.equal(opt(world(), 'save:dex').modifier, A.savingThrowMod(e, 'dex'));
    assert.equal(opt(world(), 'check:int').modifier, A.abilityCheckMod(e, 'int'));
  });
  test('the button displays it', () => {
    const s = surface();
    const row = s.byLabel('Roll Stealth');
    assert.match(textOf(row), /\+\s*10/, 'the Stealth modifier is not shown on its button');
    s.done();
  });
  test('a PASSIVE score is offered alongside', () => {
    const o = opt(world(), 'skill:Perception');
    assert.equal(o.passive, 10 + o.modifier);
  });
  test('the passive is rendered for skills', () => {
    const s = surface();
    assert.ok(s.all(n => String(n.props?.className || '').includes('roll-row-passive')).length > 0,
      'no passive score is shown');
    s.done();
  });
});

// ============================================================================
describe('The breakdown attributes every source', () => {
  test('expertise is named, and doubles proficiency', () => {
    const o = opt(world(), 'skill:Stealth');
    const ex = o.breakdown.find(p => p.source === 'expertise');
    assert.ok(ex, 'expertise is not attributed');
    assert.equal(ex.value, A.proficiencyBonusOf(E()) * 2);
  });
  test('plain proficiency is named', () => {
    const p = opt(world(), 'skill:Perception').breakdown.find(x => x.source === 'proficiency');
    assert.ok(p);
    assert.equal(p.value, A.proficiencyBonusOf(E()));
  });
  test('half proficiency is named where it applies', () => {
    const bard = E({ class: 'Bard', classes: [{ class: 'Bard', level: 5 }],
      skillProfs: { Arcana: 'half' } });
    const o = opt(world(bard), 'skill:Arcana');
    const half = o.breakdown.find(p => p.source === 'half');
    assert.ok(half, 'half proficiency is not attributed');
    assert.equal(half.value, Math.floor(A.proficiencyBonusOf(bard) / 2));
  });
  test('the ability is always the first part', () => {
    for (const o of rollOptionsFor(world(), 'pc')) {
      assert.equal(o.breakdown[0].source, 'ability', `${o.id} does not start from an ability`);
    }
  });
  test('an untrained skill shows the ability alone', () => {
    const o = opt(world(), 'skill:Arcana');
    assert.equal(o.breakdown.length, 1);
    assert.equal(o.modifier, A.abilityCheckMod(E(), 'int'));
  });
  test('the parts sum to the modifier', () => {
    for (const o of rollOptionsFor(world(), 'pc')) {
      const sum = o.breakdown.reduce((a, p) => a + p.value, 0);
      assert.equal(sum, o.modifier, `${o.id}: parts sum to ${sum}, modifier is ${o.modifier}`);
    }
  });
  test('an item bonus is attributed separately', () => {
    const src = SRC.slice(SRC.indexOf('function rollBreakdownFor'), SRC.indexOf('function rollBreakdownFor') + 1600);
    assert.match(src, /source: 'item'/, 'equipment bonuses are folded in silently');
  });
});

// ============================================================================
describe('The universal d20 resolver does the rolling', () => {
  test('`performRoll` calls `resolveD20`, not its own dice', () => {
    const src = SRC.slice(SRC.indexOf('function performRoll'), SRC.indexOf('function performRoll') + 1400);
    assert.match(src, /resolveD20\(e, \{/, 'a second dice implementation');
    assert.equal(/Math\.floor\(Math\.random\(\) \* 20\)/.test(src), false);
  });
  test('a pinned die gives a predictable total', () => {
    const s = world();
    const o = opt(s, 'skill:Stealth');
    const r = performRoll(s, 'pc', o, { rng: pinned(20) });
    assert.equal(r.nat, 20);
    assert.equal(r.total, 20 + o.modifier);
  });
  test('and a 1 is still a 1', () => {
    const s = world();
    const r = performRoll(s, 'pc', opt(s, 'save:dex'), { rng: pinned(1) });
    assert.equal(r.nat, 1);
  });
  test('the result carries its own breakdown', () => {
    const s = world();
    const r = performRoll(s, 'pc', opt(s, 'skill:Stealth'), { rng: pinned(10) });
    assert.ok(r.breakdown.length >= 2, 'the result cannot explain itself');
    assert.equal(r.label, 'Stealth');
  });
  test('rolling an unknown creature returns null rather than throwing', () => {
    assert.equal(performRoll(world(), 'nobody', opt(world(), 'save:dex')), null);
  });
});

// ============================================================================
describe('Public and GM-only rolls', () => {
  test('public is the default', () => {
    const s = world();
    assert.equal(performRoll(s, 'pc', opt(s, 'save:dex'), { rng: pinned(10) }).visibility, 'public');
  });
  test('a GM-only roll is marked', () => {
    const s = world();
    const r = performRoll(s, 'pc', opt(s, 'save:dex'), { rng: pinned(10), visibility: 'dm' });
    assert.equal(r.visibility, 'dm');
  });
  test('the surface offers both', () => {
    const s = surface();
    const radios = s.all(n => n.props?.role === 'radio');
    assert.ok(radios.some(r => /Everyone/.test(textOf(r))));
    assert.ok(radios.some(r => /GM only/.test(textOf(r))));
    s.done();
  });
  test('and a GM-only roll is whispered, not posted', () => {
    const i = SRC.indexOf('const performPlayerRoll = useCallback');
    const block = SRC.slice(i, i + 1200);
    assert.match(block, /whisperToDm: res\.visibility === 'dm'/,
      'a GM-only roll is announced to the whole table');
  });
});

// ============================================================================
describe('Manual advantage obeys table permissions', () => {
  const openTable = () => world(E(), { playerManualAdvantage: true });

  test('it is forbidden by default', () => {
    assert.equal(manualAdvAllowed(world()), false);
  });
  test('and permitted when the table says so', () => {
    assert.equal(manualAdvAllowed(openTable()), true);
  });
  test('the DM may always choose', () => {
    assert.equal(manualAdvAllowed(world(), { isDM: true }), true);
  });
  test('a forbidden request is IGNORED, not honoured', () => {
    const s = world();
    const r = performRoll(s, 'pc', opt(s, 'skill:Stealth'), { rng: pinned(10), advMode: 'advantage' });
    assert.equal(r.advMode, 'normal', 'a player took advantage the table forbids');
    assert.equal(r.manualAdvUsed, false);
  });
  test('a permitted request is honoured', () => {
    const s = openTable();
    const r = performRoll(s, 'pc', opt(s, 'skill:Stealth'), { rng: pinned(10), advMode: 'advantage' });
    assert.equal(r.advMode, 'advantage');
    assert.equal(r.manualAdvUsed, true);
  });
  test('disadvantage may be chosen too', () => {
    const s = openTable();
    const r = performRoll(s, 'pc', opt(s, 'skill:Stealth'), { rng: pinned(10), advMode: 'disadvantage' });
    assert.equal(r.advMode, 'disadvantage');
  });
  test('the control is HIDDEN when the table forbids it', () => {
    const s = surface();
    isEmpty(s.all(n => n.props?.['aria-label'] === 'Advantage'),
      'a control the table forbids is offered anyway');
    assert.match(s.text(), /advantage follows the rules/, 'and nothing explains its absence');
    s.done();
  });
  test('and shown when it is allowed', () => {
    const s = surface({ state: world(E(), { playerManualAdvantage: true }) });
    assert.ok(s.all(n => n.props?.['aria-label'] === 'Advantage').length, 'the control is missing');
    s.done();
  });
});

// ============================================================================
describe('Rules-given advantage is respected', () => {
  // The engine records advantage in `tempEffects` (a Bless, a Bane), NOT on the
  // condition list: `entitySaveAdvMode` reads only `tempEffects`, and
  // `conditionProfile('Restrained').saves.disadvantage` is an empty per-source
  // map rather than a blanket mode. Asserting "Restrained disadvantages a DEX
  // save" would have been testing a rule this engine does not implement here.
  const withEffect = (eff) => world(E({ tempEffects: [eff] }));

  test('an effect granting save advantage is reported BEFORE the roll', () => {
    const s = withEffect({ saveAdv: 'adv' });
    assert.equal(opt(s, 'save:dex').advMode, 'advantage');
  });
  test('and applied when rolling', () => {
    const s = withEffect({ saveAdv: 'adv' });
    assert.equal(performRoll(s, 'pc', opt(s, 'save:dex'), { rng: pinned(10) }).advMode, 'advantage');
  });
  test('an effect granting DISadvantage likewise', () => {
    const s = withEffect({ saveAdv: 'disadv' });
    assert.equal(opt(s, 'save:dex').advMode, 'disadvantage');
  });
  test('a check-advantage effect reaches skills', () => {
    const s = withEffect({ checkAdv: 'adv' });
    assert.equal(opt(s, 'skill:Stealth').advMode, 'advantage');
  });
  test('the row shows it', () => {
    const s = surface({ state: withEffect({ saveAdv: 'disadv' }) });
    assert.ok(s.all(n => String(n.props?.className || '').includes('disadvantage')).length,
      'the player cannot see the rules are against them');
    s.done();
  });
  test('with nothing in play the roll is normal', () => {
    assert.equal(opt(world(), 'save:dex').advMode, 'normal');
  });
  test('a manual advantage does not erase a rules disadvantage', () => {
    // advantage and disadvantage cancel, which is the rule
    const s = world(E({ tempEffects: [{ saveAdv: 'disadv' }] }), { playerManualAdvantage: true });
    const r = performRoll(s, 'pc', opt(s, 'save:dex'), { rng: pinned(10), advMode: 'advantage' });
    assert.equal(r.advMode, 'normal', 'a manual choice overrode the rules');
  });
});

// ============================================================================
describe('The surface renders and reports', () => {
  test('every roll is a labelled button', () => {
    const s = surface();
    const rows = s.rows();
    assert.ok(rows.length > 20, `only ${rows.length} roll buttons`);
    for (const r of rows) assert.ok(r.props['aria-label'], 'a roll button with no name');
    s.done();
  });
  test('the label speaks the modifier', () => {
    const s = surface();
    assert.ok(s.byLabel('Roll Stealth, modifier plus 10'), 'the label does not say the modifier');
    s.done();
  });
  test('clicking reports the option and the choices', () => {
    const s = surface();
    s.byLabel('Roll Stealth').props.onClick();
    assert.equal(s.rolled.length, 1);
    assert.equal(s.rolled[0].o.id, 'skill:Stealth');
    assert.equal(s.rolled[0].opts.visibility, 'public');
    s.done();
  });
  test('the compact panel offers the everyday rolls', () => {
    const s = surface({ compact: true, kinds: ['initiative', 'save', 'skill'] });
    assert.equal(s.rows().some(r => /INT check/.test(textOf(r))), false,
      'the compact surface is not compact');
    assert.ok(s.rows().some(r => /Initiative/.test(textOf(r))));
    s.done();
  });
  test('it is mounted in Abilities and the character panel', () => {
    assert.match(SRC, /<PlayerRollSurface state=\{campaignState/, 'the Abilities tab has no roll surface');
    assert.match(SRC, /<PlayerRollSurface state=\{state\} entityId=\{entityId\} onRoll=\{onRoll\} compact/,
      'the compact panel has no roll surface');
  });
});

// ============================================================================
describe('DM-requested checks still work', () => {
  test('the request route survives', () => {
    assert.match(SRC, /type: 'request_check'/, 'DM-requested checks were removed');
  });
  test('and the host still handles it', () => {
    assert.match(SRC, /case 'request_check'/);
  });
  test('but it is no longer the only routine route', () => {
    // the point of the change: a player can roll without asking
    assert.ok(typeof A.rollOptionsFor === 'function');
    assert.ok(rollOptionsFor(world(), 'pc').length > 20);
  });
});
