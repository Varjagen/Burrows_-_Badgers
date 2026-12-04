'use strict';
// ============================================================================
// LIGHTING & SENSES (2014)
// ----------------------------------------------------------------------------
// The four questions the engine keeps apart:
//   light level · vision · line of sight / line of effect · knowledge of location
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  LIGHT_LEVELS, OBSCURITY_BY_LIGHT, OBSCURITY_EFFECT,
  ambientLightOf, lightSourcesOn, lightLevelAt, obscurityAt,
  sensesOf, perceivedLight, perceivedObscurity,
  canSeeCreature, knowsLocationOf, canAttemptHide,
  passivePerceptionOf, passivePerception, noticesHiddenCreature,
  hasLineOfSight, hasLineOfEffect, conditionCanSee,
  skillCheckMod, applyLevelUp, PX_PER_FOOT,
} = loadApp();

const PX = PX_PER_FOOT;
const E = (over = {}) => ({
  id: 'e', name: 'Viewer', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 10, dex: 12, con: 12, int: 10, wis: 14, cha: 10 },
  hp: { current: 20, max: 20 }, items: [], skillProfs: {}, darkvision: 0,
  ...over,
});
// a map with two creatures `v` (viewer) and `t` (target) `ft` apart
function scene({ ambient = 'bright', viewer = {}, target = {}, ft = 30, lights = [], walls = [] } = {}) {
  return {
    currentMapId: 'm',
    maps: { m: { id: 'm', ambientLight: ambient } },
    entities: {
      v: E({ id: 'v', ...viewer }),
      t: E({ id: 't', name: 'Target', type: 'Monster', ...target }),
    },
    tokens: {
      a: { id: 'a', entityId: 'v', mapId: 'm', x: 0, y: 0 },
      b: { id: 'b', entityId: 't', mapId: 'm', x: ft * PX, y: 0 },
    },
    lights: { m: lights },
    blockZones: { m: walls },
    rollModifiers: [],
  };
}

// ============================================================================
describe('Light levels', () => {
  test('the three levels exist in order', () => {
    assert.equal(LIGHT_LEVELS.join(','), 'bright,dim,darkness');
  });
  test('a map defaults to bright light', () => {
    assert.equal(ambientLightOf({ maps: { m: {} }, currentMapId: 'm' }, 'm'), 'bright');
  });
  test('ambient darkness applies everywhere on the map', () => {
    const s = scene({ ambient: 'darkness' });
    assert.equal(lightLevelAt(s, { x: 0, y: 0 }, 'm'), 'darkness');
    assert.equal(lightLevelAt(s, { x: 500, y: 500 }, 'm'), 'darkness');
  });
  test('a light source makes bright light within its bright radius', () => {
    const s = scene({ ambient: 'darkness', lights: [{ id: 'torch', x: 0, y: 0, brightFt: 20, dimFt: 40 }] });
    assert.equal(lightLevelAt(s, { x: 10 * PX, y: 0 }, 'm'), 'bright');
    assert.equal(lightLevelAt(s, { x: 20 * PX, y: 0 }, 'm'), 'bright');
  });
  test('and dim light between the bright and dim radii', () => {
    const s = scene({ ambient: 'darkness', lights: [{ id: 'torch', x: 0, y: 0, brightFt: 20, dimFt: 40 }] });
    assert.equal(lightLevelAt(s, { x: 30 * PX, y: 0 }, 'm'), 'dim');
    assert.equal(lightLevelAt(s, { x: 40 * PX, y: 0 }, 'm'), 'dim');
  });
  test('and darkness beyond it', () => {
    const s = scene({ ambient: 'darkness', lights: [{ id: 'torch', x: 0, y: 0, brightFt: 20, dimFt: 40 }] });
    assert.equal(lightLevelAt(s, { x: 41 * PX, y: 0 }, 'm'), 'darkness');
  });
  test('the brightest source wins', () => {
    const s = scene({ ambient: 'darkness', lights: [
      { id: 'a', x: 0, y: 0, brightFt: 5, dimFt: 60 },
      { id: 'b', x: 0, y: 0, brightFt: 30, dimFt: 60 },
    ] });
    assert.equal(lightLevelAt(s, { x: 20 * PX, y: 0 }, 'm'), 'bright');
  });
  test('a token carrying a light is a source', () => {
    const s = scene({ ambient: 'darkness', viewer: { lightRadius: 20 } });
    assert.equal(lightSourcesOn(s, 'm').length, 1);
    assert.equal(lightLevelAt(s, { x: 10 * PX, y: 0 }, 'm'), 'bright');
  });
});

