'use strict';
// ============================================================================
// ELDRITCH BLAST'S BEAMS, AND THE FIRST INVOCATIONS (v26.66)
// ----------------------------------------------------------------------------
// Eldritch Blast scaled like any cantrip: 2d10 on ONE attack roll at 5th
// level, where the rule is two beams of 1d10, each its own attack. A warlock's
// invocations were chosen and read by nothing, and only the 2nd-level pair
// could be chosen at all. Agonizing Blast adds the Charisma modifier to each
// beam; Repelling Blast pushes a creature a beam hits 10 ft. (CONTRACT 11li)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const EB = () => ({ ...A.STANDARD_SPELLS.find(s => s.name === 'Eldritch Blast'), id: 'eb', prepared: true });
const lock = (level = 5, inv = ['Agonizing Blast', 'Repelling Blast'], o = {}) => A.applyLevelUp({ id: 'w', name: 'Vex', type: 'PC', class: 'Warlock', level: level - 1,
  conditions: [], hp: { current: 30, max: 30 }, stats: { cha: 16, dex: 12 }, economy: A.baseEconomy(), items: [], spellbook: [EB()],
  spellSlotsUsed: {}, faction: 'party', featureChoices: { invocations: inv }, ...o }, { level });
const M = (id, x) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 60, max: 60 }, ac: 5, stats: {}, economy: A.baseEconomy(), _x: x });
const world = (w = lock(), foes = [M('a', 50), M('b', 100)]) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'w' }, ...foes.map(f => ({ entityId: f.id }))], turn: 0, round: 1 };
  return st;
};
const cast = (st, targetIds) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'eb', isDM: true, targetIds } });
const beams = (st) => [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean);

describe('Eldritch Blast fires beams', () => {
  test('one 1d10 beam per tier: 1, 2, 3, 4 at levels 1, 5, 11, 17', () => {
    for (const [lvl, n] of [[1, 1], [5, 2], [11, 3], [17, 4]]) {
      const sc = A.scaleSpell(EB(), { casterLevel: lvl, slotLevel: 0 });
      assert.equal(sc.targets, n, `level ${lvl}`);
      assert.deepEqual(plain(sc.dmg.parts.map(p => [p.count, p.sides])), [[1, 10]], `level ${lvl}`);
    }
  });
  test('both beams at one creature: two attacks, each rolled', () => {
    const st = cast(world(lock(5, [])), ['a']);
    const b = beams(st);
    assert.equal(b.length, 2);
    assert.deepEqual(b.map(x => x.targetId), ['a', 'a']);
    // a natural 20 doubles a beam's die, so count the dice before any crit
    assert.ok(b.every(x => x.components[0].dice.filter(d => !d.crit).length === 1), 'a beam rolled more than one d10');
  });
  test('or one beam each at two', () => {
    const b = beams(cast(world(lock(5, [])), ['a', 'b']));
    assert.deepEqual(b.map(x => x.targetId).sort(), ['a', 'b']);
  });
});

describe('Invocations', () => {
  test('a warlock learns them at 2, 5, 7, 9, 12, 15 and 18: eight by 18th', () => {
    const ids = (lvl) => A.resolveProgression(lock(lvl, [])).choices.filter(c => c.kind === 'invocation').reduce((n, c) => n + c.pick, 0);
    assert.deepEqual([2, 4, 5, 7, 9, 12, 15, 18, 20].map(ids), [2, 2, 3, 4, 5, 6, 7, 8, 8]);
  });
  test('known only through the levels that grant them', () => {
    const w = lock(5, ['Agonizing Blast'], { featureChoices: { invocations: ['Agonizing Blast'], invocations5: ['Repelling Blast'], invocations7: ['Thirsting Blade'] } });
    assert.deepEqual([...A.invocationsKnownBy(w)].sort(), ['Agonizing Blast', 'Repelling Blast']);
  });
  test('Agonizing Blast: + Charisma modifier on each beam', () => {
    const b = beams(cast(world(), ['a']));
    assert.deepEqual(b.map(x => x.components[0].flat), [3, 3]);
    const plainBeams = beams(cast(world(lock(5, ['Repelling Blast'])), ['a']));
    assert.deepEqual(plainBeams.map(x => x.components[0].flat), [0, 0]);
  });
  test('Agonizing Blast touches only Eldritch Blast', () => {
    const fire = { ...EB(), customResolution: null, name: 'Fire Bolt' };
    assert.equal(A.applyCasterSpellFeatures(fire, lock()).dmg.parts[0].flat, 0);
  });
});

