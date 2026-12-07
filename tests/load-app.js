'use strict';
// Load the *built* bundle (app.compiled.js) inside a Node vm sandbox with
// minimal browser stubs, so the security-critical pure functions
// (filterStateForPlayer, sanitizeEntityForPlayer, effectiveMapIdForPeer,
// mapImageJobsForPeer, reducer, migrateState, ...) can be unit-tested without a
// browser or Playwright. The bundle is a flat script that ends in a
// ReactDOM.createRoot(...).render(...) mount; our stubs make that a no-op so the
// top-level function declarations all land on the sandbox global.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function noop() {}
function makeStubElement() {
  const el = {
    style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop, getAttribute: () => null, removeAttribute: noop,
    appendChild: (c) => c, removeChild: noop, insertBefore: (c) => c, remove: noop,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: () => true,
    querySelector: () => null, querySelectorAll: () => [], focus: noop, blur: noop, click: noop,
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }),
    getContext: () => ({ fillRect: noop, clearRect: noop, drawImage: noop, getImageData: () => ({ data: [] }) }),
    childNodes: [], children: [], firstChild: null, parentNode: null, innerHTML: '', textContent: '',
  };
  return el;
}

function buildSandbox() {
  const storageBack = new Map();
  const storage = {
    getItem: (k) => (storageBack.has(k) ? storageBack.get(k) : null),
    setItem: (k, v) => storageBack.set(k, String(v)),
    removeItem: (k) => storageBack.delete(k),
    clear: () => storageBack.clear(),
    key: (i) => Array.from(storageBack.keys())[i] ?? null,
    get length() { return storageBack.size; },
  };
  const React = {
    createElement: () => ({}), cloneElement: () => ({}), Fragment: Symbol('Fragment'),
    createContext: () => ({ Provider: () => null, Consumer: () => null }),
    useState: (v) => [typeof v === 'function' ? v() : v, noop],
    useEffect: noop, useLayoutEffect: noop, useRef: (v) => ({ current: v ?? null }),
    useCallback: (f) => f, useMemo: (f) => f(), useContext: () => ({}),
    useReducer: (r, s) => [typeof s === 'function' ? s() : s, noop],
    memo: (f) => f, forwardRef: (f) => f,
    // v17.0: the app has a class component now (the error boundary - React has
    // no hook equivalent for getDerivedStateFromError). Without a `Component`
    // to extend, `class X extends React.Component` throws at LOAD time and
    // every test using this harness dies before it runs.
    Component: class { constructor(props) { this.props = props || {}; this.state = {}; }
      setState() {} render() { return null; } },
  };
  const ReactDOM = { createRoot: () => ({ render: noop, unmount: noop }), render: noop, createPortal: (c) => c, flushSync: (f) => f() };
  const doc = {
    getElementById: () => makeStubElement(), createElement: () => makeStubElement(),
    createElementNS: () => makeStubElement(), createTextNode: () => ({}), querySelector: () => null,
    querySelectorAll: () => [], addEventListener: noop, removeEventListener: noop,
    body: makeStubElement(), head: makeStubElement(), documentElement: makeStubElement(),
    fonts: { ready: Promise.resolve(), add: noop }, hidden: false, visibilityState: 'visible', title: '',
  };

  const sandbox = {
    console: { log: noop, warn: noop, error: noop, info: noop, debug: noop },
    setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
    requestAnimationFrame: () => 0, cancelAnimationFrame: noop, queueMicrotask: (f) => Promise.resolve().then(f),
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, WeakMap, WeakSet,
    Promise, Symbol, Error, TypeError, RangeError, parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent, btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
    atob: (s) => Buffer.from(String(s), 'base64').toString('binary'),
    localStorage: storage, sessionStorage: storage,
    indexedDB: { open: () => ({ result: null, addEventListener: noop, onsuccess: null, onerror: null, onupgradeneeded: null }), deleteDatabase: noop },
    navigator: { userAgent: 'node-test', language: 'en-US', clipboard: { writeText: () => Promise.resolve() }, mediaDevices: {} },
    crypto: { randomUUID: () => 'test-' + Math.random().toString(36).slice(2), getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 256) | 0; return a; } },
    performance: { now: () => Date.now() },
    location: { href: 'http://localhost/', origin: 'http://localhost', search: '', hash: '', pathname: '/', reload: noop, assign: noop },
    history: { pushState: noop, replaceState: noop, back: noop },
    document: doc, React, ReactDOM,
    Peer: function Peer() { return { on: noop, connect: () => ({ on: noop, send: noop }), destroy: noop, id: 'peer' }; },
    fetch: () => Promise.reject(new Error('no network in tests')),
    URL, URLSearchParams, TextEncoder, TextDecoder, Blob: function Blob() {}, FileReader: function FileReader() { return { readAsDataURL: noop, addEventListener: noop }; },
    Image: function Image() { return makeStubElement(); }, Audio: function Audio() { return { play: () => Promise.resolve(), pause: noop, addEventListener: noop }; },
    AudioContext: function AudioContext() { return { createGain: () => ({ connect: noop, gain: {} }), createBufferSource: () => ({ connect: noop, start: noop }), destination: {} }; },
    matchMedia: () => ({ matches: false, addEventListener: noop, addListener: noop }),
    alert: noop, confirm: () => true, prompt: () => null,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.webkitAudioContext = sandbox.AudioContext;
  return sandbox;
}

