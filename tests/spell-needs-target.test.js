'use strict';
// ============================================================================
// A SPELL THAT SPENT ITSELF ON NOBODY (v9.93)
// ----------------------------------------------------------------------------
// Reported as "Vicious Mockery never rolls dice or deals damage". It is not
// Vicious Mockery: it is every aimed spell cast from the character sheet's
// Spells tab.
//
// That button builds its request with no `targetIds`, and
// `resolveTargetedSpellCast` returns immediately on an empty list. So the cast
// spent the slot, the action and the materials, logged a cheerful "Cast Vicious
// Mockery", and rolled nothing at anyone. A CANTRIP shows it worst: there is no
// slot to notice missing, so the only evidence is that the target's HP never
// moves - which is exactly how it was described.
//
// The engine underneath was never broken. These tests prove that first, so the
// fix stays where the fault is.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const reducer = get('reducer');
const SPELLS = get('STANDARD_SPELLS');
const fromLib = (n) => {
  const s = SPELLS.find(x => x.name === n);
  assert.ok(s, `${n} is not in the library`);
  return get('spellFromLibrary')(s);
};

const caster = (spell, cls) => ({
  id: 'b', name: 'Lark', type: 'PC', level: 3, class: cls,
  classes: [{ class: cls, level: 3 }], conditions: [], exhaustion: 0,
  hp: { current: 20, max: 20 },
  stats: { str: 8, dex: 14, con: 12, int: 16, wis: 16, cha: 16 },
  speeds: { walk: 30 }, spellbook: [spell], items: [],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false },
});
const foe = { id: 'f', name: 'Rat', type: 'Monster', conditions: [], exhaustion: 0,
  hp: { current: 10, max: 10 }, ac: 12,
  stats: { str: 10, dex: 10, con: 10, int: 5, wis: 10, cha: 6 } };
const world = (spell, cls) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
  entities: { b: caster(spell, cls), f: foe },
  tokens: { t1: { id: 't1', entityId: 'b', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'f', mapId: 'm', x: 100, y: 0 } },
});

// ============================================================================
describe('The engine resolves it correctly WHEN GIVEN A TARGET', () => {
  const castWith = (name, cls, targetIds) => {
    const sp = fromLib(name);
    return reducer(world(sp, cls), { type: 'SPELL_CAST', request: {
      casterId: 'b', spellId: sp.id, slotLevel: sp.level, mode: 'normal',
      isDM: true, targetIds } });
  };

  test('Vicious Mockery builds a cinematic with rolled dice', () => {
    const out = castWith('Vicious Mockery', 'Bard', ['f']);
    const atk = out.activeAttack;
    assert.ok(atk, 'no cinematic at all');
    const dice = (atk.components || []).flatMap(c => c.dice || []);
    assert.equal(dice.length, 1, 'the 1d4 was never rolled');
    assert.equal(dice[0].sides, 4);
    assert.ok(dice[0].result >= 1 && dice[0].result <= 4, 'the die has no face');
  });

  test('and it is a SAVE spell, so no attack roll is demanded', () => {
    const atk = castWith('Vicious Mockery', 'Bard', ['f']).activeAttack;
    assert.equal(atk.toHitRoll, null, 'a save spell asked for a to-hit roll');
    assert.equal(atk.effect.save.ability, 'WIS');
    assert.ok(atk.effect.save.dc > 0, 'the DC never resolved to the caster\'s');
  });

  test('a save spell still counts as connecting - it is the save that decides', () => {
    assert.equal(castWith('Vicious Mockery', 'Bard', ['f']).activeAttack.hit, true,
      'no to-hit roll was read as a miss');
  });

  // ==========================================================================
  test('WITH NO TARGET, nothing happens at all - the reported bug', () => {
    const out = castWith('Vicious Mockery', 'Bard', []);
    assert.equal(out.activeAttack, undefined, 'this test no longer reproduces the fault');
    assert.equal(out.entities.f.hp.current, 10);
  });

  test('and the cast still reports SUCCESS, which is what hid it', () => {
    const out = castWith('Vicious Mockery', 'Bard', []);
    assert.equal(out.lastCastResult.ok, true,
      'the silent no-op was at least reported as a failure');
  });
});

