'use strict';
// ============================================================================
// RULESET R12a: MONSTERS UNDER THE 2024 RULES (v26.157, CONTRACT 11ow)
// ----------------------------------------------------------------------------
// The bestiary's SRD creatures and the familiar forms Find Familiar names get
// their SRD 5.2.1 stat blocks beside the SRD 5.1 ones; a table lists its own
// edition. The 2024 stat block's fields have doors: its Initiative score
// (SRD 5.2.1, Rules Glossary, "Initiative"; Monsters, "Initiative"), its Gear
// (Monsters, "Gear") and more Legendary uses in a lair ("Legendary Action
// Uses: 3 (4 in Lair)", "Legendary Resistance (3/Day, or 4/Day in Lair)",
// Monsters A-Z; SRD 5.2.1 has no lair actions). The file also runs at a 2024
// table (tests/shared-rules.json): every test names its table.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const under = (st, fn) => get('withTableRules')(st, fn);
const table = (id, extra = {}) => ({ table: { rulesVersion: rv(id), ...extra } });
const edOf = (r) => get('contentEditionOf')(r);
const PRESETS = () => get('BUILTIN_TOKEN_PRESETS');
const P = (id) => { const p = PRESETS().find(x => x.id === id); assert.ok(p, id); return p; };
const atk = (p, name) => p.entity.weapons.flatMap(w => w.attacks).find(a => a.name === name);
const dice = (a) => a.damage.map(d => (d.count ? `${d.count}d${d.sides}${d.modifier ? (d.modifier > 0 ? '+' : '') + d.modifier : ''}` : `${d.modifier}`) + ' ' + d.type).join(' + ');

describe('the SRD 5.2.1 creatures are built in', () => {
  test('25 records: 13 bestiary creatures and the 12 familiar forms, each a 2024 record of SRD 5.2.1', () => {
    const list = get('SRD_2024_CREATURE_PRESETS');
    assert.equal(list.length, 25);
    assert.deepEqual(J(list.filter(p => p.entity.type !== 'Familiar').map(p => p.name)),
      ['Goblin Warrior', 'Commoner', 'Guard', 'Bandit', 'Wolf', 'Skeleton', 'Zombie', 'Priest', 'Cat', 'Eagle', 'Boar', 'Elk', 'Mule']);
    // SRD 5.2.1, Find Familiar: "Bat, Cat, Frog, Hawk, Lizard, Octopus, Owl, Rat, Raven, Spider, Weasel, or another Beast that has a Challenge Rating of 0"
    assert.deepEqual(J(list.filter(p => p.entity.type === 'Familiar').map(p => p.name)),
      ['Bat', 'Cat', 'Crab', 'Frog', 'Hawk', 'Lizard', 'Octopus', 'Owl', 'Rat', 'Raven', 'Spider', 'Weasel']);
    const ids = new Set();
    for (const p of list) {
      assert.equal(edOf(p), '2024', p.id); assert.equal(get('contentSourceOf')(p), 'srd-5.2.1', p.id);
      assert.equal(p.entity.edition, '2024', `${p.id}: a creature made from it knows its edition`);
      assert.ok(PRESETS().includes(p), `${p.id} is in the bestiary`);
      for (const w of p.entity.weapons || []) for (const a of w.attacks) { assert.ok(!ids.has(a.id), a.id); ids.add(a.id); }
      assert.ok(p.entity.type !== 'Familiar' || p.cr === '0', `${p.id}: a familiar form is CR 0`);
    }
  });
  test('the numbers are the printed ones (SRD 5.2.1, Monsters A-Z and Animals)', () => {
    const gw = P('srd24:goblin-warrior').entity;
    assert.deepEqual(J([gw.ac, gw.hp.max, gw.cr, gw.sizeCategory, gw.creatureType, gw.passivePerception, gw.darkvision]), [15, 10, '1/4', 'Small', 'fey', 9, 60]);
    assert.deepEqual(J(gw.skillBonuses), { Stealth: 6 });
    assert.deepEqual(J(gw.gear), ['Leather Armor', 'Scimitar', 'Shield', 'Shortbow']);
    assert.equal(gw.nimbleEscape, true, 'Nimble Escape: the goblin takes the Disengage or Hide action');
    assert.equal(dice(atk(P('srd24:goblin-warrior'), 'Scimitar')), '1d6+2 Slashing');
    assert.match(gw.abilities, /plus 2 \(1d4\) Slashing damage if the attack roll had Advantage/, 'a rider is written for the GM');
    const guard = P('srd24:guard');
    assert.deepEqual([atk(guard, 'Spear (thrown)').range, atk(guard, 'Spear (thrown)').longRange, atk(guard, 'Spear').range], [20, 60, 5]);
    const z = P('srd24:zombie').entity;
    assert.deepEqual([z.hp.max, z.saveBonuses.wis, z.immune], [15, 0, 'poison'], 'WIS 6 (-2), save +0');
    assert.deepEqual(J(z.conditionImmunities), ['Exhaustion', 'Poisoned']);
    assert.equal(P('srd24:skeleton').entity.vulnerable, 'bludgeoning');
    const pr = P('srd24:priest').entity;
    assert.equal(get('monsterAttacksPerAction')(pr), 2);
    assert.deepEqual(J(pr.innateSpellcasting), { ability: 'wis', atWill: ['Light', 'Thaumaturgy'], perDay: { 1: ['Spirit Guardians'] } });
    assert.equal(get('monsterSpellSaveDc')(pr), 13, '8 + PB 2 + Wisdom 3');
    assert.equal(dice(atk(P('srd24:priest'), 'Mace')), '1d6+3 Bludgeoning + 2d4 Radiant');
    assert.equal(P('srd24:mule').entity.saveBonuses.str, 4);
    assert.equal(dice(atk(P('srd24:familiar-spider'), 'Bite')), '1 Piercing + 1d4 Poison');
    assert.equal(atk(P('srd24:familiar-cat'), 'Scratch').toHit, 4, 'the 2024 cat scratches at +4; the 2014 one at +0');
    assert.equal(atk(P('srd:cat'), 'Claws').toHit, 0);
    assert.deepEqual(J(P('srd24:eagle').entity.speeds), { walk: 10, fly: 60 });
  });
});

