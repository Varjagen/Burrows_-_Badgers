// rulesets.js - one ruleset object per edition (v26.108, CONTRACT 11mz).
//
// The engine never compares an edition string. It asks the table's ruleset:
// `rules(state)` when it holds the state, `activeRules()` when it holds only a
// creature. A ruleset is a set of MODULES, one per rule that the 2014 and
// 2024 rules do differently; each module is data plus named functions. This
// file is the only place an edition may be named or compared
// (tools/check-ruleset-branches.js fails the build otherwise).
//
// The 2014 modules call today's helpers in app.js by name, at call time, so
// the 2014 rules are the same code they were before this file existed. The
// 2024 ruleset starts as a copy of 2014 that no table can choose; later
// releases replace its modules one at a time, each checked against the
// SRD 5.2.1 text, and list what is still 2014 in `pending`.
//
// `activeRules()` reads a context that every entry point sets from the table
// it is working on: the reducer, adjudicateIntent, migrateState, the render
// root, and the test harness. With `strict` on (the context test turns it
// on), a rule that runs outside an entry point, or under a ruleset other than
// its table's, throws instead of quietly using 2014.
//
// Loaded before game-data.js and app.compiled.js; plain script, no JSX.
/* eslint-disable no-var */
var RULESET_IDS = ['2014', '2024'];
var RULESET_DEFAULT_ID = '2014';
// How a table stores its ruleset (kept from v8.82, so saves read the same).
var RULESET_STORAGE_PREFIX = 'dnd5e-';

// The ruleset a table or character that names none is read as: 2014, which
// every save before v8.82 was. Only the test harness changes it
// (BNB_TEST_RULESET, the shared-rules run); production never sets it.
function defaultRulesetId() {
  return normalizeRulesetId(RULESET_CONTEXT.fallback) || RULESET_DEFAULT_ID;
}
// '2014', 'dnd5e-2014', 2014 -> '2014'; anything else -> null.
function normalizeRulesetId(v) {
  if (v == null) return null;
  var s = String(v).trim().replace(/^dnd5e-/i, '');
  return RULESET_IDS.indexOf(s) >= 0 ? s : null;
}
function rulesetStorageId(id) {
  return RULESET_STORAGE_PREFIX + (normalizeRulesetId(id) || defaultRulesetId());
}
// The table's ruleset id. A table that names none, or names one this build
// does not know, is 2014: every save before v8.82 was.
function rulesetIdOfState(state) {
  return normalizeRulesetId(state && state.table && state.table.rulesVersion) || defaultRulesetId();
}
// The table with its ruleset in the one stored spelling ('dnd5e-2014').
function normalizeTableRuleset(table) {
  var t = table && typeof table === 'object' ? table : {};
  var want = rulesetStorageId(t.rulesVersion);
  var out = t.rulesVersion === want ? t : Object.assign({}, t, { rulesVersion: want });
  // v26.111: module overrides keep only known procedures and rulesets (11nc)
  if ('ruleModules' in out) {
    var mods = normalizeRuleModules(out.ruleModules);
    if (JSON.stringify(mods) !== JSON.stringify(out.ruleModules)) out = Object.assign({}, out, { ruleModules: mods });
  }
  return out;
}
// A table patch with the ruleset taken out: only TABLE_SET_RULESET changes it.
function withoutRulesetFields(patch) {
  var out = Object.assign({}, patch || {});
  delete out.rulesVersion;
  delete out.ruleModules;
  return out;
}
// The table after the GM picks a ruleset, or null when that ruleset cannot be
// chosen (unknown, or not yet complete enough to offer).
function tableWithRuleset(table, id) {
  var want = normalizeRulesetId(id);
  if (!want || !RULESETS[want].selectable) return null;
  return Object.assign({}, table || {}, { rulesVersion: rulesetStorageId(want) });
}
// The edition a record declares, as written ('' when it declares none). For
// validation and migration only; rules read `contentEditionOf`.
function declaredEditionOf(record) {
  if (!record || typeof record !== 'object') return '';
  return String(record.edition || record.rulesVersion || '');
}
// The edition a content record was written for. Records from before this
// field existed are 2014. 'shared' records fit every ruleset.
function contentEditionOf(record) {
  if (!record || typeof record !== 'object') return RULESET_DEFAULT_ID;
  if (record.edition === 'shared') return 'shared';
  return normalizeRulesetId(record.edition) || normalizeRulesetId(record.rulesVersion) || RULESET_DEFAULT_ID;
}
// The ruleset a character was built under (stamped on creation and by
// migrateState; 2014 when absent).
function characterRulesetOf(entity) {
  return normalizeRulesetId(entity && entity.ruleset) || defaultRulesetId();
}
// A character keeps the ruleset it was built under; one that names none is
// stamped with `state`'s table ruleset (2014 with no state: every character
// made before v26.108 was built under 2014). Only characters carry one.
function stampCharacterRuleset(state, entity) {
  if (!entity || typeof entity !== 'object' || entity.type !== 'PC') return entity;
  var own = normalizeRulesetId(entity.ruleset);
  var want = own || (state ? rulesetIdOfState(state) : defaultRulesetId());
  return entity.ruleset === want ? entity : Object.assign({}, entity, { ruleset: want });
}
// May a player add this record to this character? Only content written for
// the table's ruleset, the character's own, or both. The host enforces it.
// v26.111: `kind` (optional) also accepts the kind's fallback edition: at a
// table whose ruleset has no built-in records of that kind yet, the 2014 ones
// (CONTENT_FALLBACK, decision of the 2026-12-06 review).
function contentFitsCharacter(state, entity, record, kind) {
  var ed = contentEditionOf(record);
  var table = rulesetIdOfState(state);
  if (ed === 'shared' || ed === table || ed === characterRulesetOf(entity)) return true;
  return !!kind && ed === contentFallbackEdition(kind, table);
}

