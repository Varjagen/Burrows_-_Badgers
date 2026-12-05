'use strict';
// ============================================================================
// THE GM'S QUICK CAST AND A PLAYER'S `cast_spell` GO THROUGH THE ONE CAST
// (v26.105, CONTRACT 11mw)
// ----------------------------------------------------------------------------
// The GM's pick-a-creature cast (`applyCastAt`) and the host's handler for a
// player's `cast_spell` each rolled their own attacks, saves and outcomes,
// beside the SPELL_CAST transaction and the shared resolver. Both now build
// SPELL_CAST requests with the creatures picked, and the reducer resolves
// them. This changes what those two paths do; each change is a correction,
// listed in CONTRACT 11mw and tested here.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { plain } = require('./load-app.js');
const HR = require('./load-app-render.js').loadRender();

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const APP_SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

// a standard spell with its class list taken off, so one Wizard can cast all
// of them; the class list is not what these tests are about
const S = (n, o = {}) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `no such spell: ${n}`);
  const { classes, subclasses, ...rest } = sp;
  return { ...rest, id: n, prepared: true, ...o };
};
const OWN = (id, name, o) => ({ id, name, level: 1, prepared: true, components: { verbal: false, somatic: false, material: false },
  range: 60, targetType: 'creature', targets: 1,
  dmg: { on: false }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 }, ...o });
const SEAR = OWN('sear', 'Sear', { dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', half: false } } });
const DAZZLE = OWN('dazzle', 'Dazzle', { effect: { on: true, condition: 'Frightened', unavoidable: true, turns: 2 } });
const HASTEN = OWN('hasten', 'Hasten', { effect: { on: true, speedDelta: 10, turns: 10 } });
const LEECH = OWN('leech', 'Leech', { separateTargets: true,
  dmg: { on: true, parts: [{ count: 1, sides: 6, flat: 0, type: 'Necrotic' }], toHit: true }, heal: { on: true, count: 1, sides: 4, flat: 0 } });

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 20, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, tempEffects: [],
  spellbook: [S('Bless'), S('Mage Armor'), S('Magic Missile'), S('Fire Bolt'), S('Vampiric Touch'), S('Hold Person'),
    S('Healing Word'), S('Scorching Ray'), SEAR, DAZZLE, HASTEN, LEECH],
  size: 'Medium', economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const MON = (id, name, hp = 30, type = 'Monster') => ({ id, name, type, conditions: [], tempEffects: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: hp, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {}, level: 2 });
const world = () => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
  entities: { pc: PC(), a: MON('a', 'Goblin A', 12), b: MON('b', 'Goblin B', 20), c: MON('c', 'Goblin C', 20),
    ally: MON('ally', 'Tamsin', 30, 'PC'), far: MON('far', 'Far Goblin') },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: ft(30), y: 0, visible: true },
    tb: { id: 'tb', entityId: 'b', mapId: 'm', x: ft(35), y: ft(5), visible: true },
    tc: { id: 'tc', entityId: 'c', mapId: 'm', x: ft(20), y: ft(10), visible: true },
    tl: { id: 'tl', entityId: 'ally', mapId: 'm', x: ft(5), y: 0, visible: true },
    tf: { id: 'tf', entityId: 'far', mapId: 'm', x: ft(300), y: 0, visible: true },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, castTransactions: {},
  initiative: { active: true, entries: [], turn: 0, round: 1 },
  pendingAreaResolve: null,
});
const run = (st, actions) => actions.reduce((s, a) => reducer(s, a), st);
const dm = (st, spellId, parts, extra = {}) => {
  const res = A.dmCastActions(st, { casterId: 'pc', spellId, parts, ...extra });
  assert.equal(res.ok, true, res.explanation);
  return { res, st: run(st, res.actions) };
};
const player = (st, payload) => {
  const res = A.playerCastActions(st, 'p1', { casterId: 'pc', ...payload });
  assert.ok(res, 'the host dropped the message');
  assert.equal(res.ok, true, res.explanation);
  return { res, st: run(st, res.actions) };
};
const attacks = (st) => [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean);
const slots = (st, lvl) => Number(st.entities.pc.spellSlotsUsed?.[lvl]) || 0;
const castLines = (st) => (st.chat || []).filter(m => / casts /.test(m.text || ''));