describe('a table lists its own edition', () => {
  const shown = (id, p, showOther = false) => get('contentShownFor')(get('contentViewOf')(id, null, showOther, 'monster'), p);
  test('a 2024 table: the 2024 creatures and what fits both; a 2014 table: the 2014 ones; the GM can show the other', () => {
    for (const id of ['srd24:wolf', 'srd24:goblin-warrior', 'srd24:familiar-owl', 'builtin:chest', 'builtin:jake', 'srd:dog', 'bnb:badger_warrior'].filter(i => PRESETS().some(p => p.id === i))) {
      assert.equal(shown('2024', P(id)), true, id);
    }
    for (const id of ['builtin:wolf', 'builtin:goblin', 'builtin:orc', 'srd:snake', 'srd:owl']) {
      assert.equal(shown('2024', P(id)), false, `${id} is a 2014 stat block`);
      assert.equal(shown('2024', P(id), true), true, `${id}: the GM's "show other edition"`);
      assert.equal(shown('2014', P(id)), true, id);
    }
    for (const id of ['srd24:wolf', 'srd24:familiar-owl']) assert.equal(shown('2014', P(id)), false, id);
    for (const id of ['builtin:chest', 'builtin:jake', 'srd:dog']) assert.equal(shown('2014', P(id)), true, `${id} fits both`);
  });
  test('the bestiary is the door: a 2024 table\'s menu lists the 2024 wolf, not the 2014 one', () => {
    const html = (id) => under(table(id), () => {
      get('setRenderRuleset')(table(id));
      return H.renderToString(get('BestiaryMenu'), { builtins: PRESETS(), custom: [], onPick: () => {}, onDelete: () => {}, onToggleSummonable: () => {}, summonable: {}, onClose: () => {} });
    });
    const at24 = html('2024'), at14 = html('2014');
    assert.match(at24, /Goblin Warrior/); assert.doesNotMatch(at14, /Goblin Warrior/);
    assert.match(at14, /Poisonous Snake/); assert.doesNotMatch(at24, /Poisonous Snake/);
    assert.match(at24, /SRD 5\.2\.1/);
    assert.match(at14, / · SRD 5\.1</, 'a 2014 built-in is labelled too (its source is a hidden field)');
  });
});