describe('Repelling Blast', () => {
  const hitBeam = (w = lock()) => {
    const st = cast(world(w), ['a']);
    return { ...st, activeAttack: { ...st.activeAttack, hit: true, crit: false, d20a: 15, d20b: 15, toHitRoll: 15 } };
  };
  const offered = (st) => plain(get('attackFeatureOptions')(st, st.activeAttack, 'attacker')).map(o => o.key);
  const use = (st) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'repellingBlast', rng: () => 0.5 });
  test('a beam that hits pushes the target 10 ft straight away', () => {
    const st = hitBeam();
    assert.ok(offered(st).includes('repellingBlast'));
    const out = use(st);
    assert.equal(out.tokens.ta.x, 150);
    assert.match(out.chat.at(-1).text, /Vex's Repelling Blast pushes a 10 ft away/);
    assert.equal(offered(out).includes('repellingBlast'), false, 'pushed twice by one beam');
  });
  test('not on a miss, not without the invocation, not on another spell', () => {
    const miss = cast(world(), ['a']);
    assert.equal(offered({ ...miss, activeAttack: { ...miss.activeAttack, hit: false } }).includes('repellingBlast'), false);
    assert.equal(offered(hitBeam(lock(5, ['Agonizing Blast']))).includes('repellingBlast'), false);
    const st = hitBeam();
    assert.equal(offered({ ...st, activeAttack: { ...st.activeAttack, eldritchBlast: false } }).includes('repellingBlast'), false);
  });
  test('an occupied square stops it', () => {
    const st = cast(world(lock(), [M('a', 50), M('b', 150)]), ['a']);
    const out = use({ ...st, activeAttack: { ...st.activeAttack, hit: true } });
    assert.notEqual(out.tokens.ta.x, 150, 'pushed into another creature');
  });
  test('on the attack screen, labelled', () => {
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    const st = hitBeam();
    let seen = false;
    const Host = () => {
      const [s, d] = H.React.useReducer(A.reducer, st);
      return H.React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 14 && !seen; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        if (b.some(x => /Repelling Blast \(push 10 ft\)/.test(textOf(x)))) { seen = true; break; }
        const r = b.find(x => /Roll to hit|Roll damage/.test(textOf(x)));
        if (r) H.act(() => r.props.onClick());
      }
      tree.unmount();
    });
    assert.ok(seen, 'no Repelling Blast button');
  });
});

// ============================================================================
// v26.67: Armor of Shadows, Devil's Sight, Thirsting Blade; and a ritual cast
// from the cast flow. (CONTRACT 11lj)
// ============================================================================
describe('Armor of Shadows (v26.67)', () => {
  const act = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'w', actionId: 'armorOfShadows', isDM: true, details: {} });
  const opts = (st) => A.selectActionDrawer(st, { entityId: 'w' }).sections.flatMap(s => s.options).map(o => o.id);
  test('in the drawer, opening its own form', () => {
    assert.ok(opts(world(lock(5, ['Armor of Shadows']))).includes('invocation:armorOfShadows'));
    assert.equal(opts(world(lock(5, ['Agonizing Blast']))).includes('invocation:armorOfShadows'), false);
    assert.deepEqual(plain(get('workflowForOption')(world(lock(5, ['Armor of Shadows'])), { id: 'invocation:armorOfShadows' }, { entityId: 'w' })),
      { flow: 'standard', props: { actionId: 'armorOfShadows' } });
  });
  test('Mage Armor on yourself, for an action, with no slot', () => {
    const before = world(lock(5, ['Armor of Shadows']));
    const st = act(before);
    assert.ok(st.entities.w.mageArmor, 'no Mage Armor');
    assert.equal(A.resolveArmorClass(st.entities.w).ac, 13 + 1);
    assert.equal(st.entities.w.economy.action, true);
    assert.deepEqual(plain(st.entities.w.pactSlots || {}), plain(before.entities.w.pactSlots || {}));
    assert.match(st.chat.map(m => m.text).join('\n'), /protected by Mage Armor/);
  });
  test('again and again: at will', () => {
    let st = act(world(lock(5, ['Armor of Shadows'])));
    st = { ...st, entities: { ...st.entities, w: { ...st.entities.w, mageArmor: null, economy: A.baseEconomy() } } };
    assert.ok(act(st).entities.w.mageArmor);
  });
  test('refused: without the invocation, or in armour', () => {
    const no = (w) => A.validateStandardAction(world(w), { entityId: 'w', actionId: 'armorOfShadows', isDM: true, details: {} });
    assert.equal(no(lock(5, ['Agonizing Blast'])).ok, false);
    const armoured = no(lock(5, ['Armor of Shadows'], { armor: { name: 'Leather', base: 11, type: 'light' } }));
    assert.equal(armoured.ok, false);
    assert.match(armoured.reason, /wearing armour/);
  });
});

