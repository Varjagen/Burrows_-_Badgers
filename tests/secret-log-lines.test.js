'use strict';
// ============================================================================
// LOG LINES AND ATTACKS ABOUT CREATURES THE PARTY DOES NOT KNOW OF (v26.78)
// ----------------------------------------------------------------------------
// 11lt made the snapshot an allowlist and whispered a hidden caster's cast
// line, but left two holes open:
//   * every OTHER system log line (a timer ending, a grapple, a hazard tick)
//     still named an unrevealed creature to every player;
//   * the attack on screen (`activeAttack`) was public whole, so an attack
//     between two unrevealed creatures, or by one, showed its name, picture
//     and statistics.
// (CONTRACT 11lu)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const SECRET = 'lurker_SECRET';
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  const C = (id, name, type, o = {}) => ({ id, name, type, faction: type === 'PC' ? 'party' : 'monsters', conditions: [],
    hp: { current: 20, max: 20 }, stats: { str: 12, dex: 12 }, skillProfs: {}, economy: A.baseEconomy(), ...o });
  return {
    ...st, currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: { hero: C('hero', 'Hero', 'PC'), orc: C('orc', 'Orc', 'Monster'), [SECRET]: C(SECRET, 'Lurker', 'Monster'), [`${SECRET}2`]: C(`${SECRET}2`, 'Stalker', 'Monster') },
    tokens: {
      th: { id: 'th', entityId: 'hero', mapId: 'm', x: 0, y: 0, visible: true },
      to: { id: 'to', entityId: 'orc', mapId: 'm', x: 100, y: 0, visible: true },
      ts: { id: 'ts', entityId: SECRET, mapId: 'm', x: 50, y: 0, visible: false },
    },
    claims: { p1: { pc: 'hero', familiars: [] }, spec: { pc: null, familiars: [], spectator: true } },
    initiative: { active: false, entries: [], turn: 0, round: 0 },
    clockHours: 10, chat: [],
  };
};
const timer = (cond) => ({ condition: cond, expiresAtHour: 10.5, label: 'the spell' });
const lastLine = (s) => s.chat[s.chat.length - 1];
const playerChat = (s, peer = 'p1') => A.filterStateForPlayer(s, peer).chat.map(m => m.text);

describe('A line about an unknown creature alone is the GM\'s', () => {
  test('a condition timer ending on it', () => {
    const s = world();
    s.entities[SECRET] = { ...s.entities[SECRET], conditions: ['Poisoned'], conditionTimers: [timer('Poisoned')] };
    const out = A.reducer(s, { type: 'CLOCK_ADVANCE', hours: 1 });
    const line = out.chat.find(m => /Poisoned ends/.test(m.text));
    assert.match(line.text, /Lurker/, 'the GM still reads the name');
    assert.equal(line.whisperTo, 'dm');
    assert.equal(playerChat(out).some(t => /Poisoned ends/.test(t)), false);
    assert.equal(playerChat(out, 'spec').some(t => /Poisoned ends/.test(t)), false);
  });
  test('the same line about a known creature is everyone\'s', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, conditions: ['Poisoned'], conditionTimers: [timer('Poisoned')] };
    const out = A.reducer(s, { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.ok(playerChat(out).some(t => /Orc: Poisoned ends/.test(t)));
  });
  test('a creature with no token at all counts as unknown', () => {
    const s = world();
    s.entities[`${SECRET}2`] = { ...s.entities[`${SECRET}2`], conditions: ['Blinded'], conditionTimers: [timer('Blinded')] };
    const out = A.reducer(s, { type: 'CLOCK_ADVANCE', hours: 1 });
    assert.equal(playerChat(out).some(t => /Stalker/.test(t)), false);
  });
});