// ============================================================================
describe('Which spells cannot resolve without a target', () => {
  const needs = get('spellNeedsTargetToResolve');

  for (const [name, cls] of [['Vicious Mockery', 'Bard'], ['Sacred Flame', 'Cleric'],
    ['Fire Bolt', 'Wizard'], ['Cure Wounds', 'Cleric']]) {
    test(`${name} needs one`, () => assert.equal(needs(fromLib(name)), true));
  }

  test('a SELF spell does not - it has nothing to aim at', () => {
    assert.equal(needs(fromLib('Shield')), false);
  });

  // v9.94: this test used to assert Mage Armor was a self spell. It is not - // `targetType: 'creature'`, castable on an ally (§ 11cb) - and asserting it
  // was baked the v9.93 gap into the suite as if it were intended.
  test('a spell that buffs SOMEBODY ELSE needs a target, however it is modelled', () => {
    for (const name of ['Mage Armor', 'Bless', 'Bane', 'Aid', 'Haste', 'Guidance']) {
      assert.equal(needs(fromLib(name)), true,
        `${name} would resolve against nobody and spend the slot anyway`);
    }
  });

  test('and so does a spell that targets an enemy without damaging it', () => {
    for (const name of ['Counterspell', 'Dispel Magic']) {
      assert.equal(needs(fromLib(name)), true);
    }
  });

  test('EVERY creature-targeted spell in the library needs a target', () => {
    // the v9.93 predicate enumerated effect shapes - damage, healing, a
    // condition, a speed change, advantage - and a list of the ways a spell can
    // matter will always be one entry short. `targetType` already answers it.
    const missed = [...SPELLS]
      .filter(s => s.targetType === 'creature')
      .filter(s => !needs(get('spellFromLibrary')(s)))   // v26.154: the record itself; a name has a record per edition (11ot)
      .map(s => s.name);
    assert.equal(missed.length, 0, `these still cast into the void: ${missed.join(', ')}`);
  });

  test('and nothing that self-resolves was swept up with them', () => {
    const wrong = [...SPELLS]
      .filter(s => s.targetType === 'self' || s.targetType === 'area')
      .filter(s => needs(get('spellFromLibrary')(s)))   // v26.154 (11ot)
      .map(s => s.name);
    assert.equal(wrong.length, 0, `${wrong.join(', ')} would be sent to target picking`);
  });

  test('an AREA spell does not - placement is its own flow', () => {
    assert.equal(needs(fromLib('Fireball')), false,
      'routing an area spell to single-target picking would break placement');
  });

  test('a teleport DOES - it needs a destination on the map', () => {
    // v25.6: this asserted `false`, and that was correct while nothing could
    // teleport: the spell routed to the area flow, resolved an area of null
    // shape and size 0 that caught nobody, and the sheet was free to cast it
    // because casting it did nothing either way. Now that a teleport actually
    // moves a creature, `prepareSpellCast` refuses one with no destination -
    // so returning false here would send the player to the sheet's cast
    // button and straight into that refusal, with no way to pick a square.
    // (CONTRACT 11iq)
    assert.equal(needs(fromLib('Misty Step')), true);
  });

  test('nothing throws on a junk spell', () => {
    assert.equal(needs(null), false);
    assert.equal(needs({}), false);
  });
});

// ============================================================================
describe('The sheet hands off instead of casting into the void', () => {
  test('the cast button checks first', () => {
    assert.match(SRC, /if \(spellNeedsTargetToResolve\(s\)\) \{/,
      'the sheet still casts aimed spells with no target');
  });

  test('it hands off to the targeting workflow when one is available', () => {
    assert.match(SRC, /if \(onNeedsTarget\) \{ onNeedsTarget\(s\); return; \}/);
  });

  test('and NOTHING is spent on that path - the workflow spends it', () => {
    // the handoff must return before prepareSpellCast / onCommitCast
    const fn = SRC.slice(SRC.indexOf('  const cast = (s) => {'));
    const body = fn.slice(0, fn.indexOf('\n  };'));
    const handoff = body.indexOf('onNeedsTarget(s); return;');
    const commit = body.indexOf('onCommitCast?.(');
    assert.ok(handoff > 0 && commit > handoff,
      'the cast is committed before the handoff, so the slot is spent twice');
  });

  test('with no workflow to hand to, it explains rather than burning the cast', () => {
    assert.match(SRC, /needs a target - cast it from the map/);
  });

  test('both sheet modals are given a handler', () => {
    const uses = (SRC.match(/onNeedsTarget=\{/g) || []).length;
    assert.ok(uses >= 4, `only ${uses} wiring points; a sheet without one falls back to the toast`);
  });

  test('the player sheet opens the same cast workflow the map uses', () => {
    assert.match(SRC, /onNeedsTarget=\{\(sp\) => \{\s*setShowSheet\(false\);\s*openSpellWorkflow\(/);
  });
});

// ============================================================================
describe('The workflow path - the one that always worked - still does', () => {
  test('an intent carrying a target resolves to a cinematic', () => {
    const sp = fromLib('Vicious Mockery');
    const st = world(sp, 'Bard');
    const intent = get('makePlayerIntent')({ actorId: 'b', userId: 'p1', action: 'spell',
      targets: ['t2'], options: { spellId: sp.id, castLevel: sp.level, mode: 'normal', targets: ['t2'] } });
    const r = get('adjudicateIntent')(st, intent, { isDM: true });
    assert.equal(r.result.status, 'accepted', r.result.explanation || r.result.reason);
    let out = st;
    for (const a of r.apply) out = reducer(out, a);
    assert.ok(out.activeAttack, 'the flow stopped resolving targets');
    assert.equal(out.activeAttack.attackName, 'Vicious Mockery');
  });

  test('the cast flow submits the targets the UI showed', () => {
    assert.match(SRC, /targets: \[\.\.\.\(activeCtx\?\.selected \|\| \[\]\)\]/);
  });
});
