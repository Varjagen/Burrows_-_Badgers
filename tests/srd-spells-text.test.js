'use strict';
// v26.154: EVERY BUILT-IN SPELL AGAINST ITS PRINTED ENTRY (Spell plan PR 10a,
// CONTRACT 11ot).
//
// tests/fixtures/srd-spells.json holds the spell entries of SRD 5.1 and SRD
// 5.2.1 (CC-BY-4.0, see LICENSE-SRD.md), as converted to Markdown by the
// ttrpg_srd_markdown project. Each built-in is checked against the entry of
// its own edition, citing it as "SRD 5.x, Spells, <name>": a 2014 record
// against SRD 5.1, a 2024 record against SRD 5.2.1, and a record for both
// rulesets against both (which is what lets it be one record). Checked: the
// level, school, class list, casting time, ritual tag, range, the V, S and M
// components and a material's gold cost, concentration and duration, and,
// where the record deals damage or calls for a save, the first damage dice
// and type and the save's ability in the text.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const SCHEMA = require(path.join(__dirname, '..', 'spell-schema.js'));
const G = require(path.join(__dirname, '..', 'game-data.js'));
const SRD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'srd-spells.json'), 'utf8'));
const LIB = G.SPELL_LIBRARY;
const edOf = (r) => r.edition || r.rulesVersion;
const keysOf = (r) => edOf(r) === 'shared' ? ['5.1', '5.2.1'] : edOf(r) === '2024' ? ['5.2.1'] : ['5.1'];
const cite = (key, name) => `SRD ${key}, Spells, ${name}`;

// ---- the printed header, read as the record writes it ----------------------
function printedTime(s) {
  const ritual = /or Ritual/i.test(s);
  // v26.156: Plant Growth, "Action or 8 hours" (SRD 5.1) and "Action
  // (Overgrowth) or 8 hours (Enrichment)" (SRD 5.2.1): the record is cast
  // as an action, the 8 hour form being the GM's (11ov)
  const base = String(s).replace(/\s*or Ritual/i, '').trim().replace(/^Action \(\w+\) or .*$|^Action or \d+ hours?$/i, 'Action');
  if (/^Bonus Action/i.test(base)) return { type: 'bonus', amount: 1, ritual };
  if (/^Reaction/i.test(base)) return { type: 'reaction', amount: 1, ritual };
  if (/^Action$/i.test(base)) return { type: 'action', amount: 1, ritual };
  const m = base.match(/^(\d+) (minute|hour)s?$/i);
  if (m) return { type: 'time', amount: Number(m[1]), unit: m[2].toLowerCase(), ritual };
  throw new Error(`a casting time this test cannot read: ${s}`);
}
function printedRange(s) {
  if (/^Self/i.test(s)) { const m = s.match(/(\d+)-foot/); return m ? Number(m[1]) : 0; }
  if (/^Touch/i.test(s)) return 5;
  const ft = s.match(/^(\d+) feet/); if (ft) return Number(ft[1]);
  const mi = s.match(/^(\d+) miles?/); if (mi) return Number(mi[1]) * 5280;
  if (/^(Sight|Unlimited|Special)/i.test(s)) return null;
  throw new Error(`a range this test cannot read: ${s}`);
}
function printedComponents(s) {
  const c = String(s);
  const out = { verbal: /(^|, )V(,|$| )/.test(c), somatic: /(^|, )S(,|$| )/.test(c), material: /(^|, )M \(/.test(c), goldCost: 0 };
  if (out.material) {
    const d = c.slice(c.indexOf('M (') + 3, c.lastIndexOf(')'));
    const gp = d.match(/(\d[\d,]*)\+ GP/i) || d.match(/worth at least (\d[\d,]*) gp/i) || d.match(/(\d[\d,]*) gp worth/i) || d.match(/worth (\d[\d,]*) gp/i);   // v26.156: "diamonds worth 300 gp" (Revivify, SRD 5.1)
    out.goldCost = gp ? Number(gp[1].replace(/,/g, '')) : 0;
  }
  return out;
}
const ABILITY = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };
// The 52 built-ins of v26.106 differ from SRD 5.1 here, and did before this
// test: classes from outside the SRD (the Artificer, and two lists the SRD
// does not give), and the range convention of an early release (a Self spell
// whose range is the reach it acts at, Mage Armor at 0). Pinned, so the list
// cannot grow; fixing them changes what a 2014 table allows, which is the
// GM's call (REMAINING-ISSUES). Every record of Spell plan PRs 10a to 10c is
// held to the text with no exception.
const OLD_DEVIATIONS = {
  'Grease': ['class list'], 'Guidance': ['class list'], 'Poison Spray': ['class list'], 'Cure Wounds': ['class list'],
  'Faerie Fire': ['class list'], 'Web': ['class list'], 'Aid': ['class list'],
  'Mass Healing Word': ['class list'], 'Darkness': ['somatic component'],
  'Produce Flame': ['range'], 'Thunderwave': ['range'], 'Mage Armor': ['range'], 'Vampiric Touch': ['class list', 'range'],
};
const isOld = (r) => LIB.indexOf(r) < 52;
const TIME_UNIT = { minute: 'minute', minutes: 'minute', hour: 'hour', hours: 'hour' };

