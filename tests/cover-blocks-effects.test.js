'use strict';
// ============================================================================
// A WALL STOPS A SPELL (v25.8)
// ----------------------------------------------------------------------------
// `coverBetween(origin, target, opts)` measures cover against the walls and
// creatures it is HANDED. `coverForTargets(state, mapId, origin, token)` is the
// wrapper that builds those from state. Three call sites called the first as if
// it were the second:
//
//   evaluateTarget      coverBetween(state, from, to, token)
//   areaAffectedTokens  coverBetween(state, origin, point, token)
//   foeRosterModel      coverBetween(actorTok, token, { state, blockZones })
//
// The first two put the whole state where the origin goes, so every measurement
// started from undefined coordinates. All three handed over an `opts` with no
// `walls` key, so there were no walls. Every token on every map came back with
// cover `none`. The third carried a comment recording that somebody had found
// the wrong-argument call at that site and fixed it; the fix was wrong in a new
// way, and the other two sites were left as they were.
//
// And the resolver that actually rolls an area spell's damage,
// `SpellAreaResolver`, picked its victims with `tokensInSpellArea` - pure
// geometry, no cover at all.
//
// Measured on one map, a creature behind a four-foot stone wall, against
// `coverForTargets` from the same state, which says `total`:
//
//   target picker     VALID, cover none  - a line-of-effect spell targets through stone
//   area preview      AFFECTED            - the shielded list never shields anyone
//   foe roster        cover none          - for every foe, walls or not
//   area resolver     hit                 - a fireball goes round the corner
//
// The attack path and the DM's cover badge were right all along: they used
// `coverForTargets`. So the picker offered a target the attack then refused.
// (CONTRACT 11is)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const { baseEconomy, STANDARD_SPELLS } = A;
const ft = (n) => n * 10;