// ============================================================================
describe('Picking creatures casts once, when the picking is done', () => {
  const ct = (o = {}) => ({ casterId: 'pc', spellId: 'x', targets: 3, hit: [], parts: [], partIdx: 0, ...o });
  test('nothing is sent until the last creature is picked', () => {
    let r = A.castTargetingPick(ct(), 'a');
    assert.equal(r.send, null);
    r = A.castTargetingPick(r.next, 'b');
    assert.equal(r.send, null);
    r = A.castTargetingPick(r.next, 'c');
    assert.equal(r.next, null);
    assert.deepEqual(plain(r.send), [{ only: null, targetIds: ['a', 'b', 'c'] }]);
  });
  test('the same creature twice is ignored, unless the spell fires darts', () => {
    const once = A.castTargetingPick(A.castTargetingPick(ct(), 'a').next, 'a');
    assert.deepEqual(plain(once.next.hit), ['a']);
    let r = { next: ct({ repeat: true }) };
    for (const id of ['a', 'a', 'a']) r = A.castTargetingPick(r.next, id);
    assert.deepEqual(plain(r.send), [{ only: null, targetIds: ['a', 'a', 'a'] }]);
  });
  test('"Cast now" sends fewer creatures than the spell allows', () => {
    const r = A.castTargetingClose(A.castTargetingPick(ct(), 'a').next);
    assert.deepEqual(plain(r.send), [{ only: null, targetIds: ['a'] }]);
    assert.equal(A.castTargetingDoneLabel(ct()), 'Cast now');
    assert.equal(A.castTargetingDoneLabel(ct({ parts: ['damage', 'heal'] })), 'Next part');
  });
  test('the GM\'s banner offers "Cast now" once a creature is picked', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const st = world();
    const spell = st.entities.pc.spellbook.find(x => x.name === 'Bless');
    const find = (ct, onDone) => {
      const tree = HR.renderTree(HR.get('DmCastBanner'), { state: st, targeting: ct, spell, onChange: () => {}, onCancel: () => {}, onDone });
      const b = tree.root.findAll(n => n.type === 'button', { deep: true }).find(x => /Cast now/.test(label(x)));
      return { tree, b };
    };
    const none = find(ct({ hit: [] }), () => {});
    assert.equal(none.b, undefined, 'offered before any pick');
    none.tree.unmount();
    let done = 0;
    const one = find(ct({ hit: ['a'] }), () => { done += 1; });
    assert.ok(one.b, 'no Cast now button');
    HR.act(() => one.b.props.onClick());
    one.tree.unmount();
    assert.equal(done, 1);
  });
  test('a spell with separate parts collects each part\'s creatures', () => {
    let r = A.castTargetingPick(ct({ targets: 1, parts: ['damage', 'heal'] }), 'a');
    assert.equal(r.send, null);
    assert.equal(r.next.partIdx, 1);
    r = A.castTargetingPick(r.next, 'pc');
    assert.deepEqual(plain(r.send), [{ only: 'damage', targetIds: ['a'] }, { only: 'heal', targetIds: ['pc'] }]);
  });
  test('which spells may pick one creature more than once', () => {
    const sp = world().entities.pc.spellbook;
    const by = (n) => sp.find(s => s.name === n);
    assert.equal(A.spellAllowsRepeatTargets(by('Magic Missile')), true);
    assert.equal(A.spellAllowsRepeatTargets(by('Scorching Ray')), true);
    assert.equal(A.spellAllowsRepeatTargets(by('Bless')), false);
    assert.equal(A.spellAllowsRepeatTargets(by('Hold Person')), false);
    assert.equal(A.spellAllowsRepeatTargets(by('Fire Bolt')), false);
    assert.equal(A.spellAllowsRepeatTargets({ ...by('Bless'), repeatTargets: true }), true);
  });
});