describe('every built-in spell matches its entry in the SRD of its edition', () => {
  test('the old deviations are only the ones pinned', () => {
    for (const n of Object.keys(OLD_DEVIATIONS)) assert.ok(LIB.slice(0, 52).some(r => r.name === n), n);
  });
  test('each built-in has an entry there: none is written from memory', () => {
    for (const r of LIB) for (const k of keysOf(r)) assert.ok(SRD[k][r.name], `${r.name} (${edOf(r)}) has no entry in ${cite(k, r.name)}`);
  });
  for (const r of LIB) {
    for (const k of keysOf(r)) {
      test(`${r.name} (${edOf(r)}): ${cite(k, r.name)}`, () => {
        const e = SRD[k][r.name];
        const c = r.casting || {};
        assert.equal(r.level, e.level, 'level');
        assert.equal(r.school, e.school, 'school');
        const may = (what) => isOld(r) && (OLD_DEVIATIONS[r.name] || []).includes(what);
        if (!may('class list')) assert.deepEqual([...r.classes].sort(), [...e.classes].sort(), 'class list');
        const t = printedTime(e.castingTime);
        assert.equal(c.time.type, t.type, 'casting time');
        assert.equal(Number(c.time.amount), t.amount, 'casting time amount');
        if (t.unit) assert.equal(TIME_UNIT[c.time.unit], t.unit, 'casting time unit');
        assert.equal(!!c.ritual, t.ritual, 'ritual tag');
        const range = printedRange(e.range);
        // a Self spell whose area starts at the caster has the area's size as
        // its range (the convention of every built-in), and one held in the
        // hand the reach it is hurled at
        const selfArea = /^Self/i.test(e.range) ? (r.areas || [])[0] : null;
        const held = (r.effects || []).find(x => x.legacy?.heldAction)?.legacy.heldAction;
        // v26.156: and one that makes a melee spell attack its reach, 5 ft
        // (Vampiric Touch, as the 2014 built-in did) (11ov)
        const reach = /^Self/i.test(e.range) && r.resolution?.melee && r.resolution?.attack ? 5 : null;
        const ok = [range, selfArea ? selfArea.size : null, /^Self/i.test(e.range) && held ? held.rangeFt : null, reach];
        if (range != null && !may('range')) assert.ok(ok.includes(c.range), `range ${c.range} (printed "${e.range}")`);
        const p = printedComponents(e.components);
        for (const x of ['verbal', 'somatic', 'material']) if (!may(`${x} component`)) assert.equal(!!c.components[x], p[x], `${x} component`);
        assert.equal(Number(c.components.goldCost) || 0, p.goldCost, 'the material\'s gold cost');
        if (p.goldCost > 0) assert.ok(c.components.materialItem?.key, 'a costly material names its item');
        assert.equal(!!c.concentration, /^Concentration/i.test(e.duration), `concentration (printed "${e.duration}")`);
        // damage and save, where the record has them
        const dmg = (r.effects || []).find(x => x.kind === 'damage');
        const txt = e.text.replace(/\*\*|_/g, '');
        if (dmg && dmg.parts[0]?.count > 0) {
          // "2d6 Fire damage", "1d4 + 1 Force damage", or "3d8 damage of a type
          // you choose" (a chosen type: the dice are checked)
          const m = txt.match(/(\d+)d(\d+)(?: \+ (\d+))? (?:(\w+) damage|damage of)|base damage is (\d+)d(\d+)|(\w+) damage equal to (\d+)d(\d+) (?:\+|plus) your spellcasting ability modifier/);
          assert.ok(m, 'the text names the damage');
          if (m[5]) { m[1] = m[5]; m[2] = m[6]; }   // Delayed Blast Fireball: "The spell's base damage is 12d6"
          // v26.155: "Force damage equal to 1d8 + your spellcasting ability
          // modifier" (Spiritual Weapon; Flame Blade, SRD 5.2.1): the record
          // adds the modifier when cast (11ou)
          if (m[7]) { m[4] = m[7]; m[1] = m[8]; m[2] = m[9]; assert.equal(dmg.addSpellMod, true, 'the record adds the spellcasting modifier'); }
          const any = (dmg.parts || []).some(pt => pt.count === Number(m[1]) && pt.sides === Number(m[2])
            && (!m[3] || Number(pt.flat) === Number(m[3])) && (!m[4] || pt.type.toLowerCase() === m[4].toLowerCase()));
          assert.ok(any, `the first damage the text names, ${m[0]}, is one of the record's parts`);
        }
        if (r.resolution?.save?.on) {
          // v26.156: one of the saves the text names (Conjure Animals 2024
          // gives Advantage on Strength saves before its Dexterity save) (11ov)
          const named = [...txt.matchAll(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/g)].map(x => ABILITY[x[1]]);
          assert.ok(named.length, 'the text names the save');
          assert.ok(named.includes(r.resolution.save.ability), `the save (${r.resolution.save.ability}; the text names ${named.join(', ')})`);
        }
      });
    }
  }
});