// ============================================================================
describe('Obscurity', () => {
  test('obscurity follows from light', () => {
    assert.equal(OBSCURITY_BY_LIGHT.bright, 'none');
    assert.equal(OBSCURITY_BY_LIGHT.dim, 'lightly');
    assert.equal(OBSCURITY_BY_LIGHT.darkness, 'heavily');
  });
  test('a lightly obscured area gives disadvantage but does not block sight', () => {
    assert.equal(OBSCURITY_EFFECT.lightly.blocksSight, false);
    assert.equal(OBSCURITY_EFFECT.lightly.perception, 'disadvantage');
  });
  test('a heavily obscured area blocks sight entirely', () => {
    assert.equal(OBSCURITY_EFFECT.heavily.blocksSight, true);
  });
  test('obscurity at a point is derived from the light there', () => {
    const s = scene({ ambient: 'darkness', lights: [{ id: 'l', x: 0, y: 0, brightFt: 20, dimFt: 40 }] });
    assert.equal(obscurityAt(s, { x: 5 * PX, y: 0 }, 'm'), 'none');
    assert.equal(obscurityAt(s, { x: 30 * PX, y: 0 }, 'm'), 'lightly');
    assert.equal(obscurityAt(s, { x: 60 * PX, y: 0 }, 'm'), 'heavily');
  });
});

// ============================================================================
describe('Normal vision', () => {
  test('sees in bright light', () => {
    const r = canSeeCreature(scene({ ambient: 'bright' }), 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.sense, 'normal');
  });
  test('sees in dim light, lightly obscured', () => {
    const r = canSeeCreature(scene({ ambient: 'dim' }), 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.obscurity, 'lightly');
  });
  test('cannot see in darkness', () => {
    const r = canSeeCreature(scene({ ambient: 'darkness' }), 'v', 't');
    assert.equal(r.canSee, false);
    assert.match(r.reason, /heavily obscured/);
  });
});

// ============================================================================
describe('Darkvision', () => {
  const dv = (ft, range = 60) => scene({ ambient: 'darkness', viewer: { darkvision: range }, ft });

  test('treats darkness as DIM light within range', () => {
    const p = perceivedLight(E({ darkvision: 60 }), 'darkness', 30);
    assert.equal(p.level, 'dim');
    assert.equal(p.via, 'darkvision');
  });
  test('treats dim light as BRIGHT light within range', () => {
    const p = perceivedLight(E({ darkvision: 60 }), 'dim', 30);
    assert.equal(p.level, 'bright');
  });
  test('does not reveal colour in darkness', () => {
    assert.equal(perceivedLight(E({ darkvision: 60 }), 'darkness', 30).colorless, true);
    assert.equal(perceivedLight(E({ darkvision: 60 }), 'dim', 30).colorless, false, 'dim upgraded to bright shows colour');
  });
  test('it lets a creature see in darkness within range', () => {
    const r = canSeeCreature(dv(30), 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.sense, 'darkvision');
    assert.equal(r.perceivedLevel, 'dim');
    assert.equal(r.colorless, true);
  });
  test('and not beyond it', () => {
    const r = canSeeCreature(dv(90), 'v', 't');
    assert.equal(r.canSee, false);
    assert.match(r.reason, /heavily obscured/);
  });
  test('at the very edge of range it still works', () => {
    assert.equal(canSeeCreature(dv(60), 'v', 't').canSee, true);
    assert.equal(canSeeCreature(dv(61), 'v', 't').canSee, false);
  });
  test('darkness seen by darkvision is still LIGHTLY obscured', () => {
    assert.equal(canSeeCreature(dv(30), 'v', 't').obscurity, 'lightly');
    assert.equal(perceivedObscurity(E({ darkvision: 60 }), 'darkness', 30), 'lightly');
  });
  test('it does not help a creature with none', () => {
    assert.equal(sensesOf(E()).darkvision, 0);
    assert.equal(canSeeCreature(scene({ ambient: 'darkness' }), 'v', 't').canSee, false);
  });
  test('Goggles of Night extend it through the item layer', () => {
    const withGoggles = E({ darkvision: 60, items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] });
    assert.equal(sensesOf(withGoggles).darkvision, 120);
  });
});