describe('A line about a known creature keeps the event, with the unknown one unnamed', () => {
  const grappled = () => {
    const s = world();
    s.entities.hero = { ...s.entities.hero, conditions: ['Grappled'], grappledById: SECRET };
    s.entities[SECRET] = { ...s.entities[SECRET], grapplingId: 'hero', skillProfs: { Athletics: 'expert' }, stats: { str: 20 } };
    return s;
  };
  test('the hero fails to escape: the player reads that, not who', () => {
    const out = A.reducer(grappled(), { type: 'GRAPPLE_ESCAPE', escaperId: 'hero', isDM: true, escaperD20: 1, grapplerD20: 20 });
    const line = lastLine(out);
    assert.match(line.text, /Hero fails to escape Lurker/, 'the GM keeps the full line');
    const seen = playerChat(out).find(t => /fails to escape/.test(t));
    assert.match(seen, /^Hero fails to escape something unseen \(/);
    assert.equal(JSON.stringify(A.filterStateForPlayer(out, 'p1').chat).includes('Lurker'), false);
  });
  test('a sentence that starts with the unknown creature reads "Something unseen"', () => {
    const prev = world();
    const next = { ...prev, chat: [{ id: 'x', senderId: 'system', text: 'Lurker grabs Hero.' }] };
    const out = A.reducer(prev, { type: 'HYDRATE', state: next });
    assert.equal(A.filterStateForPlayer(out, 'p1').chat[0].text, 'Something unseen grabs Hero.');
  });
});

describe('What is left alone', () => {
  const after = (text, o = {}) => {
    const prev = world();
    return A.reducer(prev, { type: 'HYDRATE', state: { ...prev, ...o, chat: [{ id: 'x', senderId: 'system', text }] } });
  };
  test('a line naming only known creatures', () => {
    assert.equal(after('Orc hits Hero.').chat[0].whisperTo, undefined);
    assert.equal(after('Orc hits Hero.').chat[0].publicText, undefined);
  });
  test('a word that merely contains the name', () => {
    assert.equal(after('The Lurkers guild sends word.').chat[0].whisperTo, undefined);
  });
  test('a name a known creature shares', () => {
    const s = world();
    const twin = { ...s.entities, twin: { ...s.entities.orc, id: 'twin', name: 'Lurker' } };
    const tokens = { ...s.tokens, tt: { id: 'tt', entityId: 'twin', mapId: 'm', x: 0, y: 50, visible: true } };
    assert.equal(after('Lurker waves.', { entities: twin, tokens }).chat[0].whisperTo, undefined);
  });
  test('what a player writes', () => {
    const prev = world();
    const out = A.reducer(prev, { type: 'HYDRATE', state: { ...prev, chat: [{ id: 'x', senderId: 'p1', text: 'Is Lurker here?' }] } });
    assert.equal(out.chat[0].whisperTo, undefined);
  });
  test('a creature revealed by the same step: its line is public', () => {
    const prev = world();
    const tokens = { ...prev.tokens, ts: { ...prev.tokens.ts, visible: true } };
    const out = A.reducer(prev, { type: 'HYDRATE', state: { ...prev, tokens, chat: [{ id: 'x', senderId: 'system', text: 'Lurker steps out.' }] } });
    assert.equal(out.chat[0].whisperTo, undefined);
  });
  test('decided when written: a later reveal does not publish an old line, nor a later hiding unpublish one', () => {
    let s = A.reducer(world(), { type: 'HYDRATE', state: { ...world(), chat: [{ id: 'old', senderId: 'system', text: 'Lurker waits.' }] } });
    s = A.reducer(s, { type: 'HYDRATE', state: { ...s, tokens: { ...s.tokens, ts: { ...s.tokens.ts, visible: true } } } });
    assert.equal(s.chat[0].whisperTo, 'dm');
    let t = world();
    t = { ...t, chat: [{ id: 'pub', senderId: 'system', text: 'Orc waits.' }] };
    t = A.reducer(t, { type: 'HYDRATE', state: { ...t, tokens: { ...t.tokens, to: { ...t.tokens.to, visible: false } } } });
    assert.equal(t.chat[0].whisperTo, undefined);
  });
});

describe('Edges of the rule', () => {
  const hyd = (prev, o) => A.reducer(prev, { type: 'HYDRATE', state: { ...prev, ...o } });
  test('a label is not a creature: a hidden "Door" label does not hide lines about doors', () => {
    const s = world();
    s.entities.door = { id: 'door', name: 'Door', type: 'Label', conditions: [] };
    assert.equal(hyd(s, { chat: [{ id: 'x', senderId: 'system', text: 'Door creaks open.' }] }).chat[0].whisperTo, undefined);
  });
  test('a name under three letters is not matched', () => {
    const s = world();
    s.entities.it = { ...s.entities.orc, id: 'it', name: 'It' };
    assert.equal(hyd(s, { chat: [{ id: 'x', senderId: 'system', text: 'It begins to rain.' }] }).chat[0].whisperTo, undefined);
  });
  test('a creature the step removed: unknown before, its line is the GM\'s', () => {
    const s = world();
    const { [SECRET]: _gone, ...rest } = s.entities;
    const out = hyd(s, { entities: rest, chat: [{ id: 'x', senderId: 'system', text: 'Lurker is slain.' }] });
    assert.equal(out.chat[0].whisperTo, 'dm');
  });
  test('a known twin the step removed does not make the unknown one\'s name public', () => {
    const s = world();
    s.entities.twin = { ...s.entities.orc, id: 'twin', name: 'Lurker' };
    s.tokens.tt = { id: 'tt', entityId: 'twin', mapId: 'm', x: 0, y: 50, visible: true };
    const { twin: _t, ...rest } = s.entities;
    const out = hyd(s, { entities: rest, chat: [{ id: 'x', senderId: 'system', text: 'Lurker hisses.' }] });
    assert.equal(out.chat[0].whisperTo, 'dm');
  });
  test('a log that dropped its oldest line as it grew still has the new one checked', () => {
    const s = { ...world(), chat: [1, 2, 3].map(i => ({ id: `o${i}`, senderId: 'system', text: `Orc waits ${i}.` })) };
    const out = hyd(s, { chat: [...s.chat.slice(1), { id: 'n', senderId: 'system', text: 'Lurker waits.' }] });
    assert.equal(out.chat.find(m => m.id === 'n').whisperTo, 'dm');
  });
});

describe('The attack on screen', () => {
  const atk = (attackerId, attackerName, targetId, targetName) => ({ id: 'a1', attackerId, attackerName, attackerColor: '#f00', attackerImg: 'lurker.png',
    targetId, targetName, targetColor: '#0f0', targetImg: null, targetAc: 17, targetStats: { str: 18 }, targetSaveMods: { str: 6 },
    weaponName: 'Claw', d20a: 12, toHit: 5, components: [] });
  const sent = (a) => A.filterStateForPlayer({ ...world(), activeAttack: a }, 'p1').activeAttack;
  test('an unknown attacker on the hero: the attack, unnamed', () => {
    const r = sent(atk(SECRET, 'Lurker', 'hero', 'Hero'));
    assert.equal(r.attackerId, null);
    assert.equal(r.attackerName, 'something unseen');
    assert.equal(r.attackerImg, null);
    assert.equal(r.targetName, 'Hero');
    assert.equal(r.d20a, 12, 'the roll is still shown');
    assert.equal(JSON.stringify(r).includes(SECRET) || JSON.stringify(r).includes('Lurker') || JSON.stringify(r).includes('lurker.png'), false);
  });
  test('the hero attacking into the dark: the target unnamed, its AC and statistics withheld', () => {
    const r = sent(atk('hero', 'Hero', SECRET, 'Lurker'));
    assert.equal(r.targetName, 'something unseen');
    assert.equal(r.targetAc, null);
    assert.deepEqual({ ...r.targetStats }, {});
    assert.deepEqual({ ...r.targetSaveMods }, {});
  });
  test('between two unknown creatures: nothing at all', () => {
    assert.equal(sent(atk(SECRET, 'Lurker', `${SECRET}2`, 'Stalker')), null);
  });
  test('between known creatures: as it was', () => {
    const a = atk('orc', 'Orc', 'hero', 'Hero');
    assert.equal(sent(a).attackerName, 'Orc');
    assert.equal(sent(a).targetAc, 17);
  });
  test('the player\'s screen draws the unnamed attack', () => {
    const st = A.filterStateForPlayer({ ...world(), activeAttack: atk(SECRET, 'Lurker', 'hero', 'Hero') }, 'p1');
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    let text = '';
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(() => React.createElement(get('AttackCinematicLayer'),
        { state: st, dispatch: () => {}, isDM: false, myPeerId: 'p1' }), {});
      for (let i = 0; i < 4; i += 1) tick(1000);
      text = label(tree.toJSON());
      tree.unmount();
    });
    assert.match(text, /something unseen/);
    assert.equal(/Lurker/.test(text), false);
  });
});
