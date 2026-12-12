'use strict';
// v26.137, Spell 6a: lingering spell effects (CONTRACT 11oc).
//
// The rules, checked against the SRD text, the same in both editions:
//   Hold Person  SRD 5.1, Spells, "Hold Person"; SRD 5.2.1, Spells, "Hold
//                Person": a Humanoid fails a WIS save and is Paralyzed for
//                the duration (concentration, up to 1 minute); at the end of
//                each of its turns it repeats the save, and on a success the
//                spell ends on it.
//   Shield       SRD 5.1 and 5.2.1, Spells, "Shield": a reaction; until the
//                start of your next turn you have +5 AC.
//   Haste        SRD 5.1 and 5.2.1, Spells, "Haste": concentration; speed
//                doubled, +2 AC, advantage on Dexterity saves, one extra
//                limited action. When it ends the target cannot move or act
//                until after its next turn (2014) / is Incapacitated with
//                speed 0 until the end of its next turn (2024).
// Every test runs under both rulesets, through the table's own context.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
// a fixed d20 face for every call
const face = (n) => () => (n - 1) / 20 + 0.001;
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), prepared: true });
const FOCUS = { id: 'f', name: 'Orb', type: 'focus', focus: 'arcane focus', equipped: true };

const world = (id, { c = {}, o = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = {
    c: { id: 'c', name: 'Wren', type: 'PC', class: 'Wizard', level: 5, classes: [{ class: 'Wizard', level: 5 }],
      stats: { int: 16, dex: 12, wis: 10 }, conditions: [], hp: { current: 30, max: 30 }, spellSlotsUsed: {}, items: [FOCUS],
      economy: A.baseEconomy(), spellbook: [LIB('Hold Person'), LIB('Shield'), LIB('Haste')], speed: 30, ...c },
    o: { id: 'o', name: 'Bandit', type: 'NPC', creatureType: 'humanoid', conditions: [], hp: { current: 20, max: 20 }, ac: 12,
      stats: { wis: 8, dex: 12 }, economy: A.baseEconomy(), speed: 30, ...o },
  };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 100, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'c' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const under = (st, fn) => get('withTableRules')(st, fn);
const spellId = (st, name) => st.entities.c.spellbook.find(s => s.name === name).id;
const cast = (st, name, targetIds = [], rng = face(10)) =>
  A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: spellId(st, name), isDM: true, targetIds }, rng });
const advance = (st, rng = face(10)) => A.reducer(st, { type: 'INIT_ADVANCE', rng });
const lastLine = (st) => (st.chat || []).slice(-1)[0]?.text || '';

// Hold Person, landed through the direct path the area screen and the sheet use
const heldBy = (id, { o = {} } = {}) => {
  let st = world(id, { o });
  st = cast(st, 'Hold Person', []);            // concentration and the slot, no target yet
  const spell = st.entities.c.spellbook.find(s => s.name === 'Hold Person');
  const acts = under(st, () => A.spellConditionActions(spell, st.entities.o, 'Paralyzed',
    { state: st, sourceId: 'c', instanceId: st.entities.c.concentrationInstanceId || null }));
  for (const a of acts) st = A.reducer(st, a);
  return st;
};
const holdRecord = (st) => (st.entities.o.tempEffects || []).find(t => t.condition === 'Paralyzed');

