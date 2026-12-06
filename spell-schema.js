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
  requiresSight: 'mustSee', requiresLineOfEffect: 'lineOfEffect', targetRestriction: 'restriction', darts: 'instances' };
var SPELL_RESOLUTION_FIELDS = { toHit: 'attack', save: 'save', autoHit: 'auto', spellMelee: 'melee' };
var SPELL_AREA_LINGER_KEYS = ['linger', 'turns', 'onEntry', 'perTurn', 'endTurn'];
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
    ? 'Interrupts a spell being cast: one of level ' + ((v && v.autoBelowLevel) || 3) + ' or lower fails; a higher one needs a spellcasting check. The GM adjudicates.'
    : 'Ends spells on a target: each of level ' + ((v && v.autoBelowLevel) || 3) + ' or lower ends; a higher one needs a spellcasting check. The GM adjudicates.'; },
  concentrationRule: function (v) { return String(v); },
  lightlyObscured: function () { return 'The area is lightly obscured. The GM applies it.'; },
  difficultTerrain: function () { return 'The area is difficult terrain. The GM applies it.'; },
  halvesSpeed: function () { return 'A creature in the area has its speed halved. The GM applies it.'; },
  flammable: function (v) { return 'Flammable: fire burns it away, and a creature that starts its turn in the fire takes '
    + (((v && v.damage) && (v.damage.count + 'd' + v.damage.sides + ' ' + (v.damage.type || '').toLowerCase())) || 'fire damage') + '. The GM applies it.'; },
  hpMaxBonus: function (v) { return 'Raises the hit point maximum by ' + ((v && v.base) || 0) + ', ' + ((v && v.perSlot) || 0) + ' more per slot level above the spell\'s.'; },
  repeatableWhileConcentrating: function () { return 'On a later turn, while concentrating, the caster may use an action to deal the damage again. The GM applies it.'; },
  effectSchedule: function (v) { return 'Triggers: ' + (Array.isArray(v) ? v.map(function (x) { return x && x.trigger; }).filter(Boolean).join(', ') : '') + '.'; },
  delayedBlast: function (v) { return 'The bead grows by 1d' + ((v && v.growDie) || 6) + ' each turn, to at most ' + ((v && v.maxDice) || 24) + ' dice, until it detonates. The GM applies it.'; },
  movableByAction: null, moveRangeFt: null, // area fields, below
};
function spellBonusText(b) {
  if (!b || typeof b !== 'object') return 'Grants a bonus. The GM applies it.';
  var bits = [];
  if (b.stat === 'ac' && b.value) bits.push('+' + b.value + ' AC');
  if (b.dice) bits.push('+' + (b.dice.count || 1) + 'd' + (b.dice.sides || 4) + ' to ' + (b.applies === 'check' ? 'one ability check' : 'a roll'));
  if (b.speedMultiplier) bits.push('speed x' + b.speedMultiplier);
  if (b.extraAction) bits.push('one extra ' + b.extraAction + ' action');
  if (b.saveAdv && b.saveAdv.ability) bits.push('advantage on ' + String(b.saveAdv.ability).toUpperCase() + ' saves');
  return (b.label ? b.label + ': ' : '') + (bits.join(', ') || 'a bonus') + '. The GM applies it.';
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
  if (spellIsPlainObject(rec.area)) {
    optNum(rec.area, 'size', 0, 10000, 'area size');
    if (rec.area.shape != null && typeof rec.area.shape !== 'string') errs.push('area shape must be text');
  }
  if (spellIsPlainObject(rec.effect)) {
    if (rec.effect.condition != null && typeof rec.effect.condition !== 'string') errs.push('condition must be text');
    optNum(rec.effect, 'turns', 0, 100000, 'effect turns');
  }
  if (Array.isArray(rec.modifiers)) rec.modifiers.forEach(function (m, i) { if (!spellIsPlainObject(m)) errs.push('modifier ' + (i + 1) + ' must be an object'); });
  if (Array.isArray(rec.effects)) rec.effects.forEach(function (e, i) {
    if (!spellIsPlainObject(e)) { errs.push('effect ' + (i + 1) + ' must be an object'); return; }
    if (SPELL_EFFECT_KINDS.indexOf(e.kind) < 0) errs.push('effect ' + (i + 1) + ' has an unknown kind ' + JSON.stringify(e.kind));
    if (e.kind === 'damage') checkParts(e.parts, 'damage part');
    if (e.kind === 'heal') checkDice(e, 'healing');
    if (e.kind === 'text' && typeof e.text !== 'string') errs.push('text effect ' + (i + 1) + ' needs its text');
  });
  if (Array.isArray(rec.areas)) {
    if (rec.areas.length > 1) errs.push('this version resolves one area per spell');
    rec.areas.forEach(function (a, i) { if (!spellIsPlainObject(a)) errs.push('area ' + (i + 1) + ' must be an object'); else optNum(a, 'size', 0, 10000, 'area size'); });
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
    spellJsonEqual: spellJsonEqual, spellStructureProblems: spellStructureProblems, spellBonusText: spellBonusText };
}