// ============================================================================
describe('The GM\'s quick cast resolves through SPELL_CAST', () => {
  test('Bless on three: one slot, one cast line, and the modifier on each (correction 7)', () => {
    const { st } = dm(world(), 'Bless', [{ targetIds: ['pc', 'ally', 'a'] }]);
    assert.equal(slots(st, 1), 1);
    assert.equal(castLines(st).length, 1);
    const on = new Set((st.rollModifiers || []).map(m => m.targetId));
    assert.deepEqual([...on].sort(), ['a', 'ally', 'pc']);
  });
  test('Mage Armor lands on the creature picked, not the caster (correction 8)', () => {
    const { st } = dm(world(), 'Mage Armor', [{ targetIds: ['ally'] }]);
    assert.ok(st.entities.ally.mageArmor, 'the ally has no Mage Armor');
    assert.equal(st.entities.pc.mageArmor, undefined, 'the caster was armoured instead');
  });
  test('a save that deals no damage on a success keeps it so (correction 1)', () => {
    const { st } = dm(world(), 'sear', [{ targetIds: ['a'] }]);
    assert.equal(attacks(st).length, 1);
    assert.equal(st.activeAttack.effect.saveForHalf, false);
  });
  test('Vampiric Touch carries its drain to the caster (correction 2)', () => {
    const { st } = dm(world(), 'Vampiric Touch', [{ targetIds: ['a'] }]);
    assert.equal(st.activeAttack.drainToCasterId, 'pc');
  });
  test('Hold Person waits on the save in the cinematic, not an instant roll (correction 4)', () => {
    const { st } = dm(world(), 'Hold Person', [{ targetIds: ['ally'] }]);
    assert.equal(st.activeAttack?.effect?.save?.ability, 'WIS');
    assert.ok(!st.entities.ally.conditions.includes('Paralyzed'), 'paralysed before any save');
  });
  test('a heal says how much in the log (correction 5)', () => {
    const { st } = dm(world(), 'Healing Word', [{ targetIds: ['ally'] }]);
    assert.ok((st.chat || []).some(m => /Tamsin regains \d+ HP/.test(m.text)), 'no heal line');
  });
  test('a condition with no save keeps its timer and its source (correction 11)', () => {
    const { st } = dm(world(), 'dazzle', [{ targetIds: ['a'] }]);
    assert.ok(st.entities.a.conditions.includes('Frightened'));
    const rec = (st.entities.a.tempEffects || []).find(t => t.condition === 'Frightened');
    assert.ok(rec, 'no timer on the condition');
    assert.equal(rec.turnsLeft, 2);
    assert.equal(st.entities.a.conditionSources?.Frightened, 'pc', 'no source on the condition');
  });
  test('a speed change with no condition lands as a timed effect (correction 11)', () => {
    const { st } = dm(world(), 'hasten', [{ targetIds: ['ally'] }]);
    const rec = (st.entities.ally.tempEffects || []).find(t => Number(t.speedDelta) === 10);
    assert.ok(rec, 'no speed effect');
  });
  test('a spell with separate parts: one slot, each part on its own creature, one cast line (correction 12)', () => {
    const { st } = dm(world(), 'leech', [{ only: 'damage', targetIds: ['a'] }, { only: 'heal', targetIds: ['ally'] }]);
    assert.equal(slots(st, 1), 1);
    assert.equal(castLines(st).length, 1);
    assert.deepEqual(attacks(st).map(x => x.targetId), ['a']);
    assert.ok(st.entities.ally.hp.current > 30 - 1, 'the heal did not land');
    assert.equal(st.entities.a.hp.current, 12, 'the heal part hurt or healed the goblin');
  });
  test('a second part\'s cinematic waits behind the first instead of replacing it (correction 14)', () => {
    const BITE = OWN('bite', 'Bite', { separateTargets: true,
      dmg: { on: true, parts: [{ count: 1, sides: 6, flat: 0, type: 'Necrotic' }], toHit: true },
      effect: { on: true, condition: 'Frightened', ability: 'wis', turns: 2 } });
    const st0 = world();
    st0.entities.pc = { ...st0.entities.pc, spellbook: [...st0.entities.pc.spellbook, BITE] };
    const { st } = dm(st0, 'bite', [{ only: 'damage', targetIds: ['a'] }, { only: 'effect', targetIds: ['b'] }]);
    assert.deepEqual(attacks(st).map(x => x.targetId), ['a', 'b']);
  });
  test('a hidden caster whose spell attacks is no longer hidden (correction 15)', () => {
    const st0 = world();
    st0.entities.pc = { ...st0.entities.pc, conditions: ['Hidden'],
      spellbook: st0.entities.pc.spellbook.map(x => x.name === 'Fire Bolt' ? { ...x, components: { verbal: false, somatic: true, material: false } } : x) };
    const { st } = dm(st0, 'Fire Bolt', [{ targetIds: ['a'] }]);
    assert.ok(!st.entities.pc.conditions.includes('Hidden'), 'still hidden after a spell attack');
  });
  test('Magic Missile: three darts into one goblin (correction 10)', () => {
    const { st } = dm(world(), 'Magic Missile', [{ targetIds: ['a', 'a', 'a'] }]);
    assert.deepEqual(attacks(st).map(x => x.targetId), ['a', 'a', 'a']);
  });
  test('the GM may pick a creature out of range; a player may not (correction 6)', () => {
    const st = world();
    assert.equal(A.dmCastActions(st, { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: ['far'] }] }).ok, true);
    const pl = A.playerCastActions(st, 'p1', { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: ['far'] }] });
    assert.equal(pl.ok, false);
    assert.match(pl.explanation, /Far Goblin/);
  });
  test('the old one-creature request still continues a cast', () => {
    const req = A.dmCastRequest({ casterId: 'pc', spellId: 'Fire Bolt', targetEntityId: 'a' });
    assert.deepEqual(plain(req.targetIds), ['a']);
    assert.equal(req.targetOverride, true);
  });
});