describe('a record for both rulesets is one both SRDs word alike', () => {
  test('its header is the same in SRD 5.1 and SRD 5.2.1', () => {
    for (const r of LIB.filter(x => edOf(x) === 'shared')) {
      const a = SRD['5.1'][r.name], b = SRD['5.2.1'][r.name];
      assert.equal(a.level, b.level, r.name);
      assert.equal(a.school, b.school, r.name);
      assert.deepEqual([...a.classes].sort(), [...b.classes].sort(), `${r.name}: the class lists`);
      assert.deepEqual(printedComponents(a.components), printedComponents(b.components), `${r.name}: components`);
      assert.equal(/^Concentration/i.test(a.duration), /^Concentration/i.test(b.duration), `${r.name}: concentration`);
    }
  });
  test('and a spell in both SRDs that differs has a record for each', () => {
    const names = new Set(LIB.map(r => r.name));
    for (const n of names) {
      const recs = LIB.filter(r => r.name === n);
      if (recs.some(r => edOf(r) === 'shared')) { assert.equal(recs.length, 1, `${n}: one record`); continue; }
      const in51 = !!SRD['5.1'][n], in521 = !!SRD['5.2.1'][n], lvl = (SRD['5.2.1'][n] || SRD['5.1'][n]).level;
      if (lvl > 3) continue;   // levels 4 and up get their 2024 records in Spell plan PRs 11 and 12 (v26.155: 10b did level 2; v26.156: 10c level 3)
      if (in51) assert.ok(recs.some(r => edOf(r) === '2014'), `${n}: a 2014 record`);
      if (in521) assert.ok(recs.some(r => edOf(r) === '2024'), `${n}: a 2024 record`);
    }
  });
});

describe('the bands of Spell plan PRs 10a to 10c are complete', () => {
  test('every spell of levels 0 to 3 of SRD 5.1 has a 2014 record, and of SRD 5.2.1 a 2024 record', () => {
    for (const [k, ed] of [['5.1', '2014'], ['5.2.1', '2024']]) {
      for (const [n, e] of Object.entries(SRD[k])) {
        if (e.level > 3) continue;   // v26.155: and level 2 (Spell plan PR 10b, 11ou); v26.156: and 3 (10c, 11ov)
        assert.ok(LIB.some(r => r.name === n && (edOf(r) === ed || edOf(r) === 'shared')), `${cite(k, n)} has no record`);
      }
    }
  });
  test('the description is the printed text (house dashes aside), not a summary from memory', () => {
    const norm = (t) => String(t).replace(/\*\*|_|\*/g, '').replace(/\s+/g, ' ').replace(/[^A-Za-z0-9]+/g, ' ').trim().toLowerCase();
    for (const r of LIB.slice(52)) {
      const k = keysOf(r)[0];
      const words = norm(SRD[k][r.name].text).split(' ').slice(0, 12).join(' ');
      assert.ok(norm(r.description).startsWith(words), `${r.name}: the description opens as ${cite(k, r.name)} does`);
    }
  });
  // v26.156: the fixture's section headings ("## Level 3 Spells") ran into
  // the last entry of each level; three descriptions carried one (11ov)
  test('no description carries a heading of the SRD text', () => {
    for (const r of LIB) assert.doesNotMatch(String(r.description || ''), /(^|\n)#+ /, r.name);
  });
  test('each clause the engine does not apply is a step the GM is told of', () => {
    for (const r of LIB.slice(52)) {
      for (const e of (r.effects || []).filter(x => x.kind === 'text')) {
        if (e.legacy) { assert.equal(e.text, SCHEMA.SPELL_TEXT_FIELDS[Object.keys(e.legacy)[0]](Object.values(e.legacy)[0]), `${r.name}: the clause's own words`); continue; }
        assert.match(e.text, /The GM applies it\.$|The GM rules on it\.$/, `${r.name}: "${e.text.slice(0, 60)}" says who applies it`);
      }
    }
  });
});