describe('Devil\'s Sight (v26.67)', () => {
  const dark = (w, x) => { const st = world(w, [M('a', x)]); st.maps.m.ambientLight = 'darkness'; return st; };
  test('sees a creature in darkness within 120 ft, not beyond', () => {
    const near = A.canSeeCreature(dark(lock(5, ['Devil’s Sight']), 1000), 'w', 'a');
    assert.equal(near.canSee, true);
    assert.equal(near.reason, 'Devil’s Sight');
    assert.equal(A.canSeeCreature(dark(lock(5, ['Devil’s Sight']), 1300), 'w', 'a').canSee, false);
    assert.equal(A.canSeeCreature(dark(lock(5, ['Agonizing Blast']), 1000), 'w', 'a').canSee, false);
  });
  test('darkness becomes clear, in colour; dim light stays dim', () => {
    const w = lock(5, ['Devil’s Sight']);
    assert.deepEqual(plain(A.perceivedLight(w, 'darkness', 60)), { level: 'bright', colorless: false, via: 'devilsSight' });
    assert.equal(A.perceivedLight(w, 'dim', 60).level, 'dim');
  });
  test('the fog of war shows it', () => {
    const st = dark(lock(5, ['Devil’s Sight']), 1000);
    st.claims = { pp: { pc: 'w', familiars: [] } };
    const srcs = plain(get('computePlayerVisionSources')(st, 'm', new Set(['w']), 1.0, true) || []);
    assert.ok(srcs.some(x => x.entityId === 'w' && x.quality === 'bright' && x.radius === 120 * A.PX_PER_FOOT), 'no 120 ft clear vision');
    const plainLock = dark(lock(5, ['Agonizing Blast']), 1000);
    const none = plain(get('computePlayerVisionSources')(plainLock, 'm', new Set(['w']), 1.0, true) || []);
    assert.equal(none.some(x => x.entityId === 'w' && x.radius === 120 * A.PX_PER_FOOT), false);
  });
});

describe('Thirsting Blade (v26.67)', () => {
  const blade = (lvl, inv, boon = 'Pact of the Blade') => lock(lvl, inv, { featureChoices: { invocations: inv, pactBoon: [boon] } });
  test('a 5th-level Pact of the Blade warlock attacks twice', () => {
    assert.equal(A.attacksPerAction(blade(5, ['Thirsting Blade', 'Agonizing Blast'])), 2);
  });
  test('not without the pact, the level, or the invocation', () => {
    assert.equal(A.attacksPerAction(blade(5, ['Thirsting Blade', 'Agonizing Blast'], 'Pact of the Tome')), 1);
    assert.equal(A.attacksPerAction(blade(4, ['Thirsting Blade', 'Agonizing Blast'])), 1);
    assert.equal(A.attacksPerAction(blade(5, ['Agonizing Blast', 'Repelling Blast'])), 1);
  });
});

describe('A ritual from the cast flow spends no slot (v26.67)', () => {
  test('mode "ritual" is a ritual', () => {
    const RIT = { id: 'rit', name: 'Rite', level: 1, ritual: true, prepared: true, targetType: 'self', range: 0, castingTime: { type: 'action', amount: 1, unit: 'action' },
      components: { verbal: true, somatic: false, material: false }, dmg: { on: false, parts: [] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
    const wiz = A.applyLevelUp({ id: 'w', name: 'Ilse', type: 'PC', class: 'Wizard', level: 2, conditions: [], hp: { current: 10, max: 10 },
      stats: { int: 16 }, economy: A.baseEconomy(), items: [], spellbook: [RIT], spellSlotsUsed: {} }, { level: 3 });
    const st = world(wiz, []);
    const r = A.prepareSpellCast(st, { casterId: 'w', spellId: 'rit', isDM: true, mode: 'ritual' });
    assert.equal(r.ok, true, r.explanation);
    assert.equal(r.plan.slotSource, 'ritual');
    const after = A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'rit', isDM: true, mode: 'ritual' } });
    assert.deepEqual(plain(after.entities.w.spellSlotsUsed || {}), {});
  });
});