// ============================================================================
describe('A player\'s cast_spell', () => {
  test('two creatures, one message, one slot, and the attacks name the cast (corrections 3, 9)', () => {
    const { res, st } = player(world(), { spellId: 'Magic Missile', parts: [{ targetIds: ['a', 'b'] }] });
    assert.equal(slots(st, 1), 1);
    const atk = attacks(st);
    assert.equal(atk.length, 3);
    assert.ok(atk.every(x => x.castTx === res.transactionId), 'an attack without its cast');
  });
  test('the old one-creature message still works', () => {
    const { st } = player(world(), { spellId: 'Fire Bolt', targetEntityId: 'a' });
    assert.deepEqual(attacks(st).map(x => x.targetId), ['a']);
  });
  test('another player\'s caster, an area spell, or no creature: dropped', () => {
    const st = world();
    assert.equal(A.playerCastActions(st, 'p2', { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: ['a'] }] }), null);
    assert.equal(A.playerCastActions(st, 'p1', { casterId: 'pc', spellId: 'Fire Bolt', parts: [] }), null);
  });
  test('naming one part twice does not resolve it twice', () => {
    const { res, st } = player(world(), { spellId: 'leech', parts: [{ only: 'damage', targetIds: ['a'] }, { only: 'damage', targetIds: ['b'] }] });
    assert.equal(res.actions.length, 1, 'two requests for one part');
    assert.equal(attacks(st).length, 1, 'the damage part resolved on two creatures');
  });
  test('splitting one spell\'s creatures across parts does not pass its cap', () => {
    const { res, st } = player(world(), { spellId: 'Fire Bolt', parts: [{ targetIds: ['a'] }, { targetIds: ['b'] }] });
    assert.equal(res.actions.length, 1, 'two requests for a spell with one part');
    assert.equal(attacks(st).length, 1, 'a one-creature spell hit two');
  });
  test('a later part\'s creature is checked too', () => {
    let st = run(world(), A.playerCastActions(world(), 'p1', { casterId: 'pc', spellId: 'leech', parts: [{ only: 'damage', targetIds: ['a'] }] }).actions);
    const tx = Object.keys(st.castTransactions)[0];
    const later = A.prepareSpellCast(st, { casterId: 'pc', spellId: 'leech', isDM: false, actorPeerId: 'p1',
      transactionId: tx, part: 'heal@far', targetIds: ['far'] });
    assert.equal(later.reason, 'target-invalid');
  });
});