let cachedApi = null;
function loadApp() {
  if (cachedApi) return cachedApi;
  const sandbox = buildSandbox();
  const context = vm.createContext(sandbox);
  const gameData = fs.readFileSync(path.join(ROOT, 'game-data.js'), 'utf8');
  const appBundle = fs.readFileSync(path.join(ROOT, 'app.compiled.js'), 'utf8');
  // v26.108: the ruleset objects load first; BNB_TEST_RULESET picks the
  // harness's default ruleset (the shared-rules run sets it to 2024)
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'rulesets.js'), 'utf8'), context, { filename: 'rulesets.js' });
  vm.runInContext(`RULESET_CONTEXT.fallback = ${JSON.stringify(process.env.BNB_TEST_RULESET || null)};`, context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'spell-schema.js'), 'utf8'), context, { filename: 'spell-schema.js' });
  vm.runInContext(gameData, context, { filename: 'game-data.js' });
  vm.runInContext(appBundle, context, { filename: 'app.compiled.js' });
  const need = ['filterStateForPlayer', 'sanitizeEntityForPlayer', 'effectiveMapIdForPeer', 'mapImageJobsForPeer', 'reducer', 'migrateState', 'initialState', 'ownedByPeer', 'entityOwnedByAnyPlayer',
    'effectiveMaxHp', 'itemHpMaxDelta', 'itemDamageBonus', 'itemSkillBonus', 'damageModsOf', 'autoMitigationForType', 'normalizeTypeList', 'deriveSpeeds',
    'effectivePhysicalDice', 'presetWorld', 'spendSpellSlotPatch', 'spellWantsToHit', 'lowestAvailableSlot', 'slotsRemainingAt',
    'tokenEdgeDistanceFt', 'tokenRadiusPx', 'statusEffectRecord', 'entityAttackAdvMode', 'entitySaveAdvMode', 'combineAdvModes',
    'spellLingerHazard', 'spellAreaPolygon', 'spellSpawnsHazard', 'damagingHazardsAt', 'pointInPoly',
    'endConcentration', 'spellFromLibrary', 'resolveHit', 'isNat1', 'isNat20', 'effectiveD20', 'requireAndSpendSlot',
    'attackCompValue', 'hazardFinalDamage', 'validateSessionImport', 'migrateState',
    'proficiencyBonusOf', 'skillCheckMod', 'savingThrowMod', 'passiveCheckOf', 'abilityCheckMod',
    'weaponProficient', 'migrateEntityProficiencies', 'saveModsFor', 'skillProfLevel', 'resolveD20', 'rollHazardSave',
    'applyHpTransaction', 'effectiveMaxHp', 'grantTempHp',
    'applyDeathSave', 'entityUsesDeathSaves', 'stabilizedRecovery', 'stabilizeCreature', 'attackAllowsNonlethal',
    'spendHitDie', 'migrateHitDice', 'remainingHitDice', 'totalHitDice', 'recoverHitDicePools', 'hitDieForClass', 'parseHitDiceString',
    'applyHitDiceRecovery', 'expireRestEffects',
    'moveBudget', 'moveModeSpeed', 'burrowSpeedOf', 'jumpDistances', 'feetToSquares', 'movementReset',
    'movementTraits', 'squeezeCombatMods', 'entityAttackAdvMode',
    'flyingFalls', 'fallDamage', 'provokesOpportunityAttack', 'canMoveThroughSpace', 'canEndInSpace',
    'tokenFootprintFt', 'tokenFootprintSquares', 'sizeRank', 'sizeCategoryOf', 'canHover', 'isFlying',
    'canRide', 'canCarry', 'canDrag', 'mountDismountCost', 'carryCapacity', 'pushDragLiftCapacity',
    'isTeleport', 'forcedMovementConsumesBudget', 'tokenScaleForSize',
    'grappleContest', 'canInitiateGrapple', 'canGrappleSize', 'hasFreeHand', 'isIncapacitated',
    'grappleEnds', 'grappleMoveMultiplier', 'grappleReachFt',
    'weaponAttackAbility', 'weaponAttackBonus', 'weaponDamage', 'weaponRangeCheck', 'weaponFireCheck',
    'canTwoWeaponFight', 'resolveWeaponAttack', 'weaponIsProficient', 'improvisedWeapon', 'ammoCountOf', 'weaponIsRanged',
    'attacksPerAction', 'attacksRemaining', 'canTakeReaction', 'canAct', 'canMove', 'isSurprised',
    'canMakeOpportunityAttack', 'baseEconomy', 'normalizeEconomy', 'extraActionsOf',
    'coverBetween', 'hasLineOfEffect', 'hasLineOfSight', 'applyCoverToAc', 'applyCoverToDexSave',
    'coverLabel', 'coverInfo', 'areaOriginValid', 'coverFromAreaOrigin', 'coverForTargets',
    'pactMagicFor', 'pactSlotsRemaining', 'spendPactSlotPatch', 'warlockLevelOf', 'hasPactMagic',
    'requireAndSpendSlot', 'canCastSpell', 'castBlockReason', 'spellSlotsMaxFor', 'lowestAvailableSlot',
    'casterKind', 'casterLevelContribution', 'casterClassesOf', 'progressionTable',
    'spellCastingTime', 'castingTimeSlot', 'castingTimeMinutes', 'isActionCantrip',
    'bonusActionSpellRule', 'canCastByTime', 'castingTimeEconomyPatch',
    'spellComponents', 'canSpeak', 'hasSpellFocus', 'hasComponentPouch', 'verbalCheck', 'somaticCheck',
    'materialCheck', 'ritualCheck', 'hasRitualCasting', 'preparedLimitOf', 'knownLimitOf',
    'preparedCountOf', 'knownCountOf', 'preparationCheck', 'knownCheck', 'spellListEligible',
    'spellRequirementsCheck',
    // v9.29: unified target selection
    'TARGET_KINDS', 'makeTargetingContext', 'targetsAreAllied', 'evaluateTarget',
    'evaluateAllTargets', 'addTarget', 'removeTarget', 'clearTargets',
    'selectedTargetList', 'targetingStatus', 'targetingNavigate',
    'targetingContextForWeapon', 'targetingContextForSpell', 'targetingContextForHelp',
    'coverBetween',
    // v9.30: area placement
    'AREA_SHAPES', 'AREA_SHAPE_IDS', 'CONE_HALF_ANGLE', 'ROTATION_STEP',
    'areaContains', 'tokensInArea', 'areaOriginLegal', 'areaAffectedTokens',
    'makeAreaPlacement', 'areaPlacementAt', 'areaRotate', 'areaRotateTo',
    'areaPreview', 'areaRevalidate', 'TOKEN_HIT_BUFFER', 'areaAimAt',
    // v26.95: area dimensions
    'AREA_DIM_FIELDS', 'AREA_LINE_WIDTH_FT', 'AREA_DIM_MAX_FT', 'areaSpecOf', 'areaDimsOf', 'sanitizeAreaDims', 'areaWithDims', 'spellWithAreaDims', 'areaDimsLabel', 'areaGeometry', 'areaPlacementWithDims', 'placementDims', 'workflowAreaPlacement', 'areaResolvePresetFrom', 'migrateSpellAreas', 'SPELL_AREA_CORRECTIONS', 'SPELL_AREAS',
    // v9.31: the movement workflow
    'MOVE_MODES', 'MOVE_MODE_IDS', 'availableMoveModes', 'movementStatus',
    'movePreview', 'reachableRegion', 'explainMoveCorrection', 'moveReconciliation', 'movementPreviewFor',
    'jumpDistances', 'dragPenaltyInfo', 'spellAreaContains', 'tokensInSpellArea',
    // v9.33: the workflow router
    'workflowForOption', 'optionToStandardAction', 'spellById', 'workflowForRadialCategory', 'RADIAL_CATEGORIES', 'RADIAL_CATEGORY_KEYS',
    'scaleSpell', 'applyEvasion', 'ATTACK_RANGE_BUFFER_FT', 'TOKEN_HIT_BUFFER', 'martialArtsDie', 'resolveProgression', 'CLASS_PROGRESSION', 'withCrit', 'offeredRollModifiers', 'activeRollModifiers', 'collectRollModifiers', 'makeRollModifier', 'applyRollModifiers', 'consumeRollModifiers', 'critComponents', 'CONDITION_RULES', 'rollOptionsFor', 'rollBreakdownFor', 'performRoll', 'manualAdvAllowed', 'ROLL_KINDS', 'resolveD20', 'parseAttacksFromAbilities', 'summonEntityTemplate', 'lookupPreset', 'WEAPON_PRESETS', 'weaponFromPreset', 'deriveSpeeds', 'makeEntity', 'cantripDiceMultiplier', 'totalCharacterLevel', 'castLevelFor', 'scaledSpellLabel',
    'spellScaling', 'spellDamageLabel', 'spellDamageParts',
    'rollEffectDamage', 'effectFireKey', 'hasEffectFired', 'effectFiredThisTurn',
    'scheduledEffects', 'effectsContaining', 'useAverageDamage',
    'prepareSpellCast', 'commitSpellCast', 'ownedByPeer', 'slotsRemainingAt', 'pactMagicFor', 'pactSlotsRemaining',
    'validateSpellSchema', 'validateSpellLibrary', 'migrateSpell', 'spellLibraryIndex', 'normalizedSpellDefaults',
    'emptySpellComponents', 'CUSTOM_RESOLUTION_KEYS', 'SPELL_SCHEMA_VERSION', 'hasRitualCasting', 'STANDARD_SPELLS',
    'previewSpellCast', 'previewSpellCastFor',
    // v25.6: the teleport wiring (CONTRACT 11iq)
    'spellReachFt', 'spellRangeLabel', 'spellTargeting', 'teleportMoverId',
    'teleportDestinationLegal', 'spellNeedsTargetToResolve',
    'prepareMove', 'zoneTransitions', 'moveRequestWalk', 'moveRequestForced', 'moveRequestTeleport', 'moveRequestGroup',
    'canRide', 'mountDismountCost', 'grappleMoveMultiplier', 'canMove',
    'prepareAction', 'commitAction', 'ACTION_KINDS', 'attacksPerAction', 'isSurprised',
    'prepareWeaponAttack', 'pendingOpportunityFor', 'resolveWeaponAttack', 'weaponAttackBonus', 'ammoCountOf',
    'targetingContext', 'coverOverrideLogText', 'coverLabel', 'coverInfo', 'applyCoverToAc', 'applyCoverToDexSave',
    'attackAllowsNonlethal', 'entityUsesDeathSaves', 'stabilizedRecovery',
    'longRestLimitEnabled',
    'makeRollModifier', 'modifierApplies', 'collectRollModifiers', 'applyRollModifiers',
    'consumeRollModifiers', 'tickRollModifiers', 'benefitSuppressed', 'MODIFIER_KINDS', 'MODIFIER_TYPES',
    'spellModifierSpecs',
    'rollSleepPool', 'sleepPoolDice', 'resolveSleep', 'sleepOrder', 'sleepImmune', 'sleepIgnored',
    'healingSpellAmount', 'healingExcluded', 'fightingStylesOf', 'aidBonusFor', 'hpMaxBonusTotal', 'applyHpMaxBonus',
    'removeHpMaxBonus', 'effectiveMaxHp', 'spellcastingAbilityOf',
    'isHumanoid', 'holdPersonEligible', 'areaSpeedMultiplier', 'webSupported', 'webCollapse', 'webBurnDamage',
    'magicMissileDarts', 'vampiricTouchHealing', 'delayedBlastGrow',
    // v8.90: data-driven condition mechanics
    'CONDITIONS', 'CONDITION_RULES', 'CORE_CONDITIONS', 'CONDITION_GROUPS',
    'conditionClosure', 'conditionSet', 'entityHasCondition', 'conditionImmunitiesOf',
    'conditionSourceIds', 'conditionProfile', 'conditionEconomyProfile',
    'conditionVisibilityProfile', 'conditionCanSee', 'conditionSpeedProfile',
    'conditionApproachRestriction', 'conditionTargetingRestriction', 'conditionDamageMods',
    'conditionRollContext', 'conditionSocialAdvantage', 'conditionIsIncapacitating',
    'conditionDeprivesMovement', 'conditionAutoEnds', 'applyConditionOnset',
    'clearConditionSource', 'resolveSaveWithConditions', 'resolveCheckWithConditions',
    // v8.91: 2014 exhaustion levels
    'EXHAUSTION_MAX', 'EXHAUSTION_LEVELS', 'exhaustionLevelOf', 'exhaustionEffects',
    'exhaustionDescription', 'exhaustionIsLethal', 'exhaustionHpMultiplier',
    'exhaustionSpeedMultiplier', 'setExhaustionLevel', 'adjustExhaustion',
    'exhaustionAfterLongRest', 'migrateState', 'TUNING', 'applyHpTransaction',
    'applyHpMaxBonus', 'aidBonusFor',
    // v8.92: 2014 armour
    'AC_FORMULAS', 'ARMOR_PRESETS', 'SHIELD_PRESETS', 'resolveArmorClass', 'computeArmorAc',
    'armorProficiencyState', 'armorClauses', 'armorBlocksSpellcasting', 'heavyArmorStrengthCheck',
    'ignoresHeavyArmorStrength', 'unarmoredDefenseKind', 'armorProfsFor', 'canWearArmor',
    'canUseShield', 'armorStealthDisadvantage', 'spellRequirementsCheck', 'CLASS_INFO',
    // v8.93: follow-up integrations
    'autoEndConditionsIn', 'applyConditionAutoEnds', 'grappleContest', 'entityHasCondition', 'STANDARD_SPELLS',
    // v8.94: magic-item framework
    'MAGIC_ITEMS', 'MAGIC_ITEM_INDEX', 'GIANT_STRENGTH_VARIANTS', 'ATTUNEMENT_LIMIT_DEFAULT',
    'magicItemDef', 'attunementLimitOf', 'itemRequiresAttunement', 'attunedItems',
    'attunementCount', 'canAttune', 'magicItemActive', 'itemChargeState', 'canActivateItem',
    'spendItemActivation', 'rechargeItems', 'activeMagicSources', 'magicItemSetScores',
    'magicItemAcBonus', 'magicItemSaveBonus', 'magicItemVision', 'effectiveDarkvision',
    'magicItemClauses', 'magicItemObserverPenalty', 'effectiveStat', 'ITEM_PRESETS',
    // v8.95: backgrounds and structured proficiencies
    'BACKGROUND_DEFS', 'BACKGROUND_NAMES', 'BACKGROUNDS', 'HALF_PROFICIENCY_FEATURES',
    'backgroundDefOf', 'resolveProficiencies', 'proficiencyGrantSources',
    'proficientSkills', 'toolProficiencies', 'knownLanguages', 'backgroundEquipment',
    'backgroundFeatures', 'proficiencyConflicts', 'replacementOptionsFor',
    'halfProficiencyFeatureOf', 'halfProficiencyApplies',
    'serializeProficiencySelection', 'applyProficiencySelection',
    'skillProfLevel', 'skillCheckMod', 'abilityCheckMod', 'passiveCheckOf',
    'passivePerception', 'proficiencyBonusOf', 'SKILL_NAMES', 'CHECK_ABILITY_OF',
    // v8.96: timed effects
    'expireTimedEffects', 'dawnsBetween', 'DAWN_HOUR', 'normalizeEconomy', 'ACTION_KINDS',
    // v8.97: level progression
    'CLASS_PROGRESSION', 'PROGRESSION_CLASSES', 'FEATS', 'FEAT_NAMES', 'SNEAK_ATTACK_DICE',
    'RAGE_USES', 'RAGE_DAMAGE', 'ASI_STANDARD', 'ASI_FIGHTER', 'ASI_ROGUE',
    'classLevelOf', 'progressionForClass', 'resolveProgression', 'applyLevelUp',
    'syncFeatureResources', 'featureResource', 'featureUsesLeft', 'spendFeatureUse',
    'restoreFeatureUses', 'migrateProgression', 'serializeProgression', 'applyProgressionState',
    'featsOf', 'hasFeat', 'featPassiveBonus', 'featHpMaxBonus', 'featInitiativeBonus',
    'featPrereqMet', 'progressionClauses', 'attacksPerAction',
    // v8.98: wired features
    'sneakAttackFor', 'resolveD20', 'weaponIsRanged',
    // v8.99: multiclassing
    'MULTICLASS_PREREQS', 'MULTICLASS_PROFICIENCIES', 'CLASS_SPELL_ABILITY', 'SPELL_PREPARERS',
    'classEntriesOf', 'isMulticlassed', 'classLevelIn', 'primaryClassOf', 'meetsPrereq',
    'canMulticlassInto', 'multiclassOptionsFor', 'resolveMulticlassProgression',
    'hitDicePoolsForClasses', 'spellcastingAbilityForClass', 'preparedLimitForClass',
    'preparationByClass', 'addClassLevel', 'migrateMulticlass', 'serializeClasses',
    'totalCharacterLevel', 'spellSlotsMaxFor', 'casterClassesOf', 'preparedLimitOf',
    'hitDieForClass', 'cantripDiceMultiplier', 'pactSlotsFor',
    // v9.01: monster statblock
    'monsterSaveBonus', 'monsterSkillBonus', 'creatureSpaceFt', 'creatureReachFt',
    'usesDeathSavesFor', 'parseRecharge', 'rechargeAbilitiesOf', 'rollRechargeAbilities',
    'spendRechargeAbility', 'multiattackOf', 'monsterAttacksPerAction',
    'legendaryActionsOf', 'canUseLegendaryAction', 'spendLegendaryAction',
    'resetLegendaryActions', 'legendaryResistancesOf', 'useLegendaryResistance',
    'LAIR_ACTION_INITIATIVE', 'lairActionsOf', 'lairActionsDue', 'regionalEffectsOf',
    'reactionsOf', 'monsterSpellSaveDc', 'monsterSpellAttackBonus', 'innateSpellsOf',
    'castInnateSpell', 'resetInnateSpells', 'monsterClauses', 'monsterProfile',
    'savingThrowMod', 'skillCheckMod', 'sizeCategoryOf', 'damageModsOf', 'autoMitigationForType',
    // v9.02: lighting and senses
    'LIGHT_LEVELS', 'OBSCURITY_BY_LIGHT', 'OBSCURITY_EFFECT', 'ambientLightOf',
    'lightSourcesOn', 'lightLevelAt', 'obscurityAt', 'sensesOf', 'perceivedLight', 'computeVisionSources', 'standUpCostFt', 'rollAbilityScore', 'mountMovesOnRiderTurn',
    'perceivedObscurity', 'canSeeCreature', 'knowsLocationOf', 'canAttemptHide',
    'passivePerceptionOf', 'noticesHiddenCreature', 'hasLineOfSight', 'hasLineOfEffect',
    'conditionCanSee', 'passiveCheckOf', 'PX_PER_FOOT', 'filterStateForPlayer', 'computePlayerVisionSources', 'grantTempHp', 'canAct', 'canTakeReaction', 'isIncapacitated',
    // v9.08: player UI state model
    'UI_PANELS', 'UI_MOBILE_SECTIONS', 'UI_TARGETING_MODES', 'UI_MOVEMENT_MODES', 'UI_MODALS',
    'SHEET_MODES', 'REQUEST_STATUS', 'REQUEST_STATUSES', 'REQUEST_TRANSITIONS',
    'requestStatusIsTerminal', 'canTransitionRequest', 'normalizeRequestStatus', 'expiredRequests', 'REQUEST_TTL_MS', 'PLAYER_REQUEST_KINDS', 'rulingRequestData', 'requestTtlMs', 'RULING_TTL_MS', 'RULING_MAX_CHARS', 'rulingChatMessage', 'playerWithdrawActions', 'playerRequestRow', 'invocationsKnownBy', 'applyCasterSpellFeatures', 'INVOCATION_OPTIONS', 'sightZonesBetween', 'terrainZonesAlong', 'isSubmerged', 'prepareMove', 'obscuringZonesFor', 'spellTargetProblem', 'spellIsHarmful', 'evaluateTarget', 'targetingContextForWeapon', 'targetingContextForWorkflow', 'zoneHidesTokenFrom', 'filterStateForPlayer', 'spellAttackRollFor', 'applySpellAttackRoll', 'hostileWithin5Of', 'makeRollModifier', 'resolveSaveWithConditions', 'conditionRollContext', 'selectActionDrawer', 'validateStandardAction', 'resolveArmorClass', 'canSeeCreature', 'perceivedLight', 'attacksPerAction', 'prepareSpellCast', 'PX_PER_FOOT', 'processIntentCancel', 'intentTrackerReducer', 'canCancelIntent', 'processIntent', 'makePlayerIntent', 'acceptIntent', 'selectPlayerCombatSummary', 'WITHDRAWABLE_REQUEST_KINDS', 'newCharacterGrantView', 'PLAYER_SNAPSHOT_RULES', 'gatePlayerSnapshot', 'hasNimbleEscape', 'featureEntries', 'applyConditionOnset', 'hazardLayerOpacity', 'DEFAULT_SETTINGS', 'turnResistanceOf', 'bakeNoteRules', 'presetsForPlayer', 'unknownToParty', 'spellZoneHazard', 'spellIsZoneOnly', 'migrateSpellZones', 'spellConditionActions', 'spellEscapeSpec', 'spellRestraintsOn', 'escapeRestraintFor', 'standardActionConfirmation', 'SPELL_ZONE_KINDS', 'dmAreaCastPlan', 'expireByClock', 'spellFromLibrary', 'spellEffectLines', 'migrateSpell', 'spellLibraryIndex', 'adjudicateIntent', 'endConcentration', 'commitSpellCast',
    'initialPlayerUiState', 'initialPlayerUiPrefs', 'playerUiReducer', 'prefersReducedMotion',
    'loadPlayerUiPrefs', 'savePlayerUiPrefs', 'selectPrimaryCharacter', 'selectOwnedEntityIds',
    'selectTurnStatus', 'selectActionResources', 'selectMovementRemaining', 'selectConcentration',
    'selectPendingRequests', 'selectPlayerHud', 'EPHEMERAL_UI_KEYS', 'assertNoEphemeralInSave',
    'makeDefaultState',
    // v9.09: player field permissions
    'FIELD_CATEGORY', 'LIVE_FIELDS', 'BUILD_FIELDS', 'DM_FIELDS', 'DERIVED_FIELDS',
    'COSMETIC_FIELDS', 'LEGACY_PLAYER_FIELD_WHITELIST', 'fieldCategory',
    'canPlayerWriteField', 'filterPlayerPatch', 'fieldIsEditable', 'fieldReadOnlyReason',
    'auditSheetFields', 'PLAYER_PERMISSIONS_DEFAULT', 'playerPermissions', 'validateLiveAction',
    // v9.14: turn-resource corrections
    'CORRECTABLE_RESOURCES', 'CORRECTABLE_KEYS', 'CORRECTION_MODE', 'CORRECTION_MODES',
    'CORRECTION_MODE_DEFAULT', 'correctionMode', 'canCorrectResource', 'readResourceValue',
    'validateCorrectionValue', 'validateCorrectionReason', 'buildCorrection',
    'formatCorrectionValue', 'describeCorrection', 'correctionUndoable', 'correctionTurnKey',
    'correctionLog', 'correctionsFor', 'CORRECTION_REASON_MIN', 'requestSummary', 'liveRequests', 'liveRequestsOfKind',
    // v9.17: the action drawer
    'DRAWER_SECTIONS', 'DRAWER_WORKFLOWS', 'BASE_ACTIONS', 'DRAWER_FILTER_THRESHOLD',
    'selectActionDrawer', 'drawerOptionWorkflow', 'drawerCostLabel',
    'drawerOptionAvailability', 'drawerRequirementUnmet', 'ACTION_KINDS', 'featureEffectCoverage', 'featureEffect', 'CLASS_PROGRESSION', 'PROGRESSION_CLASSES',
    // v9.20: unified standard actions
    'STANDARD_ACTION_DEFS', 'STANDARD_ACTION_KEYS', 'missingActionDetails',
    'validateStandardAction', 'standardActionConfirmation', 'standardActionDisabledReason',
    'entityHasCondition', 'prepareAction', 'commitAction',
    // v9.21: end turn
    'END_TURN_MODE', 'END_TURN_MODES', 'END_TURN_MODE_DEFAULT', 'endTurnMode',
    'END_TURN_BINDING_DEFAULT', 'endTurnBinding', 'endTurnBindingLabel', 'endTurnBindingMatches',
    'endTurnSummary', 'canShowEndTurn', 'endTurnPlan', 'alreadyEndedTurn', 'fireTurnEffects',
    // v9.22: the right dock
    'DOCK_TABS', 'DOCK_TAB_IDS', 'DOCK_TAB_DEFAULT', 'DOCK_TAB_ALIASES', 'BADGE_LEVEL',
    'dockBadges', 'tabBadgeSummary', 'dockTabModel', 'dockTabNavigate', 'normalizeDockTab',
    // v9.23: mobile bottom navigation
    'MOBILE_BREAKPOINT_PX', 'MOBILE_NAV', 'MOBILE_NAV_IDS', 'MOBILE_NAV_DEFAULT',
    'mobileIsDrawer', 'normalizeMobileSection', 'mobileNavModel', 'mobileBackTarget',
    'mobileReachability', 'UI_MOBILE_SECTIONS',
    // v9.24: token selection
    'TOKEN_STATES', 'TOKEN_STATE_STYLE', 'tokenClickIntent', 'tokenTargetValidity',
    'tokenVisualStates', 'tokenAccessibleLabel', 'tokensOnCurrentMap',
    'tokenKeyboardNavigate', 'tokenEscapeAction', 'LONG_PRESS_MS', 'LONG_PRESS_SLOP_PX',
    'pointerIsDrag', 'canSeeCreature', 'conditionSet',
    // v9.40: the consolidated UI state
    'uiEscapeAction', 'UI_ESCAPE_LAYERS', 'makeUiWorkflow', 'UI_WORKFLOW_FLOWS',
    // v9.45: workflow payload contracts
    'WORKFLOW_PAYLOAD_SHAPES', 'validateWorkflowPayload', 'validateWorkflowIdentity',
    'checkWorkflowPayload', 'intentActionForPayload', 'TRANSACTION_VERSIONS',
    // v9.46: live map targeting
    'targetingContextForWorkflow', 'evaluateAllTargets', 'targetingNavigate',
    'grappleReachFt', 'CONTEST_KINDS', 'STANDARD_ACTION_DEFS',
    // v9.47: weapon modes; v9.48: contest stages
    'WEAPON_MODES', 'weaponModesFor', 'weaponAbilityChoices', 'weaponPropsOf',
    'spellListModel', 'buildSpellTargetAttack', 'scaleSpell', 'tokensInSpellArea', 'areaRevalidate', 'resolveTargetedSpellCast', 'isUnarmedId', 'buildWeaponAttackCinematic', 'unarmedStrikeFor', 'resolveWeaponFor', 'UNARMED_WEAPON_ID', 'SyncManager', 'diceForTotal', 'SHEET_MODES', 'makeSheetDraft', 'draftProjectedEntity', 'draftRebasedAfterSubmit', 'draftSet', 'draftClear', 'draftIsDirty', 'draftFieldCount', 'partitionDraft', 'draftSubmissionPlan', 'draftConflicts', 'resolveDraftConflict', 'fieldIsEditable', 'fieldReadOnlyReason', 'filterPlayerPatch', 'canPlayerWriteField', 'requestSummary', 'commitSpellCast', 'normalizeSheetTab', 'SHEET_TAB_ALIASES', 'playerInitiativeModel', 'partyRosterModel', 'foeRosterModel', 'visibleConditionsFor', 'tokensForEntityHere', 'ROSTER_CONDITION_LIMIT', 'canPlaceToken', 'placementPreview', 'creatureSizeFt', 'PLACEMENT_REFUSALS', 'unreadChatFor', 'chatMessageVisibleTo', 'hpBandLabel', 'optimisticTokenPos', 'optimisticMovementUsedFt', 'effectiveTokenPos', 'CONTEST_STAGES', 'contestStagesFor', 'contestStageNext', 'contestPushOptions',
    'GM_ONLY_ENTITY_FIELDS', 'playerFactionAliases', 'newEntityDraftStep',
    'stampHpPulses', 'hpPulseToken', 'tokenHpFx',
    'familiarRevealed', 'familiarHolder', 'familiarClaimCheck', 'requestableFamiliars', 'liveFamiliarRequest', 'hostFamiliarClaimActions', 'familiarControlApproveActions', 'hostFamiliarReleaseActions', 'playerRequestRow', 'playerWithdrawActions', 'requestAnswerNotice', 'familiarApprovalRequired', 'rekeyRequests', 'opportunityProvokersFor', 'sameSide', 'areHostile', 'allegianceFaction', 'familiarOwnerPcId', 'familiarInParty', 'nestPartyMembers', 'rosterTypeLabel', 'hpBandOf', 'HP_BANDS', 'bandHpForPlayer', 'partyHpExactIds', 'hpLabel',
    'MANUAL_CHARACTER_LIMITS', 'CHARACTER_REVIEW_TTL_MS', 'manualCharacterProblems', 'newCharacterEntityFrom', 'liveCharacterReview', 'latestCharacterReview', 'manualCharacterSubmission', 'characterReviewApproveActions',
    'grappleReleaseInfo', 'contestDefenderTimeout',
    // v9.26: the weapon-attack workflow
    'ATTACK_STAGES', 'attackOptionsFor', 'attackTargetsFor', 'attackRangeBand',
    'attackPreview', 'twoWeaponOption', 'attackFlowBack', 'attackFlowNext',
    'rangePreviewFor', 'formatAttackDamage', 'weaponPropertyList', 'ammoCountOf',
    'prepareWeaponAttack', 'weaponIsRanged',
    // v9.27: grapple and shove workflows
    'CONTEST_KINDS', 'DEFENDER_CHOICE_TIMEOUT_MS', 'DEFENDER_CHOICE_DEFAULT',
    'contestEligibility', 'contestPreview', 'shovePushDestination', 'makeContestPending',
    'contestNeedsChoice', 'contestChoiceExpired', 'contestResolvedSkill',
    'grappleEscapeInfo', 'dragPenaltyInfo', 'grappleContest', 'grappleMoveMultiplier',
    'canInitiateGrapple', 'hasFreeHand',
    // v9.28: the casting workflow
    'CAST_STAGES', 'CAST_MODES', 'spellTargeting', 'castSlotSources', 'castReview',
    'castTargetState', 'castAddTarget', 'castRemoveTarget', 'castStagesFor',
    'castStageBack', 'castStageNext', 'castModesFor', 'scaleSpell', 'STANDARD_SPELLS',
    'spellRequirementsCheck',
    // v9.25: the radial as a shortcut
    'RADIAL_CATEGORIES', 'RADIAL_CATEGORY_KEYS', 'radialCategoriesFor', 'radialPanelParity',
    'radialPanelRoute', 'radialPlacement', 'radialNavigate', 'radialEnabled',
    // v9.10: player intent lifecycle
    'INTENT_PROTOCOL_VERSION', 'TRANSACTION_VERSIONS', 'INTENT_ACTIONS', 'INTENT_STATE',
    'INTENT_TIMEOUT_MS', 'IRREVERSIBLE_ACTIONS', 'makePlayerIntent', 'validateIntentShape',
    'makeIntentResult', 'acceptIntent', 'rejectIntent', 'correctIntent',
    'makeIntentLedger', 'ledgerRemember', 'ledgerLookup', 'isDuplicateIntent',
    'canCancelIntent', 'intentIsIrreversible', 'initialIntentTracker', 'intentTrackerReducer',
    'pendingIntents', 'settledIntents', 'intentRecord', 'activePreviewFor',
    'intentNotification', 'adjudicateIntent', 'processIntent', 'prepareMove', 'ownedByPeer',
    // v9.11: player combat summary
    'SUMMARY_DENSITIES', 'SUMMARY_PRIORITY_CONDITIONS', 'selectPlayerCombatSummary',
    'summaryVisibility', 'summaryConditionsToShow', 'summaryResourcesToShow',
    'totalCharacterLevel', 'usesDeathSavesFor', 'CONDITION_COLORS',
    // v9.03: adventuring and environment
    'CAMPAIGN_RULES_DEFAULT', 'campaignRules', 'ruleEnabled', 'sizeCarryFactor',
    'carryingCapacityOf', 'pushDragLiftOf', 'carriedWeightOf', 'ENCUMBRANCE_TIERS',
    'encumbranceOf', 'encumbranceClauses', 'FALL_MAX_DICE', 'fallingDamageDice',
    'rollFallingDamage', 'holdBreathSeconds', 'suffocationRounds', 'advanceSuffocation',
    'resetBreath', 'underwaterMovementFor', 'UNDERWATER_MELEE_OK', 'UNDERWATER_RANGED_OK',
    'underwaterAttackRule', 'extremeHeatHazard', 'extremeColdHazard', 'forcedMarchHazard',
    'starvationCheck', 'dehydrationCheck', 'TRAVEL_PACES', 'travelPace', 'travelDistance',
    'resolveHazardSave', 'applyEnvironmentalDamage', 'exhaustionLevelOf', 'moveBudget',
    // v26.108: the rulesets (CONTRACT 11mz)
    'RULESETS', 'RULESET_IDS', 'RULESET_CONTEXT', 'SRD_ATTRIBUTIONS', 'rules', 'activeRules', 'withTableRules',
    'setRenderRuleset', 'rulesetIdOfState', 'normalizeRulesetId', 'contentEditionOf', 'contentFitsCharacter',
    'characterRulesetOf', 'stampCharacterRuleset', 'tableWithRuleset', 'withoutRulesetFields', 'selectableRulesets',
    'exhaustionEffects', 'exhaustionEffects2014', 'exhaustionDescription', 'exhaustionDescription2014',
    'filterPlayerPatch', 'adjudicateIntent', 'makeDefaultState', 'validateSessionImport',
    // v26.111: the switch and the module overrides (CONTRACT 11nc)
    'rulesetIsPartial', 'RULE_MODULE_OVERRIDES', 'RULE_MODULE_LABELS', 'normalizeRuleModules', 'tableWithRuleModule',
    'composeRuleset', 'procedureEditions', 'contentFallbackEdition', 'contentFallbackKinds', 'contentShownFor', 'contentViewOf',
    'rulesetSwitchReport', 'rulesetSwitchLines', 'rulesetSwitchChat', 'proceduresDependentFeatures', 'characterRuleTexts',
    'contentMisfitsInPatch', 'spellRowFlag', 'spellEditionFlag', 'prepareSpellCast', 'reducer', 'migrateState', 'STANDARD_SPELLS'];
  // Top-level `const`/`let` in a script do NOT become sandbox globals, so lift
  // any still-missing names out of the bundle's own scope explicitly.
  for (const name of need) {
    if (sandbox[name] !== undefined) continue;
    try { vm.runInContext(`globalThis[${JSON.stringify(name)}] = ${name};`, context); } catch { /* not defined */ }
  }
  const api = {};
  for (const name of need) api[name] = sandbox[name];
  cachedApi = api;
  return api;
}

// v20.6: values built inside the vm run in their own realm, so an array or
// object the app returns is NOT reference-equal to this realm's Array/Object.
// `assert.deepEqual` then fails with "same structure but not reference-equal",
// which reads like a content mismatch and is not one. Injecting the host's
// `Array` into the context does not help - a literal inside the context still
// uses the context's intrinsics - so the copy is unavoidable.
//
// 146 call sites across 61 test files already spread by hand (`[...xs]`,
// `{ ...o }`). That idiom stays and still works; this is for new tests, so the
// next person does not lose twenty minutes to a misleading failure.
// (CONTRACT 11gs)
function plain(value) {
  // NOT `value.map(plain)`: `map` on a foreign-realm array returns another
  // foreign-realm array, so the copy would carry the exact problem it exists to
  // remove. The first version of this helper had that bug.
  if (Array.isArray(value)) {
    const out = [];
    for (let i = 0; i < value.length; i += 1) out.push(plain(value[i]));
    return out;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = plain(value[k]);
    return out;
  }
  return value;
}

module.exports = { loadApp, plain };