describe('Legendary uses in a lair (2024 stat blocks)', () => {
  const dragon = (o = {}) => ({ id: 'd', name: 'Dragon', type: 'Monster', conditions: [], stats: { str: 20, dex: 10, con: 20, int: 14, wis: 12, cha: 18 },
    hp: { current: 200, max: 200 }, legendaryActions: { max: 3, lairMax: 4, used: 0, options: [{ name: 'Tail', cost: 1 }] },
    legendaryResistances: { max: 3, lairMax: 4, used: 3 }, ...o });
  test('in its lair the second number is the maximum; outside it, the first', () => {
    for (const id of ['2014', '2024']) under(table(id), () => {
      assert.equal(get('legendaryActionsOf')(dragon()).max, 3, id);
      assert.equal(get('legendaryActionsOf')(dragon({ inLair: true })).max, 4, id);
      assert.equal(get('legendaryResistancesOf')(dragon()).remaining, 0);
      assert.equal(get('legendaryResistancesOf')(dragon({ inLair: true })).remaining, 1, 'the fourth use in a lair');
      const r = get('useLegendaryResistance')(dragon({ inLair: true }), { success: false });
      assert.equal(r.ok, true); assert.equal(r.entity.legendaryResistances.used, 4);
      assert.equal(get('useLegendaryResistance')(dragon(), { success: false }).ok, false, 'no use left outside the lair');
      // a stat block with no lair number, or a 2014 one with lair actions, is unchanged
      assert.equal(get('legendaryActionsOf')(dragon({ inLair: true, legendaryActions: { max: 3, used: 0, options: [] } })).max, 3);
      const la = get('lairActionsOf')({ lairActions: { options: [{ name: 'Magma' }] } });
      assert.equal(la.initiative, 20);
    });
  });
  test('the stat block editor is the door: the lair numbers and the In its lair box', () => {
    const html = H.renderToString(get('StatblockEditor'), { entity: dragon(), canEdit: true, onField: () => {} });
    assert.match(html, /aria-label="Legendary actions per round in its lair"/);
    assert.match(html, /aria-label="Legendary resistances per day in its lair"/);
    assert.match(html, /In its lair/);
    assert.match(html, /Lair action initiative <i>\(2014 stat blocks\)<\/i>/);
    const plain = H.renderToString(get('StatblockEditor'), { entity: { ...dragon(), legendaryActions: null, legendaryResistances: null }, canEdit: true, onField: () => {} });
    assert.doesNotMatch(plain, /In its lair/, 'only a creature with legendary uses has lair numbers');
  });
  test('inLair and the lair numbers are the GM\'s to write', () => {
    for (const f of ['inLair', 'gear']) {
      assert.equal(get('canPlayerWriteField')(f, { isDM: false, owns: true, sheetMode: 'edit' }).ok, false, f);
      assert.equal(get('canPlayerWriteField')(f, { isDM: true }).ok, true, f);
    }
  });
});

describe('Initiative scores (SRD 5.2.1, Rules Glossary, "Initiative")', () => {
  const mon = (o = {}) => ({ id: 'm', name: 'Wolf', type: 'Neutral Beast', conditions: [], stats: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, hp: { current: 11, max: 11 }, ...o });
  const pcE = (o = {}) => ({ id: 'p', name: 'Wren', type: 'PC', conditions: [], stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 9, max: 9 }, level: 1, classes: [], ...o });
  test('the score is 10 plus the modifier, +5 with advantage and -5 with disadvantage', () => {
    under(table('2024'), () => {
      assert.equal(get('initiativeScoreOf')(mon()), 12);
      assert.equal(get('initiativeScoreOf')(mon({ initiativeOverride: 5 })), 15, 'a printed modifier beside the DEX one');
      assert.equal(get('initiativeScoreOf')(mon({ surprised: true })), 7, 'surprised: disadvantage, -5');
      assert.equal(get('initiativeScoreOf')(mon({ conditions: ['Invisible'] })), 17, 'Invisible (2024): advantage, +5');
    });
  });
  test('only where the ruleset has scores, and only for whom the GM chose', () => {
    const st = (id, mode) => ({ ...table(id, { initiativeScores: mode }), entities: {} });
    under(st('2014', 'all'), () => { assert.equal(get('takesInitiativeScore')(st('2014', 'all'), mon()), false, 'SRD 5.1 has no Initiative score'); });
    under(st('2024', null), () => { assert.equal(get('takesInitiativeScore')(st('2024', null), mon()), false, 'the GM has not chosen it'); });
    under(st('2024', 'gm'), () => {
      assert.equal(get('takesInitiativeScore')(st('2024', 'gm'), mon()), true);
      assert.equal(get('takesInitiativeScore')(st('2024', 'gm'), pcE()), false, 'a player character rolls');
      assert.equal(get('takesInitiativeScore')(st('2024', 'gm'), { ...mon(), type: 'Familiar' }), false, 'a familiar rolls its own');
    });
    under(st('2024', 'all'), () => { assert.equal(get('takesInitiativeScore')(st('2024', 'all'), pcE()), true); });
  });
  test('a creature joining the order takes its score, and no player roll replaces it', () => {
    const base = { ...table('2024', { initiativeScores: 'gm' }), entities: { m: mon(), p: pcE() }, tokens: {}, chat: [], currentMapId: 'map',
      initiative: { active: true, entries: [], turn: 0, round: 1 } };
    let s = get('reducer')(base, { type: 'INIT_ADD', entityId: 'm' });
    s = get('reducer')(s, { type: 'INIT_ADD', entityId: 'p' });
    const m = s.initiative.entries.find(e => e.entityId === 'm'), p = s.initiative.entries.find(e => e.entityId === 'p');
    assert.deepEqual([m.roll, m.score, m.auto], [12, true, undefined]);
    assert.equal(p.auto, true, 'the player character rolled');
    const r = get('adjudicateInitiativeRoll')(s, new Set(['m']), { entityId: 'm', d20: 20 });
    assert.equal(r.ok, false);
    // at a 2014 table the same choice rolls
    const s14 = get('reducer')({ ...base, table: { rulesVersion: 'dnd5e-2014', initiativeScores: 'gm' } }, { type: 'INIT_ADD', entityId: 'm' });
    assert.equal(s14.initiative.entries[0].auto, true);
  });
  test('the tracker is the door: the choice shows at a 2024 table only, and Roll All uses it', () => {
    const st = (id) => ({ ...table(id, { initiativeScores: 'gm' }), entities: { m: mon() }, tokens: { t: { id: 't', entityId: 'm', mapId: 'map' } }, currentMapId: 'map',
      initiative: { active: false, entries: [], turn: 0, round: 1 } });
    const html = (id) => under(st(id), () => { get('setRenderRuleset')(st(id)); return H.renderToString(get('InitiativeTracker'), { state: st(id), dispatch: () => {}, mode: 'dm', onClose: () => {} }); });
    assert.match(html('2024'), /aria-label="Initiative scores"/);
    assert.match(html('2024'), /<option value="gm" selected="">Your creatures take their score<\/option>/);
    assert.doesNotMatch(html('2014'), /Initiative scores/);
    const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
    const start = SRC.indexOf('function InitiativeTracker(');
    assert.match(SRC.slice(start, start + 1600), /takesInitiativeScore\(state, e\)/, 'Roll All asks whose initiative is the score');
  });
  test('the stat block shows the 2024 Initiative entry: the modifier and the score', () => {
    const html = H.renderToString(get('StatblockEditor'), { entity: mon(), canEdit: true, onField: () => {} });
    assert.match(html, /Initiative \+2 \(12\)/);
    const card = (id) => under(table(id), () => { get('setRenderRuleset')(table(id)); return H.renderToString(get('EntityStatBlock'), { entity: { ...mon(), gear: ['Spear'], abilities: 'Pack Tactics.' } }); });
    assert.match(card('2024'), /\+2 \(12\)/);
    assert.doesNotMatch(card('2014'), /\(12\)/);
    assert.match(card('2014'), /Gear:<\/strong> Spear/);
    assert.match(card('2014'), /Pack Tactics/, 'a beast\'s stat block text shows to the GM');
  });
});

