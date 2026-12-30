// spell-schema.js - the spell record, schema v3 (v26.107, CONTRACT 11my).
//
// A spell is written as blocks: casting, targeting, areas, resolution and a
// list of effects. No field names a spell. Until each part of the engine reads
// the blocks itself, `compileSpellV3` turns them into the flat fields the
// engine reads today (dmg, heal, effect, area, zone, summon, modifiers ...),
// and a stored record carries both: the blocks, and the fields compiled from
// them. The blocks are the authority; `spellRecordFromV3` is the only way a
// record is built, so the two cannot disagree.
//
// `spellV3FromV2` reads an older record. It is exact: compiling what it gives
// returns the old record, field for field, apart from `schemaVersion`. A value
// the blocks have no place for is kept, never dropped: a field the engine does
// not act on becomes a `text` effect (a step the GM adjudicates) holding the
// old value, and a value that only the old editor used (a damage block that is
// switched off) is kept in `form`.
//
// Loaded before game-data.js and app.compiled.js; plain script, no JSX.
/* eslint-disable no-var */
var SPELL_SCHEMA_VERSION = 3;
var SPELL_V3_BLOCK_KEYS = ['casting', 'targeting', 'areas', 'resolution', 'effects', 'upcast', 'form'];
// fields both shapes hold at the top level, unchanged
var SPELL_META_KEYS = ['id', 'name', 'schemaVersion', 'rulesVersion', 'edition', 'level', 'school', 'classes', 'subclasses',
  'description', 'color', 'prepared', 'uses', 'consumes', 'gmNotes', 'source'];
var SPELL_EFFECT_KINDS = ['damage', 'heal', 'lifeSteal', 'status', 'hazard', 'zone', 'summon', 'modifier', 'teleport', 'text'];
// old field -> [block, key]
var SPELL_CASTING_FIELDS = { castingTime: 'time', reactionTrigger: 'reactionTrigger', ritual: 'ritual', components: 'components',
  range: 'range', duration: 'duration', durationHours: 'durationHours', concentration: 'concentration' };
var SPELL_TARGETING_FIELDS = { targetType: 'kind', targets: 'count', allowRepeatTargets: 'allowRepeat', separateTargets: 'separate',
  requiresSight: 'mustSee', requiresLineOfEffect: 'lineOfEffect', targetRestriction: 'restriction', darts: 'instances',
  targetExcludeTypes: 'excludeTypes' };   // v26.110 (11nb)
var SPELL_RESOLUTION_FIELDS = { toHit: 'attack', save: 'save', autoHit: 'auto', spellMelee: 'melee' };
// v26.148: and what the zone does beyond its damage (CONTRACT 11on):
//   noSave          the zone's damage has no save (Wall of Fire), though the
//                   spell's first damage does
//   damagingSideFt  a wall hurts on one side only, chosen at the cast: a
//                   creature ending its turn within this many feet of it
//   light           { brightFt, dimFt }: light the zone sheds from its centre
var SPELL_AREA_LINGER_KEYS = ['linger', 'turns', 'onEntry', 'perTurn', 'endTurn', 'noSave', 'damagingSideFt', 'light'];
// v26.110: the shapes an area may take, and what an area may say about
// itself beyond its shape and size (CONTRACT 11nb):
//   emanation     the area moves with the creature it starts from, which it
//                 does not affect
//   exempt        { choose: 'any' | n }: the caster spares creatures in it
//   drift         { ft, away: 'caster' }: at the start of the caster's turn
//                 the area moves that far away from the caster
//   count         several areas of this shape in one cast (1 to 20)
//   alternatives  other forms the caster may pick when casting
// app.js's AREA_SHAPES must list the same shapes (a test checks).
var SPELL_AREA_SHAPES = ['sphere', 'cylinder', 'cube', 'cone', 'line', 'emanation', 'ring', 'hemisphere'];
var SPELL_AREA_COUNT_MAX = 20;
var SPELL_AREA_ALTERNATIVES_MAX = 4;
// creature types a spell may be limited to or exclude (SRD 5.1 and 5.2)
var SPELL_CREATURE_TYPES = ['aberration', 'beast', 'celestial', 'construct', 'dragon', 'elemental', 'fey', 'fiend',
  'giant', 'humanoid', 'monstrosity', 'ooze', 'plant', 'undead'];
