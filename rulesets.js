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
  return t.rulesVersion === want ? t : Object.assign({}, t, { rulesVersion: want });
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
function contentFitsCharacter(state, entity, record) {
  var ed = contentEditionOf(record);
  return ed === 'shared' || ed === rulesetIdOfState(state) || ed === characterRulesetOf(entity);
}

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
      effects: function (level) { return exhaustionEffects2014(level); },
      description: function (level) { return exhaustionDescription2014(level); },
      maxLevel: function () { return EXHAUSTION_MAX; },
    },
    // A surprised creature takes no action, bonus action, reaction or move on
    // its first turn.
    surprise: {
      blocksTurn: function (entity) { return !!(entity && entity.surprised); },
    },
    // Long rest: half the total Hit Dice back (minimum 1); one long rest in 24
    // hours unless the GM turns the limit off.
    rest: {
      longRestHitDice: function (total) { return Math.max(1, Math.floor(total / 2)); },
      longRestLimitDefault: true,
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
    },
  },
};

// ---- The 2024 rules (SRD 5.2.1) ---------------------------------------------
// Not choosable yet: every module is still the 2014 one. Each release that
// brings a 2024 module replaces it here and takes its name off `pending`.
var RULESET_2024 = {
  id: '2024',
  label: '2024 rules (SRD 5.2.1)',
  srd: 'SRD 5.2.1',
  selectable: false,
  pending: Object.keys(RULESET_2014.modules),
  modules: Object.assign({}, RULESET_2014.modules),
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
function selectableRulesets() {
  return RULESET_IDS.map(function (id) { return RULESETS[id]; }).filter(function (r) { return r.selectable; });
}

// ---- The context every entry point sets --------------------------------------
var RULESET_CONTEXT = {
  stack: [],        // ids pushed by withTableRules, innermost last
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
  try { return fn(); } finally { RULESET_CONTEXT.stack.pop(); }
}
// The render root draws one table; what it draws, and every handler it
// wires, follows that table's ruleset.
function setRenderRuleset(state) {
  RULESET_CONTEXT.render = rulesetIdOfState(state);
  return RULESET_CONTEXT.render;
}
function activeRules() {
  var id = currentRulesetId();
  if (!id) {
    if (RULESET_CONTEXT.strict) throw new Error('ruleset: a rule ran outside an entry point');
    id = defaultRulesetId();
  }
  if (RULESET_CONTEXT.trace) RULESET_CONTEXT.trace.push(id);
  return RULESETS[id];
}
// The ruleset of the table this state belongs to. Under `strict`, asking for
// it inside an entry point working on a different table throws.
function rules(state) {
  var id = rulesetIdOfState(state);
  var cur = RULESET_CONTEXT.stack.length ? RULESET_CONTEXT.stack[RULESET_CONTEXT.stack.length - 1] : null;
  if (RULESET_CONTEXT.strict && cur && cur !== id) throw new Error('ruleset: a rule ran under ' + cur + ' for a ' + id + ' table');
  if (RULESET_CONTEXT.trace) RULESET_CONTEXT.trace.push(id);
  return RULESETS[id];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RULESET_IDS: RULESET_IDS, RULESETS: RULESETS, SRD_ATTRIBUTIONS: SRD_ATTRIBUTIONS,
    normalizeRulesetId: normalizeRulesetId, rulesetIdOfState: rulesetIdOfState, contentEditionOf: contentEditionOf };
}