// ---- Content records: edition and source (v26.109, CONTRACT 11na) ----------
// Every class, subclass, species, background, feat, spell, item, monster and
// condition carries `edition` ('2014', '2024' or 'shared': fits both) and
// `source`, where it comes from. Built-ins are stamped once at load
// (`stampBuiltinContent`); a record a user writes carries what its editor set.
var CONTENT_KINDS = ['class', 'subclass', 'species', 'background', 'feat', 'spell', 'item', 'monster', 'condition'];
var CONTENT_SOURCES = {
  'srd-5.1':   { label: 'SRD 5.1', edition: '2014' },
  'srd-5.2.1': { label: 'SRD 5.2.1', edition: '2024' },
  // v26.154: a built-in spell the two SRDs word alike, one record for both (11ot)
  'srd-both':  { label: 'SRD 5.1 and 5.2.1', edition: 'shared' },
  // this setting's own content, written for the app
  'bnb':       { label: 'Burrows & Badgers', edition: null },
  // built-ins from neither SRD. Characters keep an embedded copy of each one
  // they use (`embedContentCopies`); a later release takes them out of the
  // app and ships them as a pack the GM imports.
  'non-srd':   { label: 'Not in either SRD', edition: '2014' },
  'homebrew':  { label: 'Homebrew', edition: null },
};
var CONTENT_EDITIONS = ['2014', '2024', 'shared'];
// The built-ins that are in neither SRD, by kind and name (Phase 0 audit).
var NON_SRD_BUILTINS = {
  subclass: ['Eldritch Knight', 'Arcane Trickster', 'Totem Warrior', 'Way of Shadow', 'College of Valor', 'War Domain',
    'Circle of the Moon', 'Oath of Vengeance', 'Beast Master', 'Wild Magic', 'The Archfey', 'School of Abjuration'],
  background: ['Charlatan', 'Criminal', 'Entertainer', 'Folk Hero', 'Guild Artisan', 'Hermit', 'Noble', 'Outlander',
    'Sage', 'Sailor', 'Soldier', 'Urchin'],
  feat: ['Observant', 'Alert', 'Tough', 'Heavily Armored', 'Heavy Armor Master'],
};
// This setting's own built-ins. Its backgrounds have the 2014 shape (skills,
// tools, a feature), so they are 2014 records; its creatures and gear fit both.
var BNB_BUILTINS = {
  background: ['Outlaw', 'Wanderer', 'Artisan', 'Scholar', 'Healer', 'Guardian', 'Forager'],
};
function normalizeContentEdition(v) {
  if (v === 'shared') return 'shared';
  return normalizeRulesetId(v);
}
// The source of a built-in record of `kind` named `name`. `world` is the
// setting a preset belongs to ('bnb' for this setting's own).
function builtinContentMeta(kind, name, world) {
  var n = String(name || '');
  if ((NON_SRD_BUILTINS[kind] || []).indexOf(n) >= 0) return { edition: CONTENT_SOURCES['non-srd'].edition, source: 'non-srd' };
  if ((BNB_BUILTINS[kind] || []).indexOf(n) >= 0) return { edition: RULESET_DEFAULT_ID, source: 'bnb' };
  if (world && world !== 'dnd') return { edition: 'shared', source: 'bnb' };
  return { edition: CONTENT_SOURCES['srd-5.1'].edition, source: 'srd-5.1' };
}
// A built-in's edition and source are set as non-enumerable properties: every
// lookup reads them, but they do not change the record's shape, so a copy
// (`{ ...def }`), a stored spellbook entry and every snapshot of a built-in
// stay as they were. A copy that must keep them writes them out
// (`contentWithEdition`, `embedContentCopies`).
function hiddenField(rec, key, value) {
  Object.defineProperty(rec, key, { value: value, writable: true, configurable: true, enumerable: false });
}
// Stamp built-in records in place: an object of records keyed by name, or an
// array of records (named by `nameKey`). A record that already declares an
// edition or a source keeps it. `worldOf(record)` names a preset's setting.
function stampBuiltinContent(kind, records, nameKey, worldOf) {
  if (!records || typeof records !== 'object') return records;
  var stamp = function (rec, name) {
    if (!rec || typeof rec !== 'object' || Object.isFrozen(rec)) return;
    var meta = builtinContentMeta(kind, name, rec.source === 'bnb' ? 'bnb' : (worldOf ? worldOf(rec) : null));
    // v26.154: a built-in spell's own is hidden too, so a spell written for
    // both rulesets (or for 2024) keeps the shape of every other spell; the
    // spellbook copy writes it out (`spellFromLibrary`). Other kinds keep a
    // declared one as written: an item copy carries its source. (11ot)
    if (kind === 'spell') {
      hiddenField(rec, 'edition', normalizeContentEdition(rec.edition) || normalizeRulesetId(rec.rulesVersion) || meta.edition);
      hiddenField(rec, 'source', CONTENT_SOURCES[rec.source] ? rec.source : meta.source);
      return;
    }
    if (!normalizeContentEdition(rec.edition)) hiddenField(rec, 'edition', normalizeRulesetId(rec.rulesVersion) || meta.edition);
    if (!CONTENT_SOURCES[rec.source]) hiddenField(rec, 'source', meta.source);
  };
  noteBuiltinSource(kind, records);
  if (Array.isArray(records)) records.forEach(function (r) { stamp(r, r && r[nameKey || 'name']); });
  else Object.keys(records).forEach(function (k) { stamp(records[k], k); });
  return records;
}
// Where a record comes from ('homebrew' for anything that does not say).
function contentSourceOf(record) {
  var s = record && record.source;
  return CONTENT_SOURCES[s] ? s : 'homebrew';
}
function contentSourceLabel(record) { return CONTENT_SOURCES[contentSourceOf(record)].label; }
function isNonSrdBuiltin(kind, name) { return (NON_SRD_BUILTINS[kind] || []).indexOf(String(name || '')) >= 0; }
// '2014 rules', '2024 rules' or 'Both rulesets', for a badge.
function contentEditionLabel(record) {
  var ed = contentEditionOf(record);
  return ed === 'shared' ? 'Both rulesets' : ed + ' rules';
}
// A record's id with its edition in it, so both versions sit side by side:
// spell:2014:cure-wounds and spell:2024:cure-wounds.
function contentSlug(name) {
  return String(name || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function contentIdOf(kind, record) {
  return kind + ':' + contentEditionOf(record) + ':' + contentSlug(record && record.name);
}
// The edition a homebrew editor starts a new record at: the table's.
function defaultContentEdition(state) { return rulesetIdOfState(state); }
// A record with its edition set from an editor ('2014', '2024' or 'shared').
function withContentEdition(record, edition) {
  var ed = normalizeContentEdition(edition);
  if (!ed) return record;
  return Object.assign({}, record, { edition: ed });
}
// ---- Fallback while a ruleset is partial (v26.111, CONTRACT 11nc) --------------
// The editions the built-in records of each kind are written for, noted as
// they are stamped. Until a kind has built-ins for a table's ruleset, its
// pickers also list the default ruleset's records, labelled with their
// edition, and a player may add them.
// The lists are read live (a later release, or a test, may add records).
var BUILTIN_SOURCES = {};
function noteBuiltinSource(kind, records) {
  if (!kind || !records) return;
  var list = BUILTIN_SOURCES[kind] = BUILTIN_SOURCES[kind] || [];
  if (list.indexOf(records) < 0) list.push(records);
}
function builtinsHaveEdition(kind, ed) {
  var lists = BUILTIN_SOURCES[kind] || [];
  for (var i = 0; i < lists.length; i++) {
    var recs = Array.isArray(lists[i]) ? lists[i] : Object.keys(lists[i]).map(function (k) { return lists[i][k]; });
    for (var j = 0; j < recs.length; j++) {
      if (recs[j] && typeof recs[j] === 'object' && contentSourceOf(recs[j]) !== 'homebrew' && contentEditionOf(recs[j]) === ed) return true;
    }
  }
  return false;
}
// v26.150: a kind whose content group is still pending keeps the fallback
// after its first built-ins arrive: the 2024 martial classes (R9) do not end
// the 2014 casters (R10) or subclasses (R11) at a 2024 table. (11op)
// v26.154: and spells, until every level has its 2024 records (Spell plan
// PRs 10a to 12): the 2014 records of a level not yet written stay listed (11ot)
var CONTENT_KIND_PENDING_GROUP = { class: 'classes', subclass: 'classes', spell: 'spells' };
function contentFallbackEdition(kind, tableId) {
  var table = normalizeRulesetId(tableId) || defaultRulesetId();
  if (!kind || table === RULESET_DEFAULT_ID) return null;
  var group = CONTENT_KIND_PENDING_GROUP[kind];
  if (group && (rulesetById(table).contentPending || []).indexOf(group) >= 0) return RULESET_DEFAULT_ID;
  return builtinsHaveEdition(kind, table) ? null : RULESET_DEFAULT_ID;
}
// The kinds that list the 2014 records at a table of `tableId`.
function contentFallbackKinds(tableId) {
  return CONTENT_KINDS.filter(function (k) { return !!contentFallbackEdition(k, tableId); });
}
// What a picker shows. Everyone sees content for the table's ruleset, content
// for both, and homebrew (the table wrote it); a character's picker also
// shows content for the character's own ruleset. `showOther` (the GM's
// filter) shows everything. What a player may ADD is still held to
// `contentFitsCharacter` by the host.
function contentShownFor(view, record) {
  if (!view || view.showOther) return true;
  if (contentSourceOf(record) === 'homebrew') return true;
  var ed = contentEditionOf(record);
  if (ed === 'shared' || ed === view.table) return true;
  if (view.fallback && ed === view.fallback) return true;
  return !!view.character && ed === view.character;
}
// The picker view of a table (and, optionally, one character) for records of
// `kind` (optional: without it there is no fallback).
function contentViewOf(tableId, entity, showOther, kind) {
  var table = normalizeRulesetId(tableId) || defaultRulesetId();
  return { table: table, character: entity ? characterRulesetOf(entity) : null, showOther: !!showOther,
    kind: kind || null, fallback: contentFallbackEdition(kind, table) };
}
// Of several records with one name, the one a table reads: its own edition,
// then one for both, then the other edition.
function pickByEdition(records, tableId) {
  var list = (records || []).filter(Boolean);
  var want = normalizeRulesetId(tableId) || defaultRulesetId();
  var rank = function (r) { var ed = contentEditionOf(r); return ed === want ? 0 : ed === 'shared' ? 1 : 2; };
  var best = null;
  list.forEach(function (r) { if (!best || rank(r) < rank(best)) best = r; });
  return best;
}
// v26.154: of the records a picker shows, one per name: the one `view`'s
// character (else its table) reads, by `pickByEdition`. With the GM's "show
// other edition" every record stays. Order is kept. (Spell plan PR 10a, 11ot)
function contentOnePerName(records, view) {
  var list = (records || []).filter(Boolean);
  if (!view || view.showOther) return list;
  var want = view.character || view.table;
  var groups = {};
  list.forEach(function (r) { var k = String(r.name || '').toLowerCase(); (groups[k] = groups[k] || []).push(r); });
  return list.filter(function (r) { var g = groups[String(r.name || '').toLowerCase()]; return g.length === 1 || pickByEdition(g, want) === r; });
}
// A record with `edition` written out (from its old `rulesVersion`, or 2014
// for a record from before either field). `rulesVersion` stays, read as an
// alias for one release so old saves and spell packs load.
function contentWithEdition(record) {
  if (!record || typeof record !== 'object') return record;
  if (normalizeContentEdition(record.edition)) return record;
  return Object.assign({}, record, { edition: contentEditionOf(record) });
}
// Do two records hold the same edition? (the spell index keeps one per edition)
function sameContentEdition(a, b) { return contentEditionOf(a) === contentEditionOf(b); }
// v26.154: does built-in `lib` serve `rec`? Its own edition, or a built-in
// for both rulesets: an old 2014 copy of a spell written for both since is
// still corrected from it (Spell plan PR 10a, 11ot)
function contentEditionServes(lib, rec) { return sameContentEdition(lib, rec) || contentEditionOf(lib) === 'shared'; }

// ---- The 2014 rules (SRD 5.1) -----------------------------------------------
var RULESET_2014 = {
  id: '2014',
  label: '2014 rules (SRD 5.1)',
  srd: 'SRD 5.1',
  selectable: true,
  pending: [],
  modules: {
    // CONDITION and EXHAUSTION rules: six cumulative levels (EXHAUSTION_LEVELS)
    exhaustion: {
      summary: 'Six levels, each adding an effect: disadvantage on ability checks, half speed, disadvantage on attacks and saves, half hit point maximum, speed 0, death.',
      effects: function (level) { return exhaustionEffects2014(level); },
      description: function (level) { return exhaustionDescription2014(level); },
      maxLevel: function () { return EXHAUSTION_MAX; },
      // v26.116: what one level means, for the track's pips (11nh)
      levelLabel: function (level) { return EXHAUSTION_LEVELS[level] ? EXHAUSTION_LEVELS[level].label : ''; },
      // a long rest removes a level only if the creature ate and drank
      longRestNeedsFood: true,
    },
    // v26.116: the condition table (CONDITION_RULES) (11nh)
    conditions: {
      summary: 'The SRD 5.1 conditions.',
      rule: function (name) { return CONDITION_RULES[name]; },
    },
    // v26.116: the Constitution save to keep concentrating after damage (11nh)
    concentration: {
      summary: 'Damage forces a Constitution save, DC 10 or half the damage taken, whichever is higher.',
      saveDc: function (damage) { return Math.max(10, Math.floor((Number(damage) || 0) / 2)); },
    },
    // A surprised creature takes no action, bonus action, reaction or move on
    // its first turn.
    surprise: {
      summary: 'A surprised creature cannot move or take an action on its first turn, nor a reaction until that turn ends.',
      blocksTurn: function (entity) { return !!(entity && entity.surprised); },
      // no effect on the initiative roll itself
      initiative: function () { return null; },
      badge: 'Surprised: no actions, movement, or reactions until this turn ends',
    },
    // Long rest: half the total Hit Dice back (minimum 1); one long rest in 24
    // hours unless the GM turns the limit off.
    rest: {
      summary: 'A long rest restores half your total Hit Dice (minimum 1); one long rest in 24 hours.',
      longRestHitDice: function (total) { return Math.max(1, Math.floor(total / 2)); },
      longRestLimitDefault: true,
      // what breaks a rest in progress; the GM judges it (no rest timer)
      interruptedBy: 'At least 1 hour of walking, fighting, casting spells or similar adventuring activity.',
      hitDicePhrase: 'recovers Hit Dice (up to half, min 1)',
      // a line the GM's rest prompt adds (none: the 2014 prompt is unchanged)
      confirmNote: '',
    },
    // v26.111: the procedures the 2024 rules change that no engine code reads
    // through a module yet. Each is the 2014 rule, described; the release
    // that brings its 2024 version moves the engine onto it (CONTRACT 11nc).
    // SRD 5.1, Combat, "Grappling" and "Shoving a Creature": a contest
    // (v26.143, R6: read by CONTEST_RESOLVE and GRAPPLE_ESCAPE, CONTRACT 11oi)
    grapple: {
      summary: 'Grapple and shove replace one attack: a Strength (Athletics) check contested by the target\'s Athletics or Acrobatics.',
      // 'contest': Athletics against the target's Athletics or Acrobatics
      resolution: 'contest',
      // the escape: the grappled creature's check contested by the grappler's Athletics
      escape: 'contest',
      dc: function () { return null; },
    },
    // SRD 5.1, Using Ability Scores, "Hiding": Stealth contested by Perception
    hiding: {
      summary: 'Hide is a Dexterity (Stealth) check contested by the searcher\'s Wisdom (Perception).',
      // no fixed DC: the check is the number observers must meet
      dc: null,
      // what lets a creature try: unseen, or heavily obscured
      needsCover: false,
      // hidden also gives the Invisible condition
      invisible: false,
      // spotted by one observer: hidden from that one only
      foundByOne: false,
    },
    // The standard actions (SRD 5.1, Combat, "Actions in Combat"). Not a
    // module the GM can take from the other ruleset. (v26.143, CONTRACT 11oi)
    actions: {
      summary: 'Attack, Cast a Spell, Dash, Disengage, Dodge, Help, Hide, Ready, Search, Use an Object.',
      labels: { castAction: 'Cast a Spell', useObject: 'Use an Object' },
      // the actions this ruleset adds to the drawer
      extra: [],
      searchSkills: ['Perception', 'Investigation'],
      // Help with a check: any task (2014) or one of the helper's skill proficiencies (2024)
      helpCheck: 'any',
      // the drawer's descriptions that differ from the 2014 ones (none here)
      descs: {},
    },
    // SRD 5.1, Character Details, "Inspiration": the GM awards it; you have it
    // or you don't; spend it on an attack roll, saving throw or ability check
    // for advantage on that roll. (v26.118, CONTRACT 11nj)
    inspiration: {
      summary: 'Inspiration comes from the GM; spend it for advantage on one attack roll, saving throw or ability check.',
      label: 'Inspiration',
      // 'advantage': spent before the roll, for advantage on it
      use: 'advantage',
      // SRD 5.1, "Passing Inspiration": if you have it, you can give it to
      // another player character (v26.135, CONTRACT 11oa)
      pass: 'give',
    },
    weaponMastery: {
      summary: 'No weapon mastery properties.',
      // v26.146: read by the mastery engine (CONTRACT 11ol); none at 2014
      enabled: false,
      slots: function () { return 0; },
      swapOnRest: function () { return 0; },
      allows: function () { return false; },
    },
    // SRD 5.1, Spellcasting, "Bonus Action": after a bonus-action spell, the
    // only other spell that turn is a cantrip with a casting time of 1 action.
    slotPerTurn: {
      summary: 'After casting a bonus-action spell, the only other spell that turn is a cantrip with a casting time of one action.',
      bonusActionRule: true,
      oneSlotPerTurn: false,
    },
    // v26.149: character origins (R8, CONTRACT 11oo). Build content: read in
    // the CHARACTER's ruleset (`buildRules`), never overridden by a module.
    // SRD 5.1: a race raises scores; a background gives skills, tools,
    // languages and a feature; a feat is taken in place of an Ability Score
    // Improvement. This app's builder lets the player spread a background
    // boost over any abilities (v8.6), so that stays.
    origins: {
      summary: 'A background gives skills, tools, languages and a feature; feats are taken in place of an Ability Score Improvement; a fighting style is a class choice.',
      backgroundAbilities: false,
      originFeats: false,
      fightingStyleFeats: false,
      featsOnce: false,
      gwf: { rerollAtOrBelow: 2 },
      creationLanguages: null,
      // languages a table of this ruleset does not list
      hiddenLanguages: ['Common Sign Language', 'Druidic', 'Thieves\u2019 Cant'],
    },
    // v26.157: SRD 5.1 has no Initiative score: every combatant rolls (R12a,
    // CONTRACT 11ow)
    initiative: {
      summary: 'Every combatant rolls initiative.',
      scores: false,
    },
    // v26.158 (R12b, CONTRACT 11ox): SRD 5.1, Equipment, Adventuring Gear,
    // "Potion of Healing": "Drinking or administering a potion takes an action."
    potions: {
      summary: 'Drinking a potion takes an action.',
      cost: 'action',
    },
    // Spells: a spell written for another ruleset is refused at the cast.
    content: {
      // (exactly the v8.82 check: a spell that names no ruleset is the table's)
      spellRefusal: function (spell, state) {
        var norm = function (v) { return String(v || 'dnd5e-2014').replace(/^dnd5e-/, ''); };
        var tableRaw = state && state.table && state.table.rulesVersion;
        var table = norm(tableRaw);
        var own = norm((spell && (spell.edition || spell.rulesVersion)) || tableRaw);
        if (own === 'shared' || own === table) return null;
        return ((spell && spell.name) || 'That spell') + ' is written for the ' + own + ' rules, but this table uses ' + table + '.';
      },
      // the note a spell's row carries when it is not the table's edition:
      // at a 2014 table, the refusal it will meet at the cast
      spellFlag: function (spell, state) { return this.spellRefusal(spell, state) || ''; },
    },
  },
};
// '2014 rules: this table plays 2024' for a spell from another edition, '' otherwise.
function spellEditionFlag(spell, state) {
  var ed = contentEditionOf(spell);
  var table = rulesetIdOfState(state);
  if (ed === 'shared' || ed === table) return '';
  return 'Written for the ' + ed + ' rules; this table plays ' + table + '. It works as written.';
}

// ---- The 2024 rules (SRD 5.2.1) ---------------------------------------------
// v26.111: choosable, shown as PARTIAL while `pending` names a procedure that
// still follows 2014. Each release that brings a 2024 module replaces it here,
// checked against the SRD 5.2.1 text with the section cited, and takes its
// name off `pending`. (CONTRACT 11nc)
var RULESET_2024 = {
  id: '2024',
  label: '2024 rules (SRD 5.2.1)',
  srd: 'SRD 5.2.1',
  selectable: true,
  // v26.146: every procedure module is 2024 now (CONTRACT 11ol)
  pending: [],
  // and the content still read as 2014, listed until the release that brings
  // it: origins (R8), classes (R9 to R11), monsters (R12a) and items (R12b)
  contentPending: ['spells'],   // v26.154: spells, until Spell 12 (11ot); v26.157: monsters are 2024 (11ow); v26.158: items (11ox)
  // v26.149: origins are 2024 now (R8, 11oo); v26.152: classes and subclasses (R11, 11or)
  modules: Object.assign({}, RULESET_2014.modules, {
    // ---- v26.116, R4: the core procedures (CONTRACT 11nh). Each checked
    // against the SRD 5.2.1 text; the section is named beside it.
    // SRD 5.2.1, Rules Glossary, "Exhaustion [Condition]": levels are
    // cumulative; a D20 Test's roll is reduced by 2 times the level; Speed is
    // reduced by 5 times the level in feet; level 6 is death; finishing a Long
    // Rest removes 1 level.
    exhaustion: {
      summary: 'Each level: -2 to every D20 Test and -5 ft Speed, cumulative; level 6 is death; a long rest removes one level.',
      effects: function (level) { return exhaustionEffects2024(level); },
      description: function (level) { return exhaustionDescription2024(level); },
      maxLevel: function () { return EXHAUSTION_MAX; },
      levelLabel: function (level) { return exhaustionLevelLabel2024(level); },
      longRestNeedsFood: false,
    },
    // SRD 5.2.1, Rules Glossary, "Surprise", and Playing the Game, Combat,
    // "Initiative": a surprised combatant has Disadvantage on its Initiative
    // roll. It loses no turn.
    surprise: {
      summary: 'A surprised creature has disadvantage on its initiative roll; it loses no turn.',
      blocksTurn: function () { return false; },
      initiative: function (entity) { return entity && entity.surprised ? 'disadvantage' : null; },
      badge: 'Surprised: disadvantage on the initiative roll (2024 rules); no lost turn',
    },
    // SRD 5.2.1, Rules Glossary, "Long Rest": regain all lost Hit Points and
    // all spent Hit Point Dice; Exhaustion is reduced by 1; at least 16 hours
    // between the end of one and the start of the next; interrupted by rolling
    // Initiative, casting a spell other than a cantrip, taking any damage, or
    // 1 hour of walking or other physical exertion.
    rest: {
      summary: 'A long rest restores all Hit Dice; it is interrupted by rolling initiative, casting a spell other than a cantrip, taking damage, or an hour of exertion.',
      longRestHitDice: function (total) { return Math.max(0, Math.floor(Number(total) || 0)); },
      longRestLimitDefault: true,
      interruptedBy: 'Rolling initiative, casting a spell other than a cantrip, taking any damage, or 1 hour of walking or other physical exertion. With 1 hour rested before it, the rest counts as a short rest.',
      hitDicePhrase: 'recovers all spent Hit Dice',
      // there is no rest timer: the GM judges an interruption, so the prompt says what counts
      confirmNote: 'Under the 2024 rules a long rest is interrupted by rolling initiative, casting a spell other than a cantrip, taking any damage, or 1 hour of exertion; if that happened, cancel and use a short rest instead.',
    },
    // SRD 5.2.1, Rules Glossary, "Grappled", "Incapacitated" and "Invisible"
    // [Condition]. The other conditions read as in SRD 5.1.
    conditions: {
      summary: 'The SRD 5.2.1 conditions: Grappled gives disadvantage on attacks against anyone but the grappler; Incapacitated also stops speech, ends concentration and gives disadvantage on initiative; Invisible gives advantage on initiative.',
      rule: function (name) { return CONDITION_RULES_2024[name]; },
    },
    // SRD 5.2.1, Rules Glossary, "Concentration": the DC equals 10 or half the
    // damage taken (round down), whichever is higher, up to a maximum DC of 30.
    concentration: {
      summary: 'Damage forces a Constitution save, DC 10 or half the damage taken, whichever is higher, up to 30.',
      saveDc: function (damage) { return Math.min(30, Math.max(10, Math.floor((Number(damage) || 0) / 2))); },
    },
    // ---- v26.118, R5 (CONTRACT 11nj) ----
    // SRD 5.2.1, Rules Glossary, "Heroic Inspiration", and Playing the Game,
    // D20 Tests, "Heroic Inspiration" and "Interactions with Rerolls": expend
    // it to reroll any die immediately after rolling it, and use the new roll;
    // never more than one instance; with advantage or disadvantage, reroll one
    // of the two d20s. The engine rerolls the lower d20, which is always the
    // better choice: with advantage the higher one is kept, with disadvantage
    // the lower one would be kept anyway.
    inspiration: {
      summary: 'Heroic Inspiration: after rolling any die, spend it to reroll that die and use the new roll. You never have more than one.',
      label: 'Heroic Inspiration',
      // 'reroll': spent after the roll, on one die
      use: 'reroll',
      // SRD 5.2.1, Rules Glossary, "Heroic Inspiration": if you gain it but
      // already have it, it is lost unless you give it to a player character
      // who lacks it (v26.135, CONTRACT 11oa)
      pass: 'onGain',
    },
    // SRD 5.2.1, Spells, Casting Spells, Casting Time, "One Spell with a Spell
    // Slot per Turn": on a turn, you can expend only one spell slot to cast a
    // spell. The 2014 bonus-action spell rule is not in SRD 5.2.1.
    slotPerTurn: {
      summary: 'On a turn, a creature can expend only one spell slot to cast a spell. Cantrips, rituals and casts that use no slot are not limited.',
      bonusActionRule: false,
      oneSlotPerTurn: true,
    },
    // ---- v26.146, R7: weapon mastery (CONTRACT 11ol) ----
    // SRD 5.2.1, Equipment, Weapons, "Mastery Properties": "Each weapon has a
    // mastery property, which is usable only by a character who has a
    // feature, such as Weapon Mastery, that unlocks the property for the
    // character." Classes, Level 1: Weapon Mastery: the Barbarian ("two kinds
    // of Simple or Martial Melee weapons"), the Fighter ("three kinds of
    // Simple or Martial weapons") and the Paladin, Ranger and Rogue ("two
    // kinds of weapons ... with which you have proficiency"). The Barbarian
    // and Fighter tables raise the count (Barbarian 3 at 4, 4 at 10; Fighter
    // 4 at 4, 5 at 10, 6 at 16). On a Long Rest a Barbarian or Fighter can
    // "change one of those weapon choices"; a Paladin, Ranger or Rogue "can
    // change the kinds of weapons you chose".
    weaponMastery: {
      summary: 'Barbarians, Fighters, Paladins, Rangers and Rogues choose weapon kinds whose mastery property they use (Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex), and change them after a long rest.',
      enabled: true,
      // the count for one creature: the best of its classes, or the GM's number
      slots: function (entity) { return weaponMasterySlots2024(entity); },
      // how many choices a long rest lets it change
      swapOnRest: function (entity) { return weaponMasterySwaps2024(entity); },
      // may it choose this kind of weapon? (`info`: { category, melee, proficient })
      allows: function (entity, info) { return weaponMasteryAllows2024(entity, info); },
    },
    // ---- v26.143, R6: actions (CONTRACT 11oi) ----
    // SRD 5.2.1, Rules Glossary, "Unarmed Strike": Grapple and Shove are
    // options of an Unarmed Strike. "The target must succeed on a Strength or
    // Dexterity saving throw (it chooses which)"; "The DC for the saving
    // throw and any escape attempts equals 8 plus your Strength modifier and
    // Proficiency Bonus." "Grappling", "Ending a Grapple": the grappled
    // creature uses its action for a Strength (Athletics) or Dexterity
    // (Acrobatics) check against the grapple's escape DC.
    grapple: {
      summary: 'Grapple and shove are Unarmed Strike options: the target makes a Strength or Dexterity save (its choice) against 8 + your Strength modifier + Proficiency Bonus; the escape is a check against the same DC.',
      resolution: 'save',
      escape: 'dc',
      dc: function (entity) { return unarmedStrikeDc(entity); },
    },
    // SRD 5.2.1, Rules Glossary, "Hide [Action]": a DC 15 Dexterity (Stealth)
    // check while Heavily Obscured or behind Three-Quarters Cover or Total
    // Cover, out of any enemy's line of sight. On a success you have the
    // Invisible condition while hidden; the check's total is the DC to find
    // you with a Wisdom (Perception) check. You stop being hidden when "an
    // enemy finds you", you attack, or cast a spell with a Verbal component.
    hiding: {
      summary: 'Hide: a DC 15 Dexterity (Stealth) check while heavily obscured or behind three-quarters or total cover, out of every enemy\'s sight. Hidden, you are Invisible; the check is the DC to find you.',
      dc: 15,
      needsCover: true,
      invisible: true,
      foundByOne: true,
    },
    // SRD 5.2.1, Playing the Game, "Actions", and the Rules Glossary entries
    // "Influence", "Magic", "Search", "Study", "Utilize" and "Help [Action]".
    actions: {
      summary: 'Attack, Dash, Disengage, Dodge, Help, Hide, Influence, Magic, Ready, Search, Study, Utilize.',
      labels: { castAction: 'Magic', useObject: 'Utilize' },
      extra: ['study', 'influence'],
      // "Search [Action]", the Search table
      searchSkills: ['Insight', 'Medicine', 'Perception', 'Survival'],
      // "Help [Action]", Assist an Ability Check: "Choose one of your skill or
      // tool proficiencies"
      helpCheck: 'proficientSkill',
      descs: {
        castAction: 'Cast a spell with a casting time of an action, or use a feature or magic item that needs the Magic action.',
        useObject: 'Use an object that needs an action.',
        grapple: 'Unarmed Strike: the target makes a Strength or Dexterity save or is Grappled.',
        shove: 'Unarmed Strike: the target makes a Strength or Dexterity save or is pushed 5 feet or knocked Prone.',
        hide: 'A DC 15 Dexterity (Stealth) check while heavily obscured or behind three-quarters cover, out of every enemy\'s sight.',
        search: 'A Wisdom check to discern something that is not obvious: Insight, Medicine, Perception or Survival.',
        help: 'Give an ally advantage on a check with one of your proficiencies, or on an attack against an enemy within 5 feet of you.',
      },
    },
    // ---- v26.149, R8: character origins (CONTRACT 11oo) ----
    // SRD 5.2.1, Character Origins, "Parts of a Background": three abilities,
    // "Increase one by 2 and another one by 1, or increase all three by 1.
    // None of these increases can raise a score above 20"; an Origin feat.
    // Feats, "Parts of a Feat": "A feat can be taken only once unless its
    // description states otherwise". Feats, "Fighting Style Feats" (a class's
    // Fighting Style feature chooses one); "Great Weapon Fighting": "treat any
    // 1 or 2 on a damage die as a 3". Character Creation, "Choose Languages":
    // Common plus two from the Standard Languages table.
    origins: {
      summary: 'A background raises three abilities (+2/+1 or +1/+1/+1, up to 20) and gives an Origin feat, two skills and a tool; species give no ability scores; a fighting style is a feat; Common plus two standard languages.',
      backgroundAbilities: true,
      backgroundAbilityMax: 20,
      originFeats: true,
      fightingStyleFeats: true,
      featsOnce: true,
      gwf: { faceFloor: 3 },
      creationLanguages: { standard: 2 },
      hiddenLanguages: [],
    },
    // v26.157 (R12a, CONTRACT 11ow): SRD 5.2.1, Rules Glossary, "Initiative":
    // "Sometimes a GM might have combatants use their Initiative scores
    // instead of rolling Initiative. Your Initiative score equals 10 plus your
    // Dexterity modifier. If you have Advantage on Initiative rolls, increase
    // your Initiative score by 5. If you have Disadvantage on those rolls,
    // decrease that score by 5." Monsters, "Initiative": "If you don't want to
    // roll a monster's Initiative, use the Initiative score". Whether to use
    // them is the GM's choice, in the initiative tracker.
    initiative: {
      summary: 'The GM may have combatants take their Initiative score (10 + modifier; +5 with advantage, -5 with disadvantage) instead of rolling.',
      scores: true,
    },
    // v26.158 (R12b, CONTRACT 11ox): SRD 5.2.1, Magic Items, "Potions",
    // "Using a Potion": "Drinking a potion or administering it to another
    // creature requires a Bonus Action."
    potions: {
      summary: 'Drinking a potion takes a Bonus Action.',
      cost: 'bonus',
    },
    // A spell written for 2014 is not refused at a 2024 table: the record
    // carries its own rules, and its row is flagged (design, decision 1).
    content: {
      spellRefusal: function () { return null; },
      spellFlag: function (spell, state) { return spellEditionFlag(spell, state); },
    },
  }),
};

var RULESETS = { '2014': RULESET_2014, '2024': RULESET_2024 };

// The attribution each SRD's licence (CC-BY-4.0) asks for, word for word.
// Checked against the SRD 5.1 text and the SRD 5.2.1 legal page (CONTRACT 11mz).
var SRD_ATTRIBUTIONS = [
  { srd: 'SRD 5.1', text: 'This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.' },
  { srd: 'SRD 5.2.1', text: 'This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.' },
];
var SRD_ADAPTATION_NOTE = 'Adapted for Burrows & Badgers; rules text may be shortened.';

function rulesetById(id) { return RULESETS[normalizeRulesetId(id) || defaultRulesetId()]; }
// v26.149: origins are build content, read in the ruleset the character is
// built under, so a 2014 character at a 2024 table keeps its 2014 build
// (design: "A 2014 character at a 2024 table keeps its build"). (11oo)
function originRulesOf(id) { return rulesetById(id).modules.origins; }
function buildRules(entity) { return originRulesOf(characterRulesetOf(entity)); }
// The ruleset a (possibly new) character's build is read in: its own, else
// the table's.
function buildRulesetOf(entity, tableId) {
  return normalizeRulesetId(entity && entity.ruleset) || normalizeRulesetId(tableId) || defaultRulesetId();
}
// A ruleset is partial while some of its procedures still follow another's.
function rulesetIsPartial(r) { return !!(r && ((r.pending && r.pending.length) || (r.contentPending && r.contentPending.length))); }
// v26.146: what a ruleset still takes from 2014: its pending procedures, then
// its pending content (CONTRACT 11ol)
function rulesetStillOn2014(r) { return [].concat((r && r.pending) || [], (r && r.contentPending) || []); }

// ---- v26.146: Weapon Mastery under the 2024 rules (CONTRACT 11ol) -----------
// Each class's Weapon Mastery column, from its features table in SRD 5.2.1:
// [level from which, count].
var WEAPON_MASTERY_2024 = {
  Barbarian: { table: [[1, 2], [4, 3], [10, 4]], swap: 'one', meleeOnly: true },
  Fighter: { table: [[1, 3], [4, 4], [10, 5], [16, 6]], swap: 'one' },
  Paladin: { table: [[1, 2]], swap: 'all', proficientOnly: true },
  Ranger: { table: [[1, 2]], swap: 'all', proficientOnly: true },
  Rogue: { table: [[1, 2]], swap: 'all', proficientOnly: true },
};
function weaponMasteryClasses2024(entity) {
  var list = Array.isArray(entity && entity.classes) && entity.classes.length ? entity.classes
    : (entity && entity.class ? [{ class: entity.class, level: entity.level }] : []);
  return list.map(function (c) {
    var spec = WEAPON_MASTERY_2024[c && c['class']];
    if (!spec) return null;
    var lvl = Number(c.level) || 1, n = 0;
    spec.table.forEach(function (row) { if (lvl >= row[0]) n = row[1]; });
    return { name: c['class'], spec: spec, count: n };
  }).filter(Boolean);
}
function weaponMasterySlots2024(entity) {
  if (entity && Number.isFinite(Number(entity.weaponMasteryCount)) && entity.weaponMasteryCount !== null && entity.weaponMasteryCount !== '') {
    return Math.max(0, Math.floor(Number(entity.weaponMasteryCount)));
  }
  return weaponMasteryClasses2024(entity).reduce(function (m, c) { return Math.max(m, c.count); }, 0);
}
function weaponMasterySwaps2024(entity) {
  var cs = weaponMasteryClasses2024(entity);
  var slots = weaponMasterySlots2024(entity);
  if (!slots) return 0;
  return cs.some(function (c) { return c.spec.swap === 'all'; }) || !cs.length ? slots : 1;
}
function weaponMasteryAllows2024(entity, info) {
  if (!info || !info.category) return false;
  var cs = weaponMasteryClasses2024(entity);
  // with only the GM's number, any Simple or Martial weapon
  if (!cs.length) return true;
  return cs.some(function (c) {
    if (c.spec.meleeOnly && !info.melee) return false;
    if (c.spec.proficientOnly && !info.proficient) return false;
    return true;
  });
}

// ---- Module overrides (v26.111, CONTRACT 11nc) ----------------------------------
// The GM may take any of eight self-contained procedures from the other
// ruleset. Classes, subclasses, species, backgrounds and feats are not
// overridable: mixing those is what homebrew and "Show other edition" are for.
// Stored as state.table.ruleModules = { [module]: '2014' | '2024' }; a module
// not named follows the table's ruleset.
var RULE_MODULE_OVERRIDES = ['exhaustion', 'surprise', 'grapple', 'hiding', 'inspiration', 'weaponMastery', 'slotPerTurn', 'rest'];
var RULE_MODULE_LABELS = {
  exhaustion: 'Exhaustion', surprise: 'Surprise', grapple: 'Grapple and shove', hiding: 'Hiding',
  inspiration: 'Heroic Inspiration', weaponMastery: 'Weapon mastery', slotPerTurn: 'One spell slot per turn', rest: 'Long-rest recovery',
};
// v26.116: procedures a switch can change that the GM cannot override: the
// switch report lists them beside the eight (11nh)
var RULE_MODULE_REPORTED = RULE_MODULE_OVERRIDES.concat(['conditions', 'concentration', 'potions']);   // v26.158: potions (11ox)
RULE_MODULE_LABELS.conditions = 'Conditions';
// v26.146: content still read as 2014 at a 2024 table (CONTRACT 11ol)
RULE_MODULE_LABELS.origins = 'Species, backgrounds and feats';
RULE_MODULE_LABELS.classes = 'Classes and subclasses';
RULE_MODULE_LABELS.monstersItems = 'Monsters and items';
RULE_MODULE_LABELS.items = 'Items, weapons and armour';   // v26.157: monsters are 2024 (11ow)
RULE_MODULE_LABELS.spells = 'Spells of levels 4 to 9';
RULE_MODULE_LABELS.concentration = 'Concentration';
RULE_MODULE_LABELS.potions = 'Drinking a potion';   // v26.158 (11ox)
function normalizeRuleModules(m) {
  var out = {};
  if (!m || typeof m !== 'object') return out;
  RULE_MODULE_OVERRIDES.forEach(function (k) { var id = normalizeRulesetId(m[k]); if (id) out[k] = id; });
  return out;
}
function ruleModulesOfState(state) { return normalizeRuleModules(state && state.table && state.table.ruleModules); }
// The table with one module set ('2014', '2024') or back to following the
// ruleset (anything else); null for a module that cannot be overridden.
function tableWithRuleModule(table, key, id) {
  if (RULE_MODULE_OVERRIDES.indexOf(key) < 0) return null;
  var mods = normalizeRuleModules(table && table.ruleModules);
  var want = normalizeRulesetId(id);
  if (want) mods[key] = want; else delete mods[key];
  return Object.assign({}, table || {}, { ruleModules: mods });
}
function ruleModulesKey(mods) {
  return RULE_MODULE_OVERRIDES.filter(function (k) { return mods && mods[k]; }).map(function (k) { return k + ':' + mods[k]; }).join(',');
}
var COMPOSED_RULESETS = {};
// The ruleset a table plays: its ruleset, with each overridden module taken
// from the ruleset the GM named. With no override it IS the base object.
function composeRuleset(id, mods) {
  var base = RULESETS[normalizeRulesetId(id) || defaultRulesetId()];
  var key = ruleModulesKey(mods);
  if (!key) return base;
  var full = base.id + '|' + key;
  var cached = COMPOSED_RULESETS[full];
  // a cached composition holds only while the modules it was built from do
  var fresh = cached && cached.base === base && cached.pendingKey === base.pending.join() && RULE_MODULE_OVERRIDES.every(function (k) {
    return cached.ruleset.modules[k] === ((mods[k] && mods[k] !== base.id) ? RULESETS[mods[k]].modules[k] : base.modules[k]);
  });
  if (!fresh) {
    var modules = Object.assign({}, base.modules);
    var overrides = {};
    RULE_MODULE_OVERRIDES.forEach(function (k) {
      if (mods[k] && mods[k] !== base.id) { modules[k] = RULESETS[mods[k]].modules[k]; overrides[k] = mods[k]; }
    });
    var pending = base.pending.filter(function (k) { return !(mods[k] && mods[k] !== base.id); });
    COMPOSED_RULESETS[full] = { base: base, pendingKey: base.pending.join(),
      ruleset: Object.assign({}, base, { modules: modules, overrides: overrides, pending: pending }) };
  }
  return COMPOSED_RULESETS[full].ruleset;
}
// Which ruleset each procedure follows at a table: { module: '2014' | '2024' }.
// A pending module follows 2014 whatever the table says.
function procedureEditions(state) {
  var id = rulesetIdOfState(state);
  var mods = ruleModulesOfState(state);
  var out = {};
  RULE_MODULE_OVERRIDES.forEach(function (k) {
    var from = mods[k] || id;
    out[k] = RULESETS[from].pending.indexOf(k) >= 0 ? RULESET_DEFAULT_ID : from;
  });
  return out;
}
function selectableRulesets() {
  return RULESET_IDS.map(function (id) { return RULESETS[id]; }).filter(function (r) { return r.selectable; });
}

// ---- The context every entry point sets --------------------------------------
var RULESET_CONTEXT = {
  stack: [],        // ids pushed by withTableRules, innermost last
  modules: [],      // v26.111: the table's module overrides, beside each id
  renderModules: null, // and the render root's
  render: null,     // the id the render root last drew with
  fallback: null,   // the test harness's default (BNB_TEST_RULESET)
  strict: false,    // throw on a rule run outside an entry point or under another table's ruleset
  trace: null,      // an array to record every activeRules() id in, for the context test
};
function currentRulesetId() {
  var st = RULESET_CONTEXT.stack;
  if (st.length) return st[st.length - 1];
  return RULESET_CONTEXT.render || null;
}
// Run `fn` with the table's ruleset in force, and restore the one before.
function withTableRules(state, fn) {
  RULESET_CONTEXT.stack.push(rulesetIdOfState(state));
  RULESET_CONTEXT.modules.push(ruleModulesOfState(state));
  try { return fn(); } finally { RULESET_CONTEXT.stack.pop(); RULESET_CONTEXT.modules.pop(); }
}
// The render root draws one table; what it draws, and every handler it
// wires, follows that table's ruleset.
function setRenderRuleset(state) {
  RULESET_CONTEXT.render = rulesetIdOfState(state);
  RULESET_CONTEXT.renderModules = ruleModulesOfState(state);
  return RULESET_CONTEXT.render;
}
function activeRules() {
  var id = currentRulesetId();
  if (!id) {
    if (RULESET_CONTEXT.strict) throw new Error('ruleset: a rule ran outside an entry point');
    id = defaultRulesetId();
  }
  if (RULESET_CONTEXT.trace) RULESET_CONTEXT.trace.push(id);
  return composeRuleset(id, currentRuleModules());
}
// The module overrides beside the current id (innermost entry point, then render root).
function currentRuleModules() {
  var m = RULESET_CONTEXT.modules;
  if (m.length) return m[m.length - 1];
  if (RULESET_CONTEXT.stack.length) return null;
  return RULESET_CONTEXT.renderModules;
}
// The ruleset of the table this state belongs to. Under `strict`, asking for
// it inside an entry point working on a different table throws.
function rules(state) {
  var id = rulesetIdOfState(state);
  var cur = RULESET_CONTEXT.stack.length ? RULESET_CONTEXT.stack[RULESET_CONTEXT.stack.length - 1] : null;
  if (RULESET_CONTEXT.strict && cur && cur !== id) throw new Error('ruleset: a rule ran under ' + cur + ' for a ' + id + ' table');
  if (RULESET_CONTEXT.trace) RULESET_CONTEXT.trace.push(id);
  return composeRuleset(id, ruleModulesOfState(state));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RULESET_IDS: RULESET_IDS, RULESETS: RULESETS, SRD_ATTRIBUTIONS: SRD_ATTRIBUTIONS,
    normalizeRulesetId: normalizeRulesetId, rulesetIdOfState: rulesetIdOfState, contentEditionOf: contentEditionOf };
}