// Fields the engine carries but does not act on. Each becomes a text effect,
// so the GM sees the clause instead of it doing nothing. (The later releases
// that automate each clause replace its text effect.)
var SPELL_TEXT_FIELDS = {
  humanoidOnly: function () { return 'Only a humanoid can be affected. The GM checks the target.'; },
  repeatSave: function (v) { return 'The target repeats the ' + String((v && v.ability) || 'saving').toUpperCase() + ' save at the ' + ((v && v.at) || 'end') + ' of each of its turns. The GM rolls it.'; },
  casterChoosesExempt: function () { return 'The caster may choose creatures in the area to be unaffected. The GM applies it.'; },
  requiresAnchors: function (v) { return 'Needs ' + v + ' anchor points. The GM places them.'; },
  grantsBonus: function (v) { return spellBonusText(v); },
  interrupt: function (v) { return (v && v.kind === 'spell')
    ? 'Interrupts a spell being cast: one of level ' + ((v && v.autoBelowLevel) || 3) + ' or lower (or the slot\u2019s level) fails; a higher one fails on a spellcasting check against DC 10 + its level. In combat the GM is asked when a hostile creature casts within reach and sight.'
    : 'Ends spells on a creature: each of level ' + ((v && v.autoBelowLevel) || 3) + ' or lower (or the slot\u2019s level) ends; a higher one ends on a spellcasting check against DC 10 + its level. Applied when cast; a spell on an object or an effect is the GM\u2019s.'; },
  concentrationRule: function (v) { return String(v); },
  lightlyObscured: function () { return 'The area is lightly obscured. The GM applies it.'; },
  difficultTerrain: function () { return 'The area is difficult terrain. The GM applies it.'; },
  // v26.148: the zone applies it while the creature stands in it (11on)
  halvesSpeed: function () { return 'A creature in the area has its speed halved while it stands in the zone the spell leaves; the creatures the caster spares are not slowed.'; },
  // v26.148: light the spell sheds, on the caster or on each creature it
  // affects, for as long as the spell lasts (11on)
  light: function (v) { return spellLightText(v); },
  flammable: function (v) { return 'Flammable: fire burns it away, and a creature that starts its turn in the fire takes '
    + (((v && v.damage) && (v.damage.count + 'd' + v.damage.sides + ' ' + (v.damage.type || '').toLowerCase())) || 'fire damage') + '. The GM applies it.'; },
  hpMaxBonus: function (v) { return 'Raises the hit point maximum by ' + ((v && v.base) || 0) + ', ' + ((v && v.perSlot) || 0) + ' more per slot level above the spell\'s.'; },
  // v26.140: the cast panel offers it as "Attack again (no slot)" (11of)
  repeatableWhileConcentrating: function () { return 'On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose "Attack again" when casting it.'; },
  effectSchedule: function (v) { return 'Triggers: ' + (Array.isArray(v) ? v.map(function (x) { return x && x.trigger; }).filter(Boolean).join(', ') : '') + '.'; },
  // v26.139: the bead is held and grows on its own (CONTRACT 11oe)
  delayedBlast: function (v) { return 'The bead is held where it was aimed and grows by 1d' + ((v && v.growDie) || 6) + ' each time the caster\u2019s turn ends' + ((v && v.maxDice) ? ', to at most ' + v.maxDice + ' dice' : '') + '. It bursts when the spell ends; the GM detonates it early when a creature touches it and fails its save, or it is thrown into something.'; },
  // v26.140: what happens to a creature the spell hits or fells (11of)
  riders: function (v) { return (Array.isArray(v) ? v : []).map(spellRiderText).filter(Boolean).join(' '); },
  // v26.142: a spell held until used, from the cast panel (11oh)
  heldAction: function (v) { return 'It stays in the caster\u2019s hand for ' + ((v && v.minutes) || 10) + ' minutes. ' + ((v && v.label) || 'Use it') + ' from the cast panel at a creature within ' + ((v && v.rangeFt) || 30) + ' ft: a ranged spell attack, ' + ((v && v.endsOnUse === false) ? 'taking an action each time; using it does not end the spell.' : 'which ends the spell.') + ((v && v.sameTurnFree) ? ' In the turn it is cast, hurling it is part of the casting.' : ''); },
  metalAdvantage: function () { return 'The caster has advantage on the attack roll against a target wearing metal armour. The GM applies it.'; },
  // v26.141: the plant creature clause is applied when cast (11og)
  plantRider: function () { return 'A plant creature has disadvantage on the save and takes the maximum damage, applied when cast. A nonmagical plant that is not a creature withers and dies; the GM applies that.'; },
  // v26.154: applied when cast (Spell plan PR 10a, CONTRACT 11ot)
  grantsTempHp: function (v) { return 'Grants ' + ((v && v.count) ? v.count + 'd' + v.sides + ' + ' : '') + ((v && v.flat) || 0) + ' temporary hit points'
    + ((v && v.perSlotFlat) ? ', ' + v.perSlotFlat + ' more per slot level above the spell\u2019s' : '') + '. Applied when cast.'; },
  stabilizes: function () { return 'A creature at 0 hit points that is not dead becomes stable. Applied when cast.'; },
  movableByAction: null, moveRangeFt: null, // area fields, below
};
function spellLightText(v) {
  var b = Number(v && v.brightFt) || 0, d = Number(v && v.dimFt) || 0;
  var what = b > 0 ? 'bright light in a ' + b + '-foot radius' + (d > b ? ' and dim light for an additional ' + (d - b) + ' feet' : '')
    : 'dim light in a ' + d + '-foot radius';
  var who = v && v.on === 'affected' ? 'Each creature it affects sheds ' : 'The caster sheds ';
  return who + what + ' while the spell lasts.';
}
function spellRiderText(r) {
  if (!r || typeof r !== 'object') return '';
  if (r.effect === 'noReactions') return 'On a hit, the target cannot take reactions until the start of its next turn.';
  if (r.effect === 'disintegrate') return 'A creature this leaves at 0 hit points is disintegrated: it dies and turns to dust, and only the GM can return it.';
  // v26.145: forced movement (CONTRACT 11ok)
  if (r.effect === 'push') return (r.on === 'hit' ? 'A creature it hits' : 'A creature that fails its save') + ' is '
    + (r.direction === 'toward' ? 'pulled ' : 'pushed ') + (Number(r.distanceFt) || 10) + ' ft '
    + (r.direction === 'toward' ? 'toward' : 'away from') + ' the caster, stopping at a wall or a creature.';
  if (r.effect === 'riseAsZombie') return 'A ' + (r.creatureType || 'creature') + ' this kills rises as a zombie under the caster\u2019s command at the start of the caster\u2019s next turn.';
  return '';
}
function spellBonusText(b) {
  if (!b || typeof b !== 'object') return 'Grants a bonus. The GM applies it.';
  var bits = [];
  if (b.stat === 'ac' && b.value) bits.push('+' + b.value + ' AC');
  if (b.dice) bits.push('+' + (b.dice.count || 1) + 'd' + (b.dice.sides || 4) + ' to ' + (b.applies === 'check' ? 'one ability check' : b.applies === 'save' ? 'one saving throw' : 'a roll'));
  if (b.speedMultiplier) bits.push('speed x' + b.speedMultiplier);
  if (b.extraAction) bits.push('one extra ' + b.extraAction + ' action');
  if (b.saveAdv && b.saveAdv.ability) bits.push('advantage on ' + String(b.saveAdv.ability).toUpperCase() + ' saves');
  // v26.137: AC, speed and save advantage are applied when cast (11oc)
  var applied = (b.stat === 'ac' && b.value) || b.speedMultiplier || (b.saveAdv && b.saveAdv.ability);
  var tail = applied ? ' Applied when cast' + (b.extraAction ? '; the GM rules on the extra action.' : '.') : ' The GM applies it.';
  if (applied && b.whenEnds && typeof b.whenEnds === 'object') {
    tail += ' When it ends: ' + [b.whenEnds.condition, b.whenEnds.speedMultiplier === 0 ? 'speed 0' : null].filter(Boolean).join(', ') + ' until the end of the creature\u2019s next turn.';
  }
  return (b.label ? b.label + ': ' : '') + (bits.join(', ') || 'a bonus') + '.' + tail;
}
function spellIsPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
// a JSON copy: undefined values go, as they do in any save
function spellJsonClone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
function spellJsonEqual(a, b) { return JSON.stringify(spellCanon(a)) === JSON.stringify(spellCanon(b)); }
function spellCanon(v) {
  if (Array.isArray(v)) return v.map(spellCanon);
  if (!spellIsPlainObject(v)) return v;
  var out = {};
  Object.keys(v).sort().forEach(function (k) { if (v[k] !== undefined) out[k] = spellCanon(v[k]); });
  return out;
}
// What turns `b` into `a`: { set: [[path, value]], unset: [path] }, or null.
function spellDiff(a, b, path, out) {
  path = path || []; out = out || { set: [], unset: [] };
  Object.keys(a).forEach(function (k) {
    if (a[k] === undefined) return;
    var p = path.concat(k);
    if (!(k in b) || b[k] === undefined) out.set.push([p, spellJsonClone(a[k])]);
    else if (spellIsPlainObject(a[k]) && spellIsPlainObject(b[k])) spellDiff(a[k], b[k], p, out);
    else if (!spellJsonEqual(a[k], b[k])) out.set.push([p, spellJsonClone(a[k])]);
  });
  Object.keys(b).forEach(function (k) { if (b[k] !== undefined && (!(k in a) || a[k] === undefined)) out.unset.push(path.concat(k)); });
  return path.length ? out : ((out.set.length || out.unset.length) ? out : null);
}
function spellPatch(b, ops) {
  var out = spellJsonClone(b) || {};
  if (!ops) return out;
  (ops.unset || []).forEach(function (p) {
    var o = out;
    for (var i = 0; i < p.length - 1; i++) { o = o && o[p[i]]; }
    if (spellIsPlainObject(o)) delete o[p[p.length - 1]];
  });
  (ops.set || []).forEach(function (sp) {
    var p = sp[0], o = out;
    for (var i = 0; i < p.length - 1; i++) {
      if (!spellIsPlainObject(o[p[i]])) o[p[i]] = {};
      o = o[p[i]];
    }
    o[p[p.length - 1]] = spellJsonClone(sp[1]);
  });
  return out;
}
function spellIsV3(r) { return !!r && typeof r === 'object' && r.schemaVersion === SPELL_SCHEMA_VERSION && Array.isArray(r.effects); }
// the blocks of a stored record, and the fields compiled from them
function spellV3Of(r) {
  var out = {};
  Object.keys(r || {}).forEach(function (k) { if (SPELL_META_KEYS.indexOf(k) >= 0 || SPELL_V3_BLOCK_KEYS.indexOf(k) >= 0) out[k] = r[k]; });
  return out;
}
function spellRuntimeOf(r) {
  var out = {};
  Object.keys(r || {}).forEach(function (k) { if (SPELL_V3_BLOCK_KEYS.indexOf(k) < 0) out[k] = r[k]; });
  return out;
}