// ============================================================================
describe('Blindsight', () => {
  test('it sees without light', () => {
    const r = canSeeCreature(scene({ ambient: 'darkness', viewer: { blindsight: 60 }, ft: 30 }), 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.sense, 'blindsight');
  });
  test('it works while blinded', () => {
    const s = scene({ viewer: { blindsight: 30, conditions: ['Blinded'] }, ft: 20 });
    const r = canSeeCreature(s, 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.sense, 'blindsight');
  });
  test('it perceives an invisible creature', () => {
    const s = scene({ viewer: { blindsight: 60 }, target: { conditions: ['Invisible'] }, ft: 20 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, true);
  });
  test('but not beyond its range', () => {
    const s = scene({ ambient: 'darkness', viewer: { blindsight: 30 }, ft: 40 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
  });
});

// ============================================================================
describe('Tremorsense', () => {
  test('it locates a creature on the ground without seeing it', () => {
    const s = scene({ ambient: 'darkness', viewer: { tremorsense: 60 }, target: { hidden: true }, ft: 30 });
    const k = knowsLocationOf(s, 'v', 't');
    assert.equal(k.knows, true);
    assert.equal(k.via, 'tremorsense');
    assert.equal(k.canSee, false, 'it does not confer sight');
  });
  test('it does not detect a flying creature', () => {
    const s = scene({ ambient: 'darkness', viewer: { tremorsense: 60 }, target: { flying: true, hidden: true }, ft: 30 });
    assert.equal(knowsLocationOf(s, 'v', 't').knows, false);
  });
  test('nor one beyond its range', () => {
    const s = scene({ ambient: 'darkness', viewer: { tremorsense: 20 }, target: { hidden: true }, ft: 40 });
    assert.equal(knowsLocationOf(s, 'v', 't').knows, false);
  });
  test('it is not sight', () => {
    const s = scene({ ambient: 'darkness', viewer: { tremorsense: 60 }, ft: 30 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
  });
});

// ============================================================================
describe('Truesight', () => {
  test('it sees in magical darkness', () => {
    const r = canSeeCreature(scene({ ambient: 'darkness', viewer: { truesight: 120 }, ft: 60 }), 'v', 't');
    assert.equal(r.canSee, true);
    assert.equal(r.sense, 'truesight');
  });
  test('it sees invisible creatures', () => {
    const s = scene({ viewer: { truesight: 120 }, target: { conditions: ['Invisible'] }, ft: 30 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, true);
  });
  test('it works while blinded', () => {
    const s = scene({ viewer: { truesight: 120, conditions: ['Blinded'] }, ft: 30 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, true);
  });
  test('but not beyond its range', () => {
    const s = scene({ ambient: 'darkness', viewer: { truesight: 30 }, ft: 60 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
  });
  test('the stateless helper honours it too', () => {
    assert.equal(conditionCanSee(E({ truesight: 60 }), E({ conditions: ['Invisible'] })), true);
    assert.equal(conditionCanSee(E(), E({ conditions: ['Invisible'] })), false);
  });
});

// ============================================================================
describe('Invisible creatures', () => {
  test('cannot be seen by normal vision', () => {
    const s = scene({ target: { conditions: ['Invisible'] } });
    const r = canSeeCreature(s, 'v', 't');
    assert.equal(r.canSee, false);
    assert.match(r.reason, /invisible/);
  });
  test('nor by darkvision', () => {
    const s = scene({ ambient: 'darkness', viewer: { darkvision: 60 }, target: { conditions: ['Invisible'] }, ft: 30 });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
  });
  test('their location may still be known if they are not hidden', () => {
    const s = scene({ target: { conditions: ['Invisible'] } });
    const k = knowsLocationOf(s, 'v', 't');
    assert.equal(k.knows, true);
    assert.equal(k.via, 'noticed');
    assert.equal(k.canSee, false);
  });
  test('an invisible AND hidden creature is unlocated', () => {
    const s = scene({ target: { conditions: ['Invisible'], hidden: true } });
    assert.equal(knowsLocationOf(s, 'v', 't').knows, false);
  });
});

// ============================================================================
describe('Hidden creatures', () => {
  test('hiding needs you unseen or heavily obscured', () => {
    assert.equal(canAttemptHide(scene({ ambient: 'bright' }), 'v').ok, false);
    assert.equal(canAttemptHide(scene({ ambient: 'darkness' }), 'v').ok, true);
  });
  test('an invisible creature may always hide', () => {
    const s = scene({ viewer: { conditions: ['Invisible'] } });
    const r = canAttemptHide(s, 'v');
    assert.equal(r.ok, true);
    assert.equal(r.reason, 'invisible');
  });
  test('dim light is not enough', () => {
    assert.equal(canAttemptHide(scene({ ambient: 'dim' }), 'v').ok, false);
  });
  test('a passive score at or above the Stealth check notices them', () => {
    const s = scene({ ambient: 'bright', target: { hidden: true } });
    assert.equal(noticesHiddenCreature(s, 'v', 't', { stealth: 10 }).notices, true);
    assert.equal(noticesHiddenCreature(s, 'v', 't', { stealth: 25 }).notices, false);
  });
  test('the comparison reports both numbers', () => {
    const r = noticesHiddenCreature(scene(), 'v', 't', { stealth: 18 });
    assert.equal(typeof r.passive, 'number');
    assert.equal(r.stealth, 18);
  });
});

// ============================================================================
describe('Vision, line of sight, line of effect and location are separate', () => {
  const wall = [{ x: 15 * PX, y: -50 * PX, w: 2 * PX, h: 100 * PX, opaque: true }];

  test('an opaque wall blocks vision', () => {
    const s = scene({ walls: wall });
    const r = canSeeCreature(s, 'v', 't');
    assert.equal(r.canSee, false);
    assert.match(r.reason, /line of sight/);
  });
  test('line of sight and line of effect are different functions', () => {
    assert.equal(typeof hasLineOfSight, 'function');
    assert.equal(typeof hasLineOfEffect, 'function');
    assert.notEqual(hasLineOfSight, hasLineOfEffect);
  });
  test('darkness blocks vision but not line of sight', () => {
    const s = scene({ ambient: 'darkness' });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false, 'cannot see');
    // the geometry is clear - nothing is in the way
    assert.equal(hasLineOfSight({ x: 0, y: 0 }, { x: 30 * PX, y: 0 }, []), true);
  });
  test('not seeing does not mean not knowing where it is', () => {
    const s = scene({ ambient: 'darkness' });
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
    assert.equal(knowsLocationOf(s, 'v', 't').knows, true, 'it has been noticed');
  });
  test('creatures on different maps see nothing of each other', () => {
    const s = scene();
    s.tokens.b.mapId = 'other';
    assert.equal(canSeeCreature(s, 'v', 't').canSee, false);
  });
});

// ============================================================================
describe('Passive Perception', () => {
  const wis14 = () => E();                              // WIS 14 -> +2
  const prof = () => E({ classSkills: ['Perception'], class: 'Ranger' });

  test('10 + Wisdom modifier with no proficiency', () => {
    assert.equal(passivePerceptionOf(wis14()).score, 12);
  });
  test('proficiency is added', () => {
    const e = prof();
    assert.equal(passivePerceptionOf(e).score, 10 + skillCheckMod(e, 'Perception'));
    assert.equal(passivePerceptionOf(e).score, 15, 'WIS +2, proficiency +3');
  });
  test('expertise doubles the proficiency', () => {
    const e = E({ class: 'Rogue', classSkills: ['Perception'], expertise: ['Perception'] });
    assert.equal(passivePerceptionOf(e).score, 18, 'WIS +2, expertise +6');
  });
  test('half proficiency applies when untrained', () => {
    const bard = applyLevelUp(E({ class: 'Bard' }), { level: 5 });
    assert.equal(passivePerceptionOf(bard).score, 13, 'WIS +2, half of +3 is +1');
  });
  test('advantage is worth +5', () => {
    const e = wis14();
    const plain = passivePerceptionOf(e).score;
    assert.equal(passivePerceptionOf(e, { advMode: 'advantage' }).score, plain + 5);
  });
  test('disadvantage is worth -5', () => {
    const e = wis14();
    assert.equal(passivePerceptionOf(e, { advMode: 'disadvantage' }).score, passivePerceptionOf(e).score - 5);
  });
  test('a condition that gives disadvantage costs 5', () => {
    const poisoned = E({ conditions: ['Poisoned'] });
    assert.equal(passivePerceptionOf(poisoned).swing, -5);
    assert.equal(passivePerceptionOf(poisoned).advMode, 'disadvantage');
  });
  test('a lightly obscured target costs 5', () => {
    assert.equal(passivePerceptionOf(wis14(), { obscurity: 'lightly' }).score, 7);
  });
  test('advantage and disadvantage cancel to no swing', () => {
    const poisoned = E({ conditions: ['Poisoned'] });
    assert.equal(passivePerceptionOf(poisoned, { advMode: 'advantage' }).swing, 0);
  });
  test('Observant adds 5 on top', () => {
    const obs = applyLevelUp(E({ class: 'Fighter', level: 3 }), { level: 4, asi: { level: 4, feat: 'Observant' } });
    assert.equal(passivePerceptionOf(obs).score, passivePerceptionOf(E({ class: 'Fighter', level: 4 })).score + 5);
  });
  test('a stat block’s printed value wins', () => {
    assert.equal(passivePerceptionOf(E({ passivePerception: 22 })).score, 22);
    assert.equal(passivePerceptionOf(E({ passivePerception: 22 }), { ignorePrinted: true }).score, 12);
  });
  test('the printed value still takes the advantage swing', () => {
    assert.equal(passivePerceptionOf(E({ passivePerception: 22 }), { advMode: 'advantage' }).score, 27);
  });
  test('the legacy helper returns the score', () => {
    assert.equal(passivePerception(wis14()), 12);
    assert.equal(passivePerception(null), 10);
  });
  test('the breakdown reports base, swing and mode', () => {
    const r = passivePerceptionOf(wis14(), { advMode: 'advantage' });
    assert.equal(r.base, 12);
    assert.equal(r.swing, 5);
    assert.equal(r.advMode, 'advantage');
  });
});

// ============================================================================
// v9.05: the player state filter now consults the shared sense model. This is a
// SECURITY boundary - a client must never receive a token it should not know
// about - so these assert on what filterStateForPlayer actually sends.
describe('The player filter honours the sense model', () => {
  const { filterStateForPlayer, computePlayerVisionSources } = loadApp();

  // a dark map: the player owns `mine`, and `foe` stands 40 ft away
  function darkMap(mineOver = {}, foeOver = {}, ft = 40) {
    return {
      currentMapId: 'm',
      maps: { m: { id: 'm', name: 'Cave', fogEnabled: true, alwaysDark: true } },
      entities: {
        mine: { id: 'mine', name: 'Mine', type: 'PC', conditions: [], items: [], stats: { wis: 12 }, ...mineOver },
        foe: { id: 'foe', name: 'Foe', type: 'Monster', conditions: [], stats: {}, ...foeOver },
      },
      tokens: {
        t1: { id: 't1', entityId: 'mine', mapId: 'm', x: 0, y: 0, visible: true },
        t2: { id: 't2', entityId: 'foe', mapId: 'm', x: ft * PX, y: 0, visible: true },
      },
      claims: { p1: { pc: 'mine', familiars: [], controlledPcs: [] } }, chat: [], blockZones: {}, hazards: {}, reminders: {},
      initiative: { entries: [], turn: 0, round: 1 }, layers: {}, presets: {}, tokenPresets: {}, tokenGroups: {},
    };
  }
  const sentTokens = (s) => Object.keys(filterStateForPlayer(s, 'p1').tokens || {});

  test('a blinded character contributes no vision', () => {
    const src = computePlayerVisionSources(darkMap({ conditions: ['Blinded'] }), 'm', new Set(['mine']), 1, true);
    const mine = src.find(s => s.entityId === 'mine');
    assert.equal(mine.blinded, true);
    assert.equal(mine.radius, 0);
  });
  test('blindsight gives a vision radius', () => {
    const src = computePlayerVisionSources(darkMap({ blindsight: 60 }), 'm', new Set(['mine']), 1, true);
    assert.ok(src.find(s => s.entityId === 'mine').radius >= 60 * PX);
  });
  test('darkvision from a magic item counts', () => {
    const goggled = { items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] };
    const src = computePlayerVisionSources(darkMap(goggled), 'm', new Set(['mine']), 1, true);
    assert.ok(src.find(s => s.entityId === 'mine').radius >= 60 * PX, 'the goggles grant 60 ft');
  });
  test('an invisible creature is NOT sent to an ordinary viewer', () => {
    const s = darkMap({ darkvision: 120 }, { conditions: ['Invisible'] }, 20);
    assert.equal(sentTokens(s).includes('t2'), false);
  });
  test('a visible creature in darkvision range IS sent', () => {
    const s = darkMap({ darkvision: 120 }, {}, 20);
    assert.equal(sentTokens(s).includes('t2'), true);
  });
  test('truesight reveals an invisible creature within range', () => {
    const s = darkMap({ truesight: 60 }, { conditions: ['Invisible'] }, 20);
    assert.equal(sentTokens(s).includes('t2'), true);
  });
  test('but not beyond that range', () => {
    const s = darkMap({ truesight: 30 }, { conditions: ['Invisible'] }, 100);
    assert.equal(sentTokens(s).includes('t2'), false);
  });
  test('blindsight also reveals an invisible creature in range', () => {
    const s = darkMap({ blindsight: 60 }, { conditions: ['Invisible'] }, 20);
    assert.equal(sentTokens(s).includes('t2'), true);
  });
  test('the player always receives their own token', () => {
    const s = darkMap({ conditions: ['Blinded'] });
    assert.equal(sentTokens(s).includes('t1'), true);
  });
});

// ============================================================================
// v9.06: the map's lighting RENDERING now derives from the same model. The
// canvas draws whatever `computePlayerVisionSources` returns, so these tests
// assert the source list - the shape the renderer consumes.
describe('Vision sources carry light quality', () => {
  const { computePlayerVisionSources: sources, ambientLightOf } = loadApp();

  function mapWith(ambient, mine = {}, torch = null) {
    return {
      currentMapId: 'm',
      maps: { m: { id: 'm', ambientLight: ambient } },
      entities: { mine: { id: 'mine', type: 'PC', conditions: [], items: [], stats: {}, ...mine } },
      tokens: { t1: { id: 't1', entityId: 'mine', mapId: 'm', x: 0, y: 0, ...(torch || {}) } },
      lights: { m: [] },
    };
  }
  const qualities = (s) => sources(s, 'm', new Set(['mine']), 1, false).map(x => x.quality);

  test('a torch produces a bright source and a dim one', () => {
    const q = qualities(mapWith('darkness', { lightRadius: 20, dimRadius: 40 }));
    assert.equal(q.includes('bright'), true);
    assert.equal(q.includes('dim'), true);
  });
  test('the dim radius is larger than the bright one', () => {
    const list = sources(mapWith('darkness', { lightRadius: 20, dimRadius: 40 }), 'm', new Set(['mine']), 1, false);
    const bright = list.find(s => s.quality === 'bright');
    const dim = list.find(s => s.quality === 'dim');
    assert.ok(dim.radius > bright.radius);
  });
  test('darkvision produces a distinct source so colour can be drained', () => {
    const q = qualities(mapWith('darkness', { darkvision: 60 }));
    assert.equal(q.includes('darkvision'), true);
  });
  test('darkvision contributes nothing in bright light', () => {
    assert.equal(qualities(mapWith('bright', { darkvision: 60 })).includes('darkvision'), false);
  });
  test('truesight is a bright source', () => {
    const list = sources(mapWith('darkness', { truesight: 60 }), 'm', new Set(['mine']), 1, false);
    assert.ok(list.some(s => s.quality === 'bright' && s.radius === 60 * PX));
  });
  test('blindsight is a dim source - it reveals shape, not light', () => {
    const list = sources(mapWith('darkness', { blindsight: 30 }), 'm', new Set(['mine']), 1, false);
    assert.ok(list.some(s => s.quality === 'dim' && s.radius === 30 * PX));
    // and nothing here is BRIGHT - the baseline source is dim on a dark map,
    // so a blindsight source promoted to bright would show up here
    assert.equal(list.filter(s => s.quality === 'bright').length, 0, 'blindsight does not light the area');
  });
  test('a blinded creature emits no source but keeps its own square', () => {
    const list = sources(mapWith('darkness', { conditions: ['Blinded'] }), 'm', new Set(['mine']), 1, false);
    assert.equal(list.length, 1);
    assert.equal(list[0].radius, 0);
    assert.equal(list[0].blinded, true);
  });
  test('the baseline source is bright on a lit map and dim on a dark one', () => {
    assert.equal(sources(mapWith('bright'), 'm', new Set(['mine']), 1, false).pop().quality, 'bright');
    assert.equal(sources(mapWith('darkness'), 'm', new Set(['mine']), 1, false).pop().quality, 'dim');
  });
  test('goggles of night produce a darkvision source', () => {
    const goggled = { items: [{ id: 'g', name: 'Goggles of Night', equipped: true }] };
    const list = sources(mapWith('darkness', goggled), 'm', new Set(['mine']), 1, false);
    assert.ok(list.some(s => s.quality === 'darkvision' && s.radius === 60 * PX));
  });
  test('every source declares a quality the renderer can style', () => {
    const list = sources(mapWith('darkness', { lightRadius: 20, darkvision: 60, truesight: 30 }), 'm', new Set(['mine']), 1, false);
    for (const s of list) assert.ok(['bright', 'dim', 'darkvision'].includes(s.quality), JSON.stringify(s));
  });
  test('ambient light decides whether the map is fogged at all', () => {
    assert.equal(ambientLightOf(mapWith('bright'), 'm'), 'bright');
    assert.equal(ambientLightOf(mapWith('dim'), 'm'), 'dim');
    assert.equal(ambientLightOf(mapWith('darkness'), 'm'), 'darkness');
  });
});