describe('Hold Person: the repeat save', () => {
  test('the condition records its repeat save, fixed at the cast: WIS, the caster\'s DC, at the end of its turns', () => {
    for (const id of IDS) {
      const st = heldBy(id);
      const t = holdRecord(st);
      assert.ok(st.entities.o.conditions.includes('Paralyzed'), id);
      const dc = under(st, () => A.spellSaveDcOf(st.entities.c));
      assert.deepEqual(J(t.repeatSave), { ability: 'wis', dc, at: 'end', sourceId: 'c', spellName: 'Hold Person' }, id);
      assert.equal(t.concentration, true, `${id}: concentration holds it`);
      assert.equal(t.rules, id, `${id}: stamped with the edition it was cast under`);
    }
  });
  test('a failed repeat save keeps it; a success ends it on the creature, logged with the DC and the roll', () => {
    for (const id of IDS) {
      const st = heldBy(id);
      const t = holdRecord(st);
      const fail = A.reducer(st, { type: 'TEMP_EFFECT_REPEAT_SAVE', entityId: 'o', effectId: t.id, rng: face(2) });
      assert.ok(fail.entities.o.conditions.includes('Paralyzed'), id);
      assert.ok(holdRecord(fail), id);
      assert.match(lastLine(fail), /fails to shake off Hold Person \(WIS save DC \d+: \d+ \(d20 2\)\)/, id);
      const ok = A.reducer(st, { type: 'TEMP_EFFECT_REPEAT_SAVE', entityId: 'o', effectId: t.id, rng: face(20) });
      assert.ok(!ok.entities.o.conditions.includes('Paralyzed'), `${id}: no longer paralysed`);
      assert.equal(holdRecord(ok), undefined, `${id}: the effect is gone`);
      assert.match(lastLine(ok), /shakes off Hold Person/, id);
    }
  });
  test('the turn order rolls it at the end of the held creature\'s turn, and not at its start', () => {
    for (const id of IDS) {
      let st = heldBy(id);
      st = advance(st, face(20));                // Wren's turn ends: not the bandit's save
      assert.ok(st.entities.o.conditions.includes('Paralyzed'), `${id}: the start of its turn rolls nothing`);
      st = advance(st, face(20));                // the bandit's turn ends: it saves on a 20
      assert.ok(!st.entities.o.conditions.includes('Paralyzed'), `${id}: saved at the end of its turn`);
      assert.equal(holdRecord(st), undefined, id);
    }
  });
  test('a creature with Legendary Resistance is asked before the failure stands', () => {
    for (const id of IDS) {
      const st = heldBy(id, { o: { legendaryResistances: { max: 3, used: 0 } } });
      const t = holdRecord(st);
      const parked = A.reducer(st, { type: 'TEMP_EFFECT_REPEAT_SAVE', entityId: 'o', effectId: t.id, rng: face(2) });
      assert.equal(parked.pendingLegendaryResistance.length, 1, id);
      const used = A.reducer(parked, { type: 'LEGENDARY_RESISTANCE_DECIDE', id: parked.pendingLegendaryResistance[0].id, use: true });
      assert.ok(!used.entities.o.conditions.includes('Paralyzed'), `${id}: it chose to succeed`);
      assert.equal(used.entities.o.legendaryResistances.used, 1, id);
    }
  });
  test('when concentration ends, the paralysis and its record end with it', () => {
    for (const id of IDS) {
      const st = heldBy(id);
      const out = A.reducer(st, { type: 'CONCENTRATION_DROP', casterId: 'c' });
      assert.ok(!out.entities.o.conditions.includes('Paralyzed'), id);
      assert.equal(holdRecord(out), undefined, id);
    }
  });
  test('the attack card path carries the repeat save too', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'Hold Person', ['o']);
      const atk = st.activeAttack;
      assert.ok(atk, `${id}: the save goes through the attack card`);
      assert.equal(atk.lingering.repeatSave.ability, 'wis', id);
      assert.equal(atk.lingering.concentration, true, id);
    }
  });
});