// ---- older record -> v3 ------------------------------------------------------
function spellV3FromV2(legacy) {
  var src = spellJsonClone(legacy) || {};
  var r = spellJsonClone(src);
  var take = function (k) { var v = r[k]; delete r[k]; return v; };
  var v3 = {};
  SPELL_META_KEYS.forEach(function (k) { if (k in r) v3[k] = take(k); });
  v3.schemaVersion = SPELL_SCHEMA_VERSION;
  var casting = {}, targeting = {}, resolution = {}, effects = [], areas = [];
  Object.keys(SPELL_CASTING_FIELDS).forEach(function (k) { if (k in r) casting[SPELL_CASTING_FIELDS[k]] = take(k); });
  Object.keys(SPELL_TARGETING_FIELDS).forEach(function (k) { if (k in r) targeting[SPELL_TARGETING_FIELDS[k]] = take(k); });
  if ('customResolution' in r) resolution.custom = take('customResolution');
  var scaling = spellIsPlainObject(r.scaling) ? take('scaling') : null;
  var takeScale = function (k) { if (!scaling || !(k in scaling)) return undefined; var v = scaling[k]; delete scaling[k]; return v; };
  // damage, and how it lands
  if (spellIsPlainObject(r.dmg) && r.dmg.on === true) {
    var d = take('dmg');
    var dmgEff = { kind: 'damage' };
    if ('parts' in d) dmgEff.parts = d.parts;
    Object.keys(SPELL_RESOLUTION_FIELDS).forEach(function (k) { if (k in d) resolution[SPELL_RESOLUTION_FIELDS[k]] = d[k]; });
    Object.keys(d).forEach(function (k) { if (k !== 'on' && k !== 'parts' && !(k in SPELL_RESOLUTION_FIELDS)) dmgEff[k] = d[k]; });
    var dps = takeScale('damagePerSlot'); if (dps !== undefined) dmgEff.perSlot = dps;
    effects.push(dmgEff);
  }
  if (spellIsPlainObject(r.heal) && r.heal.on === true) {
    var h = take('heal'), healEff = { kind: 'heal' };
    Object.keys(h).forEach(function (k) { if (k !== 'on') healEff[k] = h[k]; });
    var hps = takeScale('healPerSlot'); if (hps !== undefined) healEff.perSlot = hps;
    effects.push(healEff);
  }
  if (spellIsPlainObject(r.lifeSteal)) { var ls = take('lifeSteal'); effects.push({ kind: 'lifeSteal', fraction: ls.fraction, type: ls.type }); }
  if (spellIsPlainObject(r.effect) && r.effect.on === true) {
    var e = take('effect'), st = { kind: 'status' };
    Object.keys(e).forEach(function (k) { if (k !== 'on') st[k] = e[k]; });
    if (spellIsPlainObject(r.escape)) st.escape = take('escape');
    effects.push(st);
  }
  // the area: its shape, and whether it lingers as a zone that hurts
  if (spellIsPlainObject(r.area) && r.area.shape && r.area.shape !== 'none') {
    var a = take('area'), geo = {};
    Object.keys(a).forEach(function (k) { if (SPELL_AREA_LINGER_KEYS.indexOf(k) < 0) geo[k] = a[k]; });
    var sps = takeScale('sizePerSlot'); if (sps !== undefined) geo.perSlot = sps;
    if ('movableByAction' in r || 'moveRangeFt' in r) geo.movable = { byAction: take('movableByAction'), rangeFt: take('moveRangeFt') };
    areas.push(geo);
    if (a.linger === true) {
      var hz = { kind: 'hazard' };
      SPELL_AREA_LINGER_KEYS.forEach(function (k) { if (k !== 'linger' && k in a) hz[k] = a[k]; });
      effects.push(hz);
    } else {
      // a lingering-zone setting that is off is the old editor's, kept as it was
      var rest = {}; SPELL_AREA_LINGER_KEYS.forEach(function (k) { if (k in a) rest[k] = a[k]; });
      if (Object.keys(rest).length) r.__areaForm = rest;
    }
  }
  if (spellIsPlainObject(r.zone)) effects.push({ kind: 'zone', zone: take('zone') });
  if (spellIsPlainObject(r.summon) && r.summon.on === true) {
    var sm = take('summon'), smEff = { kind: 'summon' };
    Object.keys(sm).forEach(function (k) { if (k !== 'on') smEff[k] = sm[k]; });
    effects.push(smEff);
  }
  if (Array.isArray(r.modifiers)) take('modifiers').forEach(function (m) { effects.push({ kind: 'modifier', modifier: m }); });
  if (spellIsPlainObject(r.teleport)) effects.push({ kind: 'teleport', teleport: take('teleport') });
  var tps = takeScale('targetsPerSlot'); if (tps !== undefined) targeting.perSlot = tps;
  var dhps = takeScale('durationHoursPerSlot'); if (dhps !== undefined) casting.durationHoursPerSlot = dhps;
  delete r.__areaForm;
  // what the engine does not act on: a step for the GM, holding the old value
  Object.keys(r).forEach(function (k) {
    if (r[k] === undefined) return;
    if (k === 'dmg' || k === 'heal' || k === 'effect' || k === 'area' || k === 'summon' || k === 'escape' || k === 'scaling') return; // switched off: form
    var fn = SPELL_TEXT_FIELDS[k];
    var legacyVal = {}; legacyVal[k] = r[k];
    effects.push({ kind: 'text', text: fn ? fn(r[k]) : (k + ': ' + JSON.stringify(r[k]).slice(0, 200)), legacy: legacyVal });
  });
  v3.casting = casting; v3.targeting = targeting; v3.areas = areas; v3.resolution = resolution; v3.effects = effects;
  if (scaling && Object.keys(scaling).length) v3.upcast = scaling;
  // anything compiling would not give back exactly (a switched-off block)
  var expected = spellJsonClone(src); delete expected.schemaVersion;
  var got = compileSpellV3(v3, { noForm: true }); delete got.schemaVersion;
  var form = spellDiff(expected, got);
  if (form) v3.form = form;
  return v3;
}

