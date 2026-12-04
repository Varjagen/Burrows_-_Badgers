'use strict';
// ============================================================================
// LEGENDARY RESISTANCE, SPENT WHERE THE SAVE IS (v26.0)
// ----------------------------------------------------------------------------
// "If the dragon fails a saving throw, it can choose to succeed instead."
//
// Before this version the rule existed in three disconnected pieces:
//
//   useLegendaryResistance   correct: spends a use, returns a successful result
//   MONSTER_ABILITY mode     spent the use and logged "succeeds on the save" -
//                            and left the save record a failure, so the
//                            creature paid and took the full effect anyway
//   the interface            offered legendary actions, recharge abilities and
//                            innate spells, and not this. Only a test reached it.
//
// And nothing ever gave the use back: `legendaryResistances.used` had no reset,
// and `resetInnateSpells` had no caller - so once v24.9 gave innate spells a
// door, a 1/day spell was 1 per campaign.
//
// Now the cinematic offers it on a failed save, the action converts the save
// the cinematic reads in the same transition that spends the use, and dawn and
// a long rest give the uses back. (CONTRACT 11iu)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const React = H.React;

const fireball = () => ({ ...A.STANDARD_SPELLS.find(s => s.name === 'Fireball'), id: 'fb', prepared: true });
const dragon = (over = {}) => ({ id: 'd', name: 'Dragon', type: 'Monster', conditions: [],
  hp: { current: 300, max: 300 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 20, dex: 10, con: 20 }, economy: A.baseEconomy(), sizeCategory: 'Huge', ac: 18,
  legendaryResistances: { max: 3, used: 0 }, ...over });
// `dc: 40` so the save cannot pass by the dice; the only way to succeed is the
// resistance
const world = ({ target = dragon(), dc = 40 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = {
    w: { id: 'w', name: 'Wiz', type: 'PC', class: 'Wizard', level: 9, conditions: [],
      hp: { current: 30, max: 30 }, stats: { int: 18, dex: 12, con: 12 },
      economy: A.baseEconomy(), sizeCategory: 'Medium', spellSlotsUsed: {}, spellbook: [fireball()],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] },
    [target.id]: target,
  };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0, scale: 1 },
    td: { id: 'td', entityId: target.id, mapId: 'm', x: 100, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false };
  const atk = get('buildSpellTargetAttack')(fireball(), st.entities.w, target, dc).attack;
  return { ...st, activeAttack: { ...atk, id: 'a1' } };
};
const failed = (st) => A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
  ability: 'DEX', dc: 40, roll: 12, mod: 0, total: 12, advMode: 'normal', success: false } } });
const resist = (st, over = {}) => A.reducer(st, { type: 'MONSTER_ABILITY', id: 'd',
  mode: 'legendaryResistance', attackId: 'a1', ...over });
const used = (st, id = 'd') => st.entities[id].legendaryResistances?.used;
const texts = (st) => (st.chat || []).map(m => m.text || '').join('\n');

// ------------------------------------------------------------- the action ---
describe('Spending it turns THE save on screen into a success', () => {
  test('one use spent, and the record the cinematic reads now succeeds', () => {
    const out = resist(failed(world()));
    assert.equal(used(out), 1);
    const sr = out.activeAttack.saveResult;
    assert.equal(sr.success, true, 'the use was spent and the save is still a failure');
    assert.equal(sr.legendaryResistance, true);
    assert.equal(sr.failedAs, '12 vs DC 40', 'the record no longer says why it failed');
    assert.match(texts(out), /uses Legendary Resistance: the failed DEX save against Fireball becomes a success - 2 left/);
  });

  test('it turns an AUTOMATIC failure too', () => {
    // a paralysed dragon fails its Dexterity save without rolling (§ 11it), and
    // Legendary Resistance outranks that
    let st = world({ target: dragon({ conditions: ['Paralyzed'] }) });
    st = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: {
      ability: 'DEX', dc: 40, roll: 20, mod: 0, total: 20, success: true } } });
    assert.equal(st.activeAttack.saveResult.auto, 'fail', 'precondition: the rule forced the failure');
    const out = resist(st);
    assert.equal(out.activeAttack.saveResult.success, true);
    assert.match(out.activeAttack.saveResult.failedAs, /Paralyzed/);
  });

  test('pressing it twice spends it once', () => {
    let out = resist(failed(world()));
    out = resist(out);
    assert.equal(used(out), 1, 'a second use was taken from a save that already succeeded');
    assert.match(texts(out), /the save already succeeded/);
  });
});