describe('the attack card lands the repeat save on the creature', () => {
  const React = H.React;
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  test('a failed save through the card leaves a record that repeats the save', () => {
    for (const id of IDS) {
      let landed = null;
      for (let attempt = 0; attempt < 30 && !landed; attempt += 1) {
        const initial = cast(world(id), 'Hold Person', ['o']);
        let latest = initial;
        const Host = () => {
          const [s, d] = React.useReducer(A.reducer, initial);
          latest = s;
          return under(s, () => React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' }));
        };
        under(initial, () => H.withFakeTimers(({ tick }) => {
          const tree = H.renderTree(Host, {});
          for (let i = 0; i < 8; i += 1) {
            tick(1000);
            const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
            const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
            if (apply) { H.act(() => { apply.props.onClick(); }); break; }
            const roll = buttons.find(b => /Roll/.test(label(b)));
            if (roll) H.act(() => { roll.props.onClick(); });
          }
          tree.unmount();
        }));
        if ((latest.entities.o.conditions || []).includes('Paralyzed')) landed = latest;
      }
      assert.ok(landed, `${id}: thirty casts and the bandit (WIS 8) never failed`);
      const t = holdRecord(landed);
      assert.equal(t.repeatSave.ability, 'wis', id);
      assert.equal(t.concentration, true, id);
      const ok = A.reducer(landed, { type: 'TEMP_EFFECT_REPEAT_SAVE', entityId: 'o', effectId: t.id, rng: face(20) });
      assert.ok(!ok.entities.o.conditions.includes('Paralyzed'), id);
    }
  });
});

describe('Shield: +5 AC until the start of the caster\'s next turn', () => {
  test('cast, the caster\'s AC rises by 5 and the log says so', () => {
    for (const id of IDS) {
      const st = world(id);
      const before = under(st, () => A.resolveArmorClass(st.entities.c).ac);
      const out = cast(st, 'Shield');
      const after = under(out, () => A.resolveArmorClass(out.entities.c).ac);
      assert.equal(after, before + 5, id);
      assert.match(lastLine(out), new RegExp(`Shield, \\+5 AC \\(AC ${after}\\), until the start of its caster`), id);
      assert.equal(out.entities.c.tempEffects[0].rules, id, `${id}: the edition stamp`);
    }
  });
  test('it lasts through the other creature\'s turn and ends as the caster\'s next turn starts', () => {
    for (const id of IDS) {
      let st = world(id);
      const base = under(st, () => A.resolveArmorClass(st.entities.c).ac);
      st = cast(st, 'Shield');
      st = advance(st);                          // the bandit's turn starts
      assert.equal(under(st, () => A.resolveArmorClass(st.entities.c).ac), base + 5, `${id}: still up on the bandit's turn`);
      st = advance(st);                          // Wren's next turn starts
      assert.equal(under(st, () => A.resolveArmorClass(st.entities.c).ac), base, `${id}: gone`);
      assert.equal((st.entities.c.tempEffects || []).length, 0, id);
    }
  });
});

describe('Haste: +2 AC, double speed, advantage on DEX saves, then lethargy', () => {
  test('cast on the bandit: AC, speed and the DEX save only', () => {
    for (const id of IDS) {
      const st = world(id);
      const out = cast(st, 'Haste', ['o']);
      const o = out.entities.o;
      assert.equal(under(out, () => A.resolveArmorClass(o).ac), under(st, () => A.resolveArmorClass(st.entities.o).ac) + 2, id);
      assert.equal(under(out, () => A.conditionSpeedProfile(o).speedMultiplier), 2, id);
      assert.equal(under(out, () => A.moveBudget(o, {}).budgetFt), 2 * under(st, () => A.moveBudget(st.entities.o, {}).budgetFt), id);
      assert.equal(under(out, () => A.entitySaveAdvMode(o, 'dex')), 'advantage', id);
      assert.equal(under(out, () => A.entitySaveAdvMode(o, 'wis')), 'normal', `${id}: Dexterity only`);
      const ctx = under(out, () => A.conditionRollContext(out, { kind: 'save', actorId: 'o', ability: 'wis' }));
      assert.ok(!(ctx.reasons || []).some(r => /Haste/.test(r)), `${id}: the save engine agrees`);
      assert.equal(o.tempEffects[0].extraAction, 'limited', `${id}: the extra action is carried as a label`);
    }
  });
  test('applied twice to one creature, it does not stack', () => {
    for (const id of IDS) {
      const st = world(id);
      const apply = (s) => A.reducer(s, { type: 'SPELL_OVERLAY_APPLY', casterId: 'c', spell: LIB('Haste'), targetIds: ['o'] });
      const twice = apply(apply(st));
      assert.equal(twice.entities.o.tempEffects.filter(t => t.name === 'Haste').length, 1, id);
      assert.equal(under(twice, () => A.resolveArmorClass(twice.entities.o).ac), under(st, () => A.resolveArmorClass(st.entities.o).ac) + 2, id);
    }
  });
  test('recast, the first Haste ends (one concentration) and its lethargy lands', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Haste', ['o']);
      // a fresh action, and (2024) a fresh turn's slot
      st = { ...st, entities: { ...st.entities, c: { ...st.entities.c, economy: A.baseEconomy(), slotSpellTurn: undefined } } };
      st = cast(st, 'Haste', ['o']);
      assert.equal(st.lastCastResult.ok, true, id);
      assert.equal(st.entities.o.tempEffects.filter(t => t.name === 'Haste').length, 1, id);
      assert.ok(st.entities.o.conditions.includes('Incapacitated'), id);
    }
  });
  test('concentration ends: the overlay goes and lethargy holds the creature until the end of its next turn', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Haste', ['o']);
      st = A.reducer(st, { type: 'CONCENTRATION_DROP', casterId: 'c' });
      const o = st.entities.o;
      assert.ok(!o.tempEffects.some(t => t.name === 'Haste'), id);
      assert.ok(o.conditions.includes('Incapacitated'), `${id}: lethargy`);
      assert.equal(under(st, () => A.conditionSpeedProfile(o).speedMultiplier), 0, `${id}: speed 0`);
      assert.match(lastLine(st), /Haste ends\. Haste lethargy, Incapacitated, speed 0 until the end of its next turn/, id);
      st = advance(st);                          // the bandit's turn
      assert.ok(st.entities.o.conditions.includes('Incapacitated'), `${id}: through its turn`);
      st = advance(st);                          // its turn ends
      assert.ok(!st.entities.o.conditions.includes('Incapacitated'), `${id}: over after its next turn`);
      assert.equal(under(st, () => A.conditionSpeedProfile(st.entities.o).speedMultiplier), 1, id);
    }
  });
});