// ---- v3 -> the fields the engine reads today -------------------------------
function compileSpellV3(v3, opts) {
  var s = spellJsonClone(v3) || {};
  var out = {};
  SPELL_META_KEYS.forEach(function (k) { if (k in s) out[k] = s[k]; });
  out.schemaVersion = SPELL_SCHEMA_VERSION;
  var casting = s.casting || {}, targeting = s.targeting || {}, resolution = s.resolution || {};
  Object.keys(SPELL_CASTING_FIELDS).forEach(function (k) { var v3k = SPELL_CASTING_FIELDS[k]; if (v3k in casting) out[k] = casting[v3k]; });
  Object.keys(SPELL_TARGETING_FIELDS).forEach(function (k) { var v3k = SPELL_TARGETING_FIELDS[k]; if (v3k in targeting) out[k] = targeting[v3k]; });
  if ('custom' in resolution) out.customResolution = resolution.custom;
  var scaling = spellIsPlainObject(s.upcast) ? s.upcast : null;
  var scale = function (k, v) { if (v === undefined) return; scaling = scaling || {}; scaling[k] = v; };
  scale('targetsPerSlot', targeting.perSlot);
  scale('durationHoursPerSlot', casting.durationHoursPerSlot);
  var area = (s.areas || [])[0];
  if (area) {
    var geo = {};
    Object.keys(area).forEach(function (k) { if (k !== 'perSlot' && k !== 'movable') geo[k] = area[k]; });
    scale('sizePerSlot', area.perSlot);
    if (spellIsPlainObject(area.movable)) {
      if (area.movable.byAction !== undefined) out.movableByAction = area.movable.byAction;
      if (area.movable.rangeFt !== undefined) out.moveRangeFt = area.movable.rangeFt;
    }
    out.area = geo;
  }
  (s.effects || []).forEach(function (e) {
    if (!e || typeof e !== 'object') return;
    var copy = function (skip) { var o = {}; Object.keys(e).forEach(function (k) { if (skip.indexOf(k) < 0) o[k] = e[k]; }); return o; };
    if (e.kind === 'damage') {
      var d = { on: true };
      if ('parts' in e) d.parts = e.parts;
      Object.keys(SPELL_RESOLUTION_FIELDS).forEach(function (k) { var v3k = SPELL_RESOLUTION_FIELDS[k]; if (v3k in resolution) d[k] = resolution[v3k]; });
      var extra = copy(['kind', 'parts', 'perSlot']); Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
      out.dmg = d; scale('damagePerSlot', e.perSlot);
    } else if (e.kind === 'heal') {
      var h = { on: true }; var hc = copy(['kind', 'perSlot']); Object.keys(hc).forEach(function (k) { h[k] = hc[k]; });
      out.heal = h; scale('healPerSlot', e.perSlot);
    } else if (e.kind === 'lifeSteal') {
      out.lifeSteal = { fraction: e.fraction, type: e.type };
    } else if (e.kind === 'status') {
      var st = { on: true }; var sc = copy(['kind', 'escape']); Object.keys(sc).forEach(function (k) { st[k] = sc[k]; });
      out.effect = st; if ('escape' in e) out.escape = e.escape;
    } else if (e.kind === 'hazard') {
      out.area = out.area || {};
      out.area.linger = true;
      SPELL_AREA_LINGER_KEYS.forEach(function (k) { if (k !== 'linger' && k in e) out.area[k] = e[k]; });
    } else if (e.kind === 'zone') {
      out.zone = e.zone;
    } else if (e.kind === 'summon') {
      var sm = { on: true }; var smc = copy(['kind']); Object.keys(smc).forEach(function (k) { sm[k] = smc[k]; });
      out.summon = sm;
    } else if (e.kind === 'modifier') {
      (out.modifiers = out.modifiers || []).push(e.modifier);
    } else if (e.kind === 'teleport') {
      out.teleport = e.teleport;
    } else if (e.kind === 'text' && spellIsPlainObject(e.legacy)) {
      Object.keys(e.legacy).forEach(function (k) { out[k] = e.legacy[k]; });
    }
  });
  if (scaling) out.scaling = scaling;
  if (opts && opts.noForm) return out;
  var res = spellPatch(out, s.form);
  res.schemaVersion = SPELL_SCHEMA_VERSION;
  return res;
}
// The stored record: the v3 blocks, and the fields compiled from them.
function spellRecordFromV3(v3) {
  var blocks = spellJsonClone(v3) || {};
  blocks.schemaVersion = SPELL_SCHEMA_VERSION;
  var out = compileSpellV3(blocks);
  SPELL_V3_BLOCK_KEYS.forEach(function (k) { if (k in blocks) out[k] = blocks[k]; });
  return out;
}
function spellRecordFromV2(v2) { return spellRecordFromV3(spellV3FromV2(v2)); }
// Do the compiled fields of a stored record still agree with its blocks?
function spellRecordConsistent(r) {
  if (!spellIsV3(r)) return false;
  return spellJsonEqual(spellRuntimeOf(r), compileSpellV3(spellV3Of(r)));
}