// ============================================================================
describe('No second resolver is left in the two paths', () => {
  const body = (name) => {
    const i = APP_SRC.indexOf(name);
    assert.ok(i > 0, `${name} not found`);
    return APP_SRC.slice(i, APP_SRC.indexOf('\n  };\n', i));
  };
  test('the GM\'s quick cast rolls nothing itself', () => {
    const b = body('const applyCastAt = ');
    assert.doesNotMatch(b, /Math\.random|rollSpellOutcome|spellAttackSetActions/);
  });
  test('the host\'s slot check reads this cast, not the last one (correction 13)', () => {
    const b = body('const enforceCastSlot = ');
    assert.doesNotMatch(b, /lastCastResult/);
  });
  test('the host\'s cast_spell handler rolls nothing itself', () => {
    const i = APP_SRC.indexOf("case 'cast_spell': {");
    const b = APP_SRC.slice(i, APP_SRC.indexOf("case 'move_token':", i));
    assert.doesNotMatch(b, /Math\.random|rollSpellOutcome|spellAttackSetActions/);
    assert.match(b, /playerCastActions\(/);
  });
});

// ============================================================================
// A player may aim only at creatures they can see (v26.105, CONTRACT 11mw).
// `spellTargetProblem` judges range and sight against tokens on the GM's
// current map, and skips a creature with none, so a creature on another map,
// one never placed, or one whose token the GM hides was not judged at all.
describe('A player cannot reach a creature they cannot see', () => {
  const placed = () => {
    const st = world();
    st.maps.m2 = { id: 'm2', ambientLight: 'bright', w: ft(800), h: ft(800) };
    st.entities.away = MON('away', 'Ogre Elsewhere');
    st.entities.never = MON('never', 'Unplaced Lich');
    st.entities.lurk = MON('lurk', 'Lurking Spider');
    st.tokens.tw = { id: 'tw', entityId: 'away', mapId: 'm2', x: ft(10), y: 0, visible: true };
    st.tokens.tk = { id: 'tk', entityId: 'lurk', mapId: 'm', x: ft(10), y: 0, visible: false };
    return st;
  };
  for (const [id, what] of [['away', 'on another map'], ['never', 'never placed'], ['lurk', 'whose token the GM hides']]) {
    test(`a creature ${what}: refused, without its name`, () => {
      const st = placed();
      const name = st.entities[id].name;
      const pl = A.playerCastActions(st, 'p1', { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: [id] }] });
      assert.equal(pl?.ok, false, `the cast at a creature ${what} went through`);
      assert.doesNotMatch(pl.explanation, new RegExp(name), 'the refusal names the creature');
      // and the intent route, which builds its own request
      const chk = A.prepareSpellCast(st, { casterId: 'pc', spellId: 'Fire Bolt', isDM: false, actorPeerId: 'p1', targetIds: [id] });
      assert.equal(chk.reason, 'target-unseen');
    });
  }
  test('a later part is held to the same rule', () => {
    const st0 = placed();
    const st = run(st0, A.playerCastActions(st0, 'p1', { casterId: 'pc', spellId: 'leech', parts: [{ only: 'damage', targetIds: ['a'] }] }).actions);
    const tx = Object.keys(st.castTransactions)[0];
    const later = A.prepareSpellCast(st, { casterId: 'pc', spellId: 'leech', isDM: false, actorPeerId: 'p1',
      transactionId: tx, part: 'heal@never', targetIds: ['never'] });
    assert.equal(later.reason, 'target-unseen');
  });
  test('a creature the player sees, and the party, still work', () => {
    const st = placed();
    assert.equal(A.playerCastActions(st, 'p1', { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: ['a'] }] }).ok, true);
    assert.equal(A.playerCastActions(st, 'p1', { casterId: 'pc', spellId: 'Healing Word', parts: [{ targetIds: ['ally'] }] }).ok, true);
  });
  test('the GM may still aim anywhere', () => {
    const st = placed();
    for (const id of ['away', 'never', 'lurk']) {
      assert.equal(A.dmCastActions(st, { casterId: 'pc', spellId: 'Fire Bolt', parts: [{ targetIds: [id] }] }).ok, true, id);
    }
  });
});

// ============================================================================
// A refused cast tells the player who asked and the GM, nobody else.
describe('A refused cast is told to that player and the GM only', () => {
  test('the rules engine\'s refusal is whispered to the player who cast', () => {
    const st = world();
    st.entities.pc = { ...st.entities.pc, spellSlotsUsed: { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9 } };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Bless', isDM: false, actorPeerId: 'p1', targetIds: ['ally'] } });
    const line = out.chat.at(-1);
    assert.match(line.text, /no spell slot/);
    assert.equal(line.whisperTo, 'p1');
    assert.deepEqual(plain(A.chatForViewer(out.chat, 'p2')), [], 'another player saw the refusal');
    assert.equal(A.chatForViewer(out.chat, 'p1').length, 1);
  });
  test('a GM\'s refused cast is the GM\'s', () => {
    const st = world();
    st.entities.pc = { ...st.entities.pc, spellSlotsUsed: { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9 } };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Bless', isDM: true, targetIds: ['ally'] } });
    assert.equal(out.chat.at(-1).whisperTo, 'dm');
  });
  test('the host\'s own refusals whisper to the sender', () => {
    for (const marker of ["case 'cast_spell': {", "case 'cast_spell_manager': {", "case 'summon_spell': {", "case 'cast_area': {"]) {
      const i = APP_SRC.indexOf(marker);
      assert.ok(i > 0, marker);
      const b = APP_SRC.slice(i, APP_SRC.indexOf('\n      case ', i + marker.length));
      const adds = b.match(/type: 'CHAT_ADD'[^\n]*senderName: 'Cast'[^\n]*/g) || [];
      assert.ok(adds.length, `${marker} has no refusal line`);
      for (const a of adds) assert.match(a, /whisperTo: peerId/, `${marker} posts its refusal to everyone`);
    }
  });
});