describe('Gear (SRD 5.2.1, Monsters, "Gear")', () => {
  test('a stat block\'s Gear is the GM\'s: a player is not sent it, unless the creature is theirs', () => {
    const e = { ...P('srd24:guard').entity, id: 'g' };
    const seen = get('sanitizeEntityForPlayer')(e, {});
    assert.equal('gear' in seen, false);
    assert.deepEqual(J(get('sanitizeEntityForPlayer')(e, { isOwned: true }).gear), ['Chain Shirt', 'Shield', 'Spear']);
    const html = H.renderToString(get('StatblockEditor'), { entity: e, canEdit: true, onField: () => {} });
    assert.match(html, /aria-label="Gear"[^>]*value="Chain Shirt, Shield, Spear"/);
    assert.deepEqual(J(get('statblockGearOf')({ gear: 'Rope, Torch' })), ['Rope', 'Torch'], 'typed text reads as a list');
  });
});

describe('Wild Shape offers the druid\'s edition of a beast', () => {
  const druid = (ruleset) => ({ id: 'p', name: 'Moss', type: 'PC', conditions: [], ruleset, class: 'Druid', level: 4, classes: [{ class: 'Druid', level: 4 }],
    stats: { str: 10, dex: 12, con: 12, int: 10, wis: 16, cha: 10 }, hp: { current: 30, max: 30 }, tempEffects: [], resources: {} });
  const ids = (tableId, ruleset) => { const st = { ...table(tableId), entities: { p: druid(ruleset) } };
    return under(st, () => get('wildShapeForms')(st, st.entities.p).map(f => f.id)); };
  test('one boar, the SRD 5.2.1 one for a 2024 druid and the SRD 5.1 one for a 2014 druid', () => {
    const d24 = ids('2024', '2024'), d14 = ids('2014', '2014'), mixed = ids('2024', '2014');
    assert.ok(d24.includes('srd24:boar') && !d24.includes('builtin:boar'));
    assert.ok(d14.includes('builtin:boar') && !d14.includes('srd24:boar'));
    assert.ok(mixed.includes('builtin:boar') && !mixed.includes('srd24:boar'), 'a 2014 druid at a 2024 table keeps its own');
    assert.ok(d24.includes('srd24:wolf'), 'the 2024 wolf is a Beast by its type');
    assert.ok(d14.includes('builtin:cat') && d14.includes('srd:cat'), 'two 2014 cats of one name both stay');
  });
});