// ---- malformed input ---------------------------------------------------------
// Structural problems that make a record unusable, in either shape. An
// imported session or a player's request carrying one is refused. (Missing
// metadata is the validator's business in app.js; this is about types.)
var SPELL_DIE_SIDES_MAX = 100, SPELL_DICE_COUNT_MAX = 100, SPELL_FLAT_MAX = 1000;
function spellStructureProblems(rec) {
  var errs = [];
  if (!spellIsPlainObject(rec)) return ['not a spell record'];
  var num = function (v, min, max) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max; };
  var optNum = function (o, k, min, max, label) { if (o && o[k] != null && !num(Number(o[k]), min, max)) errs.push(label + ' must be a number from ' + min + ' to ' + max); };
  var objOrAbsent = function (k) { if (rec[k] != null && !spellIsPlainObject(rec[k])) errs.push(k + ' must be an object'); };
  if (typeof rec.name !== 'string' || !rec.name.trim()) errs.push('missing name');
  if (rec.name != null && String(rec.name).length > 120) errs.push('name is longer than 120 characters');
  if (rec.id != null && typeof rec.id !== 'string' && typeof rec.id !== 'number') errs.push('id must be text');
  if (rec.level != null && !(Number.isInteger(Number(rec.level)) && Number(rec.level) >= 0 && Number(rec.level) <= 9)) errs.push('level must be a whole number from 0 to 9');
  if (rec.range != null && typeof rec.range !== 'string' && !num(Number(rec.range), 0, 100000)) errs.push('range must be a distance in feet');
  if (rec.targets != null && !num(Number(rec.targets), 0, 100)) errs.push('targets must be a number from 0 to 100');
  ['dmg', 'heal', 'effect', 'area', 'summon', 'scaling', 'components', 'zone', 'teleport', 'escape', 'casting', 'targeting', 'resolution', 'upcast'].forEach(objOrAbsent);
  ['classes', 'subclasses'].forEach(function (k) { if (rec[k] != null && !Array.isArray(rec[k])) errs.push(k + ' must be a list'); });
  ['modifiers', 'areas', 'effects'].forEach(function (k) { if (rec[k] != null && !Array.isArray(rec[k])) errs.push(k + ' must be a list'); });
  var checkDice = function (p, label) {
    if (!spellIsPlainObject(p)) { errs.push(label + ' must be an object'); return; }
    optNum(p, 'count', 0, SPELL_DICE_COUNT_MAX, label + ' count');
    optNum(p, 'sides', 0, SPELL_DIE_SIDES_MAX, label + ' sides');
    optNum(p, 'flat', -SPELL_FLAT_MAX, SPELL_FLAT_MAX, label + ' bonus');
    if (p.type != null && typeof p.type !== 'string') errs.push(label + ' type must be text');
  };
  var checkParts = function (parts, label) {
    if (parts == null) return;
    if (!Array.isArray(parts)) { errs.push(label + ' must be a list'); return; }
    if (parts.length > 20) errs.push(label + ' has more than 20 parts');
    parts.forEach(function (p, i) { checkDice(p, label + ' ' + (i + 1)); });
  };
  if (spellIsPlainObject(rec.dmg)) checkParts(rec.dmg.parts, 'damage part');
  if (spellIsPlainObject(rec.heal)) checkDice(rec.heal, 'healing');
  // v26.110: an area's own options, checked wherever an area is written (11nb)
  var checkArea = function (a, label, nested) {
    optNum(a, 'size', 0, 10000, label + ' size');
    optNum(a, 'width', 0, 10000, label + ' width');
    optNum(a, 'height', 0, 10000, label + ' height');
    if (a.shape != null && typeof a.shape !== 'string') errs.push(label + ' shape must be text');
    else if (a.shape != null && a.shape !== 'none' && SPELL_AREA_SHAPES.indexOf(a.shape) < 0) errs.push(label + ' has an unknown shape ' + JSON.stringify(a.shape));
    if (a.emanation != null && typeof a.emanation !== 'boolean') errs.push(label + ' emanation must be true or false');
    if (a.exempt != null) {
      if (!spellIsPlainObject(a.exempt) || !(a.exempt.choose === 'any' || (Number.isInteger(a.exempt.choose) && a.exempt.choose >= 1 && a.exempt.choose <= 100))) errs.push(label + ' exempt must say how many creatures: "any" or 1 to 100');
    }
    if (a.drift != null) {
      if (!spellIsPlainObject(a.drift) || !num(Number(a.drift.ft), 1, 1000) || (a.drift.away != null && a.drift.away !== 'caster')) errs.push(label + ' drift needs a distance from 1 to 1000 ft, away from the caster');
    }
    if (a.count != null && !(Number.isInteger(a.count) && a.count >= 1 && a.count <= SPELL_AREA_COUNT_MAX)) errs.push(label + ' count must be a whole number from 1 to ' + SPELL_AREA_COUNT_MAX);
    if (a.alternatives != null) {
      if (nested) errs.push(label + ' alternatives cannot have alternatives');
      else if (!Array.isArray(a.alternatives) || a.alternatives.length > SPELL_AREA_ALTERNATIVES_MAX) errs.push(label + ' alternatives must be a list of at most ' + SPELL_AREA_ALTERNATIVES_MAX);
      else a.alternatives.forEach(function (alt, i) {
        if (!spellIsPlainObject(alt) || !alt.shape) errs.push(label + ' alternative ' + (i + 1) + ' needs a shape');
        else checkArea(alt, label + ' alternative ' + (i + 1), true);
      });
    }
  };
  if (spellIsPlainObject(rec.area)) checkArea(rec.area, 'area', false);
  var checkTypes = function (v, label) {
    if (v == null || v === '') return;
    var list = Array.isArray(v) ? v : [v];
    if (list.length > SPELL_CREATURE_TYPES.length || list.some(function (t) { return typeof t !== 'string'; })) errs.push(label + ' must be creature types');
  };
  checkTypes(rec.targetExcludeTypes, 'excluded creature types');
  if (spellIsPlainObject(rec.targeting)) checkTypes(rec.targeting.excludeTypes, 'excluded creature types');
  if (spellIsPlainObject(rec.effect)) {
    if (rec.effect.condition != null && typeof rec.effect.condition !== 'string') errs.push('condition must be text');
    optNum(rec.effect, 'turns', 0, 100000, 'effect turns');
  }
  if (Array.isArray(rec.modifiers)) rec.modifiers.forEach(function (m, i) { if (!spellIsPlainObject(m)) errs.push('modifier ' + (i + 1) + ' must be an object'); });
  // v26.148: light, on the spell or its zone (11on)
  var checkLight = function (v, label) {
    if (v == null) return;
    if (!spellIsPlainObject(v)) { errs.push(label + ' must be an object'); return; }
    optNum(v, 'brightFt', 0, 1000, label + ' bright radius');
    optNum(v, 'dimFt', 0, 1000, label + ' dim radius');
    if (v.on != null && v.on !== 'caster' && v.on !== 'affected') errs.push(label + ' is on the caster or on the creatures it affects');
  };
  checkLight(rec.light, 'light');
  if (spellIsPlainObject(rec.area)) {
    checkLight(rec.area.light, 'the zone\u2019s light');
    optNum(rec.area, 'damagingSideFt', 0, 120, 'the damaging side');
  }
  if (Array.isArray(rec.effects)) rec.effects.forEach(function (e, i) {
    if (!spellIsPlainObject(e)) { errs.push('effect ' + (i + 1) + ' must be an object'); return; }
    if (SPELL_EFFECT_KINDS.indexOf(e.kind) < 0) errs.push('effect ' + (i + 1) + ' has an unknown kind ' + JSON.stringify(e.kind));
    if (e.kind === 'damage') checkParts(e.parts, 'damage part');
    if (e.kind === 'heal') checkDice(e, 'healing');
    if (e.kind === 'text' && typeof e.text !== 'string') errs.push('text effect ' + (i + 1) + ' needs its text');
  });
  if (Array.isArray(rec.areas)) {
    // several areas of ONE shape are `count` on the one area (v26.110, 11nb)
    if (rec.areas.length > 1) errs.push('this version resolves one area per spell; for several of one shape, set its count');
    rec.areas.forEach(function (a, i) { if (!spellIsPlainObject(a)) errs.push('area ' + (i + 1) + ' must be an object'); else checkArea(a, 'area', false); });
  }
  if (spellIsV3(rec)) {
    var dmgEffects = rec.effects.filter(function (e) { return e && e.kind === 'damage'; }).length;
    if (dmgEffects > 1) errs.push('this version resolves one damage effect per spell');
    var res = rec.resolution || {};
    if (!dmgEffects && (res.attack != null || res.save != null || res.auto != null)) errs.push('an attack or save needs a damage effect in this version');
    ['status', 'summon', 'zone', 'teleport', 'hazard'].forEach(function (k) {
      if (rec.effects.filter(function (e) { return e && e.kind === k; }).length > 1) errs.push('this version resolves one ' + k + ' effect per spell');
    });
    if (rec.effects.some(function (e) { return e && e.kind === 'hazard'; }) && !rec.areas.length) errs.push('a lingering zone needs an area');
    if (rec.form != null && !(spellIsPlainObject(rec.form) && Array.isArray(rec.form.set || []) && Array.isArray(rec.form.unset || []))) errs.push('form is malformed');
  }
  return errs;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SPELL_SCHEMA_VERSION: SPELL_SCHEMA_VERSION, SPELL_V3_BLOCK_KEYS: SPELL_V3_BLOCK_KEYS, SPELL_META_KEYS: SPELL_META_KEYS,
    SPELL_EFFECT_KINDS: SPELL_EFFECT_KINDS, SPELL_TEXT_FIELDS: SPELL_TEXT_FIELDS, spellV3FromV2: spellV3FromV2, compileSpellV3: compileSpellV3,
    spellRecordFromV3: spellRecordFromV3, spellRecordFromV2: spellRecordFromV2, spellRecordConsistent: spellRecordConsistent,
    spellIsV3: spellIsV3, spellV3Of: spellV3Of, spellRuntimeOf: spellRuntimeOf, spellDiff: spellDiff, spellPatch: spellPatch,
    spellJsonEqual: spellJsonEqual, spellStructureProblems: spellStructureProblems, spellBonusText: spellBonusText,
    SPELL_AREA_SHAPES: SPELL_AREA_SHAPES, SPELL_CREATURE_TYPES: SPELL_CREATURE_TYPES, SPELL_AREA_COUNT_MAX: SPELL_AREA_COUNT_MAX,
    spellJsonClone: spellJsonClone, spellRiderText: spellRiderText };
}