const mk = (id, type, over = {}) => ({ id, name: id, type, conditions: [],
  hp: { current: 20, max: 20 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  economy: baseEconomy(), sizeCategory: 'Medium', ac: 12, ...over });

// A solid, opaque wall four feet thick at x = 20..24 ft, spanning y = -20..+20.
// The caster stands west of it at (-30, 0). `hid` stands east of it at (30, 0),
// so the wall is between them. `open` stands at (12, 18), in the clear.
// A Fireball - a 20 ft radius - bursting at (12, 0) catches both goblins, 18 ft
// from the burst each, and not the caster 42 ft away. The wall is between the
// burst and `hid` only.
const world = (over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { me: mk('me', 'PC'), hid: mk('hid', 'Monster'), open: mk('open', 'Monster') };
  st.tokens = {
    tme: { id: 'tme', entityId: 'me', mapId: 'm', x: ft(-30), y: 0, scale: 1 },
    thid: { id: 'thid', entityId: 'hid', mapId: 'm', x: ft(30), y: 0, scale: 1 },
    topen: { id: 'topen', entityId: 'open', mapId: 'm', x: ft(12), y: ft(18), scale: 1 },
  };
  st.blockZones = { m: [{ id: 'wall', x: ft(20), y: ft(-20), w: ft(4), h: ft(40), opaque: true }] };
  st.maps = { m: { id: 'm', name: 'M' } };
  st.currentMapId = 'm';
  st.initiative = { active: false };
  return { ...st, ...over };
};
const noWalls = () => ({ ...world(), blockZones: { m: [] } });
const ME = { x: ft(-30), y: 0 };
const BURST = { x: ft(12), y: 0 };
const truth = (st, tokenId, from = ME) =>
  get('coverForTargets')(st, 'm', from, st.tokens[tokenId], { originTokenId: 'tme' }).level;

// ------------------------------------------------------- the ground truth ----
describe('The fixture is what it claims to be', () => {
  test('the wrapper says the hidden creature has total cover and the open one none', () => {
    const st = world();
    assert.equal(truth(st, 'thid'), 'total');
    assert.equal(truth(st, 'topen'), 'none');
  });

  test('and with the wall removed, nobody has cover', () => {
    // the negative control for every test below: what changes is the wall
    assert.equal(truth(noWalls(), 'thid'), 'none');
  });

  test('the bare function, called the way three sites called it, finds nothing', () => {
    // what `evaluateTarget` did. Still writable, so this pins why it was wrong:
    // the state lands where the origin goes, and the "options" have no walls.
    const st = world();
    const wrong = get('coverBetween')(st, ME, { x: ft(30), y: 0 }, st.tokens.thid);
    assert.equal(wrong.level, 'none', 'the wrong-shape call now finds the wall; this control is stale');
  });
});

// ------------------------------------------------------- the target picker ---
describe('A spell that needs line of effect cannot target through a wall', () => {
  const ctxFor = (over = {}) => get('makeTargetingContext')({
    actorId: 'me', sourceKind: 'spell', sourceName: 'Fire Bolt',
    minTargets: 1, maxTargets: 1, targetKinds: ['creature'], rangeFt: 120,
    requiresSight: false, requiresLineOfEffect: true, coverApplies: true, allowSelf: false, ...over });

  test('the creature behind the wall is refused, and the reason says why', () => {
    const v = get('evaluateTarget')(world(), ctxFor(), 'thid');
    assert.equal(v.valid, false, 'a target behind total cover was offered as valid');
    assert.equal(v.reason, 'no line of effect');
    assert.equal(v.cover.level, 'total');
  });

  test('the one in the open is still fine', () => {
    const v = get('evaluateTarget')(world(), ctxFor(), 'topen');
    assert.equal(v.valid, true, v.reason);
    assert.equal(v.cover.level, 'none');
  });

  test('take the wall away and the same target is valid', () => {
    const v = get('evaluateTarget')(noWalls(), ctxFor(), 'thid');
    assert.equal(v.valid, true, v.reason);
  });

  test('the picker and the attack resolver now give one answer', () => {
    // `targetingContext` is the attack's own planner; it always used the
    // wrapper. The picker must agree with it about the same target.
    const st = world();
    const attack = get('targetingContext')(st, { attackerId: 'me', targetId: 'hid', rangeFt: 120 });
    const picker = get('evaluateTarget')(st, ctxFor(), 'thid');
    assert.equal(picker.cover.level, attack.cover.level,
      `the picker said ${picker.cover.level} and the attack said ${attack.cover.level}`);
  });

  test('the GM\'s cover override is honoured, as the attack honours it', () => {
    // the GM rules the wall has a murder hole: half cover, targetable
    const st = world();
    st.entities.hid = { ...st.entities.hid, coverOverride: 'half' };
    const v = get('evaluateTarget')(st, ctxFor(), 'thid');
    assert.equal(v.cover.level, 'half');
    assert.equal(v.valid, true, 'the override did not reach the picker');
  });

  test('a context that does not apply cover is unaffected by any of this', () => {
    const v = get('evaluateTarget')(world(), ctxFor({ coverApplies: false, requiresLineOfEffect: false }), 'thid');
    assert.equal(v.valid, true);
    assert.equal(v.cover.level, 'none');
  });
});

// ------------------------------------------------------------- the roster ----
describe('The foe roster reports the cover that is there', () => {
  test('behind the wall reads total, in the open reads none', () => {
    const rows = plain(get('foeRosterModel')(world(), { actorId: 'me' }));
    const list = Array.isArray(rows) ? rows : (rows.rows || []);
    // a row's `cover` is the level itself, as a string
    const by = Object.fromEntries(list.map(r => [r.name, r.cover ?? null]));
    assert.equal(by.hid, 'total', 'the roster still reports no cover behind a wall');
    assert.equal(by.open, 'none');
  });
});

// ------------------------------------------------------- the area preview ----
describe('An area\'s preview shields a creature behind total cover', () => {
  // Fireball's own 20 ft sphere, bursting at (12 ft, 0): both goblins are
  // inside the shape, only `hid` has the wall between it and the burst
  const burst = (st) => get('areaAffectedTokens')(st,
    { shape: 'sphere', sizeFt: 20, origin: BURST });

  test('inside the shape but behind the wall: shielded', () => {
    const hid = burst(world()).find(t => t.entityId === 'hid');
    assert.ok(hid, 'the fixture is wrong: hid is not inside the sphere');
    assert.equal(hid.affected, false, 'a fireball went round the corner in the preview');
    assert.equal(hid.cover, 'total');
    assert.match(hid.reason, /total cover from the origin/);
  });

  test('the creature in the open is caught', () => {
    const open = burst(world()).find(t => t.entityId === 'open');
    assert.ok(open, 'the fixture is wrong: open is not inside the sphere');
    assert.equal(open.affected, true);
  });

  test('with no wall, both are caught', () => {
    const all = burst(noWalls());
    assert.equal(all.find(t => t.entityId === 'hid').affected, true);
  });

  test('the host\'s revalidation agrees with the preview', () => {
    // `areaRevalidate` is what the area intent handler trusts over the client
    const placement = get('areaPlacementAt')(get('makeAreaPlacement')({
      casterId: 'me', shape: 'sphere', sizeFt: 20, rangeFt: 150, sourceName: 'Fireball' }),
      BURST);
    const rv = get('areaRevalidate')(world(), placement, []);
    assert.equal(rv.ok, true, rv.reason);
    const names = rv.preview.affected.map(t => t.name);
    assert.ok(!names.includes('hid'), `the host would hit the hidden creature: ${names.join(', ')}`);
    assert.ok(rv.preview.shielded.some(t => t.entityId === 'hid'), 'it is not listed as shielded');
  });
});

// ------------------------------------------------- the damage, end to end ----
describe('A real Fireball does not go round the corner', () => {
  const React = H.React;
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  const fireball = () => {
    const s = STANDARD_SPELLS.find(x => x.name === 'Fireball');
    assert.ok(s, 'no Fireball in the library');
    return { ...s, id: 'fb', prepared: true };
  };
  const castWorld = (base = world()) => {
    const st = { ...base };
    st.entities = { ...st.entities, me: { ...st.entities.me, class: 'Wizard', level: 9,
      stats: { ...st.entities.me.stats, int: 18 }, spellSlotsUsed: {},
      spellbook: [fireball()],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] } };
    return st;
  };
  // the resolver, opened the way a player's aimed cast opens it
  const preset = { casterId: 'me', spellId: 'fb', center: BURST, angle: 0, mapId: 'm' };

  const rendered = (st) => {
    let tree;
    const dispatched = [];
    H.withFakeTimers(() => {
      tree = H.renderTree(get('SpellAreaResolver'), { state: st, dispatch: (a) => dispatched.push(a),
        preset, onClose: () => {}, toast: () => {} });
    });
    const rows = tree.root.findAll(n => n.props?.className && /\bspell-res-row\b/.test(n.props.className), { deep: true })
      .map(r => ({
        name: label(r.findAll(n => n.props?.className === 'spell-res-name', { deep: true })[0]).trim(),
        out: label(r.findAll(n => n.props?.className === 'spell-res-out', { deep: true })[0]).trim(),
      }));
    const buttons = tree.root.findAll(n => n.type === 'button', { deep: true }).map(b => label(b).trim());
    tree.unmount();
    return { rows, buttons, dispatched };
  };

  test('the resolver lists the hidden creature as shielded, not as a target', () => {
    const { rows } = rendered(castWorld());
    const hid = rows.find(r => r.name === 'hid');
    const open = rows.find(r => r.name === 'open');
    assert.ok(open, `the creature in the open is missing: ${JSON.stringify(rows)}`);
    assert.ok(hid, `the hidden creature is not listed at all: ${JSON.stringify(rows)}`);
    assert.match(hid.out, /behind total cover/, `the hidden creature is queued as a target: "${hid.out}"`);
    assert.doesNotMatch(open.out, /cover/);
  });

  test('so only one creature is queued for a roll', () => {
    const { buttons } = rendered(castWorld());
    const resolve = buttons.find(b => /Resolve with rolls/.test(b));
    assert.ok(resolve, `no resolve button: ${buttons.join(' | ')}`);
    // the label is assembled from JSX children, which arrive space-separated
    assert.match(resolve, /\(\s*1 roll\s*\)/, `queued more than the one exposed creature: ${resolve}`);
  });

  test('with the wall gone, both are queued', () => {
    // the negative control for the two above
    const { buttons, rows } = rendered(castWorld(noWalls()));
    assert.ok(!rows.some(r => /cover/.test(r.out)), 'something was shielded with no wall on the map');
    assert.match(buttons.find(b => /Resolve with rolls/.test(b)) || '', /\(\s*2 rolls\s*\)/);
  });

  test('and run to the end, the hidden creature takes no damage', () => {
    // the whole chain: the resolver queues, the cinematic layer rolls, the
    // reducer applies. Auto mode, so it starts itself on mount.
    const initial = castWorld();
    let latest = initial;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(React.Fragment, null,
        React.createElement(get('SpellAreaResolver'), { state: s, dispatch: d,
          preset: { ...preset, auto: true }, onClose: () => {}, toast: () => {} }),
        React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' }));
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 24; i += 1) {
        tick(1000);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
        if (apply) { H.act(() => { apply.props.onClick(); }); continue; }
        const roll = buttons.find(b => /Roll/.test(label(b)) && !/Resolve/.test(label(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
        if (latest.entities.open.hp.current < 20 && !latest.activeAttack) break;
      }
      tree.unmount();
    });
    assert.ok(latest.entities.open.hp.current < 20,
      'the exposed creature took no damage, so this run proves nothing about the hidden one');
    assert.equal(latest.entities.hid.hp.current, 20, 'the fireball went round the corner');
  });
});