describe('It is refused, and costs nothing, when there is nothing to turn', () => {
  const refused = (st, over, why) => {
    const out = resist(st, over);
    assert.equal(used(out), 0, 'a use was spent on a refusal');
    assert.deepEqual(plain(out.activeAttack?.saveResult ?? null), plain(st.activeAttack?.saveResult ?? null),
      'the save record changed on a refusal');
    assert.match(texts(out), why);
  };

  test('no save has been rolled yet', () => refused(world(), {}, /no failed saving throw/));
  test('the save succeeded on its own', () => {
    const st = A.reducer(world({ dc: 1 }), { type: 'ATTACK_UPDATE', id: 'a1',
      patch: { saveResult: { ability: 'DEX', dc: 1, roll: 15, mod: 0, total: 15, success: true } } });
    refused(st, {}, /already succeeded/);
  });
  test('the attack on screen is a different one', () =>
    refused(failed(world()), { attackId: 'some-other-attack' }, /no longer being resolved/));
  test('it is not this creature\'s save', () => {
    const st = failed(world());
    st.entities.o = dragon({ id: 'o', name: 'Other Dragon' });
    const out = A.reducer(st, { type: 'MONSTER_ABILITY', id: 'o', mode: 'legendaryResistance', attackId: 'a1' });
    assert.equal(out.entities.o.legendaryResistances.used, 0);
    assert.equal(out.activeAttack.saveResult.success, false, 'another creature\'s resistance saved this one');
    assert.match(texts(out), /not Other Dragon's saving throw/);
  });
  test('every use is gone', () => {
    const st = failed(world({ target: dragon({ legendaryResistances: { max: 3, used: 3 } }) }));
    const out = resist(st);
    assert.equal(out.activeAttack.saveResult.success, false);
    assert.match(texts(out), /no uses left/);
  });
  test('a contest is a check, and no resistance applies', () => {
    const st = failed(world());
    st.activeAttack = { ...st.activeAttack, effect: { ...st.activeAttack.effect, contest: true } };
    refused(st, {}, /no failed saving throw/);
  });
});

// ------------------------------------------------- the damage, end to end ----
describe('In play: a failed save, the button, half damage', () => {
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  const play = ({ target = dragon(), isDM = true, press = true } = {}) => {
    const initial = world({ target });
    const rolled = plain(initial.activeAttack.components)
      .reduce((n, c) => n + (c.diceSum || 0) + (Number(c.flat) || 0), 0);
    let latest = initial;
    let offered = null;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      let pressed = false;
      for (let i = 0; i < 14; i += 1) {
        tick(1000);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        const lr = buttons.find(b => /Use Legendary Resistance/.test(label(b)));
        if (lr) offered = label(lr).trim();
        if (lr && press && !pressed) { pressed = true; H.act(() => { lr.props.onClick(); }); continue; }
        const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
        if (apply && (pressed || !press || !lr)) { H.act(() => { apply.props.onClick(); }); break; }
        const roll = buttons.find(b => /Roll .* save/.test(label(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
      }
      tree.unmount();
    });
    return { rolled, lost: 300 - (latest.entities.d?.hp.current ?? 300), offered, latest };
  };

  test('the DM is offered it on the failed save, with the uses left', () => {
    const { offered } = play({ press: false });
    assert.ok(offered, 'the failed save offered no Legendary Resistance');
    // JSX children arrive space-separated through the label helper
    assert.match(offered, /3\s+of\s+3\s+left/);
  });

  test('spending it halves the Fireball and costs one use', () => {
    const { rolled, lost, latest } = play();
    assert.equal(lost, Math.floor(rolled / 2), `took ${lost} of ${rolled}: the resistance did not reach the damage`);
    assert.equal(latest.entities.d.legendaryResistances.used, 1);
  });

  test('declining it: the failure stands and the full damage lands', () => {
    // the negative control for the two above
    const { rolled, lost, latest } = play({ press: false });
    assert.equal(lost, rolled);
    assert.equal(latest.entities.d.legendaryResistances.used, 0);
  });

  test('a creature without it is offered nothing', () => {
    const { offered } = play({ target: dragon({ legendaryResistances: null }), press: false });
    assert.equal(offered, null);
  });

  test('nor is a player, even watching the dragon fail', () => {
    // it is the GM's creature and the GM's choice. This first drove the full
    // run as a player and asserted no button - which passed even with both of
    // the DM gates removed, because a player cannot roll a monster's save, so
    // that run never reached a failed save at all. It starts from one now,
    // and checks the failure is on screen before checking what is offered.
    const seen = (isDM) => {
      let buttons = [], failure = false;
      H.withFakeTimers(({ tick }) => {
        const tree = H.renderTree(get('AttackCinematicLayer'),
          { state: failed(world()), dispatch: () => {}, isDM, myPeerId: 'p1' });
        // past the cinematic's intro, which reveals the save section
        for (let i = 0; i < 6; i += 1) tick(1000);
        buttons = tree.root.findAll(n => n.type === 'button', { deep: true }).map(b => label(b));
        failure = tree.root.findAll(n => typeof n.props?.className === 'string'
          && /\bacin-save-result\b/.test(n.props.className) && /\bfail\b/.test(n.props.className), { deep: true }).length > 0;
        tree.unmount();
      });
      return { failure, offered: buttons.some(b => /Use Legendary Resistance/.test(b)) };
    };
    const dm = seen(true);
    assert.equal(dm.failure, true, 'precondition: the failed save is not on screen');
    assert.equal(dm.offered, true, 'precondition: the GM is not offered it either');
    const player = seen(false);
    assert.equal(player.failure, true, 'precondition: the player does not see the failure');
    assert.equal(player.offered, false, 'a player was offered the monster\'s Legendary Resistance');
  });
});

// -------------------------------------------------------------- the reset ----
describe('The uses come back', () => {
  const spent = (over = {}) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { d: dragon({ legendaryResistances: { max: 3, used: 3 },
      innateUses: { 'Dominate Person': 1 }, ...over }) };
    st.clockHours = 0;
    return st;
  };

  test('at dawn, for a monster - the Long Rest button is offered only to the party', () => {
    const out = A.reducer(spent(), { type: 'CLOCK_ADVANCE', hours: 24 });
    assert.equal(out.entities.d.legendaryResistances.used, 0, 'a day passed and the resistances did not return');
    assert.deepEqual(plain(out.entities.d.innateUses), {}, 'and neither did the 1/day spells');
    assert.match(texts(out), /per-day uses/);
  });

  test('not before dawn', () => {
    const out = A.reducer(spent(), { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.equal(out.entities.d.legendaryResistances.used, 3, 'an hour restored a per-day use');
  });

  test('and on a long rest, for whoever takes one', () => {
    const out = A.reducer(spent(), { type: 'LONG_REST', entityIds: ['d'], at: Date.now() });
    assert.equal(out.entities.d.legendaryResistances.used, 0);
    assert.deepEqual(plain(out.entities.d.innateUses), {});
  });

  test('a creature with nothing spent is returned as it was', () => {
    const e = dragon();
    assert.equal(get('restoreDailyMonsterUses')(e), e, 'an untouched creature was copied for nothing');
  });
});