describe('the spell text says what is automated', () => {
  test('Shield and Haste say they apply when cast; Guidance still names the GM', () => {
    const txt = (n) => A.STANDARD_SPELLS.find(s => s.name === n).effects.find(e => e.kind === 'text').text;
    assert.match(txt('Shield'), /Applied when cast\./);
    assert.match(txt('Haste'), /Applied when cast; the GM rules on the extra action/);
    assert.match(txt('Guidance'), /The GM applies it\./);
    // and the generator agrees with the stored library text
    const bt = get('SPELL_TEXT_FIELDS').grantsBonus;
    for (const n of ['Shield', 'Haste', 'Guidance']) assert.equal(bt(LIB(n).grantsBonus), txt(n), n);
  });
  test('a save advantage with no ability list still covers every save (records written before)', () => {
    assert.equal(A.tempSaveAdvApplies({ saveAdv: 'adv' }, 'wis'), true);
    assert.equal(A.tempSaveAdvApplies({ saveAdv: 'adv', saveAdvAbilities: ['dex'] }, 'wis'), false);
    assert.equal(A.tempSaveAdvApplies({ saveAdv: 'adv', saveAdvAbilities: ['dex'] }, 'DEX'), true);
    assert.equal(A.tempSpeedMultiplier({ tempEffects: [{ speedMultiplier: 2 }, { name: 'x' }] }), 2);
  });
});

describe('the GM sees and ends them from the creature\'s Active effects', () => {
  test('the rows say what each does and how long it lasts', () => {
    for (const id of IDS) {
      const held = heldBy(id);
      const rows = under(held, () => A.activeEffectRows(held.entities.o, held));
      const hold = rows.find(r => r.name === 'Hold Person');
      const dc = under(held, () => A.spellSaveDcOf(held.entities.c));
      assert.equal(hold.detail, `WIS save DC ${dc} at the end of each turn`, id);
      assert.equal(A.effectDurationLabel(hold.source), '10 turns', id);
      const hasted = cast(world(id), 'Haste', ['o']);
      const h = under(hasted, () => A.activeEffectRows(hasted.entities.o, hasted)).find(r => r.name === 'Haste');
      assert.equal(h.detail, '+2 AC, speed x2, advantage on DEX saves, one extra limited action (GM rules)', id);
      assert.equal(A.effectDurationLabel(h.source), 'concentration', id);
      const shielded = cast(world(id), 'Shield');
      const sh = under(shielded, () => A.activeEffectRows(shielded.entities.c, shielded)).find(r => r.name === 'Shield');
      assert.equal(A.effectDurationLabel(sh.source), 'to next turn', id);
    }
  });
  test('End on Hold Person lifts the paralysis with the record', () => {
    for (const id of IDS) {
      const st = heldBy(id);
      const out = A.reducer(st, { type: 'EFFECT_REMOVE', id: 'o', effectId: holdRecord(st).id });
      assert.equal(holdRecord(out), undefined, id);
      assert.ok(!out.entities.o.conditions.includes('Paralyzed'), id);
      assert.match(lastLine(out), /Bandit: Hold Person ends\./, id);
    }
  });
});

describe('a caster can aim a helpful spell at itself', () => {
  test('the target list offers the caster for Haste, and not for Hold Person', () => {
    for (const id of IDS) {
      const st = world(id);
      const names = (spellName) => {
        const spell = st.entities.c.spellbook.find(s => s.name === spellName);
        const ctx = under(st, () => A.targetingContextForSpell(st, { casterId: 'c', spell, castLevel: spell.level }));
        const html = under(st, () => H.renderToString(get('TargetList'), { state: st, ctx, onRemove: () => {}, onAdd: () => {}, showCandidates: true }));
        return [...html.matchAll(/wf-candidate-name">([^<]+)</g)].map(m => m[1]);
      };
      assert.ok(names('Haste').includes('Wren'), `${id}: Haste lists the caster`);
      assert.ok(names('Haste').includes('Bandit'), id);
      assert.ok(!names('Hold Person').includes('Wren'), `${id}: a harmful spell does not`);
    }
  });
});
