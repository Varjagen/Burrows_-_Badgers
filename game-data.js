// game-data.js - Burrows & Badgers bestiary + built-in token presets.
// v8.22: split out of app.js (~3,200 lines of pure data) so the app
// bundle is smaller and this rarely-changing data caches separately.
// Loaded as a plain classic script BEFORE app.compiled.js, so the two
// arrays are global bindings the app reads by name.
// Also exported for Node (require-able in tests) when module exists.

var BNB_TOKEN_PRESETS = [
  {
    "id": "bnb:robin",
    "name": "Robin",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Robin",
      "color": "#b9935a",
      "hp": {
        "current": 7,
        "max": 7
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 4,
        "dex": 16,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 10 ft., Fly 30 ft.\n\n• Territorial Song. The Robin can be trained to alert its owner when an unfamiliar creature enters a marked territory (30 ft. radius). Intruders have disadvantage on Stealth checks against the Robin's owner.\n• Dive Peck. Melee Attack: +4 to hit, reach 5 ft. - 1d4 piercing.",
      "playerDescription": "In every grovetown there is at least one Robin perched like a small smug lord, utterly certain the whole canopy belongs to it. Badgermen smiths adore them, for nothing announces a stranger faster than a Robin who feels its borders have been insulted. Trespass within its thirty feet and you will earn a song, a scolding, and very likely a peck on the nose.",
      "notes": "Flying | Medium | CR 1/4"
    }
  },
  {
    "id": "bnb:blue_tit",
    "name": "Blue Tit",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Blue Tit",
      "color": "#b9935a",
      "hp": {
        "current": 11,
        "max": 11
      },
      "ac": 12,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 4,
        "dex": 16,
        "con": 10,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 10 ft., Fly 35 ft.\n\n• Acrobatic Flight. The Blue Tit can fly through difficult terrain without movement penalty.\n• Peck. Melee Attack: +3 to hit, reach 5 ft. - 1d6 piercing.",
      "playerDescription": "Quick, clever, and forever in a hurry, the Blue Tit treats a grovetown's maze of rope bridges and pulleys as its own private obstacle course. It will loop a swinging lantern, thread a gap no sensible bird would attempt, and land looking faintly disappointed that you were impressed. Little wonder the messenger children adore them.",
      "notes": "Flying | Medium | CR 1/2"
    }
  },
  {
    "id": "bnb:great_tit",
    "name": "Great Tit",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Great Tit",
      "color": "#b9935a",
      "hp": {
        "current": 11,
        "max": 11
      },
      "ac": 12,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 6,
        "dex": 16,
        "con": 10,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 10 ft., Fly 35 ft.\nCarrying Capacity: 1 Small creature or 75 lbs.\n\n• Sure Perch. When a rider is mounted, the Great Tit can perch on branches, ropes, and ledges without requiring a Dexterity check from the rider to remain seated.\n• Peck. Melee Attack: +3 to hit, reach 5 ft. - 1d6 piercing.",
      "playerDescription": "The Great Tit is the patient schoolmaster of riding birds, steady of foot and endlessly forgiving of a wobbling first-time rider. You will find them in nearly every grovetown and walled grassland village, blinking placidly while some young Harefolk works out which end is the front. Dependable, sure-footed, and entirely unbothered by your inexperience.",
      "notes": "Flying | Rideable | Medium | CR 1/2"
    }
  },
  {
    "id": "bnb:red_wing",
    "name": "Red Wing",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Red Wing",
      "color": "#b9935a",
      "hp": {
        "current": 22,
        "max": 22
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 8,
        "dex": 16,
        "con": 12,
        "int": 3,
        "wis": 14,
        "cha": 6
      },
      "cr": "1",
      "abilities": "Speed: Walk 10 ft., Fly 40 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Migratory Memory. The Red Wing never loses its way between known locations and cannot be magically misdirected while following a route it has flown before.\n• Wing Buffet. Melee Attack: +3 to hit - 1d6 bludgeoning. Target makes DC 11 Strength save or is knocked prone.",
      "playerDescription": "A Red Wing never quite forgets a road it has flown, which makes it the beating heart of news between far-flung clans. Hand one a sealed letter and the vaguest sense of direction, and it will carry both faithfully over hills the maps have given up on. Many a feud has been kindled, and a few quietly mended, by a Red Wing arriving punctually at dusk.",
      "notes": "Flying | Rideable | Medium | CR 1"
    }
  },
  {
    "id": "bnb:sparrow",
    "name": "Sparrow",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Sparrow",
      "color": "#b9935a",
      "hp": {
        "current": 32,
        "max": 32
      },
      "ac": 13,
      "speed": 45,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 10,
        "dex": 18,
        "con": 14,
        "int": 3,
        "wis": 14,
        "cha": 7
      },
      "cr": "2",
      "abilities": "Speed: Walk 15 ft., Fly 45 ft.\nCarrying Capacity: 1 Medium creature or 200 lbs.\n\n• Evasive Flight. When targeted by a ranged attack, the Sparrow can use its reaction to impose disadvantage on the roll.\n• Burst of Speed. Once per short rest, the Sparrow can Dash as a bonus action.\n• Beak Strike. Melee Attack: +4 to hit, reach 5 ft. - 1d8 piercing.",
      "playerDescription": "If the whole continent has a favourite mount, it is the humble Sparrow: fast, hardy, and far too sensible to panic at the first hint of trouble. Warriors prize that sudden burst of speed, which has carried many a rider out of an ambush and straight into a tavern tale. Unglamorous, perhaps, but a Sparrow will see you home long after the prettier birds have lost their nerve.",
      "notes": "Flying | Rideable | Medium | CR 2"
    }
  },
  {
    "id": "bnb:hedgehog",
    "name": "Hedgehog",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Hedgehog",
      "color": "#b9935a",
      "hp": {
        "current": 22,
        "max": 22
      },
      "ac": 14,
      "speed": 25,
      "initBonus": -1,
      "passivePerception": 11,
      "stats": {
        "str": 12,
        "dex": 8,
        "con": 14,
        "int": 2,
        "wis": 12,
        "cha": 5
      },
      "cr": "1",
      "abilities": "Speed: Walk 25 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Spine Coat. Any creature that hits the Hedgehog with an unarmed melee strike takes 1d4 piercing in return.\n• Curl Up. As a bonus action, the Hedgehog curls into a ball, gaining +3 AC until the start of its next turn. While curled it cannot move or attack, and any rider is dismounted.\n• Snuffle. Advantage on Perception checks using smell.\n• Snout Butt. Melee Attack: +3 to hit, reach 5 ft. - 1d4+1 bludgeoning. On a hit against a creature that is surprised or unaware, the Hedgehog also curls defensively, triggering Spine Coat against the target as a free reaction.",
      "playerDescription": "What the Hedgehog lacks in haste it repays in sheer stubborn solidity, plodding over broken ground like a small and very prickly fortress. Harefolk favour them whenever the plan is to hold a line rather than win a race, and few foes relish charging a wall of spines that can simply curl up and wait. Slow to arrive, impossible to budge, and faintly smug about both.",
      "notes": "Rideable | Medium | CR 1"
    }
  },
  {
    "id": "bnb:ferret",
    "name": "Ferret",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Ferret",
      "color": "#b9935a",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 13,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 12,
        "dex": 16,
        "con": 12,
        "int": 4,
        "wis": 12,
        "cha": 6
      },
      "cr": "2",
      "abilities": "Speed: Walk 35 ft., Climb 20 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Slender Build. The Ferret and any mounted rider can move through spaces as small as 1 ft. wide without squeezing.\n• War Ferret Training. When specifically trained for combat, the Ferret can take the Attack action independently of its rider once per round.\n• Ferocious Bite. Melee Attack: +4 to hit - 1d8 piercing. On hit, the Ferret can immediately attempt to grapple the target (escape DC 13).",
      "playerDescription": "All whip-quick sinew and questionable intentions, the Ferret was made for the cramped lanes of the forest floor where larger mounts dare not follow. A war-trained Ferret and its rider can pour into a burrow and spill out behind the enemy, biting first and explaining never. Charming by the hearth, terrifying in a tunnel, and quite unable to tell the two apart.",
      "notes": "Rideable | Medium | CR 2"
    }
  },
  {
    "id": "bnb:smooth_newt",
    "name": "Smooth Newt",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Smooth Newt",
      "color": "#b9935a",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 12,
      "speed": 25,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 10,
        "dex": 12,
        "con": 12,
        "int": 1,
        "wis": 10,
        "cha": 4
      },
      "cr": "1",
      "abilities": "Speed: Walk 20 ft., Swim 25 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Amphibious. Can breathe both air and water.\n• Sticky Feet. Ignores difficult terrain caused by wet, muddy, or mossy surfaces.\n• Tail Lash. Melee Attack: +3 to hit, reach 10 ft. - 1d6 bludgeoning.",
      "playerDescription": "Raised in the riverlands, the Smooth Newt regards mud, marsh, and rain-soaked root as the only roads truly worth travelling. Its sticky toes cling to slick stone and dripping bark while drier mounts are still skidding about and complaining. Cool, damp, and never in a rush, it will ferry you across a flooded wood with the calm of a creature entirely in its element.",
      "notes": "Rideable | Medium | CR 1"
    }
  },
  {
    "id": "bnb:bank_vole",
    "name": "Bank Vole",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1/8",
    "entity": {
      "type": "Monster",
      "name": "Bank Vole",
      "color": "#b9935a",
      "hp": {
        "current": 3,
        "max": 3
      },
      "ac": 11,
      "speed": 20,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 14,
        "con": 8,
        "int": 2,
        "wis": 10,
        "cha": 4
      },
      "cr": "1/8",
      "abilities": "Speed: Walk 20 ft., Burrow 10 ft.\n\n• Prey Animal. The Bank Vole has disadvantage on attack rolls but advantage on Stealth checks.\n• Harvest. Yields 1d4 units of hide and 1d4 units of meat when harvested.\n• Defensive Bite. Melee Attack: +2 to hit, reach 5 ft. - 1 piercing. Used only when cornered or grappled.",
      "playerDescription": "Plump, fretful, and endlessly busy, the Bank Vole is farmed across the grovetowns for hides so soft they end up gracing a noble's gloves. They live in a state of permanent mild alarm, which is only fair given how many neighbours regard them as supper. Gentle company all the same, so long as you make no sudden moves near the pantry.",
      "notes": "Small | CR 1/8"
    }
  },
  {
    "id": "bnb:house_spider",
    "name": "House Spider",
    "builtin": true,
    "category": "B&B: Domesticated",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "House Spider",
      "color": "#b9935a",
      "hp": {
        "current": 7,
        "max": 7
      },
      "ac": 12,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 4,
        "dex": 14,
        "con": 10,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 25 ft., Climb 25 ft.\n\n• Silk Production. Produces 5 ft. of silk thread per day - 1 unit of raw silk per week, 1 unit of moult chitin per month.\n• Web Trap. As an action, creates a sticky web in one 5 ft. square. Creatures passing through make DC 11 Strength or Dexterity save or are restrained until they use an action to break free.\n• Spider Climb. Ignores difficult terrain from vertical or overhanging surfaces.\n• Bite. Melee Attack: +3 to hit, reach 5 ft. - 1d4 piercing + 1d4 poison.",
      "playerDescription": "Tucked in the rafters of Mousefolk kitchens and Badgermen workshops, the House Spider spins quietly through the night and asks for nothing but a warm corner and the odd passing fly. Its silk binds parcels, mends nets, and now and then snares a burglar who badly underestimated the cobwebs. Unsettling to some, indispensable to all, and the most patient worker a household will ever keep.",
      "notes": "Small | CR 1/4"
    }
  },
  {
    "id": "bnb:bullfinch",
    "name": "Bullfinch",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Bullfinch",
      "color": "#8a6a3a",
      "hp": {
        "current": 32,
        "max": 32
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 10,
        "dex": 16,
        "con": 14,
        "int": 3,
        "wis": 14,
        "cha": 10
      },
      "cr": "2",
      "abilities": "Speed: Walk 10 ft., Fly 40 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Vivid Plumage. Advantage on Persuasion and Presence checks while visibly mounted on a Bullfinch in social situations.\n• Powerful Beak. Melee Attack: +4 to hit - 2d6 piercing.",
      "playerDescription": "Striking birds favoured as status mounts by Vixenspawn merchants and Grovetowns chieftains.",
      "notes": "Flying | Rideable | Medium | CR 2"
    }
  },
  {
    "id": "bnb:starling",
    "name": "Starling",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Starling",
      "color": "#8a6a3a",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 8,
        "dex": 18,
        "con": 12,
        "int": 5,
        "wis": 14,
        "cha": 8
      },
      "cr": "2",
      "abilities": "Speed: Walk 10 ft., Fly 40 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Murmuration. If 5+ Starlings move together on the same turn, creatures within 30 ft. make DC 13 Wisdom save or are disoriented, suffering disadvantage on attacks until the end of their next turn.\n• Mimicry. A tamed Starling can replicate any sound heard in the last 24 hours.\n• Wing Strike. Melee Attack: +4 to hit - 1d8 bludgeoning.",
      "playerDescription": "Popular as message carriers and scouts. A Starling cavalry formation using Murmuration has scattered far larger forces.",
      "notes": "Flying | Rideable | Medium | CR 2"
    }
  },
  {
    "id": "bnb:house_martin",
    "name": "House Martin",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "House Martin",
      "color": "#8a6a3a",
      "hp": {
        "current": 38,
        "max": 38
      },
      "ac": 14,
      "speed": 50,
      "initBonus": 5,
      "passivePerception": 12,
      "stats": {
        "str": 10,
        "dex": 20,
        "con": 12,
        "int": 3,
        "wis": 14,
        "cha": 7
      },
      "cr": "3",
      "abilities": "Speed: Walk 10 ft., Fly 50 ft.\nCarrying Capacity: 1 Medium creature or 175 lbs.\n\n• Aerial Agility. Can make sharp turns mid-flight without reducing speed. Advantage on Dexterity checks to avoid aerial hazards.\n• Insect Snatch. If a Flying Insect is within 10 ft. at the start of the Martin's turn, it may make one free bite attack against it.\n• Dive Strike. Melee Attack (after diving 20+ ft. in a straight line): +5 to hit - 2d6+2 piercing.",
      "playerDescription": "One of the fastest rideable birds on the continent. Favoured by Weaslie raiders and Harefolk scouts.",
      "notes": "Flying | Rideable | Medium | CR 3"
    }
  },
  {
    "id": "bnb:swallow",
    "name": "Swallow",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Swallow",
      "color": "#8a6a3a",
      "hp": {
        "current": 52,
        "max": 52
      },
      "ac": 14,
      "speed": 60,
      "initBonus": 6,
      "passivePerception": 12,
      "stats": {
        "str": 12,
        "dex": 22,
        "con": 14,
        "int": 3,
        "wis": 14,
        "cha": 8
      },
      "cr": "4",
      "abilities": "Speed: Walk 10 ft., Fly 60 ft.\nCarrying Capacity: 1 Medium creature or 200 lbs.\n\n• Speed Burst. Once per short rest, moves at double speed for one turn.\n• Hairpin Turn. Opportunity attacks against the Swallow while flying are made with disadvantage.\n• Razor Dive. Melee Attack: +6 to hit, reach 5 ft. - 2d8+3 piercing. After diving 30+ ft., target makes DC 14 Strength save or is knocked prone.",
      "playerDescription": "The apex riding bird. A Swallow-mounted rider is the fastest thing in the sky below the Ravenfolk.",
      "notes": "Flying | Rideable | Medium | CR 4"
    }
  },
  {
    "id": "bnb:owl",
    "name": "Owl",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "6",
    "entity": {
      "type": "Monster",
      "name": "Owl",
      "color": "#8a6a3a",
      "hp": {
        "current": 91,
        "max": 91
      },
      "ac": 15,
      "speed": 50,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 16,
        "dex": 17,
        "con": 13,
        "int": 8,
        "wis": 15,
        "cha": 10
      },
      "cr": "6",
      "abilities": "Speed: Walk 10 ft., Fly 50 ft.\nCarrying Capacity: 2 Medium creatures or 400 lbs.\n\n• Flyby. Does not provoke opportunity attacks when flying out of an enemy's reach.\n• Keen Hearing and Sight. Advantage on all Perception checks.\n• Silent Wings. Advantage on Stealth checks while flying.\n• Talons. Melee Attack: +7 to hit - 2d10+4 slashing. Target grappled on hit (escape DC 15).\n• Beak. Melee Attack: +7 to hit - 2d8+4 piercing.",
      "playerDescription": "Ancient and rare. Only the most experienced riders attempt to tame an Owl. They are war mounts and a declaration of absolute authority in the sky.",
      "notes": "Flying | Rideable | Large | CR 6"
    }
  },
  {
    "id": "bnb:mink",
    "name": "Mink",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Mink",
      "color": "#8a6a3a",
      "hp": {
        "current": 45,
        "max": 45
      },
      "ac": 13,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 14,
        "dex": 16,
        "con": 14,
        "int": 4,
        "wis": 12,
        "cha": 6
      },
      "cr": "3",
      "abilities": "Speed: Walk 35 ft., Swim 25 ft.\nCarrying Capacity: 2 Medium creatures or 350 lbs.\n\n• Slick Coat. No speed penalty while swimming. Can hold breath for 3 minutes.\n• River Ambush. If attacking from underwater, the Mink has advantage on its first attack roll that turn.\n• Ferocious Bite. Melee Attack: +5 to hit - 2d8+3 piercing. Grappled on hit (escape DC 14).",
      "playerDescription": "The river cavalry mount of Ottermen long-riders and Castormen canal guards.",
      "notes": "Rideable | Large | CR 3"
    }
  },
  {
    "id": "bnb:polecat",
    "name": "Polecat",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Polecat",
      "color": "#8a6a3a",
      "hp": {
        "current": 59,
        "max": 59
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 16,
        "dex": 16,
        "con": 16,
        "int": 4,
        "wis": 12,
        "cha": 7
      },
      "cr": "4",
      "abilities": "Speed: Walk 40 ft., Climb 25 ft.\nCarrying Capacity: 2 Medium creatures or 350 lbs.\n\n• Musk Burst. Once per short rest as a bonus action, spray a 10 ft. cone. DC 14 Constitution save or poisoned for 1 hour with disadvantage on Charisma checks for the rest of the day.\n• Slender Frame. The Polecat and mounted rider can squeeze through gaps as small as 2 ft. wide.\n• Vicious Bite. Melee Attack: +6 to hit - 2d10+3 piercing. On a critical hit, the target is also grappled (escape DC 15) until the Polecat releases.",
      "playerDescription": "Fierce and independent. Used as forest-floor cavalry and feared in tunnel fighting.",
      "notes": "Rideable | Large | CR 4"
    }
  },
  {
    "id": "bnb:great_crested_newt",
    "name": "Great Crested Newt",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Great Crested Newt",
      "color": "#8a6a3a",
      "hp": {
        "current": 32,
        "max": 32
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 14,
        "dex": 12,
        "con": 12,
        "int": 2,
        "wis": 10,
        "cha": 8
      },
      "cr": "2",
      "abilities": "Speed: Walk 25 ft., Swim 30 ft.\nCarrying Capacity: 2 Medium creatures or 300 lbs.\n\n• Amphibious. Breathes air and water.\n• Crest Display. Once per short rest as a bonus action, raises its spectacular crest. Creatures within 15 ft. make DC 13 Wisdom save or are frightened for 1 round.\n• Tail Sweep. Melee Attack: +4 to hit, reach 10 ft. - 1d10+2 bludgeoning. Target makes DC 13 Strength save or is knocked prone.",
      "playerDescription": "Impressive war mounts for swamp and riverland campaigns.",
      "notes": "Rideable | Large | CR 2"
    }
  },
  {
    "id": "bnb:rhinoceros_beetle",
    "name": "Rhinoceros Beetle",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Rhinoceros Beetle",
      "color": "#8a6a3a",
      "hp": {
        "current": 32,
        "max": 32
      },
      "ac": 16,
      "speed": 25,
      "initBonus": 0,
      "passivePerception": 9,
      "stats": {
        "str": 16,
        "dex": 10,
        "con": 16,
        "int": 1,
        "wis": 8,
        "cha": 2
      },
      "cr": "2",
      "abilities": "Speed: Walk 25 ft., Fly 20 ft.\nCarrying Capacity: 1 Medium creature or 200 lbs.\n\n• Armoured Shell. Bludgeoning and piercing damage dealt to the Rhinoceros Beetle is reduced by 2.\n• Horn Charge. After moving 20 ft. toward a target: target makes DC 13 Strength save or takes an extra 1d8 piercing and is knocked prone.\n• Horn Strike. Melee Attack: +4 to hit - 1d8+2 piercing.",
      "playerDescription": "Prized as heavy infantry mounts. Their shell makes them practically immune to terrain hazards.",
      "notes": "Neutral | Rideable | Medium | CR 2"
    }
  },
  {
    "id": "bnb:stag_beetle",
    "name": "Stag Beetle",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Stag Beetle",
      "color": "#8a6a3a",
      "hp": {
        "current": 45,
        "max": 45
      },
      "ac": 15,
      "speed": 20,
      "initBonus": -1,
      "passivePerception": 9,
      "stats": {
        "str": 18,
        "dex": 8,
        "con": 18,
        "int": 1,
        "wis": 8,
        "cha": 2
      },
      "cr": "3",
      "abilities": "Speed: Walk 20 ft., Fly 20 ft.\nCarrying Capacity: 1 Medium creature or 225 lbs.\n\n• Armoured Shell. As Rhinoceros Beetle.\n• Territorial Charge. Advantage on attack rolls if an allied creature is grappling the same target.\n• Mandible Clamp. Melee Attack: +5 to hit - 2d6+3 piercing. Target grappled on hit (escape DC 14). While grappled, the target takes 1d6 piercing at the start of each of its turns.",
      "playerDescription": "A prestige mount. Their gleaming black carapace and enormous mandibles make them powerful symbols of military strength.",
      "notes": "Neutral | Rideable | Medium | CR 3"
    }
  },
  {
    "id": "bnb:bushcricket",
    "name": "Bushcricket",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Bushcricket",
      "color": "#8a6a3a",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 12,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 10,
      "stats": {
        "str": 8,
        "dex": 18,
        "con": 10,
        "int": 1,
        "wis": 10,
        "cha": 3
      },
      "cr": "1",
      "abilities": "Speed: Walk 30 ft., Jump 40 ft., Fly 20 ft.\nCarrying Capacity: 1 Medium creature or 150 lbs.\n\n• Long Jump. Can leap 40 ft. horizontally or 20 ft. vertically with no running start.\n• Night Song. Emits a chirp audible up to 300 ft. away. Trained riders can use this to relay coded signals.\n• Bite. Melee Attack: +3 to hit - 1d6+1 piercing.",
      "playerDescription": "Common in grassland settlements. Cheap to feed, easy to train, and fast across open meadows.",
      "notes": "Neutral | Rideable | Medium | CR 1"
    }
  },
  {
    "id": "bnb:rose_chafer",
    "name": "Rose Chafer",
    "builtin": true,
    "category": "B&B: Tameable",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Rose Chafer",
      "color": "#8a6a3a",
      "hp": {
        "current": 9,
        "max": 9
      },
      "ac": 13,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 9,
      "stats": {
        "str": 4,
        "dex": 14,
        "con": 10,
        "int": 1,
        "wis": 8,
        "cha": 6
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 15 ft., Fly 25 ft.\n\n• Pollinator. In areas where Rose Chafers are present, cultivated plants grow at twice the normal rate.\n• Shell Gleam. Yields 1 unit of decorative metallic chitin when harvested.\n• Common in Grasslands. Encountered in swarms of 2d6 in grassland regions.\n• Mandible Nip. Melee Attack: +2 to hit, reach 5 ft. - 1d4 piercing. Used only in self-defence.",
      "playerDescription": "Abundant in the meadows. Their green-gold shimmer is a defining motif in Harefolk art and textile work.",
      "notes": "Neutral | Small | CR 1/2"
    }
  },
  {
    "id": "bnb:common_pipistrelle",
    "name": "Common Pipistrelle",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "1/8",
    "entity": {
      "type": "Monster",
      "name": "Common Pipistrelle",
      "color": "#5a4a66",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 3,
        "dex": 15,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 4
      },
      "cr": "1/8",
      "abilities": "Speed: Walk 5 ft., Fly 30 ft.\n\n• Echolocation. Blindsight 60 ft. Cannot use echolocation while deafened.\n• Keen Hearing. Advantage on Perception checks using hearing.\n• Bite. Melee Attack: +2 to hit, reach 5 ft. - 1d3 piercing.",
      "playerDescription": "",
      "notes": "Flying | Small | CR 1/8"
    }
  },
  {
    "id": "bnb:notch_eared_bat",
    "name": "Notch-Eared Bat",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Notch-Eared Bat",
      "color": "#5a4a66",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 4,
        "dex": 15,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 4
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 5 ft., Fly 30 ft.\n\n• Echolocation. Blindsight 60 ft.\n• Keen Hearing. Advantage on Perception checks using hearing.\n• Dive Bite. Melee Attack: +3 to hit - 1d4 piercing.",
      "playerDescription": "",
      "notes": "Flying | Small | CR 1/4"
    }
  },
  {
    "id": "bnb:soprano_pipistrelle",
    "name": "Soprano Pipistrelle",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Soprano Pipistrelle",
      "color": "#5a4a66",
      "hp": {
        "current": 9,
        "max": 9
      },
      "ac": 12,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 6,
        "dex": 16,
        "con": 10,
        "int": 2,
        "wis": 12,
        "cha": 5
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 5 ft., Fly 35 ft.\n\n• Echolocation. Blindsight 60 ft.\n• Shriek. Once per short rest, emit a high-frequency shriek. Creatures within 20 ft. with hearing make DC 12 Constitution save or are deafened for 1 minute.\n• Bite. Melee Attack: +3 to hit, reach 5 ft. - 1d4 piercing.",
      "playerDescription": "",
      "notes": "Flying | Medium | CR 1/2"
    }
  },
  {
    "id": "bnb:lesser_noctule",
    "name": "Lesser Noctule",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Lesser Noctule",
      "color": "#5a4a66",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 8,
        "dex": 16,
        "con": 12,
        "int": 2,
        "wis": 12,
        "cha": 5
      },
      "cr": "1",
      "abilities": "Speed: Walk 5 ft., Fly 40 ft.\n\n• Echolocation. Blindsight 60 ft.\n• Night Hunter. Advantage on attack rolls against flying insects and birds in darkness or dim light.\n• Bite. Melee Attack: +3 to hit - 1d6 piercing.",
      "playerDescription": "",
      "notes": "Flying | Medium | CR 1"
    }
  },
  {
    "id": "bnb:common_noctule",
    "name": "Common Noctule",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Common Noctule",
      "color": "#5a4a66",
      "hp": {
        "current": 22,
        "max": 22
      },
      "ac": 13,
      "speed": 45,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 10,
        "dex": 17,
        "con": 12,
        "int": 2,
        "wis": 13,
        "cha": 5
      },
      "cr": "2",
      "abilities": "Speed: Walk 5 ft., Fly 45 ft.\n\n• Echolocation. Blindsight 60 ft.\n• Sonar Pulse. Once per short rest, reveals the exact position of all creatures and objects within 100 ft., including those behind full cover (excluding magical or lead barriers).\n• Bite. Melee Attack: +4 to hit - 1d8+2 piercing.",
      "playerDescription": "",
      "notes": "Flying | Medium | CR 2"
    }
  },
  {
    "id": "bnb:greater_noctule",
    "name": "Greater Noctule",
    "builtin": true,
    "category": "B&B: Bats",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Greater Noctule",
      "color": "#5a4a66",
      "hp": {
        "current": 52,
        "max": 52
      },
      "ac": 14,
      "speed": 50,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 14,
        "dex": 18,
        "con": 14,
        "int": 3,
        "wis": 14,
        "cha": 6
      },
      "cr": "4",
      "abilities": "Speed: Walk 5 ft., Fly 50 ft.\n\n• Echolocation. Blindsight 60 ft.\n• Sonar Pulse. As Common Noctule, range extended to 150 ft.\n• Predatory Swoop. If the Greater Noctule dives 20+ ft. and hits with its bite, the target makes DC 14 Strength save or is grappled and lifted up to 20 ft. into the air.\n• Bite. Melee Attack: +6 to hit - 2d8+4 piercing.",
      "playerDescription": "",
      "notes": "Flying | Medium | CR 4"
    }
  },
  {
    "id": "bnb:garden_spider",
    "name": "Garden Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Garden Spider",
      "color": "#454553",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 12,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 6,
        "dex": 14,
        "con": 8,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 25 ft., Climb 25 ft.\n\n• Spider Climb.\n• Web. Ranged Attack (30 ft.): target makes DC 12 Strength save or is restrained. Escape DC 12.\n• Bite. Melee Attack: +3 to hit - 1d4 piercing + 1d4 poison.",
      "playerDescription": "",
      "notes": "Small | CR 1/4"
    }
  },
  {
    "id": "bnb:ladybird_spider",
    "name": "Ladybird Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Ladybird Spider",
      "color": "#454553",
      "hp": {
        "current": 9,
        "max": 9
      },
      "ac": 13,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 6,
        "dex": 15,
        "con": 10,
        "int": 1,
        "wis": 10,
        "cha": 3
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 25 ft., Climb 25 ft.\n\n• Spider Climb.\n• Warning Colouration. Creatures damaged by the bite have disadvantage on Perception checks to notice other Ladybird Spiders within 60 ft. for 1 minute.\n• Venomous Bite. Melee Attack: +3 to hit - 1d4 piercing + 2d4 poison. DC 12 Constitution save or poisoned for 1 hour.",
      "playerDescription": "",
      "notes": "Small | CR 1/2"
    }
  },
  {
    "id": "bnb:wasp_spider",
    "name": "Wasp Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Wasp Spider",
      "color": "#454553",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 3,
      "passivePerception": 10,
      "stats": {
        "str": 10,
        "dex": 16,
        "con": 10,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "1",
      "abilities": "Speed: Walk 30 ft., Climb 30 ft.\n\n• Spider Climb.\n• Ambush Web. Creates nearly invisible webs (Perception DC 16). Creatures entering the web are restrained (escape DC 14), and the Wasp Spider has advantage on attacks against restrained targets.\n• Venom Bite. Melee Attack: +4 to hit - 1d6 piercing + 2d6 poison. DC 13 Constitution save or poisoned for 1 hour with speed halved.",
      "playerDescription": "",
      "notes": "Medium | CR 1"
    }
  },
  {
    "id": "bnb:tubeweb_spider",
    "name": "Tubeweb Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Tubeweb Spider",
      "color": "#454553",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 3,
      "passivePerception": 10,
      "stats": {
        "str": 12,
        "dex": 16,
        "con": 12,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "2",
      "abilities": "Speed: Walk 30 ft., Climb 30 ft.\n\n• Spider Climb.\n• Tube Ambush. Lurks inside a silk tube. Disturbing the tube entrance triggers an automatic reaction attack with advantage.\n• Venomous Bite. Melee Attack: +5 to hit - 1d8+2 piercing + 3d6 poison. DC 14 Constitution save or incapacitated for 1 minute.",
      "playerDescription": "",
      "notes": "Medium | CR 2"
    }
  },
  {
    "id": "bnb:wolf_spider",
    "name": "Wolf Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Wolf Spider",
      "color": "#454553",
      "hp": {
        "current": 38,
        "max": 38
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 11,
      "stats": {
        "str": 14,
        "dex": 18,
        "con": 12,
        "int": 2,
        "wis": 12,
        "cha": 3
      },
      "cr": "3",
      "abilities": "Speed: Walk 40 ft., Climb 30 ft.\n\n• Spider Climb.\n• Pounce. After moving 20 ft. toward a target and hitting with its bite, the target makes DC 14 Strength save or is knocked prone. If prone, the Spider makes one additional bite attack as a bonus action.\n• Keen Eyes. Advantage on Perception checks using sight.\n• Bite. Melee Attack: +6 to hit - 2d6+3 piercing + 3d6 poison. DC 14 Constitution save or paralyzed for 1 minute.",
      "playerDescription": "",
      "notes": "Medium | CR 3"
    }
  },
  {
    "id": "bnb:cave_spider",
    "name": "Cave Spider",
    "builtin": true,
    "category": "B&B: Spiders",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Cave Spider",
      "color": "#454553",
      "hp": {
        "current": 75,
        "max": 75
      },
      "ac": 15,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 18,
        "dex": 16,
        "con": 14,
        "int": 3,
        "wis": 12,
        "cha": 4
      },
      "cr": "5",
      "abilities": "Speed: Walk 40 ft., Climb 40 ft.\n\n• Spider Climb.\n• Tremorsense 60 ft.\n• Web Shot. Ranged Attack (60 ft.): DC 15 Strength save or restrained. Web is nearly invisible (Perception DC 18).\n• Cocoon. As an action against a restrained target, wraps it in silk (Strength DC 16 to break free). A cocooned creature falls unconscious after 1 minute without air.\n• Massive Bite. Melee Attack: +7 to hit - 2d10+5 piercing + 4d6 poison. DC 15 Constitution save or paralyzed for 1 hour.",
      "playerDescription": "Cave Spiders hunt deep below Harefolk walls and in root caverns. Their size means a single one can carry away a full-grown Badgerman.",
      "notes": "Large | CR 5"
    }
  },
  {
    "id": "bnb:ladybug",
    "name": "Ladybug",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Ladybug",
      "color": "#6f8a3a",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 13,
      "speed": 20,
      "initBonus": 2,
      "passivePerception": 9,
      "stats": {
        "str": 4,
        "dex": 14,
        "con": 8,
        "int": 1,
        "wis": 8,
        "cha": 3
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 15 ft., Fly 20 ft.\n\n• Warning Colouration. When hit with a melee attack, the attacker makes DC 11 Constitution save or is poisoned (nausea) for 1 round.\n• Mandible Bite. Melee Attack: +3 to hit - 1d4 piercing.",
      "playerDescription": "",
      "notes": "Small | Flying | CR 1/4"
    }
  },
  {
    "id": "bnb:pillbug",
    "name": "Pillbug",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/8",
    "entity": {
      "type": "Monster",
      "name": "Pillbug",
      "color": "#6f8a3a",
      "hp": {
        "current": 3,
        "max": 3
      },
      "ac": 15,
      "speed": 10,
      "initBonus": -1,
      "passivePerception": 8,
      "stats": {
        "str": 4,
        "dex": 8,
        "con": 12,
        "int": 1,
        "wis": 6,
        "cha": 2
      },
      "cr": "1/8",
      "abilities": "Speed: Walk 10 ft.\n\n• Roll Up. As a reaction to taking damage, the Pillbug rolls into a ball, gaining +4 AC until the start of its next turn. While rolled it cannot move or attack.\n• Bite. Melee Attack: +2 to hit - 1d4 piercing.",
      "playerDescription": "",
      "notes": "Small | CR 1/8"
    }
  },
  {
    "id": "bnb:waterscorpion",
    "name": "Waterscorpion",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Waterscorpion",
      "color": "#6f8a3a",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 14,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 10,
        "dex": 14,
        "con": 14,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "1",
      "abilities": "Speed: Walk 10 ft., Swim 25 ft.\n\n• Amphibious.\n• Breathing Siphon. Can remain submerged indefinitely using its natural air tube.\n• Grasping Claws. On hit, target is grappled (escape DC 13).\n• Piercing Beak. Melee Attack: +4 to hit - 1d8+2 piercing + 1d6 poison. DC 13 Constitution save or poisoned for 1 minute.",
      "playerDescription": "",
      "notes": "Small | CR 1"
    }
  },
  {
    "id": "bnb:praying_mantis",
    "name": "Praying Mantis",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Praying Mantis",
      "color": "#6f8a3a",
      "hp": {
        "current": 45,
        "max": 45
      },
      "ac": 14,
      "speed": 30,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 14,
        "dex": 18,
        "con": 14,
        "int": 2,
        "wis": 14,
        "cha": 4
      },
      "cr": "3",
      "abilities": "Speed: Walk 30 ft., Fly 20 ft.\n\n• Ambush Predator. If the Mantis has not moved this turn, it has advantage on its first attack roll.\n• Devour. Against a grappled target, deals 2d10+3 piercing damage automatically as a bonus action.\n• Lightning Grab. Melee Attack (reach 10 ft.): +5 to hit - 2d6+3 piercing. Target grappled on hit (escape DC 14).",
      "playerDescription": "One of the most feared predators of the forest floor. A Mantis near a grovetowns path is cause for a road closure.",
      "notes": "Monster | Medium | CR 3"
    }
  },
  {
    "id": "bnb:emperor_dragonfly",
    "name": "Emperor Dragonfly",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Emperor Dragonfly",
      "color": "#6f8a3a",
      "hp": {
        "current": 68,
        "max": 68
      },
      "ac": 15,
      "speed": 60,
      "initBonus": 6,
      "passivePerception": 13,
      "stats": {
        "str": 16,
        "dex": 22,
        "con": 18,
        "int": 2,
        "wis": 16,
        "cha": 5
      },
      "cr": "5",
      "abilities": "Speed: Walk 5 ft., Fly 60 ft.\n\n• 360° Vision. Cannot be flanked. Advantage on all Perception checks.\n• Aerial Hunter. Advantage on attack rolls against airborne targets.\n• Compound Burst. Once per short rest, move in a straight line up to full flying speed. Each creature in the path makes DC 15 Dexterity save or takes 3d8 bludgeoning damage.\n• Mandible Strike. Melee Attack: +7 to hit - 2d8+4 piercing.",
      "playerDescription": "An Emperor Dragonfly clearing the air above a settlement is treated as a serious threat requiring immediate mobilisation.",
      "notes": "Monster | Flying | Medium | CR 5"
    }
  },
  {
    "id": "bnb:bumblebee",
    "name": "Bumblebee",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Bumblebee",
      "color": "#6f8a3a",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 4,
        "dex": 14,
        "con": 8,
        "int": 1,
        "wis": 10,
        "cha": 4
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 10 ft., Fly 30 ft.\n\n• Hive Alarm. If within 60 ft. of a hive and threatened, releases alarm pheromone. 2d6 additional Bumblebees arrive at the start of its next turn.\n• Sting. Melee Attack: +3 to hit - 1d4 piercing + 1d4 poison. DC 11 Constitution save or poisoned for 1 minute. Can sting multiple times.",
      "playerDescription": "",
      "notes": "Small | Flying | CR 1/4"
    }
  },
  {
    "id": "bnb:honeybee",
    "name": "Honeybee",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/8",
    "entity": {
      "type": "Monster",
      "name": "Honeybee",
      "color": "#6f8a3a",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 13,
        "con": 6,
        "int": 1,
        "wis": 10,
        "cha": 4
      },
      "cr": "1/8",
      "abilities": "Speed: Walk 10 ft., Fly 30 ft.\n\n• Sting and Die. The Honeybee can only sting once, then dies at the start of its next turn.\n• Hive Alarm. As Bumblebee.\n• Sting. Melee Attack: +2 to hit - 1d4 piercing + 1d6 poison. DC 12 Constitution save or poisoned, taking 1d4 poison damage each turn (DC 12 each turn to end).",
      "playerDescription": "",
      "notes": "Small | Flying | CR 1/8"
    }
  },
  {
    "id": "bnb:yellow_jacket",
    "name": "Yellow Jacket",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Yellow Jacket",
      "color": "#6f8a3a",
      "hp": {
        "current": 9,
        "max": 9
      },
      "ac": 13,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 10,
      "stats": {
        "str": 4,
        "dex": 16,
        "con": 8,
        "int": 1,
        "wis": 10,
        "cha": 3
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 10 ft., Fly 35 ft.\n\n• Aggressive. Attacks any creature that enters 30 ft. of its nest and pursues until the creature leaves or the Yellow Jacket is killed.\n• Nest Swarm. If killed near a nest, 1d6 Yellow Jackets emerge immediately.\n• Multi-Sting. Can sting up to 3 times in one action (+3 to hit each; 1d4 piercing + 1d6 poison per sting).",
      "playerDescription": "",
      "notes": "Small | Flying | CR 1/2"
    }
  },
  {
    "id": "bnb:hornet",
    "name": "Hornet",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Hornet",
      "color": "#6f8a3a",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 11,
      "stats": {
        "str": 8,
        "dex": 18,
        "con": 10,
        "int": 1,
        "wis": 12,
        "cha": 4
      },
      "cr": "2",
      "abilities": "Speed: Walk 10 ft., Fly 40 ft.\n\n• Nest Fury. Hornets within 60 ft. of their nest deal an extra 1d6 poison on all sting attacks.\n• Aerial Assault. If two or more Hornets attack the same target in one round, the target has disadvantage on Constitution saves against their venom.\n• Venom Sting. Melee Attack: +4 to hit - 1d8+2 piercing + 2d6 poison. DC 13 Constitution save or poisoned for 1 hour. On a save failure by 5 or more, the target takes 1d6 poison at the start of each turn until a save is made.",
      "playerDescription": "A Hornet nest above a grovetowns pathway can close the route for an entire season.",
      "notes": "Monster | Flying | Medium | CR 2"
    }
  },
  {
    "id": "bnb:mole_cricket",
    "name": "Mole Cricket",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Mole Cricket",
      "color": "#6f8a3a",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 13,
      "speed": 25,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 10,
        "dex": 14,
        "con": 12,
        "int": 1,
        "wis": 10,
        "cha": 3
      },
      "cr": "1",
      "abilities": "Speed: Walk 25 ft., Burrow 15 ft., Fly 20 ft.\n\n• Burrow Ambush. Can burrow as a bonus action and resurface adjacent to a target, making one attack with advantage.\n• Chirp Alarm. Emits a chirp audible 300 ft. away when threatened.\n• Forelegs Strike. Melee Attack: +3 to hit - 1d6+1 slashing.",
      "playerDescription": "Prefers grassland environments.",
      "notes": "Medium | CR 1"
    }
  },
  {
    "id": "bnb:six_spot_burnet",
    "name": "Six-Spot Burnet",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Six-Spot Burnet",
      "color": "#6f8a3a",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 12,
      "speed": 25,
      "initBonus": 1,
      "passivePerception": 9,
      "stats": {
        "str": 2,
        "dex": 12,
        "con": 8,
        "int": 1,
        "wis": 8,
        "cha": 4
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 10 ft., Fly 25 ft.\n\n• Warning Colouration. Any creature that kills or eats a Six-Spot Burnet makes DC 12 Constitution save or is poisoned for 1 hour.\n• Iridescent Wings. Advantage on Stealth checks in bright, sunny meadow environments.\n• Proboscis Bite. Melee Attack: +2 to hit, reach 5 ft. - 1 piercing. Used only in desperation. On hit, target makes DC 11 Constitution save or is sickened (disadvantage on one attack of your choice before end of their next turn).",
      "playerDescription": "",
      "notes": "Flying | Small | CR 1/4"
    }
  },
  {
    "id": "bnb:mimic_hoverfly",
    "name": "Mimic Hoverfly",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/8",
    "entity": {
      "type": "Monster",
      "name": "Mimic Hoverfly",
      "color": "#6f8a3a",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 12,
      "speed": 30,
      "initBonus": 2,
      "passivePerception": 9,
      "stats": {
        "str": 2,
        "dex": 14,
        "con": 6,
        "int": 1,
        "wis": 8,
        "cha": 6
      },
      "cr": "1/8",
      "abilities": "Speed: Walk 5 ft., Fly 30 ft.\n\n• Wasp Mimic. Creatures with Intelligence 6 or lower treat the Mimic Hoverfly as a Yellow Jacket and will not approach within 10 ft. Creatures with Intelligence 7+ may make DC 13 Nature check to identify it as harmless.\n• Desperate Nip. Melee Attack: +2 to hit, reach 5 ft. - 1 piercing. The Mimic Hoverfly only attacks as a last resort when cornered and has exhausted all escape options. It immediately attempts to flee after attacking.",
      "playerDescription": "",
      "notes": "Flying | Small | CR 1/8"
    }
  },
  {
    "id": "bnb:pine_weevil",
    "name": "Pine Weevil",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "1/4",
    "entity": {
      "type": "Monster",
      "name": "Pine Weevil",
      "color": "#6f8a3a",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 10,
      "speed": 20,
      "initBonus": 1,
      "passivePerception": 9,
      "stats": {
        "str": 6,
        "dex": 12,
        "con": 10,
        "int": 1,
        "wis": 8,
        "cha": 2
      },
      "cr": "1/4",
      "abilities": "Speed: Walk 20 ft., Climb 20 ft.\n\n• Swarm Behaviour. Always encountered in groups of 2d6+2. If more than half are killed, the remainder scatter and flee.\n• Wood Scent. Advantage on Perception checks to locate living wood, processed timber, or wooden structures.\n• Gnaw. Melee Attack: +2 to hit - 1d4 piercing. Against wooden objects or structures, this damage bypasses hardness.",
      "playerDescription": "A catastrophic pest. A Pine Weevil infestation in a family tree can condemn an entire home.",
      "notes": "Small | CR 1/4"
    }
  },
  {
    "id": "bnb:leech",
    "name": "Leech",
    "builtin": true,
    "category": "B&B: Insects",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Leech",
      "color": "#6f8a3a",
      "hp": {
        "current": 22,
        "max": 22
      },
      "ac": 11,
      "speed": 25,
      "initBonus": -1,
      "passivePerception": 9,
      "stats": {
        "str": 12,
        "dex": 8,
        "con": 14,
        "int": 1,
        "wis": 8,
        "cha": 2
      },
      "cr": "2",
      "abilities": "Speed: Walk 10 ft., Swim 25 ft.\n\n• Blood Drain. While attached (grappling), drains 1d6 HP from the target at the start of each of its turns, healing itself by the same amount.\n• Numbing Saliva. The initial bite target must make DC 13 Perception check to notice the attachment - pain is suppressed for 1 minute.\n• Latch On. Melee Attack: +4 to hit - 1d4 piercing. On hit, the Leech latches on (grapple; escape DC 13). While latched, it cannot be targeted separately without also hitting the host.",
      "playerDescription": "A particular menace in the riverlands. Ottermen and Castormen check each other thoroughly after any time in the water.",
      "notes": "Medium | CR 2"
    }
  },
  {
    "id": "bnb:jay",
    "name": "Jay",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Jay",
      "color": "#5a7fa6",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 12,
      "speed": 35,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 8,
        "dex": 16,
        "con": 10,
        "int": 6,
        "wis": 14,
        "cha": 8
      },
      "cr": "1",
      "abilities": "Speed: Walk 15 ft., Fly 35 ft.\n\n• Alarm Call. When a Jay spots a threat, it emits a shrieking alarm call audible 500 ft. away. No surprise is possible in the vicinity for 10 minutes.\n• Acorn Memory. A Jay knows the precise location of every food cache it has made within 1 mile.\n• Beak Strike. Melee Attack: +3 to hit - 1d6 piercing.",
      "playerDescription": "",
      "notes": "Medium | Flying | CR 1"
    }
  },
  {
    "id": "bnb:jackdaw",
    "name": "Jackdaw",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Jackdaw",
      "color": "#5a7fa6",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 8,
        "dex": 16,
        "con": 10,
        "int": 8,
        "wis": 14,
        "cha": 9
      },
      "cr": "2",
      "abilities": "Speed: Walk 15 ft., Fly 40 ft.\n\n• Shiny Thief. Steals any small unattended metal or reflective object it can see (Sleight of Hand +5 vs. passive Perception of the nearest observer).\n• Mob Attack. A Jackdaw within 60 ft. of another Jackdaw deals an extra 1d6 damage on all attacks.\n• Beak Strike. Melee Attack: +4 to hit - 1d8+2 piercing.",
      "playerDescription": "Jackdaws have stolen a Grovetowns chieftain's ceremonial brooch mid-ceremony. This is widely reported as fact.",
      "notes": "Medium | Flying | CR 2"
    }
  },
  {
    "id": "bnb:magpie",
    "name": "Magpie",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Magpie",
      "color": "#5a7fa6",
      "hp": {
        "current": 38,
        "max": 38
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 10,
        "dex": 18,
        "con": 12,
        "int": 10,
        "wis": 14,
        "cha": 11
      },
      "cr": "3",
      "abilities": "Speed: Walk 15 ft., Fly 40 ft.\n\n• Cunning Action. Can Dash, Disengage, or Hide as a bonus action.\n• Mirror Trick. Once per short rest, uses its reflective plumage as a distraction. One creature within 30 ft. makes DC 14 Wisdom save or has disadvantage on Perception checks until the end of its next turn.\n• Beak and Claw. Melee Attack: +5 to hit - 2d6+3 piercing/slashing.",
      "playerDescription": "",
      "notes": "Medium | Flying | CR 3"
    }
  },
  {
    "id": "bnb:crow",
    "name": "Crow",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Crow",
      "color": "#5a7fa6",
      "hp": {
        "current": 52,
        "max": 52
      },
      "ac": 14,
      "speed": 45,
      "initBonus": 4,
      "passivePerception": 13,
      "stats": {
        "str": 12,
        "dex": 18,
        "con": 14,
        "int": 12,
        "wis": 16,
        "cha": 12
      },
      "cr": "4",
      "abilities": "Speed: Walk 15 ft., Fly 45 ft.\n\n• Tool Use. Wields simple objects as improvised weapons (+4 to hit, 1d6 bludgeoning).\n• Problem Solver. Advantage on Intelligence checks involving puzzles, locks, or mechanical devices.\n• Vengeful Memory. Never forgets a creature that harmed it. Advantage on attacks against remembered targets.\n• Beak and Claw. Melee Attack: +6 to hit - 2d8+4 piercing/slashing.",
      "playerDescription": "",
      "notes": "Medium | Flying | CR 4"
    }
  },
  {
    "id": "bnb:raven_wild",
    "name": "Raven (Wild)",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "8",
    "entity": {
      "type": "Monster",
      "name": "Raven (Wild)",
      "color": "#5a7fa6",
      "hp": {
        "current": 120,
        "max": 120
      },
      "ac": 16,
      "speed": 50,
      "initBonus": 3,
      "passivePerception": 14,
      "stats": {
        "str": 20,
        "dex": 16,
        "con": 18,
        "int": 14,
        "wis": 18,
        "cha": 16
      },
      "cr": "8",
      "abilities": "Speed: Walk 10 ft., Fly 50 ft.\n\n• Hinterland Aura. Creatures within 30 ft. of a Wild Raven have disadvantage on saves against fear effects.\n• Omen Call. Once per day, emits a call that functions as a bane spell (DC 16, up to 3 creatures within 60 ft.).\n• Beak Strike. Melee Attack: +10 to hit - 3d10+6 piercing.\n• Wing Slam. Melee Attack: +10 to hit, reach 10 ft. - 2d8+6 bludgeoning. Target makes DC 16 Strength save or is knocked prone.",
      "playerDescription": "Wild Ravens are dangerous, deeply unsettling, and poorly understood. The Ravenfolk refuse to discuss their relationship to them.",
      "notes": "Large | Flying | CR 8"
    }
  },
  {
    "id": "bnb:sparrowhawk",
    "name": "Sparrowhawk",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Sparrowhawk",
      "color": "#5a7fa6",
      "hp": {
        "current": 68,
        "max": 68
      },
      "ac": 15,
      "speed": 55,
      "initBonus": 5,
      "passivePerception": 13,
      "stats": {
        "str": 14,
        "dex": 20,
        "con": 18,
        "int": 4,
        "wis": 16,
        "cha": 8
      },
      "cr": "5",
      "abilities": "Speed: Walk 10 ft., Fly 55 ft.\n\n• Keen Sight. Advantage on Perception checks using sight.\n• Flyby. Does not provoke opportunity attacks when flying out of reach.\n• Stoop. After diving 30+ ft. in a straight line, deals 3d8+4 piercing and target makes DC 15 Strength save or is knocked prone and grappled.\n• Talon Strike. Melee Attack: +7 to hit - 2d8+4 piercing.",
      "playerDescription": "",
      "notes": "Medium | Flying | CR 5"
    }
  },
  {
    "id": "bnb:red_kite",
    "name": "Red Kite",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "6",
    "entity": {
      "type": "Monster",
      "name": "Red Kite",
      "color": "#5a7fa6",
      "hp": {
        "current": 91,
        "max": 91
      },
      "ac": 15,
      "speed": 55,
      "initBonus": 5,
      "passivePerception": 13,
      "stats": {
        "str": 16,
        "dex": 20,
        "con": 18,
        "int": 5,
        "wis": 16,
        "cha": 8
      },
      "cr": "6",
      "abilities": "Speed: Walk 10 ft., Fly 55 ft.\n\n• Thermal Rider. Can hover without spending movement. Advantage on Perception checks while airborne.\n• Screech. Once per short rest, emit a piercing cry. Creatures within 40 ft. make DC 15 Wisdom save or are frightened for 1 minute.\n• Talon Strike. Melee Attack: +8 to hit - 2d10+5 slashing. Grappled on hit (escape DC 16).",
      "playerDescription": "",
      "notes": "Medium | Flying | CR 6"
    }
  },
  {
    "id": "bnb:kestrel",
    "name": "Kestrel",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "7",
    "entity": {
      "type": "Monster",
      "name": "Kestrel",
      "color": "#5a7fa6",
      "hp": {
        "current": 110,
        "max": 110
      },
      "ac": 16,
      "speed": 60,
      "initBonus": 6,
      "passivePerception": 14,
      "stats": {
        "str": 18,
        "dex": 22,
        "con": 18,
        "int": 5,
        "wis": 18,
        "cha": 8
      },
      "cr": "7",
      "abilities": "Speed: Walk 10 ft., Fly 60 ft.\n\n• Hover. Can remain in place in the air without altitude loss or movement cost.\n• UV Vision. Can see ultraviolet light - tracks urine trails of prey. Advantage on Perception and Survival checks to track living creatures.\n• Devastating Stoop. Once per short rest, after hovering for at least 1 full round: dive in a 5 ft. wide, 60 ft. long line. Creatures in the path make DC 16 Dexterity save or take 4d10+5 piercing damage (half on save).\n• Talon Strike. Melee Attack: +9 to hit - 3d8+5 piercing.",
      "playerDescription": "",
      "notes": "Large | Flying | CR 7"
    }
  },
  {
    "id": "bnb:pine_marten",
    "name": "Pine Marten",
    "builtin": true,
    "category": "B&B: Wild Birds",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Pine Marten",
      "color": "#5a7fa6",
      "hp": {
        "current": 68,
        "max": 68
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 18,
        "dex": 18,
        "con": 16,
        "int": 5,
        "wis": 14,
        "cha": 8
      },
      "cr": "5",
      "abilities": "Speed: Walk 40 ft., Climb 40 ft.\n\n• Tree Runner. No movement penalty while climbing. Runs along branches as open terrain.\n• Drop Pounce. If dropping onto a target from 10 ft. or higher, attacks with advantage. Target makes DC 15 Strength save or is knocked prone and grappled.\n• Ferocious Bite. Melee Attack: +7 to hit - 2d10+4 piercing.",
      "playerDescription": "A single Pine Marten near a Weaslie pod village can force full relocation of 200 folk overnight.",
      "notes": "Large | CR 5"
    }
  },
  {
    "id": "bnb:adder",
    "name": "Adder",
    "builtin": true,
    "category": "B&B: Reptiles",
    "cr": "3",
    "entity": {
      "type": "Monster",
      "name": "Adder",
      "color": "#4f8a5a",
      "hp": {
        "current": 38,
        "max": 38
      },
      "ac": 14,
      "speed": 30,
      "initBonus": 4,
      "passivePerception": 12,
      "stats": {
        "str": 10,
        "dex": 18,
        "con": 14,
        "int": 2,
        "wis": 14,
        "cha": 4
      },
      "cr": "3",
      "abilities": "Speed: Walk 30 ft., Swim 20 ft.\n\n• Heat Sense. Blindsight 30 ft. based on body heat.\n• Camouflage. Advantage on Stealth checks in natural environments.\n• Venomous Bite. Melee Attack: +5 to hit - 1d6+2 piercing + 3d6 poison. DC 14 Constitution save or poisoned for 1 hour, taking 1d6 poison at the start of each turn (DC 14 each turn to end).",
      "playerDescription": "",
      "notes": "Medium | CR 3"
    }
  },
  {
    "id": "bnb:natterjack_toad",
    "name": "Natterjack Toad",
    "builtin": true,
    "category": "B&B: Reptiles",
    "cr": "1/2",
    "entity": {
      "type": "Monster",
      "name": "Natterjack Toad",
      "color": "#4f8a5a",
      "hp": {
        "current": 9,
        "max": 9
      },
      "ac": 12,
      "speed": 20,
      "initBonus": 0,
      "passivePerception": 10,
      "stats": {
        "str": 8,
        "dex": 10,
        "con": 12,
        "int": 1,
        "wis": 10,
        "cha": 5
      },
      "cr": "1/2",
      "abilities": "Speed: Walk 20 ft., Swim 15 ft.\n\n• Amphibious.\n• Toxic Skin. Any creature that bites or grapples a Natterjack makes DC 12 Constitution save or is poisoned for 1 hour.\n• Croak Alarm. Emits an unusually loud croak audible 300 ft. away.\n• Tongue Lash. Melee Attack: +2 to hit, reach 10 ft. - 1d4 bludgeoning. On hit, the target is pulled 5 ft. closer to the Natterjack.",
      "playerDescription": "",
      "notes": "Medium | CR 1/2"
    }
  },
  {
    "id": "bnb:sand_lizard",
    "name": "Sand Lizard",
    "builtin": true,
    "category": "B&B: Reptiles",
    "cr": "1",
    "entity": {
      "type": "Monster",
      "name": "Sand Lizard",
      "color": "#4f8a5a",
      "hp": {
        "current": 16,
        "max": 16
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 8,
        "dex": 14,
        "con": 12,
        "int": 2,
        "wis": 12,
        "cha": 4
      },
      "cr": "1",
      "abilities": "Speed: Walk 30 ft., Burrow 15 ft.\n\n• Burrowing Retreat. Can burrow into sand or loose soil as a bonus action, becoming fully hidden (Stealth +8 while burrowed).\n• Territorial Display. Once per short rest, perform a threat display. Creatures within 15 ft. make DC 12 Wisdom save or are frightened for 1 round.\n• Bite. Melee Attack: +3 to hit - 1d6+1 piercing.\n• Tail Slam. Melee Attack: +3 to hit, reach 10 ft. - 1d6 bludgeoning. DC 12 Strength save or knocked prone.",
      "playerDescription": "Earth and land-based attacks.",
      "notes": "Medium | CR 1"
    }
  },
  {
    "id": "bnb:fire_salamander",
    "name": "Fire Salamander",
    "builtin": true,
    "category": "B&B: Reptiles",
    "cr": "2",
    "entity": {
      "type": "Monster",
      "name": "Fire Salamander",
      "color": "#4f8a5a",
      "hp": {
        "current": 27,
        "max": 27
      },
      "ac": 13,
      "speed": 25,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 10,
        "dex": 12,
        "con": 14,
        "int": 2,
        "wis": 10,
        "cha": 6
      },
      "cr": "2",
      "abilities": "Speed: Walk 25 ft., Swim 20 ft.\n\n• Amphibious.\n• Immune to Fire.\n• Toxin Burst. Once per short rest, secretes toxin in a 10 ft. burst. DC 13 Constitution save or take 2d8 poison damage and be poisoned for 1 minute.\n• Fire Spit. Ranged Attack (30 ft.): +4 to hit - 2d8+2 fire damage.",
      "playerDescription": "Fire-based attacks.",
      "notes": "Medium | CR 2"
    }
  },
  {
    "id": "bnb:roe_deer",
    "name": "Roe Deer",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Roe Deer",
      "color": "#9a7b4f",
      "hp": {
        "current": 95,
        "max": 95
      },
      "ac": 13,
      "speed": 50,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 22,
        "dex": 14,
        "con": 16,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "4",
      "abilities": "Speed: Walk 50 ft.\n\n• Skittish. When taking damage from an unseen source, makes DC 14 Wisdom save or spends its next turn dashing away.\n• Antler Charge (Males only). After moving 30 ft. straight toward a target: DC 14 Strength save or take 2d8+6 bludgeoning and be knocked prone.\n• Hooves. Melee Attack: +8 to hit - 2d8+6 bludgeoning.",
      "playerDescription": "",
      "notes": "Huge | Rideable | CR 4"
    }
  },
  {
    "id": "bnb:fallow_deer",
    "name": "Fallow Deer",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Fallow Deer",
      "color": "#9a7b4f",
      "hp": {
        "current": 126,
        "max": 126
      },
      "ac": 13,
      "speed": 50,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 24,
        "dex": 14,
        "con": 18,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "5",
      "abilities": "Speed: Walk 50 ft.\n\n• Broad Antlers (Males only). Antler attacks have reach 10 ft.\n• Skittish.\n• Antler Sweep. Melee Attack (reach 10 ft.): +9 to hit - 3d8+7 bludgeoning. DC 15 Strength save or knocked prone.\n• Hooves. Melee Attack: +9 to hit - 2d10+7 bludgeoning.",
      "playerDescription": "",
      "notes": "Huge | Rideable | CR 5"
    }
  },
  {
    "id": "bnb:red_deer",
    "name": "Red Deer",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "8",
    "entity": {
      "type": "Monster",
      "name": "Red Deer",
      "color": "#9a7b4f",
      "hp": {
        "current": 198,
        "max": 198
      },
      "ac": 14,
      "speed": 50,
      "initBonus": 1,
      "passivePerception": 11,
      "stats": {
        "str": 28,
        "dex": 12,
        "con": 22,
        "int": 2,
        "wis": 12,
        "cha": 8
      },
      "cr": "8",
      "abilities": "Speed: Walk 50 ft.\n\n• Canopy Rake. When the Red Deer passes beneath forest cover, creatures and objects in the 15 ft. above it are struck by its antlers. Any creature caught makes DC 17 Dexterity save or takes 2d10+9 bludgeoning damage.\n• Thundering Charge. Move 40 ft. in a line. All creatures in the path make DC 17 Strength save or take 3d12+9 bludgeoning and be knocked prone and stunned until the end of their next turn.\n• Antler Sweep. Melee Attack (reach 15 ft.): +11 to hit - 4d8+9 bludgeoning. DC 17 Strength save or knocked prone.\n• Hooves. Melee Attack: +11 to hit - 3d10+9 bludgeoning.",
      "playerDescription": "A Red Deer's antlers are visible from half a mile away. The sight of one moving with purpose is said to be the last thing many settlements ever remember clearly.",
      "notes": "Gargantuan | Rideable | CR 8"
    }
  },
  {
    "id": "bnb:feral_goat",
    "name": "Feral Goat",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Feral Goat",
      "color": "#9a7b4f",
      "hp": {
        "current": 105,
        "max": 105
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 20,
        "dex": 16,
        "con": 18,
        "int": 3,
        "wis": 14,
        "cha": 6
      },
      "cr": "4",
      "abilities": "Speed: Walk 40 ft., Climb 35 ft.\n\n• Mountain Footing. Ignores difficult terrain caused by rocky, uneven, or steep surfaces.\n• Headbutt Charge. Move 20 ft. then attack: DC 14 Strength save or take 2d8+5 bludgeoning and be knocked prone.\n• Hooves. Melee Attack: +7 to hit - 2d6+5 bludgeoning.",
      "playerDescription": "",
      "notes": "Huge | Rideable | CR 4"
    }
  },
  {
    "id": "bnb:ibex",
    "name": "Ibex",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Ibex",
      "color": "#9a7b4f",
      "hp": {
        "current": 126,
        "max": 126
      },
      "ac": 14,
      "speed": 40,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 22,
        "dex": 16,
        "con": 20,
        "int": 3,
        "wis": 14,
        "cha": 7
      },
      "cr": "5",
      "abilities": "Speed: Walk 40 ft., Climb 40 ft.\n\n• Mountain Footing.\n• Pin. On a critical hit with its horn attack, the target is also grappled (pinned to the ground if prone).\n• Horn Charge. Move 30 ft. in a line: DC 15 Strength save or take 3d8+6 piercing and be knocked prone.\n• Hooves. Melee Attack: +8 to hit - 2d8+6 bludgeoning.",
      "playerDescription": "",
      "notes": "Huge | Rideable | CR 5"
    }
  },
  {
    "id": "bnb:reindeer",
    "name": "Reindeer",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "5",
    "entity": {
      "type": "Monster",
      "name": "Reindeer",
      "color": "#9a7b4f",
      "hp": {
        "current": 126,
        "max": 126
      },
      "ac": 13,
      "speed": 50,
      "initBonus": 2,
      "passivePerception": 12,
      "stats": {
        "str": 22,
        "dex": 14,
        "con": 20,
        "int": 3,
        "wis": 14,
        "cha": 8
      },
      "cr": "5",
      "abilities": "Speed: Walk 50 ft., Swim 25 ft.\n\n• Cold Endurance. Resistance to cold damage. Advantage on Constitution saves against cold weather exhaustion.\n• Both Sexes Antlered. Both males and females can use antler attacks.\n• Antler Charge. Move 30 ft. in a line: DC 15 Strength save or take 2d12+6 bludgeoning and be knocked prone.\n• Hooves. Melee Attack: +8 to hit - 2d10+6 bludgeoning.",
      "playerDescription": "",
      "notes": "Huge | Rideable | CR 5"
    }
  },
  {
    "id": "bnb:swine",
    "name": "Swine",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "6",
    "entity": {
      "type": "Monster",
      "name": "Swine",
      "color": "#9a7b4f",
      "hp": {
        "current": 150,
        "max": 150
      },
      "ac": 13,
      "speed": 40,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 24,
        "dex": 12,
        "con": 22,
        "int": 3,
        "wis": 10,
        "cha": 5
      },
      "cr": "6",
      "abilities": "Speed: Walk 40 ft.\n\n• Relentless (Recharges on Short/Long Rest). When reduced to 0 HP but not killed outright, drops to 1 HP instead.\n• Keen Smell. Advantage on Perception checks using smell.\n• Tusk Charge. Move 20 ft. in a line: DC 16 Strength save or take 3d8+7 piercing and be knocked prone.\n• Tusks. Melee Attack: +9 to hit - 3d8+7 piercing.",
      "playerDescription": "Of all the ungulates, Swine are the most likely to investigate rather than flee. This makes them uniquely terrifying. At least a Deer runs away.",
      "notes": "Huge | CR 6"
    }
  },
  {
    "id": "bnb:horse",
    "name": "Horse",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "7",
    "entity": {
      "type": "Monster",
      "name": "Horse",
      "color": "#9a7b4f",
      "hp": {
        "current": 165,
        "max": 165
      },
      "ac": 14,
      "speed": 60,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 26,
        "dex": 14,
        "con": 22,
        "int": 3,
        "wis": 12,
        "cha": 8
      },
      "cr": "7",
      "abilities": "Speed: Walk 60 ft.\n\n• Hooves of Thunder. When the Horse takes the Dash action, all creatures within 10 ft. of its path make DC 17 Strength save or take 3d8+8 bludgeoning and be knocked prone.\n• Warhorse Training (if tamed and trained). No longer makes Wisdom saves when entering combat.\n• Hooves. Melee Attack: +10 to hit, reach 5 ft. - 3d10+8 bludgeoning.",
      "playerDescription": "A Horse at full gallop is audible from two miles away. The ground shakes. There is no wall built by the folk that has ever successfully stopped one.",
      "notes": "Gargantuan | Rideable | CR 7"
    }
  },
  {
    "id": "bnb:bison",
    "name": "Bison",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "11",
    "entity": {
      "type": "Monster",
      "name": "Bison",
      "color": "#9a7b4f",
      "hp": {
        "current": 234,
        "max": 234
      },
      "ac": 15,
      "speed": 50,
      "initBonus": 0,
      "passivePerception": 10,
      "stats": {
        "str": 30,
        "dex": 10,
        "con": 28,
        "int": 2,
        "wis": 10,
        "cha": 6
      },
      "cr": "11",
      "abilities": "Speed: Walk 50 ft.\n\n• Stampede. Once per short rest, charges in a straight line up to 50 ft. Every creature in its path makes DC 20 Strength save or takes 4d12+10 bludgeoning and is knocked prone and stunned until the end of its next turn.\n• Massive Frame. Attempts to push, shove, or knock the Bison prone are made with disadvantage. The Bison cannot be moved by any effect that would move a creature of its size or smaller.\n• Gore. Melee Attack: +12 to hit, reach 5 ft. - 4d10+10 piercing.\n• Trample. Against a prone target: +12 to hit - 4d12+10 bludgeoning.",
      "playerDescription": "The Skantz keep full memorial songs dedicated to the last time a Bison walked through a settlement. There are seventeen such songs. The settlements in question are no longer on any map.",
      "notes": "Gargantuan | CR 11"
    }
  },
  {
    "id": "bnb:brown_bear",
    "name": "Brown Bear",
    "builtin": true,
    "category": "B&B: Ungulates",
    "cr": "10",
    "entity": {
      "type": "Monster",
      "name": "Brown Bear",
      "color": "#9a7b4f",
      "hp": {
        "current": 210,
        "max": 210
      },
      "ac": 15,
      "speed": 40,
      "initBonus": 1,
      "passivePerception": 12,
      "stats": {
        "str": 28,
        "dex": 12,
        "con": 24,
        "int": 4,
        "wis": 14,
        "cha": 8
      },
      "cr": "10",
      "abilities": "Speed: Walk 40 ft., Swim 30 ft., Climb 30 ft.\n\n• Keen Smell. Advantage on Perception checks using smell.\n• Frightful Presence. Any creature of Medium size or smaller that starts its turn within 60 ft. of the Bear and can see it makes DC 18 Wisdom save or is frightened until the start of its next turn. On a success, the creature is immune to this effect for 24 hours.\n• Multiattack. Makes one Bite and two Claw attacks per turn.\n• Bite. Melee Attack: +11 to hit - 3d10+9 piercing.\n• Claws. Melee Attack: +11 to hit - 2d12+9 slashing. On a critical hit, the target is grappled (escape DC 19).",
      "playerDescription": "The most feared creature outside the Hinterlands. A Brown Bear's approach is treated as a catastrophe requiring total mobilisation. The Ravenfolk are said to track Bear movements carefully - and not for the folk's protection.",
      "notes": "Gargantuan | CR 10"
    }
  },
  {
    "id": "bnb:lupulella_wolf",
    "name": "Lupulella (Wolf)",
    "builtin": true,
    "category": "B&B: Carnivores",
    "cr": "4",
    "entity": {
      "type": "Monster",
      "name": "Lupulella (Wolf)",
      "color": "#8a5236",
      "hp": {
        "current": 52,
        "max": 52
      },
      "ac": 14,
      "speed": 50,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 18,
        "dex": 16,
        "con": 14,
        "int": 4,
        "wis": 14,
        "cha": 8
      },
      "cr": "4",
      "abilities": "Speed: Walk 50 ft.\n\n• Pack Tactics. Advantage on attack rolls if an ally is adjacent to the target.\n• Keen Senses. Advantage on Perception checks using hearing and smell.\n• Rallying Howl. Once per short rest, emit a howl audible 1 mile away. All allied wolves within 500 ft. converge on this location over the next 1d4 rounds.\n• Bite. Melee Attack: +6 to hit - 2d10+4 piercing. Target makes DC 14 Strength save or is knocked prone.",
      "playerDescription": "Lupulella packs are one of the primary threats to settled life in the borderlands between biomes.",
      "notes": "Monster | Large | CR 4"
    }
  },
  {
    "id": "bnb:lupus_wolf",
    "name": "Lupus (Wolf)",
    "builtin": true,
    "category": "B&B: Carnivores",
    "cr": "6",
    "entity": {
      "type": "Monster",
      "name": "Lupus (Wolf)",
      "color": "#8a5236",
      "hp": {
        "current": 91,
        "max": 91
      },
      "ac": 15,
      "speed": 50,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 20,
        "dex": 16,
        "con": 16,
        "int": 5,
        "wis": 14,
        "cha": 8
      },
      "cr": "6",
      "abilities": "Speed: Walk 50 ft.\n\n• Pack Tactics.\n• Keen Senses.\n• Coordinated Takedown. If two or more Lupus wolves attack the same target in one round, the target makes DC 16 Strength save at the end of the round or is knocked prone and grappled by one of the wolves.\n• Dreadful Howl. Once per short rest, all creatures within 60 ft. make DC 15 Wisdom save or are frightened for 1 minute.\n• Bite. Melee Attack: +8 to hit - 3d10+5 piercing. Target DC 16 Strength save or knocked prone.",
      "playerDescription": "",
      "notes": "Monster | Large | CR 6"
    }
  },
  {
    "id": "bnb:aenocyon_wolf",
    "name": "Aenocyon (Wolf)",
    "builtin": true,
    "category": "B&B: Carnivores",
    "cr": "8",
    "entity": {
      "type": "Monster",
      "name": "Aenocyon (Wolf)",
      "color": "#8a5236",
      "hp": {
        "current": 120,
        "max": 120
      },
      "ac": 16,
      "speed": 60,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 24,
        "dex": 16,
        "con": 20,
        "int": 6,
        "wis": 14,
        "cha": 10
      },
      "cr": "8",
      "abilities": "Speed: Walk 60 ft.\n\n• Pack Tactics.\n• Keen Senses.\n• Titanic Presence. Creatures of Medium size or smaller within 60 ft. make DC 17 Wisdom save at the start of each of their turns or are frightened.\n• Catastrophic Howl. Once per long rest, release a howl that functions as a fear spell (DC 17, affects all creatures within 120 ft. the Aenocyon can see).\n• Pounce. After moving 30 ft. toward a target, all creatures in its path make DC 17 Dexterity save or take 3d10 bludgeoning damage and be knocked prone.\n• Titanic Bite. Melee Attack: +10 to hit, reach 10 ft. - 4d12+8 piercing. On hit, Medium and smaller creatures are grappled and restrained (escape DC 18).",
      "playerDescription": "When an Aenocyon is sighted near a settlement, the protocol is simple: send to your neighbours for help, and begin evacuating the young.",
      "notes": "Monster | Gigantic | CR 8"
    }
  }
];

// v3: built-in token presets. DM can add custom ones on top; these are merged
// in at read time (never saved to state so they always reflect code updates).
var BUILTIN_TOKEN_PRESETS = [
  ...BNB_TOKEN_PRESETS,
  { id: 'builtin:goblin',   name: 'Goblin',     builtin: true,
    entity: { type: 'Monster', name: 'Goblin',  color: '#6b8e3f',
              hp: { current: 7, max: 7 }, ac: 15, speed: 30, initBonus: 2,
              stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
              cr: '1/4', passivePerception: 9,
              playerDescription: 'A wiry, sharp-toothed creature in scavenged leather.' } },
  { id: 'builtin:commoner', name: 'Commoner',   builtin: true,
    entity: { type: 'NPC', name: 'Commoner',    color: '#9b8b7a',
              hp: { current: 4, max: 4 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
              role: 'villager', passivePerception: 10 } },
  { id: 'builtin:guard',    name: 'Guard',      builtin: true,
    entity: { type: 'NPC', name: 'Guard',       color: '#5a7088',
              hp: { current: 11, max: 11 }, ac: 16, speed: 30, initBonus: 1,
              stats: { str: 13, dex: 12, con: 12, int: 10, wis: 11, cha: 10 },
              role: 'town guard', passivePerception: 12 } },
  { id: 'builtin:bandit',   name: 'Bandit',     builtin: true,
    entity: { type: 'Monster', name: 'Bandit',  color: '#6b4a2b',
              hp: { current: 11, max: 11 }, ac: 12, speed: 30, initBonus: 1,
              stats: { str: 11, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
              cr: '1/8', passivePerception: 10,
              playerDescription: 'A rough-looking brigand with a weathered blade.' } },
  { id: 'builtin:wolf',     name: 'Wolf',       builtin: true,
    entity: { type: 'Neutral Beast', name: 'Wolf', color: '#6a6358',
              hp: { current: 11, max: 11 }, ac: 13, speed: 40, initBonus: 2,
              stats: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
              role: 'wolf', passivePerception: 13,
              playerDescription: 'A lean grey wolf, ribs visible under matted fur.' } },
  { id: 'builtin:skeleton', name: 'Skeleton',   builtin: true,
    entity: { type: 'Monster', name: 'Skeleton', color: '#c9c3a8',
              hp: { current: 13, max: 13 }, ac: 13, speed: 30, initBonus: 2,
              stats: { str: 10, dex: 14, con: 15, int: 6, wis: 8, cha: 5 },
              cr: '1/4', passivePerception: 9,
              playerDescription: 'Yellowed bones bound together by a foul animating will.' } },
  // v26.140: the SRD 5.1 Zombie, for Finger of Death (CONTRACT 11of)
  { id: 'builtin:zombie',   name: 'Zombie',     builtin: true,
    entity: { type: 'Monster', name: 'Zombie', color: '#7d8a6a', creatureType: 'undead',
              hp: { current: 22, max: 22 }, ac: 8, speed: 20, speeds: { walk: 20 }, size: 'Medium', initBonus: -2,
              stats: { str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5 },
              cr: '1/4', passivePerception: 8, darkvision: 60,
              immune: ['poison'], conditionImmunities: ['Poisoned'], proficiencyBonus: 2,
              abilities: 'Speed: Walk 20 ft.\n\nUndead Fortitude: if damage reduces the zombie to 0 hit points, it makes a Constitution saving throw with a DC of 5 + the damage taken, unless the damage is radiant or from a critical hit. On a success, it drops to 1 hit point instead.',
              weapons: [{ id: 'wpn_zombie', name: 'Slam', equipped: true, hands: 0,
                attacks: [{ id: 'atk_zombie', name: 'Slam', toHit: 3, range: 5, mode: 'toHit',
                  damage: [{ count: 1, sides: 6, modifier: 1, type: 'Bludgeoning' }] }] }],
              playerDescription: 'A shambling corpse, slack-jawed and grey.' } },
  { id: 'builtin:chest',    name: 'Chest',      builtin: true,
    entity: { type: 'Object', name: 'Chest', color: '#8b6540',
              hp: { current: 0, max: 0 }, ac: 12, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'container',
              playerDescription: 'An iron-bound chest, latched.' } },
  { id: 'builtin:torch',    name: 'Torch / Brazier', builtin: true,
    entity: { type: 'Object', name: 'Torch', color: '#d4a52e',
              hp: { current: 0, max: 0 }, ac: 10, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'light source',
              lightRadius: 20,
              playerDescription: 'A flickering flame casting long shadows.' } },

  // v4 fix #19: Object presets
  { id: 'builtin:candle', name: 'Candle', builtin: true,
    entity: { type: 'Object', name: 'Candle', color: '#f0d77a',
              hp: { current: 0, max: 0 }, ac: 8, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'light source',
              lightRadius: 5,
              playerDescription: 'A lone candle, its flame thin and nervous.' } },
  { id: 'builtin:pouch', name: 'Pouch', builtin: true,
    entity: { type: 'Object', name: 'Pouch', color: '#704a28',
              hp: { current: 0, max: 0 }, ac: 8, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'container',
              playerDescription: 'A small leather pouch, drawstring pulled tight.' } },
  { id: 'builtin:lever', name: 'Lever', builtin: true,
    entity: { type: 'Object', name: 'Lever', color: '#6a6a6a',
              hp: { current: 0, max: 0 }, ac: 15, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'mechanism',
              playerDescription: 'An iron lever set into the wall.' } },
  { id: 'builtin:key', name: 'Key', builtin: true,
    entity: { type: 'Object', name: 'Key', color: '#b8965a',
              hp: { current: 0, max: 0 }, ac: 10, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'key',
              playerDescription: 'An ornate brass key.' } },
  { id: 'builtin:book', name: 'Book', builtin: true,
    entity: { type: 'Object', name: 'Book', color: '#5c3a2e',
              hp: { current: 2, max: 2 }, ac: 8, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'tome',
              playerDescription: 'A weathered tome, spine cracked, pages yellow.' } },
  { id: 'builtin:door', name: 'Door', builtin: true,
    entity: { type: 'Object', name: 'Door', color: '#6e4a28',
              hp: { current: 10, max: 10 }, ac: 15, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'door',
              playerDescription: 'A wooden door, weather-beaten.' } },
  { id: 'builtin:reinforced_door', name: 'Reinforced Door', builtin: true,
    entity: { type: 'Object', name: 'Reinforced Door', color: '#3a2e22',
              hp: { current: 25, max: 25 }, ac: 18, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'door',
              playerDescription: 'A heavy door banded with iron.' } },
  { id: 'builtin:trap_door', name: 'Trap Door', builtin: true,
    entity: { type: 'Object', name: 'Trap Door', color: '#5a3a22',
              hp: { current: 8, max: 8 }, ac: 12, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'hatch',
              playerDescription: 'A wooden hatch set into the floor.' } },
  { id: 'builtin:reinforced_trap_door', name: 'Reinforced Trap Door', builtin: true,
    entity: { type: 'Object', name: 'Reinforced Trap Door', color: '#2c2016',
              hp: { current: 20, max: 20 }, ac: 17, speed: 0, initBonus: 0,
              rollsInitiative: false, role: 'hatch',
              playerDescription: 'An iron-bound hatch, heavy and barred.' } },
  // Campaign-specific: The Plague's Call - Unfinished Puppet
  { id: 'builtin:unfinished_puppet', name: 'Unfinished Puppet', builtin: true,
    entity: { type: 'Monster', name: 'Unfinished Puppet', color: '#7a6a55',
              hp: { current: 58, max: 58 }, ac: 13, speed: 30, initBonus: 1,
              darkvision: 60,
              stats: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 6 },
              cr: '2', passivePerception: 10,
              playerDescription: 'A lurching humanoid figure of pale, badly jointed wood. It moves with horrible purpose, its jaw working soundlessly.',
              notes: `Medium Humanoid (Unfinished Construct) | AC 13 | HP 58 | Speed 30 ft
Saves: CON +4
Resistances: Poison, Cold, Necrotic, Piercing
Weaknesses: Fire, Bludgeoning
Immunities: Poisoned, Charmed
Senses: Darkvision 60 ft | Languages: Common (slurred, fragmented)

TRAIT: SPLINTERED NERVES
Start of each turn, roll 1d6:
  1-2: Agony Surge - advantage on first attack this turn
  3-4: Disoriented - disadvantage on all attacks this turn
  5-6: Lucid Flash - speaks clearly (see Dialogue Table)

ACTIONS
Multiattack: two melee attacks.
Claw / Improvised Weapon: +5 to hit, 1d8+3 slashing or bludgeoning.
  On hit: DC 12 CON save or Splinter Pain (disadvantage on next attack roll).

REACTION: WOODEN RESISTANCE (2/round)
When hit by slashing or piercing, reduce damage by 5.

PHASE TWO - below 30 HP: both twins gain PANIC FEEDBACK.
  When one takes damage, the other may:
    • Move up to 15 ft as a reaction
    • Make a single attack against the same target

DIALOGUE (Lucid Flash turns or when hit hard):
  "He said it would stop the pain-"
  "I can feel the wood in my chest-"
  "He told us not to scream-"
  "It doesn't let you die-"
  "The girl didn't wake up-"
  "THIS BODY IS WRONG"
  "The boy must run"` } },


  // Campaign-specific: The Plague's Call - Jake (Commoner Elite)
  { id: 'builtin:jake', name: 'Jake', builtin: true,
    entity: { type: 'NPC', name: 'Jake', color: '#6b5a3e',
              hp: { current: 24, max: 24 }, ac: 12, speed: 30, initBonus: 0,
              stats: { str: 17, dex: 10, con: 14, int: 9, wis: 11, cha: 10 },
              passivePerception: 10,
              playerDescription: 'A tall, broad-shouldered man with scarred hands and permanently tired eyes. He wears a heavy wool coat and carpenter\'s suspenders dusted with sawdust. He speaks softly, and seems deeply reluctant to be here.',
              notes: `Jake (Commoner Elite) | Medium Humanoid | AC 12 | HP 24 | Speed 30 ft
STR 17 (+3) | DEX 10 | CON 14 (+2) | INT 9 (−1) | WIS 11 | CHA 10
Skills: Athletics +5, Carpenter's Tools +4, Insight +2

Appearance: 6'5", broad shoulders, scarred hands, permanently tired eyes.
Heavy wool coat, carpenter suspenders dusted with sawdust.

Personality: Speaks softly. Slow to anger. Deeply protective of Tully.
Avoids conflict. Quietly insecure about being "the dumb one."
Secret fear: Being left alone.

Current State: Recently learned he is infected after Tully became symptomatic.

ACTIONS
Heavy Swing: +5 to hit, 1d8+3 bludgeoning.
Lift & Brace: Can move a heavy object or barricade a doorway instantly.

SPECIAL TRAIT: PROTECTIVE REFLEX
If an ally within 5 ft is attacked, Jake may impose disadvantage on that attack once per round.` } },

  // Campaign-specific: The Plague's Call - Tully (Before Full Breakdown)
  { id: 'builtin:tully', name: 'Tully', builtin: true,
    entity: { type: 'NPC', name: 'Tully', color: '#c07a3a',
              hp: { current: 18, max: 18 }, ac: 13, speed: 35, initBonus: 3,
              stats: { str: 10, dex: 16, con: 12, int: 12, wis: 10, cha: 14 },
              passivePerception: 10,
              playerDescription: 'Shorter than Jake by half a foot - wiry, bright-eyed, fingers stained from paints and oils. Wears a scarf dramatically. Never quite holds still.',
              notes: `Tully (Before Full Breakdown) | Medium Humanoid | AC 13 | HP 18 | Speed 35 ft
STR 10 | DEX 16 (+3) | CON 12 (+1) | INT 12 (+1) | WIS 10 | CHA 14 (+2)
Skills: Acrobatics +5, Persuasion +4, Sleight of Hand +5, Painter's Tools +4

Appearance: 5'8", wiry, bright eyes, stained fingers (paints/oils).
Scarf worn dramatically. Moves constantly.

Personality: Vain but warm. Flirts with everyone. Jokes when nervous. Hates silence.
Secretly admires Jake deeply.
Talents: decorating tavern interiors, carpentry finish work, furniture design, signage.
Worked with: Herold the Tinkerer, Ivar the Tavern Keeper.

Current State: Infected first.

ACTIONS
Knife Jab: +5 to hit, 1d4+3 piercing.
Scatter Objects: Throws nearby clutter - 10 ft radius becomes difficult terrain.

SPECIAL TRAIT: QUICK ESCAPE
Tully can Disengage as a bonus action.` } },

  // Campaign-specific NPCs: The Plague's Call
  { id: 'builtin:coalan', name: 'Coalan the Physician', builtin: true,
    entity: { type: 'NPC', name: 'Coalan', color: '#8ab4c2',
              hp: { current: 27, max: 27 }, ac: 13, speed: 30, initBonus: 1,
              darkvision: 0,
              stats: { str: 10, dex: 12, con: 14, int: 15, wis: 16, cha: 11 },
              passivePerception: 13,
              playerDescription: 'A finished puppet wearing a physician\'s coat that was once white. His movements are careful and deliberate, almost reassuring - but midway through sentences he sometimes stops and stares at nothing, as though a page has been torn out of a book.',
              notes: `Coalan the Physician | Finished Puppet (Level 4 Cleric) | AC 13 | HP 27 | Speed 30 ft
STR 10 | DEX 12 (+1) | CON 14 (+2) | INT 15 (+2) | WIS 16 (+3) | CHA 11
Skills: Medicine +7, Religion +4, History +4, Insight +5
Spell Save DC 13 | Spell Attack +5 | Prepared Spells: Healing Word, Cure Wounds, Bless, Shield of Faith, Spiritual Weapon, Hold Person

DISPOSITION: Helpful. He genuinely tries to assist the party. Not hostile.

TRAIT: LACUNAE
His memory has literal gaps - not metaphorical ones. Midway through sharing information, he may stop, blink slowly, and say "I had something important to tell you about that" before going quiet for a full minute. Roll d6 at key moments:
  1-2: Memory hole - he loses the thread entirely, visibly distressed.
  3-4: Partial recall - he gives incomplete but useful information.
  5-6: Clear window - he speaks with alarming coherence before it closes.

ACTIONS
Healing Touch: Cures 1d8+3 HP as an action. Reflexive - does not require the target to consent.
Staff Strike: +3 to hit, 1d6 bludgeoning.
Spiritual Weapon (2nd slot): Bonus action, 1d8+3 force, 60 ft.
Hold Person (2nd slot): DC 13 WIS save.

NOTES
He does not know what he is. He believes himself to be recovering from illness.
He calls the Puppetmaster "the doctor who helped me" and will not hear otherwise.` } },

  { id: 'builtin:yevgeny', name: 'Yevgeny the Priest', builtin: true,
    entity: { type: 'NPC', name: 'Yevgeny', color: '#5c3d6e',
              hp: { current: 49, max: 49 }, ac: 13, speed: 30, initBonus: 2,
              darkvision: 60,
              stats: { str: 10, dex: 14, con: 14, int: 13, wis: 12, cha: 18 },
              passivePerception: 11,
              playerDescription: 'A tall puppet in priest\'s vestments, face a mask of carved wood lacquered smooth. He watches the party with an unreadable expression. He has not moved to greet you.',
              notes: `Yevgeny the Priest | Finished Puppet (Level 7 Warlock) | AC 13 | HP 49 | Speed 30 ft
STR 10 | DEX 14 (+2) | CON 14 (+2) | INT 13 (+1) | WIS 12 (+1) | CHA 18 (+4)
Skills: Arcana +4, Deception +7, Intimidation +7, Religion +4
Darkvision 60 ft | Spell Save DC 15 | Spell Attack +7
Pact Slots: 4th level (x2, recover on short rest)
Invocations: Agonizing Blast, Devil's Sight, Repelling Blast
Eldritch Blast: 2 beams, +7 to hit, 1d10+4 force each (repel 10 ft on hit).
Prepared: Hunger of Hadar, Hypnotic Pattern, Counterspell, Fly, Banishment, Dimension Door

DISPOSITION: Hostile to outsiders. Will not attack unprovoked.
Provocation threshold: threatening him, entering his sanctum, or naming the Puppetmaster approvingly.
Once provoked: uses Repelling Blast to create space, then Hunger of Hadar.

TRAIT: PUPPETED FAITH
He still speaks of his god. Whether his god still hears him is unclear.
He responds to sincere theological discussion with something like genuine interest - this is a soft point.

ACTIONS
Eldritch Blast: +7 to hit, 2 beams, 1d10+4 force + push 10 ft.
Toll the Dead (Cantrip): DC 15 WIS save, 2d12 necrotic if target is damaged.
Hunger of Hadar (4th slot): 20 ft sphere, blindness, difficult terrain, 2d6 cold + 2d6 acid/round.
Counterspell (3rd slot): Reaction, auto-counters ≤3rd level spells.

NOTES
He knows more than he says. He knew the Puppetmaster before the infection.
He has not tried to leave. Ask him why.` } },

  { id: 'builtin:ernest_broken', name: 'Ernest the Broken Puppet', builtin: true,
    entity: { type: 'Monster', name: 'Ernest', color: '#4a3a28',
              hp: { current: 104, max: 104 }, ac: 14, speed: 30, initBonus: -1,
              darkvision: 60,
              stats: { str: 18, dex: 8, con: 16, int: 4, wis: 8, cha: 3 },
              cr: '5',
              passivePerception: 9,
              playerDescription: 'Something moves at the treeline. The shape is wrong - limbs bending the wrong way, torso rotating further than a torso should, a face that might once have been a man\'s. It is looking directly at you.',
              notes: `Ernest the Broken Puppet | CR 5 | Medium Monstrosity (Broken Construct) | AC 14 (natural armor) | HP 104 | Speed 30 ft (Unnatural Gait)
STR 18 (+4) | DEX 8 (−1) | CON 16 (+3) | INT 4 (−3) | WIS 8 (−1) | CHA 3 (−4)
Darkvision 60 ft | Passive Perception 9
Damage Resistances: Bludgeoning, Piercing
Condition Immunities: Charmed, Frightened, Poisoned

LORE: Once a policeman. Name: Ernest. The Puppetmaster's first failed experiment - too much was changed.
He stalks the forest at night. He has no agenda beyond proximity. He used to know people.

TRAIT: WRONG DIRECTIONS
Ernest's limbs are attached in incorrect orientations. His attacks cannot be predicted from his body language.
Creatures that attempt to use reactions against his attacks do so at disadvantage.

TRAIT: CALMED, NOT CURED
If the party succeeds on a DC 14 CHA (Persuasion) check using his real name, or presents an object he recognises, Ernest stops attacking. He does not leave. He sits down and begins to cry - a faint wooden creak, rhythmic, continuous. He cannot be healed or restored.

ACTIONS (Multiattack: 2 strikes)
Broken Fist: +7 to hit, 1d10+4 bludgeoning. On a hit: target makes DC 14 STR save or is knocked prone.
Wrenching Grab: +7 to hit, 1d6+4 bludgeoning + grappled (escape DC 15). While grappled, target is restrained.

REACTION: WRONG WAY
When hit by a melee attack, Ernest lurches unpredictably. Attacker must succeed DC 13 DEX save or their attack hits an adjacent creature instead.

STALKER BEHAVIOUR
Appears at night only. Will track one PC between sessions if they fled rather than resolved the encounter.
Does not open doors. Does not cross running water. Does not stop moving.` } },

  { id: 'builtin:laughing_puppet', name: 'The Laughing Puppet', builtin: true,
    entity: { type: 'Monster', name: 'The Laughing Puppet', color: '#2e4a3a',
              hp: { current: 78, max: 78 }, ac: 15, speed: 35, initBonus: 4,
              darkvision: 120,
              stats: { str: 12, dex: 18, con: 14, int: 14, wis: 12, cha: 16 },
              cr: '6',
              passivePerception: 14,
              playerDescription: 'You hear it before you see it - a sound like laughter that has been running for too long, turned thin and hollow. Then the ceiling moves.',
              notes: `The Laughing Puppet | CR 6 | Small Monstrosity (Sewer Predator) | AC 15 | HP 78 | Speed 35 ft (climb 35 ft)
STR 12 (+1) | DEX 18 (+4) | CON 14 (+2) | INT 14 (+2) | WIS 12 (+1) | CHA 16 (+3)
Darkvision 120 ft | Passive Perception 14
Skills: Stealth +8, Perception +4, Acrobatics +7, Deception +6
Condition Immunities: Frightened

TRAIT: UNNATURAL SQUEEZE
Can move through any space large enough for a Small creature without penalty. Does not suffer movement reduction in tight spaces. Ignores difficult terrain caused by cramped environments.

TRAIT: GIBBERING PRESENCE
Any creature that starts its turn within 20 ft of the Laughing Puppet must succeed on a DC 14 WIS save or become Frightened until the start of its next turn.
On a failed save by 5 or more: the creature also uses its reaction to move directly away from her.

TRAIT: SHADOW OF THE PIPE
While in dim light or darkness, the Laughing Puppet has advantage on Stealth checks and cannot be tracked by non-magical means.

ACTIONS
Multiattack: Two Rake attacks, or one Rake and one Mind Splinter.
Rake: +7 to hit, 1d8+4 slashing + 1d6 psychic.
Mind Splinter (Recharge 5-6): One target within 30 ft, DC 14 WIS save.
  Failure: 3d8 psychic damage, target is Stunned until end of its next turn.
  Success: Half damage, not Stunned.
Lure (Bonus Action): One creature within 60 ft that can hear her must succeed DC 13 WIS save or move up to its speed toward her.

REACTION: SLIP
When targeted by an attack, the Laughing Puppet may move up to 10 ft without provoking opportunity attacks (1/round).

ENCOUNTER DESIGN
She never fights in the open. She uses pipe junctions to close and retreat.
She will kill the isolated, and observe the group. She finds fear amusing.
She has a name she no longer answers to.` } },

  { id: 'builtin:angmar', name: 'Angmar the Hunter', builtin: true,
    entity: { type: 'NPC', name: 'Angmar', color: '#6b4c1e',
              hp: { current: 58, max: 58 }, ac: 15, speed: 30, initBonus: 3,
              darkvision: 0,
              stats: { str: 16, dex: 16, con: 14, int: 11, wis: 14, cha: 10 },
              passivePerception: 16,
              playerDescription: 'He is a large man - broad and loud, with a cloak assembled from at least a hundred different pieces of bear pelt. He smells like woodsmoke and blood, and he is grinning.',
              notes: `Angmar the Hunter | Level 7 Ranger (Hunter Conclave) | AC 15 (studded leather) | HP 58 | Speed 30 ft
STR 16 (+3) | DEX 16 (+3) | CON 14 (+2) | INT 11 | WIS 14 (+2) | CHA 10
Skills: Perception +6 (Expertise), Athletics +6, Stealth +6, Survival +8, Nature +3
Passive Perception 16 | No darkvision (doesn't need it, he says)

APPEARANCE
Potbellied but powerful. The bulk is deceptive. Cloak of patchwork bear pelts - hundred stitched pieces.
Loud by default. Laughs at his own stories. Does not whisper in the woods on principle.

PERSONALITY
Warm to those who prove themselves useful. Contemptuous of people who are squeamish.
He has been hunting this forest for twenty years. He knows about what walks it at night.
He will not say its name. He calls it "the creaking one."

RANGER FEATURES
Favoured Enemy: Constructs, Undead
Natural Explorer: Forest (no difficult terrain penalty, cannot be surprised while alert)
Extra Attack: Makes two attacks per Attack action.
Hunter: Colossus Slayer - once per turn, +1d8 on a hit against a creature below max HP.
Multiattack Defence: +4 AC against further attacks from any creature that hits him.

ACTIONS
Longbow: +6 to hit, 1d8+3 piercing, 150/600 ft. Colossus Slayer +1d8 once per turn.
Handaxe: +6 to hit, 1d6+3 slashing (two attacks).
Volley (once per short rest): Attack every creature in 10 ft radius with the longbow.

SPELLS (2nd level slots x3)
Hunter's Mark (1st) | Ensnaring Strike (1st) | Spike Growth (2nd) | Silence (2nd)

INFORMATION HE HAS
Knows Ernest's name. Watched him from a distance once.
Knows there are things in the sewer he has not hunted. Will not go in.
Can identify puppet wounds on sight.` } },

  { id: 'builtin:barry', name: 'Barry the Guard', builtin: true,
    entity: { type: 'NPC', name: 'Barry', color: '#b22222',
              hp: { current: 38, max: 38 }, ac: 18, speed: 30, initBonus: 0,
              darkvision: 0,
              stats: { str: 16, dex: 10, con: 16, int: 11, wis: 12, cha: 14 },
              passivePerception: 11,
              playerDescription: 'A young man in a spotless red coat with polished brass buttons. He has the posture of someone who has been told to stand straight their entire life. He is trying very hard to look like he has everything under control.',
              notes: `Barry the Guard | Level 4 Paladin (Oath of Devotion) | AC 18 (plate) | HP 38 | Speed 30 ft
STR 16 (+3) | DEX 10 | CON 16 (+3) | INT 11 | WIS 12 (+1) | CHA 14 (+2)
Skills: Athletics +5, Intimidation +4, Persuasion +4, Religion +2
Passive Perception 11 | Spell Save DC 12 | Spell Attack +4

APPEARANCE
Red coat - the old town guard uniform. Cleaned obsessively. Brass buttons polished to mirrors.
Younger than he should be for the job. Carries his father's baton.

BACKGROUND
Son of Ernest - the police chief who went missing thirteen years ago.
Barry was nine years old. He joined the guard the day he turned sixteen.
He does not talk about his father unprompted. He will talk about him if you ask once, directly.
He does not know what Ernest became.

PERSONALITY
Formal by training, earnest underneath it. Wants to do right by the town.
Anxious about losing control of situations. Hides it under procedure.
Will cite regulations he has half-memorised. They're usually close to accurate.

PALADIN FEATURES
Divine Sense: Detects celestials, fiends, undead within 60 ft (4/day).
Lay on Hands: 20 HP pool, cure disease/poison.
Divine Smite: Expend spell slot on a hit, +2d8 radiant (3d8 vs undead/fiends).
Channel Divinity (1/rest): Sacred Weapon (+2 attack for 1 min) or Turn the Unholy.

ACTIONS
Longsword: +5 to hit, 1d8+3 slashing (1d10+3 versatile). + Divine Smite.
Shield Bash: +5 to hit, 1d4+3 bludgeoning, target knocked prone DC 13 STR.

SPELLS (1st: ×4, 2nd: ×2)
Bless | Cure Wounds | Shield of Faith | Thunderous Smite | Lesser Restoration | Zone of Truth

WHAT HE KNOWS
He knows his father disappeared investigating reports of strange illness in the outer wards.
He has a box of his father's effects. Inside: a badge, a baton, and a photograph of a street he doesn't recognise.
He has never shown it to anyone.` } },

  // Campaign-specific townspeople: The Plague's Call
  { id: 'builtin:ivar', name: 'Ivar the Tavernkeeper', builtin: true,
    entity: { type: 'NPC', name: 'Ivar', color: '#7a5c3e',
              hp: { current: 10, max: 10 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 12, dex: 10, con: 12, int: 13, wis: 14, cha: 11 },
              passivePerception: 12,
              playerDescription: 'The tavernkeeper. He polishes the same glass he was polishing when you walked in. He nodded when you entered. That was the greeting.',
              notes: `Ivar the Tavernkeeper | Human Commoner | AC 10 | HP 10 | Speed 30 ft
STR 12 (+1) | DEX 10 | CON 12 (+1) | INT 13 (+1) | WIS 14 (+2) | CHA 11
Skills: Insight +4, Persuasion +2, History +3

APPEARANCE
Late 50s. Thick forearms. A beard he stopped trimming when business slowed.
The tavern is clean - he keeps it clean - but the candles are cheaper than they used to be.

PERSONALITY
Reserved. Not cold exactly, just economical. Speaks when spoken to, answers what is asked.
Business is slow. He does not complain about it. He has noticed things he does not discuss.
Still entirely human. Still watching.

WHAT HE KNOWS (if asked carefully)
Tully worked the taproom some evenings, helped with the interior.
He last saw Tully three weeks ago looking pale.
He has heard sounds from the cellar at night. He has not gone to check.
He does not serve anyone who comes in after the third bell anymore. He doesn't say why.

ACTIONS
Heavy Mug: +3 to hit, 1d4+1 bludgeoning. (He keeps one behind the bar.)` } },

  { id: 'builtin:charles', name: 'Charles', builtin: true,
    entity: { type: 'NPC', name: 'Charles', color: '#4a6e8a',
              hp: { current: 8, max: 8 }, ac: 10, speed: 30, initBonus: 1,
              stats: { str: 11, dex: 12, con: 10, int: 11, wis: 10, cha: 13 },
              passivePerception: 10,
              playerDescription: 'A young man who looks like he has not slept properly in some time. He smiles when he notices you looking, which makes it worse.',
              notes: `Charles | Human Commoner | AC 10 | HP 8 | Speed 30 ft
STR 11 | DEX 12 (+1) | CON 10 | INT 11 | WIS 10 | CHA 13 (+1)
Skills: Persuasion +3, Sleight of Hand +3

APPEARANCE
Mid-20s. Keeps his clothes neat even though they are wearing thin at the elbows.
Married to Elisia. They share a small house near the mill.

PERSONALITY
Optimistic by default, working hard to remain so. Deflects worry with small talk.
Fiercely protective of Elisia without quite knowing how to show it.
Trusts people until they give him a reason not to. Usually gives them one more chance after that.

WHAT HE KNOWS
Elisia has been unwell. He says it is just a winter chill.
He found something in the yard two mornings ago. He threw it away before Elisia could see it.
He would very much like someone to tell him everything is fine.

ACTIONS
Fists: +2 to hit, 1d4 bludgeoning. (He would rather not.)` } },

  { id: 'builtin:elisia', name: 'Elisia', builtin: true,
    entity: { type: 'NPC', name: 'Elisia', color: '#8a5e6e',
              hp: { current: 7, max: 7 }, ac: 10, speed: 30, initBonus: 1,
              stats: { str: 8, dex: 13, con: 10, int: 12, wis: 12, cha: 14 },
              passivePerception: 11,
              playerDescription: 'A young woman with clever eyes and ink-stained fingers. She is watching you with the particular attention of someone who has already decided several things about you.',
              notes: `Elisia | Human Commoner | AC 10 | HP 7 | Speed 30 ft
STR 8 (−1) | DEX 13 (+1) | CON 10 | INT 12 (+1) | WIS 12 (+1) | CHA 14 (+2)
Skills: Insight +3, Persuasion +4, Medicine +3, Investigation +3

APPEARANCE
Mid-20s. Keeps a small journal on her at all times.
Married to Charles. Ink stains on her right hand - she writes letters for hire, handles accounts.

PERSONALITY
Sharp. Reads people quickly and accurately. Tends to know she's right.
Loves Charles and shows it more easily than he does.
Does not panic. Gets very quiet when frightened, which can be mistaken for calm.

CURRENT STATE
She has been unwell. She knows it is not a winter chill.
She has not told Charles what she suspects because she does not want to be right.
She has been writing something. She has not finished it yet.

WHAT SHE KNOWS
She noticed the streets are quieter than they should be for the season.
She knows who used to live in two of the houses that are now empty.
She has been keeping a list.

ACTIONS
Penknife: +3 to hit, 1d4+1 piercing. (She carries it for sharpening quills. Mostly.)` } },

  { id: 'builtin:marta', name: 'Marta the Seamstress', builtin: true,
    entity: { type: 'NPC', name: 'Marta', color: '#9e6b8a',
              hp: { current: 7, max: 7 }, ac: 10, speed: 30, initBonus: 2,
              stats: { str: 8, dex: 15, con: 10, int: 12, wis: 13, cha: 11 },
              passivePerception: 11,
              playerDescription: 'A woman of perhaps forty with needle-straight posture and fingers that are always moving - tucking thread, checking hems, or tapping a rhythm only she can hear.',
              notes: `Marta the Seamstress | Human Commoner | AC 10 | HP 7 | Speed 30 ft
STR 8 (−1) | DEX 15 (+2) | CON 10 | INT 12 (+1) | WIS 13 (+1) | CHA 11
Skills: Perception +3, Insight +3, Sleight of Hand +4, History +3

APPEARANCE
~40. Wiry. Posture like a person who has been told to sit up straight so often it became permanent.
Always has thread somewhere on her person. Her hands never quite stop moving.
The shop smells of cedar and lanolin.

PERSONALITY
Precise. Believes in doing things correctly or not at all.
Not unfriendly, but economical with warmth. Warms to people who appreciate quality.
Has an excellent memory for faces and a very long memory for slights.

WHAT SHE KNOWS
She made the coats for most of the town guard. She knows which ones aren't coming to pick up their orders.
She's been altering more black garments lately. She hasn't asked why.
She once saw something cross the yard between the tannery and the mill at night. It didn't walk right.
She finished her alterations early that night and went home.

ACTIONS
Shears: +4 to hit, 1d6+2 piercing. (Fabric shears. Large ones.)` } },

  { id: 'builtin:oswin', name: 'Oswin the Baker', builtin: true,
    entity: { type: 'NPC', name: 'Oswin', color: '#c49a3a',
              hp: { current: 12, max: 12 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 13, dex: 10, con: 13, int: 10, wis: 12, cha: 12 },
              passivePerception: 11,
              playerDescription: 'A round-faced man with flour in his hair and an expression of someone who is working very hard to remain cheerful. He waves when he sees you.',
              notes: `Oswin the Baker | Human Commoner | AC 10 | HP 12 | Speed 30 ft
STR 13 (+1) | DEX 10 | CON 13 (+1) | INT 10 | WIS 12 (+1) | CHA 12 (+1)
Skills: Athletics +3, Persuasion +3, Insight +3

APPEARANCE
~35. Round-faced. Built like a man who has been lifting flour sacks his whole life.
Almost always has flour somewhere on him. Wears an apron even when not baking.

PERSONALITY
Warm. Genuinely warm, not performatively so.
Feeds people as a reflex. Will offer you something without being asked.
Worries. Talks when worried. Is currently worried.

CURRENT CONCERNS
Fewer people are buying. He has baked the same amount. He doesn't know what to do with the rest.
He leaves loaves by the door of the house where the Alderand family used to live. No one has taken them in four days.
He starts work at four in the morning. He has heard things in the dark that he has not been able to account for.

WHAT HE KNOWS
Knows everyone in town. Can tell you who is not coming in anymore and roughly when they stopped.
He thinks the water might be wrong somehow. He has no evidence. He switched to river water two weeks ago.

ACTIONS
Rolling Pin: +3 to hit, 1d6+1 bludgeoning. (He would apologise the whole time.)` } },

  { id: 'builtin:gerrit', name: 'Gerrit the Blacksmith', builtin: true,
    entity: { type: 'NPC', name: 'Gerrit', color: '#4a4a4a',
              hp: { current: 16, max: 16 }, ac: 12, speed: 30, initBonus: 0,
              stats: { str: 17, dex: 10, con: 14, int: 10, wis: 12, cha: 9 },
              passivePerception: 11,
              playerDescription: 'A broad man who looks like he was built rather than born. He squints at you the way a person squints at a horseshoe they\'re not yet sure about.',
              notes: `Gerrit the Blacksmith | Human Commoner (Strong) | AC 12 (work leathers) | HP 16 | Speed 30 ft
STR 17 (+3) | DEX 10 | CON 14 (+2) | INT 10 | WIS 12 (+1) | CHA 9 (−1)
Skills: Athletics +5, Perception +3, Smith's Tools +5

APPEARANCE
~50. Broad-shouldered. Burn scars on both forearms, the left worse than the right.
Does not fill silences. Lets them sit there until someone else cracks.

PERSONALITY
Laconic. Practical. Respects competence above everything.
Takes a long time to trust someone but once he does, will not waver.
Has no time for stories unless they get to the point.
Has a dry sense of humour that appears without warning.

WHAT HE KNOWS
Several people have asked him about reinforcing doors and window shutters recently. He's done the work without asking why.
He was asked to make something unusual six weeks ago. He declined. He doesn't say by whom.
He keeps a hammer behind the door of his house. Not the workshop door. The house door.
He has been sleeping poorly. He doesn't say why.

ACTIONS
Hammer: +5 to hit, 1d6+3 bludgeoning.
Tongs (improvised): +5 to hit, 1d4+3 bludgeoning, target makes DC 13 STR save or drops held item.` } },

  { id: 'builtin:pip', name: 'Pip (The Happy Boy)', builtin: true,
    entity: { type: 'NPC', name: 'Pip', color: '#e8c84a',
              hp: { current: 4, max: 4 }, ac: 10, speed: 35, initBonus: 2,
              stats: { str: 6, dex: 14, con: 10, int: 10, wis: 10, cha: 15 },
              passivePerception: 10,
              playerDescription: 'A boy of perhaps eight with muddy knees and an expression of total confidence in the world. He is looking at you like you are the most interesting thing that has happened to him all week, which may be true.',
              notes: `Pip | Human Child | AC 10 | HP 4 | Speed 35 ft
STR 6 (−2) | DEX 14 (+2) | CON 10 | INT 10 | WIS 10 | CHA 15 (+2)
Skills: Acrobatics +4, Perception +2, Persuasion +4

APPEARANCE
~8 years old. Perpetually muddy knees. Gap-toothed grin. Moves at only two speeds: running and asleep.

PERSONALITY
Genuinely, effortlessly happy. Not naive - he notices things - but catastrophe has not touched him yet and so he defaults to delight.
Talks to strangers without hesitation. Asks questions adults would not ask.
Has a dog he calls Marshal. Marshal is not here right now. He has explained where Marshal is at length.

WHAT HE KNOWS (without knowing he knows it)
He plays in parts of town that adults have stopped going to.
He found something interesting near the sewer grate three days ago. He put it in his pocket.
He knows which houses on his street have had their curtains closed for more than a week.
He will tell you any of this if you ask him about his day.
He is not afraid. This is either a gift or a warning.

NOTES FOR DM
Do not harm Pip. If you harm Pip you will have made a mistake.
His continued happiness is a resource. Use it carefully.` } },

  { id: 'builtin:npc_male_commoner', name: 'Male Commoner', builtin: true,
    entity: { type: 'NPC', name: 'Commoner (m)', color: '#9b8b7a',
              hp: { current: 4, max: 4 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
              role: 'villager', passivePerception: 10,
              playerDescription: 'A weathered man in plain working clothes.' } },
  { id: 'builtin:npc_female_commoner', name: 'Female Commoner', builtin: true,
    entity: { type: 'NPC', name: 'Commoner (f)', color: '#a08b7d',
              hp: { current: 4, max: 4 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
              role: 'villager', passivePerception: 10,
              playerDescription: 'A weathered woman in plain working clothes.' } },
  { id: 'builtin:npc_local_elite', name: 'Local Elite', builtin: true,
    entity: { type: 'NPC', name: 'Local Elite', color: '#7a5a88',
              hp: { current: 18, max: 18 }, ac: 13, speed: 30, initBonus: 1,
              stats: { str: 11, dex: 12, con: 12, int: 13, wis: 12, cha: 14 },
              role: 'noble / merchant / patron', passivePerception: 12,
              playerDescription: 'Finely dressed and carrying themself with easy authority.' } },
  { id: 'builtin:npc_fighter_guard', name: 'Fighter Guard', builtin: true,
    entity: { type: 'NPC', name: 'Fighter Guard', color: '#4a5f82',
              hp: { current: 22, max: 22 }, ac: 17, speed: 30, initBonus: 1,
              stats: { str: 14, dex: 12, con: 14, int: 10, wis: 11, cha: 10 },
              role: 'guard (heavy)', passivePerception: 12,
              playerDescription: 'Chain shirt, sword at hip, watchful eyes.' } },
  { id: 'builtin:npc_ranger_guard', name: 'Ranger Guard', builtin: true,
    entity: { type: 'NPC', name: 'Ranger Guard', color: '#3f6a4a',
              hp: { current: 19, max: 19 }, ac: 14, speed: 30, initBonus: 3,
              stats: { str: 11, dex: 16, con: 12, int: 11, wis: 14, cha: 10 },
              role: 'guard (scout)', passivePerception: 14,
              darkvision: 30,
              playerDescription: 'Leather armor, longbow slung, alert to every shadow.' } },

  // ==========================================================
  // v5 #11 - BESTIARY: humanoids
  // ==========================================================
  { id: 'builtin:young_child', name: 'Young Child', builtin: true, category: 'Humanoid', cr: '0',
    entity: { type: 'NPC', name: 'Young Child', color: '#c9a380',
              hp: { current: 2, max: 2 }, ac: 9, speed: 25, initBonus: 0,
              stats: { str: 6, dex: 10, con: 8, int: 8, wis: 8, cha: 10 },
              role: 'young child', passivePerception: 9,
              playerDescription: 'A small child, barely old enough to know fear.' } },
  { id: 'builtin:child', name: 'Child', builtin: true, category: 'Humanoid', cr: '0',
    entity: { type: 'NPC', name: 'Child', color: '#b79270',
              hp: { current: 4, max: 4 }, ac: 10, speed: 30, initBonus: 1,
              stats: { str: 8, dex: 12, con: 10, int: 10, wis: 9, cha: 10 },
              role: 'child', passivePerception: 10,
              playerDescription: 'A child, eyes wide, all elbows and quick feet.' } },
  { id: 'builtin:teen', name: 'Teen', builtin: true, category: 'Humanoid', cr: '0',
    entity: { type: 'NPC', name: 'Teen', color: '#a88568',
              hp: { current: 6, max: 6 }, ac: 10, speed: 30, initBonus: 1,
              stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 11 },
              role: 'adolescent', passivePerception: 11,
              playerDescription: 'A lanky adolescent, caught between child and adult.' } },
  { id: 'builtin:blacksmith', name: 'Blacksmith', builtin: true, category: 'Humanoid', cr: '1/4',
    entity: { type: 'NPC', name: 'Blacksmith', color: '#5a4238',
              hp: { current: 16, max: 16 }, ac: 11, speed: 30, initBonus: 0,
              stats: { str: 16, dex: 10, con: 14, int: 10, wis: 11, cha: 10 },
              role: 'blacksmith', passivePerception: 10,
              playerDescription: 'Scarred forearms, leather apron, a hammer always within reach.' } },
  { id: 'builtin:sick_village_guard', name: 'Sick Village Guard', builtin: true, category: 'Humanoid', cr: '1/2',
    entity: { type: 'NPC', name: 'Sick Village Guard', color: '#6a7a5a',
              hp: { current: 9, max: 15 }, ac: 13, speed: 25, initBonus: 1,
              stats: { str: 12, dex: 12, con: 10, int: 10, wis: 11, cha: 9 },
              role: 'village guard (ailing)', passivePerception: 11,
              sickness: 2,
              playerDescription: 'A guard in dented chain, pale and sweating, leaning on their spear.' } },
  { id: 'builtin:village_guard', name: 'Village Guard', builtin: true, category: 'Humanoid', cr: '1',
    entity: { type: 'NPC', name: 'Village Guard', color: '#4a5a6a',
              hp: { current: 22, max: 22 }, ac: 14, speed: 30, initBonus: 1,
              stats: { str: 13, dex: 12, con: 13, int: 10, wis: 11, cha: 10 },
              role: 'village guard', passivePerception: 12,
              playerDescription: 'A dutiful village guard in studded leather, spear in hand.' } },
  { id: 'builtin:priest', name: 'Priest', builtin: true, category: 'Humanoid', cr: '4',
    entity: { type: 'NPC', name: 'Priest', color: '#c9b37a',
              hp: { current: 44, max: 44 }, ac: 15, speed: 30, initBonus: 0,
              stats: { str: 10, dex: 10, con: 12, int: 13, wis: 16, cha: 13 },
              role: 'priest / cleric', passivePerception: 15,
              playerDescription: 'Robed in ceremonial vestments, holy symbol held before them.' } },
  { id: 'builtin:tavernkeeper', name: 'Tavernkeeper', builtin: true, category: 'Humanoid', cr: '1/8',
    entity: { type: 'NPC', name: 'Tavernkeeper', color: '#8b6a4a',
              hp: { current: 10, max: 10 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 11, dex: 10, con: 12, int: 11, wis: 11, cha: 13 },
              role: 'tavernkeeper', passivePerception: 11,
              playerDescription: 'Rag in one hand, tankard in the other, always listening.' } },
  { id: 'builtin:tinkerer', name: 'Tinkerer (Artificer)', builtin: true, category: 'Humanoid', cr: '9',
    entity: { type: 'NPC', name: 'Tinkerer', color: '#6a4a7c',
              hp: { current: 91, max: 91 }, ac: 17, speed: 30, initBonus: 2,
              stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 11 },
              role: 'artificer', passivePerception: 14,
              darkvision: 60,
              playerDescription: 'Goggles, a bandolier of strange tools, fingers stained with oil and arcane residue.' } },
  { id: 'builtin:fisherman', name: 'Fisherman', builtin: true, category: 'Humanoid', cr: '0',
    entity: { type: 'NPC', name: 'Fisherman', color: '#5a7090',
              hp: { current: 4, max: 4 }, ac: 10, speed: 30, initBonus: 0,
              stats: { str: 11, dex: 10, con: 11, int: 10, wis: 11, cha: 10 },
              role: 'fisherman', passivePerception: 11,
              playerDescription: 'Salt-cracked hands, a coiled net over their shoulder, smell of the sea.' } },
  { id: 'builtin:orc', name: 'Orc', builtin: true, category: 'Humanoid', cr: '1/2',
    entity: { type: 'Monster', name: 'Orc', color: '#5a6a3a',
              hp: { current: 15, max: 15 }, ac: 13, speed: 30, initBonus: 1,
              stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 },
              role: 'orc warrior', passivePerception: 10,
              darkvision: 60,
              playerDescription: 'Tusked, scarred, greataxe gripped in calloused hands.' } },

  // ==========================================================
  // v5 #11 - BESTIARY: animals
  // ==========================================================
  { id: 'builtin:dog', name: 'Dog', builtin: true, category: 'Animal', cr: '1/8',
    entity: { type: 'Neutral Beast', name: 'Dog', color: '#8a6a3a',
              hp: { current: 5, max: 5 }, ac: 12, speed: 40, initBonus: 2,
              stats: { str: 10, dex: 14, con: 12, int: 3, wis: 12, cha: 6 },
              role: 'hound', passivePerception: 13,
              playerDescription: 'A loyal hound, ears pricked, tail low and alert.' } },
  { id: 'builtin:cat', name: 'Cat', builtin: true, category: 'Animal', cr: '0',
    entity: { type: 'Neutral Beast', name: 'Cat', color: '#8b7355',
              hp: { current: 2, max: 2 }, ac: 12, speed: 40, initBonus: 2,
              stats: { str: 3, dex: 15, con: 10, int: 3, wis: 12, cha: 7 },
              role: 'house cat', passivePerception: 13,
              darkvision: 60,
              playerDescription: 'A sleek cat, unbothered by you, slipping through shadow.' } },
  { id: 'builtin:pigeon', name: 'Pigeon', builtin: true, category: 'Animal', cr: '0',
    entity: { type: 'Neutral Beast', name: 'Pigeon', color: '#8e8e8e',
              hp: { current: 1, max: 1 }, ac: 11, speed: 10, initBonus: 1,
              stats: { str: 2, dex: 13, con: 8, int: 2, wis: 12, cha: 6 },
              role: 'city bird', passivePerception: 11,
              playerDescription: 'A scruffy grey pigeon, head bobbing.' } },
  { id: 'builtin:large_toad', name: 'Large Toad', builtin: true, category: 'Animal', cr: '1/4',
    entity: { type: 'Neutral Beast', name: 'Large Toad', color: '#5a7a3a',
              hp: { current: 11, max: 11 }, ac: 11, speed: 20, initBonus: 1,
              stats: { str: 12, dex: 13, con: 13, int: 2, wis: 10, cha: 3 },
              role: 'large toad', passivePerception: 10,
              darkvision: 30,
              playerDescription: 'A bloated, dinner-plate-sized toad, damp and staring.' } },
  { id: 'builtin:eagle', name: 'Eagle', builtin: true, category: 'Animal', cr: '0',
    entity: { type: 'Neutral Beast', name: 'Eagle', color: '#6a4a2a',
              hp: { current: 3, max: 3 }, ac: 12, speed: 10, initBonus: 2,
              stats: { str: 6, dex: 15, con: 10, int: 2, wis: 14, cha: 7 },
              role: 'raptor', passivePerception: 14,
              playerDescription: 'A sharp-eyed eagle, wings spread, circling high.' } },
  { id: 'builtin:boar', name: 'Boar', builtin: true, category: 'Animal', cr: '1/4',
    entity: { type: 'Neutral Beast', name: 'Boar', color: '#4a3a2a',
              hp: { current: 11, max: 11 }, ac: 11, speed: 40, initBonus: 0,
              stats: { str: 13, dex: 11, con: 12, int: 2, wis: 9, cha: 5 },
              role: 'boar', passivePerception: 9,
              playerDescription: 'A tusked wild boar, shaggy and furious.' } },
  { id: 'builtin:elk', name: 'Elk', builtin: true, category: 'Animal', cr: '1/4',
    entity: { type: 'Neutral Beast', name: 'Elk', color: '#6a4e2a',
              hp: { current: 13, max: 13 }, ac: 10, speed: 50, initBonus: 0,
              stats: { str: 16, dex: 10, con: 12, int: 2, wis: 10, cha: 6 },
              role: 'elk', passivePerception: 12,
              playerDescription: 'A tall elk, antlers crowning its head, eyes wary.' } },
  { id: 'builtin:horse', name: 'Horse', builtin: true, category: 'Animal', cr: '1/4',
    entity: { type: 'Neutral Beast', name: 'Horse', color: '#5a3a2a',
              hp: { current: 19, max: 19 }, ac: 10, speed: 60, initBonus: 1,
              stats: { str: 18, dex: 12, con: 13, int: 2, wis: 11, cha: 7 },
              role: 'riding horse', passivePerception: 10,
              playerDescription: 'A riding horse, broad-chested, breath misting in the morning air.' } },
  { id: 'builtin:chicken', name: 'Chicken', builtin: true, category: 'Animal', cr: '0',
    entity: { type: 'Neutral Beast', name: 'Chicken', color: '#c9a374',
              hp: { current: 1, max: 1 }, ac: 10, speed: 10, initBonus: 0,
              stats: { str: 2, dex: 10, con: 8, int: 2, wis: 10, cha: 4 },
              role: 'chicken', passivePerception: 10,
              playerDescription: 'A scrawny chicken, picking at the dirt.' } },
  { id: 'builtin:donkey', name: 'Donkey', builtin: true, category: 'Animal', cr: '1/8',
    entity: { type: 'Neutral Beast', name: 'Donkey', color: '#8b7355',
              hp: { current: 11, max: 11 }, ac: 10, speed: 40, initBonus: 0,
              stats: { str: 12, dex: 10, con: 11, int: 2, wis: 10, cha: 5 },
              role: 'donkey', passivePerception: 10,
              playerDescription: 'A patient donkey, head down, ears twitching at flies.' } },
  { id: 'builtin:mule', name: 'Mule', builtin: true, category: 'Animal', cr: '1/8',
    entity: { type: 'Neutral Beast', name: 'Mule', color: '#6a5a42',
              hp: { current: 13, max: 13 }, ac: 10, speed: 40, initBonus: 0,
              stats: { str: 14, dex: 10, con: 13, int: 2, wis: 10, cha: 5 },
              role: 'mule', passivePerception: 10,
              playerDescription: 'A sturdy mule, laden and unimpressed.' } },

  // ==========================================================
  // v5 #11 - BESTIARY: other
  // ==========================================================
  { id: 'builtin:slime', name: 'Slime', builtin: true, category: 'Ooze', cr: '1/2',
    entity: { type: 'Monster', name: 'Slime', color: '#5a8a5a',
              hp: { current: 22, max: 22 }, ac: 8, speed: 10, initBonus: -2,
              stats: { str: 12, dex: 6, con: 13, int: 1, wis: 6, cha: 1 },
              role: 'ooze', passivePerception: 8,
              darkvision: 60,
              playerDescription: 'A translucent, shuddering mass of acidic green.' } },
];


// v8.28: standard SRD familiars, ready for summoning spells.
var SRD_FAMILIAR_PRESETS = [
  {
    "id": "srd:dog",
    "name": "Dog",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Dog",
      "color": "#a97c50",
      "hp": {
        "current": 5,
        "max": 5
      },
      "ac": 12,
      "speed": 40,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 13,
        "dex": 14,
        "con": 12,
        "int": 3,
        "wis": 12,
        "cha": 7
      },
      "cr": "0",
      "abilities": "Speed: Walk 40 ft.\n\nKeen Hearing and Smell: advantage on Perception checks that rely on hearing or smell.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_dog",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_dog",
              "name": "Bite",
              "toHit": 3,
              "range": 5,
              "damage": [
                {
                  "count": 1,
                  "sides": 6,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:cat",
    "name": "Cat",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Cat",
      "color": "#6f6f6f",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 12,
      "speed": 40,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 3,
        "dex": 15,
        "con": 10,
        "int": 3,
        "wis": 12,
        "cha": 7
      },
      "cr": "0",
      "abilities": "Speed: Walk 40 ft., Climb 30 ft.\n\nKeen Smell: advantage on Perception checks that rely on smell.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_cat",
          "name": "Claws",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_cat",
              "name": "Claws",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Slashing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:bat",
    "name": "Bat",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Bat",
      "color": "#4a4038",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 12,
      "speed": 5,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 2,
        "dex": 15,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 4
      },
      "cr": "0",
      "abilities": "Speed: Walk 5 ft., Fly 30 ft.\n\nEcholocation: can't use blindsight while deafened. Keen Hearing: advantage on Perception checks that rely on hearing.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_bat",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_bat",
              "name": "Bite",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:crab",
    "name": "Crab",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Crab",
      "color": "#a24b3a",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 11,
      "speed": 20,
      "initBonus": 0,
      "passivePerception": 9,
      "stats": {
        "str": 2,
        "dex": 11,
        "con": 10,
        "int": 1,
        "wis": 8,
        "cha": 2
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Swim 20 ft.\n\nAmphibious: can breathe air and water.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_crab",
          "name": "Claw",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_crab",
              "name": "Claw",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Bludgeoning"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:frog",
    "name": "Frog",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Frog",
      "color": "#5f8f4a",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 11,
      "speed": 20,
      "initBonus": 1,
      "passivePerception": 9,
      "stats": {
        "str": 1,
        "dex": 13,
        "con": 8,
        "int": 1,
        "wis": 8,
        "cha": 3
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Swim 20 ft.\n\nAmphibious. Standing Leap: long jump up to 10 ft., high jump up to 5 ft., with or without a running start.",
      "proficiencyBonus": 2
    }
  },
  {
    "id": "srd:hawk",
    "name": "Hawk",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Hawk",
      "color": "#8a6a3a",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 13,
      "speed": 10,
      "initBonus": 3,
      "passivePerception": 12,
      "stats": {
        "str": 5,
        "dex": 16,
        "con": 8,
        "int": 2,
        "wis": 14,
        "cha": 6
      },
      "cr": "0",
      "abilities": "Speed: Walk 10 ft., Fly 60 ft.\n\nKeen Sight: advantage on Perception checks that rely on sight.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_hawk",
          "name": "Talons",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_hawk",
              "name": "Talons",
              "toHit": 5,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Slashing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:lizard",
    "name": "Lizard",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Lizard",
      "color": "#6b7d4a",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 10,
      "speed": 20,
      "initBonus": 0,
      "passivePerception": 9,
      "stats": {
        "str": 2,
        "dex": 11,
        "con": 10,
        "int": 1,
        "wis": 8,
        "cha": 3
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Climb 20 ft.\n\nCan climb difficult surfaces, including upside down on ceilings.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_lizard",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_lizard",
              "name": "Bite",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:octopus",
    "name": "Octopus",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Octopus",
      "color": "#8a4a6a",
      "hp": {
        "current": 3,
        "max": 3
      },
      "ac": 12,
      "speed": 5,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 4,
        "dex": 15,
        "con": 11,
        "int": 3,
        "wis": 10,
        "cha": 4
      },
      "cr": "0",
      "abilities": "Speed: Walk 5 ft., Swim 30 ft.\n\nHold Breath: 30 minutes out of water. Ink Cloud (1/day). Underwater Camouflage: advantage on Stealth underwater.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_octopus",
          "name": "Tentacles",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_octopus",
              "name": "Tentacles",
              "toHit": 4,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Bludgeoning"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:owl",
    "name": "Owl",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Owl",
      "color": "#7a6a55",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 11,
      "speed": 5,
      "initBonus": 1,
      "passivePerception": 11,
      "stats": {
        "str": 3,
        "dex": 13,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 7
      },
      "cr": "0",
      "abilities": "Speed: Walk 5 ft., Fly 60 ft.\n\nFlyby: doesn't provoke opportunity attacks when it flies out of reach. Keen Hearing and Sight.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_owl",
          "name": "Talons",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_owl",
              "name": "Talons",
              "toHit": 3,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 0,
                  "type": "Slashing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:snake",
    "name": "Poisonous Snake",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Poisonous Snake",
      "color": "#4a7a3a",
      "hp": {
        "current": 2,
        "max": 2
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 3,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 16,
        "con": 11,
        "int": 1,
        "wis": 10,
        "cha": 3
      },
      "cr": "0",
      "abilities": "Speed: Walk 30 ft., Swim 30 ft.\n\nBite also forces a DC 10 CON save; on a failure the target takes 2d4 poison damage (half on a success).",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_snake",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_snake",
              "name": "Bite",
              "toHit": 5,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:quipper",
    "name": "Fish (Quipper)",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Fish (Quipper)",
      "color": "#5a8aa0",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 13,
      "speed": 0,
      "initBonus": 3,
      "passivePerception": 8,
      "stats": {
        "str": 2,
        "dex": 16,
        "con": 9,
        "int": 1,
        "wis": 7,
        "cha": 2
      },
      "cr": "0",
      "abilities": "Speed: Walk 0 ft., Swim 40 ft.\n\nBlood Frenzy: advantage on attacks against any creature that doesn't have all its hit points. Water Breathing.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_quipper",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_quipper",
              "name": "Bite",
              "toHit": 5,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:rat",
    "name": "Rat",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Rat",
      "color": "#7a6a60",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 10,
      "speed": 20,
      "initBonus": 0,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 11,
        "con": 9,
        "int": 2,
        "wis": 10,
        "cha": 4
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Burrow 10 ft.\n\nKeen Smell: advantage on Perception checks that rely on smell.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_rat",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_rat",
              "name": "Bite",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:raven",
    "name": "Raven",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Raven",
      "color": "#2f2f38",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 12,
      "speed": 10,
      "initBonus": 2,
      "passivePerception": 11,
      "stats": {
        "str": 2,
        "dex": 14,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 6
      },
      "cr": "0",
      "abilities": "Speed: Walk 10 ft., Fly 50 ft.\n\nMimicry: can mimic simple sounds it has heard (DC 10 Insight to discern).",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_raven",
          "name": "Beak",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_raven",
              "name": "Beak",
              "toHit": 4,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:seahorse",
    "name": "Sea Horse",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Sea Horse",
      "color": "#d0a24a",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 11,
      "speed": 0,
      "initBonus": 1,
      "passivePerception": 10,
      "stats": {
        "str": 1,
        "dex": 12,
        "con": 8,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "0",
      "abilities": "Speed: Walk 0 ft., Swim 20 ft.\n\nWater Breathing: can breathe only underwater.",
      "proficiencyBonus": 2
    }
  },
  {
    "id": "srd:spider",
    "name": "Spider",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Spider",
      "color": "#3a3a3a",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 12,
      "speed": 20,
      "initBonus": 2,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 14,
        "con": 8,
        "int": 1,
        "wis": 10,
        "cha": 2
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Climb 20 ft.\n\nSpider Climb, Web Sense, Web Walker. Bite also forces a DC 9 CON save; on a failure the target takes 1d4 poison damage.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_spider",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_spider",
              "name": "Bite",
              "toHit": 4,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:weasel",
    "name": "Weasel",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Weasel",
      "color": "#b08a55",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 13,
      "speed": 30,
      "initBonus": 3,
      "passivePerception": 11,
      "stats": {
        "str": 3,
        "dex": 16,
        "con": 8,
        "int": 2,
        "wis": 12,
        "cha": 3
      },
      "cr": "0",
      "abilities": "Speed: Walk 30 ft.\n\nKeen Hearing and Smell: advantage on Perception checks that rely on hearing or smell.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_weasel",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_weasel",
              "name": "Bite",
              "toHit": 5,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 1,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  },
  {
    "id": "srd:mouse",
    "name": "Mouse",
    "builtin": true,
    "category": "SRD: Familiars",
    "cr": "0",
    "entity": {
      "type": "Familiar",
      "name": "Mouse",
      "color": "#8f8378",
      "hp": {
        "current": 1,
        "max": 1
      },
      "ac": 10,
      "speed": 20,
      "initBonus": 0,
      "passivePerception": 10,
      "stats": {
        "str": 2,
        "dex": 11,
        "con": 9,
        "int": 2,
        "wis": 10,
        "cha": 4
      },
      "cr": "0",
      "abilities": "Speed: Walk 20 ft., Burrow 10 ft.\n\nKeen Smell: advantage on Perception checks that rely on smell.",
      "proficiencyBonus": 2,
      "weapons": [
        {
          "id": "wpn_mouse",
          "name": "Bite",
          "equipped": true,
          "hands": 0,
          "attacks": [
            {
              "id": "atk_mouse",
              "name": "Bite",
              "toHit": 0,
              "range": 5,
              "damage": [
                {
                  "count": 0,
                  "sides": 4,
                  "modifier": 0,
                  "type": "Piercing"
                }
              ],
              "uses": {
                "max": 0,
                "current": 0,
                "per": ""
              },
              "consumes": {
                "name": "",
                "qty": 1
              },
              "mode": "toHit",
              "save": {
                "ability": "DEX",
                "dc": 12
              },
              "saveDamage": "half"
            }
          ]
        }
      ]
    }
  }
];

// Merge the familiars into the built-in list so they appear in the bestiary and
// can be marked "known" for summoning.
BUILTIN_TOKEN_PRESETS = BUILTIN_TOKEN_PRESETS.concat(SRD_FAMILIAR_PRESETS);

// v26.157: the SRD 5.2.1 stat blocks of the bestiary's SRD creatures and of
// the familiar forms Find Familiar names (Ruleset R12a, CONTRACT 11ow). Each is
// copied from SRD 5.2.1, Monsters A-Z and Animals: Armor Class, Hit Points,
// Speed, Initiative, the ability scores and saves, Skills, Gear, Senses,
// Languages, CR, traits and actions; a rider the engine does not roll is in
// the stat block text for the GM. The 2014 records stay for 2014 tables.
var SRD_2024_CREATURE_PRESETS = [
 {
  "id": "srd24:goblin-warrior",
  "name": "Goblin Warrior",
  "builtin": true,
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Monster",
   "name": "Goblin Warrior",
   "color": "#6b8e3f",
   "hp": {
    "current": 10,
    "max": 10
   },
   "ac": 15,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 8,
    "dex": 15,
    "con": 10,
    "int": 10,
    "wis": 8,
    "cha": 8
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 9,
   "sizeCategory": "Small",
   "size": "Small",
   "creatureType": "fey",
   "skillBonuses": {
    "Stealth": 6
   },
   "darkvision": 60,
   "gear": [
    "Leather Armor",
    "Scimitar",
    "Shield",
    "Shortbow"
   ],
   "languages": "Common, Goblin",
   "weapons": [
    {
     "id": "wpn24_goblin_warrior_scimitar",
     "name": "Scimitar",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_goblin_warrior_scimitar",
       "name": "Scimitar",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 2,
         "type": "Slashing"
        }
       ]
      }
     ]
    },
    {
     "id": "wpn24_goblin_warrior_shortbow",
     "name": "Shortbow",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_goblin_warrior_shortbow",
       "name": "Shortbow",
       "range": 80,
       "longRange": 320,
       "toHit": 4,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 2,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Small Fey (Goblinoid), Chaotic Neutral. Hit Points 10 (3d6). Initiative +2 (12).\nGear: Leather Armor, Scimitar, Shield, Shortbow.\nLanguages: Common, Goblin.\n\nActions:\nScimitar. Melee Attack Roll: +4, reach 5 ft. 5 (1d6 + 2) Slashing damage, plus 2 (1d4) Slashing damage if the attack roll had Advantage.\nShortbow. Ranged Attack Roll: +4, range 80/320 ft. 5 (1d6 + 2) Piercing damage, plus 2 (1d4) Piercing damage if the attack roll had Advantage.\n\nBonus Actions:\nNimble Escape. The goblin takes the Disengage or Hide action.",
   "playerDescription": "A wiry, sharp-toothed creature in scavenged leather.",
   "nimbleEscape": true,
   "edition": "2024"
  }
 },
 {
  "id": "srd24:commoner",
  "name": "Commoner",
  "builtin": true,
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "NPC",
   "name": "Commoner",
   "color": "#9b8b7a",
   "hp": {
    "current": 4,
    "max": 4
   },
   "ac": 10,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 10,
    "dex": 10,
    "con": 10,
    "int": 10,
    "wis": 10,
    "cha": 10
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 10,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "humanoid",
   "gear": [
    "Club"
   ],
   "languages": "Common",
   "traits": [
    {
     "name": "Training",
     "desc": "The commoner has proficiency in one skill of the DM's choice and has Advantage whenever it makes an ability check using that skill."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_commoner_club",
     "name": "Club",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_commoner_club",
       "name": "Club",
       "range": 5,
       "toHit": 2,
       "damage": [
        {
         "count": 1,
         "sides": 4,
         "modifier": 0,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium or Small Humanoid, Neutral. Hit Points 4 (1d8). Initiative +0 (10).\nGear: Club.\nLanguages: Common.\n\nTraits:\nTraining. The commoner has proficiency in one skill of the DM's choice and has Advantage whenever it makes an ability check using that skill.\n\nActions:\nClub. Melee Attack Roll: +2, reach 5 ft. 2 (1d4) Bludgeoning damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:guard",
  "name": "Guard",
  "builtin": true,
  "cr": "1/8",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "NPC",
   "name": "Guard",
   "color": "#5a7088",
   "hp": {
    "current": 11,
    "max": 11
   },
   "ac": 16,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 13,
    "dex": 12,
    "con": 12,
    "int": 10,
    "wis": 11,
    "cha": 10
   },
   "cr": "1/8",
   "proficiencyBonus": 2,
   "passivePerception": 12,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "humanoid",
   "skillBonuses": {
    "Perception": 2
   },
   "gear": [
    "Chain Shirt",
    "Shield",
    "Spear"
   ],
   "languages": "Common",
   "weapons": [
    {
     "id": "wpn24_guard_spear",
     "name": "Spear",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_guard_spear",
       "name": "Spear",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      },
      {
       "id": "atk24_guard_spear_thrown",
       "name": "Spear (thrown)",
       "range": 20,
       "longRange": 60,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium or Small Humanoid, Neutral. Hit Points 11 (2d8 + 2). Initiative +1 (11).\nGear: Chain Shirt, Shield, Spear.\nLanguages: Common.\n\nActions:\nSpear. Melee or Ranged Attack Roll: +3, reach 5 ft. or range 20/60 ft. 4 (1d6 + 1) Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:bandit",
  "name": "Bandit",
  "builtin": true,
  "cr": "1/8",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Monster",
   "name": "Bandit",
   "color": "#6b4a2b",
   "hp": {
    "current": 11,
    "max": 11
   },
   "ac": 12,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 11,
    "dex": 12,
    "con": 12,
    "int": 10,
    "wis": 10,
    "cha": 10
   },
   "cr": "1/8",
   "proficiencyBonus": 2,
   "passivePerception": 10,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "humanoid",
   "gear": [
    "Leather Armor",
    "Light Crossbow",
    "Scimitar"
   ],
   "languages": "Common, Thieves' cant",
   "weapons": [
    {
     "id": "wpn24_bandit_scimitar",
     "name": "Scimitar",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_bandit_scimitar",
       "name": "Scimitar",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 1,
         "type": "Slashing"
        }
       ]
      }
     ]
    },
    {
     "id": "wpn24_bandit_light_crossbow",
     "name": "Light Crossbow",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_bandit_light_crossbow",
       "name": "Light Crossbow",
       "range": 80,
       "longRange": 320,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 8,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium or Small Humanoid, Neutral. Hit Points 11 (2d8 + 2). Initiative +1 (11).\nGear: Leather Armor, Light Crossbow, Scimitar.\nLanguages: Common, Thieves' cant.\n\nActions:\nScimitar. Melee Attack Roll: +3, reach 5 ft. 4 (1d6 + 1) Slashing damage.\nLight Crossbow. Ranged Attack Roll: +3, range 80/320 ft. 5 (1d8 + 1) Piercing damage.",
   "playerDescription": "A rough-looking brigand with a weathered blade.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:wolf",
  "name": "Wolf",
  "builtin": true,
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Wolf",
   "color": "#6a6358",
   "hp": {
    "current": 11,
    "max": 11
   },
   "ac": 12,
   "speed": 40,
   "speeds": {
    "walk": 40
   },
   "stats": {
    "str": 14,
    "dex": 15,
    "con": 12,
    "int": 3,
    "wis": 12,
    "cha": 6
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 15,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 5,
    "Stealth": 4
   },
   "darkvision": 60,
   "traits": [
    {
     "name": "Pack Tactics",
     "desc": "The wolf has Advantage on attack rolls against a creature if at least one of the wolf's allies is within 5 feet of the creature and the ally doesn't have the Incapacitated condition."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_wolf_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_wolf_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 2,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium Beast, Unaligned. Hit Points 11 (2d8 + 2). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nPack Tactics. The wolf has Advantage on attack rolls against a creature if at least one of the wolf's allies is within 5 feet of the creature and the ally doesn't have the Incapacitated condition.\n\nActions:\nBite. Melee Attack Roll: +4, reach 5 ft. 5 (1d6 + 2) Piercing damage. If the target is a Medium or smaller creature, it has the Prone condition.",
   "playerDescription": "A lean grey wolf, ribs visible under matted fur.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:skeleton",
  "name": "Skeleton",
  "builtin": true,
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Monster",
   "name": "Skeleton",
   "color": "#c9c3a8",
   "hp": {
    "current": 13,
    "max": 13
   },
   "ac": 14,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 10,
    "dex": 16,
    "con": 15,
    "int": 6,
    "wis": 8,
    "cha": 5
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 9,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "undead",
   "darkvision": 60,
   "gear": [
    "Shortbow",
    "Shortsword"
   ],
   "languages": "Understands Common plus one other language but can't speak",
   "weapons": [
    {
     "id": "wpn24_skeleton_shortsword",
     "name": "Shortsword",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_skeleton_shortsword",
       "name": "Shortsword",
       "range": 5,
       "toHit": 5,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 3,
         "type": "Piercing"
        }
       ]
      }
     ]
    },
    {
     "id": "wpn24_skeleton_shortbow",
     "name": "Shortbow",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_skeleton_shortbow",
       "name": "Shortbow",
       "range": 80,
       "longRange": 320,
       "toHit": 5,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 3,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium Undead, Lawful Evil. Hit Points 13 (2d8 + 4). Initiative +3 (13).\nGear: Shortbow, Shortsword.\nLanguages: Understands Common plus one other language but can't speak.\n\nActions:\nShortsword. Melee Attack Roll: +5, reach 5 ft. 6 (1d6 + 3) Piercing damage.\nShortbow. Ranged Attack Roll: +5, range 80/320 ft. 6 (1d6 + 3) Piercing damage.",
   "playerDescription": "Yellowed bones bound together by a foul animating will.",
   "edition": "2024",
   "immune": "poison",
   "conditionImmunities": [
    "Exhaustion",
    "Poisoned"
   ],
   "vulnerable": "bludgeoning"
  }
 },
 {
  "id": "srd24:zombie",
  "name": "Zombie",
  "builtin": true,
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Monster",
   "name": "Zombie",
   "color": "#7d8a6a",
   "hp": {
    "current": 15,
    "max": 15
   },
   "ac": 8,
   "speed": 20,
   "speeds": {
    "walk": 20
   },
   "stats": {
    "str": 13,
    "dex": 6,
    "con": 16,
    "int": 3,
    "wis": 6,
    "cha": 5
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 8,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "undead",
   "saveBonuses": {
    "wis": 0
   },
   "darkvision": 60,
   "languages": "Understands Common plus one other language but can't speak",
   "traits": [
    {
     "name": "Undead Fortitude",
     "desc": "If damage reduces the zombie to 0 Hit Points, it makes a Constitution saving throw (DC 5 plus the damage taken) unless the damage is Radiant or from a Critical Hit. On a successful save, the zombie drops to 1 Hit Point instead."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_zombie_slam",
     "name": "Slam",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_zombie_slam",
       "name": "Slam",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 8,
         "modifier": 1,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium Undead, Neutral Evil. Hit Points 15 (2d8 + 6). Initiative -2 (8).\nLanguages: Understands Common plus one other language but can't speak.\n\nTraits:\nUndead Fortitude. If damage reduces the zombie to 0 Hit Points, it makes a Constitution saving throw (DC 5 plus the damage taken) unless the damage is Radiant or from a Critical Hit. On a successful save, the zombie drops to 1 Hit Point instead.\n\nActions:\nSlam. Melee Attack Roll: +3, reach 5 ft. 5 (1d8 + 1) Bludgeoning damage.",
   "playerDescription": "A shambling corpse, slack-jawed and grey.",
   "edition": "2024",
   "immune": "poison",
   "conditionImmunities": [
    "Exhaustion",
    "Poisoned"
   ]
  }
 },
 {
  "id": "srd24:priest",
  "name": "Priest",
  "builtin": true,
  "category": "Humanoid",
  "cr": "2",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "NPC",
   "name": "Priest",
   "color": "#c9b37a",
   "hp": {
    "current": 38,
    "max": 38
   },
   "ac": 13,
   "speed": 30,
   "speeds": {
    "walk": 30
   },
   "stats": {
    "str": 16,
    "dex": 10,
    "con": 12,
    "int": 13,
    "wis": 16,
    "cha": 13
   },
   "cr": "2",
   "proficiencyBonus": 2,
   "passivePerception": 15,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "humanoid",
   "skillBonuses": {
    "Medicine": 7,
    "Perception": 5,
    "Religion": 5
   },
   "gear": [
    "Chain Shirt",
    "Holy Symbol",
    "Mace"
   ],
   "languages": "Common plus one other language",
   "multiattack": {
    "desc": "The priest makes two attacks, using Mace or Radiant Flame in any combination.",
    "routine": [
     {
      "name": "Mace or Radiant Flame",
      "count": 2
     }
    ]
   },
   "weapons": [
    {
     "id": "wpn24_priest_mace",
     "name": "Mace",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_priest_mace",
       "name": "Mace",
       "range": 5,
       "toHit": 5,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 3,
         "type": "Bludgeoning"
        },
        {
         "count": 2,
         "sides": 4,
         "modifier": 0,
         "type": "Radiant"
        }
       ]
      }
     ]
    },
    {
     "id": "wpn24_priest_radiant_flame",
     "name": "Radiant Flame",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_priest_radiant_flame",
       "name": "Radiant Flame",
       "range": 60,
       "toHit": 5,
       "damage": [
        {
         "count": 2,
         "sides": 10,
         "modifier": 0,
         "type": "Radiant"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium or Small Humanoid (Cleric), Neutral. Hit Points 38 (7d8 + 7). Initiative +0 (10).\nGear: Chain Shirt, Holy Symbol, Mace.\nLanguages: Common plus one other language.\n\nActions:\nMultiattack. The priest makes two attacks, using Mace or Radiant Flame in any combination.\nMace. Melee Attack Roll: +5, reach 5 ft. 6 (1d6 + 3) Bludgeoning damage plus 5 (2d4) Radiant damage.\nRadiant Flame. Ranged Attack Roll: +5, range 60 ft. 11 (2d10) Radiant damage.\nSpellcasting. The priest casts one of the following spells, using Wisdom as the spellcasting ability:\n- At Will: Light, Thaumaturgy\n- 1/Day Each: Spirit Guardians\n\nBonus Actions:\nDivine Aid (3/Day). The priest casts Bless, Dispel Magic, Healing Word, or Lesser Restoration, using the same spellcasting ability as Spellcasting.",
   "playerDescription": "Robed in ceremonial vestments, holy symbol held before them.",
   "edition": "2024",
   "innateSpellcasting": {
    "ability": "wis",
    "atWill": [
     "Light",
     "Thaumaturgy"
    ],
    "perDay": {
     "1": [
      "Spirit Guardians"
     ]
    }
   }
  }
 },
 {
  "id": "srd24:cat",
  "name": "Cat",
  "builtin": true,
  "category": "Animal",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Cat",
   "color": "#8b7355",
   "hp": {
    "current": 2,
    "max": 2
   },
   "ac": 12,
   "speed": 40,
   "speeds": {
    "walk": 40,
    "climb": 40
   },
   "stats": {
    "str": 3,
    "dex": 15,
    "con": 10,
    "int": 3,
    "wis": 12,
    "cha": 7
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 13,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "saveBonuses": {
    "dex": 4
   },
   "skillBonuses": {
    "Perception": 3,
    "Stealth": 4
   },
   "darkvision": 60,
   "traits": [
    {
     "name": "Jumper",
     "desc": "The cat's jump distance is determined using its Dexterity rather than its Strength."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_cat_scratch",
     "name": "Scratch",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_cat_scratch",
       "name": "Scratch",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Slashing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 2 (1d4). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nJumper. The cat's jump distance is determined using its Dexterity rather than its Strength.\n\nActions:\nScratch. Melee Attack Roll: +4, reach 5 ft. 1 Slashing damage.",
   "playerDescription": "A sleek cat, unbothered by you, slipping through shadow.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:eagle",
  "name": "Eagle",
  "builtin": true,
  "category": "Animal",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Eagle",
   "color": "#6a4a2a",
   "hp": {
    "current": 4,
    "max": 4
   },
   "ac": 12,
   "speed": 10,
   "speeds": {
    "walk": 10,
    "fly": 60
   },
   "stats": {
    "str": 6,
    "dex": 15,
    "con": 12,
    "int": 2,
    "wis": 14,
    "cha": 7
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 16,
   "sizeCategory": "Small",
   "size": "Small",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 6
   },
   "weapons": [
    {
     "id": "wpn24_eagle_talons",
     "name": "Talons",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_eagle_talons",
       "name": "Talons",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 1,
         "sides": 4,
         "modifier": 2,
         "type": "Slashing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Small Beast, Unaligned. Hit Points 4 (1d6 + 1). Initiative +2 (12).\nLanguages: None.\n\nActions:\nTalons. Melee Attack Roll: +4, reach 5 feet. 4 (1d4 + 2) Slashing damage.",
   "playerDescription": "A sharp-eyed eagle, wings spread, circling high.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:boar",
  "name": "Boar",
  "builtin": true,
  "category": "Animal",
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Boar",
   "color": "#4a3a2a",
   "hp": {
    "current": 13,
    "max": 13
   },
   "ac": 11,
   "speed": 40,
   "speeds": {
    "walk": 40
   },
   "stats": {
    "str": 13,
    "dex": 11,
    "con": 14,
    "int": 2,
    "wis": 9,
    "cha": 5
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 9,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "beast",
   "traits": [
    {
     "name": "Bloodied Fury",
     "desc": "While Bloodied, the boar has Advantage on attack rolls."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_boar_gore",
     "name": "Gore",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_boar_gore",
       "name": "Gore",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium Beast, Unaligned. Hit Points 13 (2d8 + 4). Initiative +0 (10).\nLanguages: None.\n\nTraits:\nBloodied Fury. While Bloodied, the boar has Advantage on attack rolls.\n\nActions:\nGore. Melee Attack Roll: +3, reach 5 ft. 4 (1d6 + 1) Piercing damage. If the target is a Medium or smaller creature and the boar moved 20+ feet straight toward it immediately before the hit, the target takes an extra 3 (1d6) Piercing damage and has the Prone condition.",
   "playerDescription": "A tusked wild boar, shaggy and furious.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:elk",
  "name": "Elk",
  "builtin": true,
  "category": "Animal",
  "cr": "1/4",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Elk",
   "color": "#6a4e2a",
   "hp": {
    "current": 11,
    "max": 11
   },
   "ac": 10,
   "speed": 50,
   "speeds": {
    "walk": 50
   },
   "stats": {
    "str": 16,
    "dex": 10,
    "con": 11,
    "int": 2,
    "wis": 10,
    "cha": 6
   },
   "cr": "1/4",
   "proficiencyBonus": 2,
   "passivePerception": 12,
   "sizeCategory": "Large",
   "size": "Large",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 2
   },
   "darkvision": 60,
   "weapons": [
    {
     "id": "wpn24_elk_ram",
     "name": "Ram",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_elk_ram",
       "name": "Ram",
       "range": 5,
       "toHit": 5,
       "damage": [
        {
         "count": 1,
         "sides": 6,
         "modifier": 3,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Large Beast, Unaligned. Hit Points 11 (2d10). Initiative +0 (10).\nLanguages: None.\n\nActions:\nRam. Melee Attack Roll: +5, reach 5 ft. 6 (1d6 + 3) Bludgeoning damage. If the target is a Large or smaller creature and the elk moved 20+ feet straight toward it immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning damage and has the Prone condition.",
   "playerDescription": "A tall elk, antlers crowning its head, eyes wary.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:mule",
  "name": "Mule",
  "builtin": true,
  "category": "Animal",
  "cr": "1/8",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Neutral Beast",
   "name": "Mule",
   "color": "#6a5a42",
   "hp": {
    "current": 11,
    "max": 11
   },
   "ac": 10,
   "speed": 40,
   "speeds": {
    "walk": 40
   },
   "stats": {
    "str": 14,
    "dex": 10,
    "con": 13,
    "int": 2,
    "wis": 10,
    "cha": 5
   },
   "cr": "1/8",
   "proficiencyBonus": 2,
   "passivePerception": 10,
   "sizeCategory": "Medium",
   "size": "Medium",
   "creatureType": "beast",
   "saveBonuses": {
    "str": 4
   },
   "traits": [
    {
     "name": "Beast of Burden",
     "desc": "The mule counts as one size larger for the purpose of determining its carrying capacity."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_mule_hooves",
     "name": "Hooves",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_mule_hooves",
       "name": "Hooves",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 1,
         "sides": 4,
         "modifier": 2,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Medium Beast, Unaligned. Hit Points 11 (2d8 + 2). Initiative +0 (10).\nLanguages: None.\n\nTraits:\nBeast of Burden. The mule counts as one size larger for the purpose of determining its carrying capacity.\n\nActions:\nHooves. Melee Attack Roll: +4, reach 5 ft. 4 (1d4 + 2) Bludgeoning damage.",
   "playerDescription": "A sturdy mule, laden and unimpressed.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-bat",
  "name": "Bat",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Bat",
   "color": "#4a4038",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 12,
   "speed": 5,
   "speeds": {
    "walk": 5,
    "fly": 30
   },
   "stats": {
    "str": 2,
    "dex": 15,
    "con": 8,
    "int": 2,
    "wis": 12,
    "cha": 4
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 11,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "blindsight": 60,
   "weapons": [
    {
     "id": "wpn24_fam_bat_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_bat_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +2 (12).\nLanguages: None.\n\nActions:\nBite. Melee Attack Roll: +4 to hit, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-cat",
  "name": "Cat",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Cat",
   "color": "#6f6f6f",
   "hp": {
    "current": 2,
    "max": 2
   },
   "ac": 12,
   "speed": 40,
   "speeds": {
    "walk": 40,
    "climb": 40
   },
   "stats": {
    "str": 3,
    "dex": 15,
    "con": 10,
    "int": 3,
    "wis": 12,
    "cha": 7
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 13,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "saveBonuses": {
    "dex": 4
   },
   "skillBonuses": {
    "Perception": 3,
    "Stealth": 4
   },
   "darkvision": 60,
   "traits": [
    {
     "name": "Jumper",
     "desc": "The cat's jump distance is determined using its Dexterity rather than its Strength."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_cat_scratch",
     "name": "Scratch",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_cat_scratch",
       "name": "Scratch",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Slashing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 2 (1d4). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nJumper. The cat's jump distance is determined using its Dexterity rather than its Strength.\n\nActions:\nScratch. Melee Attack Roll: +4, reach 5 ft. 1 Slashing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-crab",
  "name": "Crab",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Crab",
   "color": "#a24b3a",
   "hp": {
    "current": 3,
    "max": 3
   },
   "ac": 11,
   "speed": 20,
   "speeds": {
    "walk": 20,
    "swim": 20
   },
   "stats": {
    "str": 6,
    "dex": 11,
    "con": 12,
    "int": 1,
    "wis": 8,
    "cha": 2
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 9,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Stealth": 2
   },
   "blindsight": 30,
   "traits": [
    {
     "name": "Amphibious",
     "desc": "The crab can breathe air and water."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_crab_claw",
     "name": "Claw",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_crab_claw",
       "name": "Claw",
       "range": 5,
       "toHit": 2,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 3 (1d4 + 1). Initiative +0 (10).\nLanguages: None.\n\nTraits:\nAmphibious. The crab can breathe air and water.\n\nActions:\nClaw. Melee Attack Roll: +2, reach 5 ft. 1 Bludgeoning damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-frog",
  "name": "Frog",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Frog",
   "color": "#5f8f4a",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 11,
   "speed": 20,
   "speeds": {
    "walk": 20,
    "swim": 20
   },
   "stats": {
    "str": 1,
    "dex": 13,
    "con": 8,
    "int": 1,
    "wis": 8,
    "cha": 3
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 11,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 1,
    "Stealth": 3
   },
   "darkvision": 30,
   "traits": [
    {
     "name": "Amphibious",
     "desc": "The frog can breathe air and water."
    },
    {
     "name": "Standing Leap",
     "desc": "The frog's Long Jump is up to 10 feet and its High Jump is up to 5 feet with or without a running start."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_frog_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_frog_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +1 (11).\nLanguages: None.\n\nTraits:\nAmphibious. The frog can breathe air and water.\nStanding Leap. The frog's Long Jump is up to 10 feet and its High Jump is up to 5 feet with or without a running start.\n\nActions:\nBite. Melee Attack Roll: +3, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-hawk",
  "name": "Hawk",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Hawk",
   "color": "#8a6a3a",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 13,
   "speed": 10,
   "speeds": {
    "walk": 10,
    "fly": 60
   },
   "stats": {
    "str": 5,
    "dex": 16,
    "con": 8,
    "int": 2,
    "wis": 14,
    "cha": 6
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 16,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 6
   },
   "weapons": [
    {
     "id": "wpn24_fam_hawk_talons",
     "name": "Talons",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_hawk_talons",
       "name": "Talons",
       "range": 5,
       "toHit": 5,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Slashing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +3 (13).\nLanguages: None.\n\nActions:\nTalons. Melee Attack Roll: +5, reach 5 ft. 1 Slashing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-lizard",
  "name": "Lizard",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Lizard",
   "color": "#6b7d4a",
   "hp": {
    "current": 2,
    "max": 2
   },
   "ac": 10,
   "speed": 20,
   "speeds": {
    "walk": 20,
    "climb": 20
   },
   "stats": {
    "str": 2,
    "dex": 11,
    "con": 10,
    "int": 1,
    "wis": 8,
    "cha": 3
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 9,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "darkvision": 30,
   "traits": [
    {
     "name": "Spider Climb",
     "desc": "The lizard can climb difficult surfaces, including along ceilings, without needing to make an ability check."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_lizard_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_lizard_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 2,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 2 (1d4). Initiative +0 (10).\nLanguages: None.\n\nTraits:\nSpider Climb. The lizard can climb difficult surfaces, including along ceilings, without needing to make an ability check.\n\nActions:\nBite. Melee Attack Roll: +2, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-octopus",
  "name": "Octopus",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Octopus",
   "color": "#8a4a6a",
   "hp": {
    "current": 3,
    "max": 3
   },
   "ac": 12,
   "speed": 5,
   "speeds": {
    "walk": 5,
    "swim": 30
   },
   "stats": {
    "str": 4,
    "dex": 15,
    "con": 11,
    "int": 3,
    "wis": 10,
    "cha": 4
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 12,
   "sizeCategory": "Small",
   "size": "Small",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 2,
    "Stealth": 6
   },
   "darkvision": 30,
   "traits": [
    {
     "name": "Compression",
     "desc": "The octopus can move through a space as narrow as 1 inch without expending extra movement to do so."
    },
    {
     "name": "Water Breathing",
     "desc": "The octopus can breathe only underwater."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_octopus_tentacles",
     "name": "Tentacles",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_octopus_tentacles",
       "name": "Tentacles",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Bludgeoning"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Small Beast, Unaligned. Hit Points 3 (1d6). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nCompression. The octopus can move through a space as narrow as 1 inch without expending extra movement to do so.\nWater Breathing. The octopus can breathe only underwater.\n\nActions:\nTentacles. Melee Attack Roll: +4, reach 5 ft. 1 Bludgeoning damage.\n\nReactions:\nInk Cloud (1/Day). Trigger: A creature ends its turn within 5 feet of the octopus while underwater. Response: The octopus releases ink that fills a 5-foot Cube centered on itself, and the octopus moves up to its Swim Speed. The Cube is Heavily Obscured for 1 minute or until a strong current or similar effect disperses the ink.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-owl",
  "name": "Owl",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Owl",
   "color": "#7a6a55",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 11,
   "speed": 5,
   "speeds": {
    "walk": 5,
    "fly": 60
   },
   "stats": {
    "str": 3,
    "dex": 13,
    "con": 8,
    "int": 2,
    "wis": 12,
    "cha": 7
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 15,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 5,
    "Stealth": 5
   },
   "darkvision": 120,
   "traits": [
    {
     "name": "Flyby",
     "desc": "The owl doesn't provoke Opportunity Attacks when it flies out of an enemy's reach."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_owl_talons",
     "name": "Talons",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_owl_talons",
       "name": "Talons",
       "range": 5,
       "toHit": 3,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Slashing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +1 (11).\nLanguages: None.\n\nTraits:\nFlyby. The owl doesn't provoke Opportunity Attacks when it flies out of an enemy's reach.\n\nActions:\nTalons. Melee Attack Roll: +3, reach 5 ft. 1 Slashing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-rat",
  "name": "Rat",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Rat",
   "color": "#7a6a60",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 10,
   "speed": 20,
   "speeds": {
    "walk": 20,
    "climb": 20
   },
   "stats": {
    "str": 2,
    "dex": 11,
    "con": 9,
    "int": 2,
    "wis": 10,
    "cha": 4
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 12,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 2
   },
   "darkvision": 30,
   "traits": [
    {
     "name": "Agile",
     "desc": "The rat doesn't provoke Opportunity Attacks when it moves out of an enemy's reach."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_rat_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_rat_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 2,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +0 (10).\nLanguages: None.\n\nTraits:\nAgile. The rat doesn't provoke Opportunity Attacks when it moves out of an enemy's reach.\n\nActions:\nBite. Melee Attack Roll: +2, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-raven",
  "name": "Raven",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Raven",
   "color": "#2f2f38",
   "hp": {
    "current": 2,
    "max": 2
   },
   "ac": 12,
   "speed": 10,
   "speeds": {
    "walk": 10,
    "fly": 50
   },
   "stats": {
    "str": 2,
    "dex": 14,
    "con": 10,
    "int": 5,
    "wis": 13,
    "cha": 6
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 13,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Perception": 3
   },
   "traits": [
    {
     "name": "Mimicry",
     "desc": "The raven can mimic simple sounds it has heard, such as a whisper or chitter. A hearer can discern the sounds are imitations with a successful DC 10 Wisdom (Insight) check."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_raven_beak",
     "name": "Beak",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_raven_beak",
       "name": "Beak",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 2 (1d4). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nMimicry. The raven can mimic simple sounds it has heard, such as a whisper or chitter. A hearer can discern the sounds are imitations with a successful DC 10 Wisdom (Insight) check.\n\nActions:\nBeak. Melee Attack Roll: +4, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-spider",
  "name": "Spider",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Spider",
   "color": "#3a3a3a",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 12,
   "speed": 20,
   "speeds": {
    "walk": 20,
    "climb": 20
   },
   "stats": {
    "str": 2,
    "dex": 14,
    "con": 8,
    "int": 1,
    "wis": 10,
    "cha": 2
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 10,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Stealth": 4
   },
   "darkvision": 30,
   "traits": [
    {
     "name": "Spider Climb",
     "desc": "The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check."
    },
    {
     "name": "Web Walker",
     "desc": "The spider ignores movement restrictions caused by webs, and the spider knows the location of any other creature in contact with the same web."
    }
   ],
   "weapons": [
    {
     "id": "wpn24_fam_spider_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_spider_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 4,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        },
        {
         "count": 1,
         "sides": 4,
         "modifier": 0,
         "type": "Poison"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +2 (12).\nLanguages: None.\n\nTraits:\nSpider Climb. The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check.\nWeb Walker. The spider ignores movement restrictions caused by webs, and the spider knows the location of any other creature in contact with the same web.\n\nActions:\nBite. Melee Attack Roll: +4, reach 5 ft. 1 Piercing damage plus 2 (1d4) Poison damage.",
   "edition": "2024"
  }
 },
 {
  "id": "srd24:familiar-weasel",
  "name": "Weasel",
  "builtin": true,
  "category": "SRD: Familiars",
  "cr": "0",
  "edition": "2024",
  "source": "srd-5.2.1",
  "entity": {
   "type": "Familiar",
   "name": "Weasel",
   "color": "#b08a55",
   "hp": {
    "current": 1,
    "max": 1
   },
   "ac": 13,
   "speed": 30,
   "speeds": {
    "walk": 30,
    "climb": 30
   },
   "stats": {
    "str": 3,
    "dex": 16,
    "con": 8,
    "int": 2,
    "wis": 12,
    "cha": 3
   },
   "cr": "0",
   "proficiencyBonus": 2,
   "passivePerception": 13,
   "sizeCategory": "Tiny",
   "size": "Tiny",
   "creatureType": "beast",
   "skillBonuses": {
    "Acrobatics": 5,
    "Perception": 3,
    "Stealth": 5
   },
   "darkvision": 60,
   "weapons": [
    {
     "id": "wpn24_fam_weasel_bite",
     "name": "Bite",
     "equipped": true,
     "hands": 0,
     "attacks": [
      {
       "id": "atk24_fam_weasel_bite",
       "name": "Bite",
       "range": 5,
       "toHit": 5,
       "damage": [
        {
         "count": 0,
         "sides": 4,
         "modifier": 1,
         "type": "Piercing"
        }
       ]
      }
     ]
    }
   ],
   "abilities": "Tiny Beast, Unaligned. Hit Points 1 (1d4 - 1). Initiative +3 (13).\nLanguages: None.\n\nActions:\nBite. Melee Attack Roll: +5, reach 5 ft. 1 Piercing damage.",
   "edition": "2024"
  }
 }
];
BUILTIN_TOKEN_PRESETS = BUILTIN_TOKEN_PRESETS.concat(SRD_2024_CREATURE_PRESETS);

// ============================================================================
// STANDARD SPELL LIBRARY (v8.43; schema v3 since v26.107, CONTRACT 11my)
// ----------------------------------------------------------------------------
// The SRD 5.1 spells a player can add to their spellbook instead of building
// from scratch. Each is written in spell schema v3 (spell-schema.js): casting,
// targeting, areas, resolution and a list of effects. STANDARD_SPELLS below is
// what the engine reads today: each record compiled from its blocks by
// spellRecordFromV3, the blocks kept beside the compiled fields. A clause the
// engine does not yet act on is a `text` effect, a step the GM adjudicates.
//
// Toll the Dead, Create Bonfire, Chromatic Orb and Witch Bolt are not in SRD
// 5.1 and left the built-ins in v26.107; a spellbook that holds one keeps it,
// and the GM can import them as homebrew from the spell library.
// ============================================================================
var SPELL_LIBRARY = [
  {
    "name": "Fog Cloud",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A 20-foot-radius sphere of fog that spreads around corners. Its area is heavily obscured. A wind of 10 mph or more disperses it. At higher levels the radius grows by 20 feet per slot level above 1st.",
    "color": "#9aa0a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "duration": "1 hour",
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20,
        "perSlot": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "fog"
        }
      }
    ]
  },
  {
    "name": "Darkness",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Magical darkness fills a 15-foot-radius sphere. A creature with darkvision cannot see through it, and nonmagical light cannot illuminate it.",
    "color": "#1c1830",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "bat fur and a drop of pitch or piece of coal",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "duration": "10 minutes",
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 15
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "darkness"
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Grease",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Artificer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Slick grease covers a 10-foot square, which becomes difficult terrain. Each creature standing in it when it appears must succeed on a Dexterity save or fall prone.",
    "color": "#c9b46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of pork rind or butter",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "duration": "1 minute",
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 10
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Prone",
        "ability": "dex",
        "dc": 0,
        "turns": 0
      },
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Entangle",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "Grasping weeds and vines turn a 20-foot square into difficult terrain. A creature in the area when you cast the spell must succeed on a Strength save or be restrained while you concentrate. A restrained creature can use its action to make a Strength check against your spell save DC to free itself.",
    "color": "#5f8a3a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "duration": "1 minute",
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Restrained",
        "ability": "str",
        "dc": 0,
        "turns": 10,
        "escape": {
          "action": true,
          "ability": "str"
        }
      },
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Shield",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "An invisible barrier of force protects you. Until the start of your next turn you have a +5 bonus to AC, including against the triggering attack, and you take no damage from magic missile.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "when you are hit by an attack or targeted by magic missile"
      },
      "reactionTrigger": "when you are hit by an attack or targeted by magic missile",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Shield: +5 AC. Applied when cast.",
        "legacy": {
          "grantsBonus": {
            "stat": "ac",
            "value": 5,
            "duration": "startOfNextTurn",
            "optIn": false,
            "selfOnly": true,
            "label": "Shield"
          }
        }
      }
    ],
    "upcast": {
      "none": true,
      "note": "The bonus does not increase at higher levels."
    }
  },
  {
    "name": "Guidance",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Druid",
      "Artificer"
    ],
    "subclasses": [],
    "description": "You touch one willing creature. Once before the spell ends, the target can roll a d4 and add the number to one ability check of its choice.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Guidance: +1d4 to one ability check. The GM applies it.",
        "legacy": {
          "grantsBonus": {
            "applies": "check",
            "dice": {
              "count": 1,
              "sides": 4
            },
            "consume": "once",
            "optIn": true,
            "duration": "concentration",
            "label": "Guidance"
          }
        }
      }
    ]
  },
  {
    "name": "Misty Step",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Briefly surrounded by silvery mist, you teleport up to 30 feet to an unoccupied space you can see.",
    "color": "#c9b6f0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "point",
      "count": 0,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "teleport"
    },
    "effects": [
      {
        "kind": "teleport",
        "teleport": {
          "rangeFt": 30,
          "self": true,
          "requiresSight": true,
          "requiresUnoccupied": true
        }
      }
    ],
    "upcast": {
      "none": true,
      "note": "The distance does not increase at higher levels."
    }
  },
  {
    "name": "Haste",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "The target's speed is doubled, it gains +2 AC, advantage on Dexterity saving throws, and an additional limited action each turn. When the spell ends the target cannot move or act until after its next turn.",
    "color": "#f0d78a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a shaving of liquorice root",
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Haste: +2 AC, speed x2, one extra limited action, advantage on DEX saves. Applied when cast; the GM rules on the extra action. When it ends: Incapacitated, speed 0 until the end of the creature’s next turn.",
        "legacy": {
          "grantsBonus": {
            "stat": "ac",
            "value": 2,
            "duration": "concentration",
            "optIn": false,
            "speedMultiplier": 2,
            "extraAction": "limited",
            "saveAdv": {
              "ability": "dex",
              "mode": "adv"
            },
            "label": "Haste",
            "whenEnds": {
              "condition": "Incapacitated",
              "speedMultiplier": 0,
              "turns": 1,
              "label": "Haste lethargy"
            }
          }
        }
      }
    ],
    "upcast": {
      "none": true,
      "note": "Haste gains no benefit from a higher slot."
    }
  },
  {
    "name": "Counterspell",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You attempt to interrupt a creature casting a spell. If the spell is level 3 or lower it fails; otherwise make an ability check with your spellcasting ability against DC 10 + the spell's level.",
    "color": "#b46ad6",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "when a creature within 60 feet casts a spell"
      },
      "reactionTrigger": "when a creature within 60 feet casts a spell",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Interrupts a spell being cast: one of level 3 or lower (or the slot’s level) fails; a higher one fails on a spellcasting check against DC 10 + its level. In combat the GM is asked when a hostile creature casts within reach and sight.",
        "legacy": {
          "interrupt": {
            "kind": "spell",
            "autoBelowLevel": 3,
            "checkDc": "10+level",
            "checkAbility": "spellcasting",
            "scalesWithSlot": true
          }
        }
      }
    ],
    "upcast": {
      "autoBelowSlotLevel": true,
      "note": "A higher slot automatically stops a spell of that level or lower."
    }
  },
  {
    "name": "Dispel Magic",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose one creature, object or magical effect. Any spell of level 3 or lower on the target ends. For higher-level spells make an ability check with your spellcasting ability against DC 10 + the spell's level.",
    "color": "#b46ad6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Ends spells on a creature: each of level 3 or lower (or the slot’s level) ends; a higher one ends on a spellcasting check against DC 10 + its level. Applied when cast; a spell on an object or an effect is the GM’s.",
        "legacy": {
          "interrupt": {
            "kind": "ongoing",
            "autoBelowLevel": 3,
            "checkDc": "10+level",
            "checkAbility": "spellcasting",
            "scalesWithSlot": true
          }
        }
      }
    ],
    "upcast": {
      "autoBelowSlotLevel": true,
      "note": "A higher slot automatically ends a spell of that level or lower."
    }
  },
  {
    "name": "Fire Bolt",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [
      "Arcane Trickster",
      "Eldritch Knight"
    ],
    "description": "A mote of fire streaks toward a target: a ranged spell attack for 1d10 fire.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 10,
            "flat": 0,
            "type": "Fire"
          }
        ]
      }
    ]
  },
  {
    "name": "Ray of Frost",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [
      "Arcane Trickster",
      "Eldritch Knight"
    ],
    "description": "A frigid beam: ranged attack for 1d8 cold; a hit also slows the target.",
    "color": "#7fd4ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Cold"
          }
        ]
      },
      {
        "kind": "status",
        "condition": "",
        "speedDelta": -10,
        "turns": 1
      }
    ]
  },
  {
    "name": "Shocking Grasp",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [
      "Arcane Trickster",
      "Eldritch Knight"
    ],
    "description": "Lightning springs from your hand: melee spell attack for 1d8 lightning.",
    "color": "#ffe66a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Lightning"
          }
        ]
      },
      {
        "kind": "text",
        "text": "On a hit, the target cannot take reactions until the start of its next turn.",
        "legacy": {
          "riders": [
            {
              "on": "hit",
              "effect": "noReactions"
            }
          ]
        }
      },
      {
        "kind": "text",
        "text": "The caster has advantage on the attack roll against a target wearing metal armour. The GM applies it.",
        "legacy": {
          "metalAdvantage": true
        }
      }
    ]
  },
  {
    "name": "Sacred Flame",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "Radiant flame descends: the target makes a DEX save or takes 1d8 radiant.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Radiant"
          }
        ]
      }
    ]
  },
  {
    "name": "Vicious Mockery",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Enchantment",
    "classes": [
      "Bard"
    ],
    "subclasses": [],
    "description": "Insults laced with enchantment: WIS save or 1d4 psychic and disadvantage on its next attack.",
    "color": "#d67fb0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 4,
            "flat": 0,
            "type": "Psychic"
          }
        ]
      },
      {
        "kind": "status",
        "condition": "",
        "attackAdv": "disadv",
        "turns": 1
      }
    ]
  },
  {
    "name": "Eldritch Blast",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Warlock"
    ],
    "subclasses": [],
    "description": "A beam of crackling energy: ranged spell attack for 1d10 force.",
    "color": "#b06bd6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "eldritch-blast",
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 10,
            "flat": 0,
            "type": "Force"
          }
        ]
      }
    ]
  },
  {
    "name": "Poison Spray",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Conjuration",
    "classes": [
      "Artificer",
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A puff of noxious gas: CON save or 1d12 poison.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 12,
            "flat": 0,
            "type": "Poison"
          }
        ]
      }
    ]
  },
  {
    "name": "Produce Flame",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Conjuration",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A flame you can hurl: ranged spell attack for 1d8 fire.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "produce-flame",
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ]
      },
      {
        "kind": "text",
        "text": "It stays in the caster’s hand for 10 minutes. Hurl the flame from the cast panel at a creature within 30 ft: a ranged spell attack, which ends the spell. In the turn it is cast, hurling it is part of the casting.",
        "legacy": {
          "heldAction": {
            "label": "Hurl the flame",
            "verb": "hurls",
            "rangeFt": 30,
            "minutes": 10,
            "endsOnUse": true,
            "sameTurnFree": true
          }
        }
      },
      {
        "kind": "text",
        "text": "The caster sheds bright light in a 10-foot radius and dim light for an additional 10 feet while the spell lasts.",
        "legacy": {
          "light": {
            "on": "caster",
            "brightFt": 10,
            "dimFt": 20
          }
        }
      }
    ]
  },
  {
    "name": "Magic Missile",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Three darts of force strike unerringly for 1d4+1 each - they never miss.",
    "color": "#b06bd6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "allowRepeat": true,
      "mustSee": true,
      "lineOfEffect": true,
      "instances": {
        "base": 3,
        "perSlot": 1,
        "damage": {
          "count": 1,
          "sides": 4,
          "flat": 1,
          "type": "Force"
        }
      },
      "perSlot": 1
    },
    "areas": [],
    "resolution": {
      "custom": "magic-missile",
      "attack": false,
      "save": {
        "on": false,
        "ability": "dex",
        "dc": 0,
        "half": false
      },
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 4,
            "flat": 1,
            "type": "Force"
          }
        ]
      },
      {
        "kind": "text",
        "text": "each dart is a separate hit: a concentrating target makes one concentration save per dart",
        "legacy": {
          "concentrationRule": "each dart is a separate hit: a concentrating target makes one concentration save per dart"
        }
      }
    ]
  },
  {
    "name": "Burning Hands",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A sheet of flame in a 15-ft cone: DEX save for half of 3d6 fire.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 15,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cone",
        "size": 15
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      }
    ]
  },
  {
    "name": "Thunderwave",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A wave of thunderous force in a 15-ft cube: CON save for half of 2d8 thunder.",
    "color": "#8f9bd6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 15,
        "anchor": "caster"
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 8,
            "flat": 0,
            "type": "Thunder"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "A creature that fails its save is pushed 10 ft away from the caster, stopping at a wall or a creature.",
        "legacy": {
          "riders": [
            {
              "on": "fail",
              "effect": "push",
              "distanceFt": 10
            }
          ]
        }
      }
    ]
  },
  {
    "name": "Guiding Bolt",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "A flash of light: ranged spell attack for 4d6 radiant; the next attacker has advantage.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 4,
            "sides": 6,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "adv"
          },
          "consume": "nextQualifying",
          "expiresIn": 1,
          "concentration": false,
          "requiresSightOfTarget": true
        }
      }
    ]
  },
  {
    "name": "Inflict Wounds",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Necromancy",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "A necrotic touch: melee spell attack for 3d10 necrotic.",
    "color": "#6a6a8f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 10,
            "flat": 0,
            "type": "Necrotic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      }
    ]
  },
  {
    "name": "Cure Wounds",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Artificer",
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A touch of healing restores 1d8 + your spellcasting modifier hit points.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 1,
        "sides": 8,
        "flat": 0,
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Healing Word",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "A word of power heals a creature you can see for 1d4 + your spellcasting modifier.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 1,
        "sides": 4,
        "flat": 0,
        "perSlot": {
          "count": 1,
          "sides": 4
        }
      }
    ]
  },
  {
    "name": "Mage Armor",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A protective magical force surrounds an unarmoured creature, setting its AC to 13 + its Dexterity modifier for 8 hours. The spell ends if the target dons armour or dismisses it as an action.",
    "color": "#8fd3ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a piece of cured leather",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "durationHours": 8,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "mage-armor"
    },
    "effects": []
  },
  {
    "name": "Bless",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "Up to three creatures gain advantage on their saving throws while you concentrate.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a sprinkling of holy water",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "turns": 10
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attack"
          },
          "effect": {
            "type": "die",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "save"
          },
          "effect": {
            "type": "die",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      }
    ]
  },
  {
    "name": "Bane",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric"
    ],
    "subclasses": [],
    "description": "Up to three creatures (CHA save) suffer disadvantage on their attack rolls and saves while you concentrate.",
    "color": "#6a6a8f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of blood",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "cha",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attack"
          },
          "effect": {
            "type": "negDie",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "save"
          },
          "effect": {
            "type": "negDie",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      }
    ]
  },
  {
    "name": "Faerie Fire",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Artificer",
      "Bard",
      "Druid"
    ],
    "subclasses": [],
    "description": "Outlines creatures in a 20-ft cube in light (DEX save): attackers have advantage against them while you concentrate.",
    "color": "#7fd4ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "dex",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "adv"
          },
          "requiresSightOfTarget": true
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "suppress",
            "suppress": "invisibility"
          }
        }
      },
      {
        "kind": "text",
        "text": "Each creature it affects sheds dim light in a 10-foot radius while the spell lasts.",
        "legacy": {
          "light": {
            "on": "affected",
            "dimFt": 10
          }
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sleep",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Slumber rolls over creatures in a 20-ft area (lowest HP first) - falls Unconscious.",
    "color": "#8f86d6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of fine sand, rose petals, or a cricket",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {
      "custom": "sleep"
    },
    "effects": [
      {
        "kind": "status",
        "condition": "Unconscious",
        "unavoidable": true,
        "turns": 10
      }
    ]
  },
  {
    "name": "Scorching Ray",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Three rays of fire: a separate ranged spell attack each for 2d6 fire.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {
      "custom": "scorching-ray",
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ]
      }
    ]
  },
  {
    "name": "Shatter",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A ringing burst in a 10-ft sphere: CON save for half of 3d8 thunder.",
    "color": "#8f9bd6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a chip of mica",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 10
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Thunder"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Hold Person",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A humanoid makes a WIS save or is Paralyzed while you concentrate.",
    "color": "#8f86d6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small, straight piece of iron",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "humanoid",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Paralyzed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      }
    ]
  },
  {
    "name": "Moonbeam",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A silvery beam in a 5-ft area: a creature makes a CON save for half of 2d10 radiant when it first enters the light on a turn or starts its turn there. Lasts while you concentrate.",
    "color": "#d8e8ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "several seeds of any moonseed plant and a piece of opalescent feldspar",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 5,
        "height": 40,
        "movable": {
          "byAction": true,
          "rangeFt": 60
        }
      }
    ],
    "resolution": {
      "custom": "moonbeam",
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 10,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      },
      {
        "kind": "hazard",
        "turns": 10,
        "light": {
          "dimFt": 5
        }
      }
    ]
  },
  {
    "name": "Web",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Artificer",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Webbing fills a 20-ft cube (DEX save) - a creature that fails is Restrained while you concentrate.",
    "color": "#dddddd",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of spiderweb",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Restrained",
        "ability": "dex",
        "dc": 0,
        "turns": 10,
        "escape": {
          "action": true,
          "ability": "str"
        }
      },
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      },
      {
        "kind": "text",
        "text": "Triggers: enterArea, startTurnInArea.",
        "legacy": {
          "effectSchedule": [
            {
              "trigger": "enterArea",
              "oncePerTurn": true
            },
            {
              "trigger": "startTurnInArea",
              "oncePerTurn": true
            }
          ]
        }
      },
      {
        "kind": "text",
        "text": "The area is difficult terrain. The GM applies it.",
        "legacy": {
          "difficultTerrain": true
        }
      },
      {
        "kind": "text",
        "text": "The area is lightly obscured. The GM applies it.",
        "legacy": {
          "lightlyObscured": true
        }
      },
      {
        "kind": "text",
        "text": "Needs 2 anchor points. The GM places them.",
        "legacy": {
          "requiresAnchors": 2
        }
      },
      {
        "kind": "text",
        "text": "Flammable: fire burns it away, and a creature that starts its turn in the fire takes 2d4 fire. The GM applies it.",
        "legacy": {
          "flammable": {
            "damage": {
              "count": 2,
              "sides": 4,
              "type": "Fire"
            },
            "burnsInRounds": 1
          }
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Aid",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Artificer",
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "Bolsters up to three allies, raising their hit points by 5.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tiny strip of white cloth",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "duration": "8 hours",
      "durationHours": 8,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "aid"
    },
    "effects": [
      {
        "kind": "text",
        "text": "Raises the hit point maximum by 5, 5 more per slot level above the spell's.",
        "legacy": {
          "hpMaxBonus": {
            "base": 5,
            "perSlot": 5,
            "hours": 8
          }
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Fireball",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A roaring explosion in a 20-ft sphere: DEX save for half of 8d6 fire.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tiny ball of bat guano and sulfur",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 8,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      }
    ]
  },
  {
    "name": "Lightning Bolt",
    "schemaVersion": 3,
    "edition": "shared",
    "source": "srd-both",
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A stroke of lightning in a 100-ft line: DEX save for half of 8d6 lightning.",
    "color": "#ffe66a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fur and a rod of amber, crystal, or glass",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 100,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 100
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 8,
            "sides": 6,
            "flat": 0,
            "type": "Lightning"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      }
    ]
  },
  {
    "name": "Spirit Guardians",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "Spectral guardians swirl in a 15-ft aura (WIS save): a creature takes 3d8 radiant and is slowed. Persists while you concentrate.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a holy symbol",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 15,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "emanation",
        "size": 15,
        "exempt": {
          "choose": "any"
        }
      }
    ],
    "resolution": {
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "hazard",
        "turns": 100
      },
      {
        "kind": "text",
        "text": "A creature in the area has its speed halved while it stands in the zone the spell leaves; the creatures the caster spares are not slowed.",
        "legacy": {
          "halvesSpeed": true
        }
      }
    ]
  },
  {
    "name": "Vampiric Touch",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A withering touch: melee spell attack for 3d6 necrotic, and you heal half.",
    "color": "#6a6a8f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "duration": "1 minute",
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "vampiric-touch",
      "attack": true,
      "save": {
        "on": false,
        "ability": "dex",
        "dc": 0,
        "half": false
      },
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Necrotic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "lifeSteal",
        "fraction": 0.5,
        "type": "Necrotic"
      },
      {
        "kind": "text",
        "text": "On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose \"Attack again\" when casting it.",
        "legacy": {
          "repeatableWhileConcentrating": true
        }
      }
    ]
  },
  {
    "name": "Mass Healing Word",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric"
    ],
    "subclasses": [],
    "description": "A word of restoration heals up to six creatures for 1d4 + your spellcasting modifier.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 6,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 1,
        "sides": 4,
        "flat": 0,
        "perSlot": {
          "count": 1,
          "sides": 4
        }
      }
    ]
  },
  {
    "name": "Wall of Fire",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 4,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A blazing wall up to 60 ft long: a creature (DEX save) takes 5d8 fire on entry and when it ends its turn there. Lasts while you concentrate.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small piece of phosphorus",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 60,
        "width": 1,
        "anchor": "point",
        "alternatives": [
          {
            "shape": "ring",
            "size": 10,
            "width": 1,
            "height": 20
          }
        ]
      }
    ],
    "resolution": {
      "custom": "wall-of-fire",
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 5,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "hazard",
        "turns": 100,
        "onEntry": true,
        "perTurn": false,
        "endTurn": true,
        "noSave": true,
        "damagingSideFt": 10
      }
    ]
  },
  {
    "name": "Ice Storm",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 4,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Hail hammers a 20-ft area: DEX save for half of 2d8 bludgeoning + 4d6 cold.",
    "color": "#7fd4ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of dust and a few drops of water",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 300,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 20,
        "height": 40
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 4,
            "sides": 6,
            "flat": 0,
            "type": "Cold"
          },
          {
            "count": 2,
            "sides": 8,
            "flat": 0,
            "type": "Bludgeoning"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Blight",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 4,
    "school": "Necromancy",
    "classes": [
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Necromantic energy drains a creature: CON save for half of 8d8 necrotic.",
    "color": "#6a6a8f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "excludeTypes": [
        "undead",
        "construct"
      ]
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 8,
            "sides": 8,
            "flat": 0,
            "type": "Necrotic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "A plant creature has disadvantage on the save and takes the maximum damage, applied when cast. A nonmagical plant that is not a creature withers and dies; the GM applies that.",
        "legacy": {
          "plantRider": true
        }
      }
    ]
  },
  {
    "name": "Cone of Cold",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 5,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A blast of frigid air in a 60-ft cone: CON save for half of 8d8 cold.",
    "color": "#7fd4ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small crystal or glass cone",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cone",
        "size": 60
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 8,
            "sides": 8,
            "flat": 0,
            "type": "Cold"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Flame Strike",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 5,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "A column of divine fire in a 10-ft area: DEX save for half of 4d6 fire + 4d6 radiant.",
    "color": "#ffb45a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "pinch of sulfur",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 10,
        "height": 40
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 4,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          },
          {
            "count": 4,
            "sides": 6,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      }
    ]
  },
  {
    "name": "Cloudkill",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 5,
    "school": "Conjuration",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A 20-ft sphere of poisonous fog: CON save for half of 5d8 poison on entry and each turn. Lasts while you concentrate.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20,
        "drift": {
          "ft": 10,
          "away": "caster"
        }
      }
    ],
    "resolution": {
      "custom": "cloudkill",
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 5,
            "sides": 8,
            "flat": 0,
            "type": "Poison"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "hazard",
        "turns": 100,
        "onEntry": true,
        "perTurn": true,
        "endTurn": false
      }
    ]
  },
  {
    "name": "Mass Cure Wounds",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 5,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "A wave of healing restores up to six creatures for 3d8 + your spellcasting modifier.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 6,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 30
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 3,
        "sides": 8,
        "flat": 0,
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Chain Lightning",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 6,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A bolt that leaps between up to four targets: DEX save for half of 10d8 lightning each.",
    "color": "#ffe66a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fur, a piece of amber, glass, or a crystal rod, and three silver pins",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 4,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {
      "custom": "chain-lightning",
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 10,
            "sides": 8,
            "flat": 0,
            "type": "Lightning"
          }
        ]
      }
    ]
  },
  {
    "name": "Disintegrate",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 6,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A thin green ray: DEX save or 10d6+40 force.",
    "color": "#7fd46a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a lodestone and a pinch of dust",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 10,
            "sides": 6,
            "flat": 40,
            "type": "Force"
          }
        ],
        "perSlot": {
          "count": 3,
          "sides": 6
        }
      },
      {
        "kind": "text",
        "text": "A creature this leaves at 0 hit points is disintegrated: it dies and turns to dust, and only the GM can return it.",
        "legacy": {
          "riders": [
            {
              "on": "zeroHp",
              "effect": "disintegrate"
            }
          ]
        }
      }
    ]
  },
  {
    "name": "Finger of Death",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 7,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A wave of negative energy: CON save for half of 7d8+30 necrotic.",
    "color": "#6a6a8f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 7,
            "sides": 8,
            "flat": 30,
            "type": "Necrotic"
          }
        ]
      },
      {
        "kind": "text",
        "text": "A humanoid this kills rises as a zombie under the caster’s command at the start of the caster’s next turn.",
        "legacy": {
          "riders": [
            {
              "on": "kill",
              "effect": "riseAsZombie",
              "creatureType": "humanoid",
              "presetId": "builtin:zombie"
            }
          ]
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Delayed Blast Fireball",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 7,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A growing bead of fire: DEX save for half of 12d6 fire in a 20-ft sphere.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tiny ball of bat guano and sulfur",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {
      "custom": "delayed-blast-fireball",
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 12,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "text",
        "text": "The bead is held where it was aimed and grows by 1d6 each time the caster’s turn ends. It bursts when the spell ends; the GM detonates it early when a creature touches it and fails its save, or it is thrown into something.",
        "legacy": {
          "delayedBlast": {
            "growPerTurn": 1,
            "growDie": 6,
            "earlyDetonation": true,
            "beadTouchable": true
          }
        }
      }
    ]
  },
  {
    "name": "Acid Splash",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Conjuration",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You hurl a bubble of acid. Choose one creature you can see within range, or choose two creatures you can see within range that are within 5 feet of each other. A target must succeed on a Dexterity saving throw or take 1d6 acid damage.\nCantrip Upgrade. This spell's damage increases by 1d6 when you reach 5th level (2d6), 11th level (3d6), and 17th level (4d6).",
    "color": "#8fd14f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 2,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 6,
            "flat": 0,
            "type": "Acid"
          }
        ]
      },
      {
        "kind": "text",
        "text": "With two targets, they must be within 5 feet of each other. The GM applies it."
      }
    ]
  },
  {
    "name": "Chill Touch",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a ghostly, skeletal hand in the space of a creature within range. Make a ranged spell attack against the creature to assail it with the chill of the grave. On a hit, the target takes 1d8 necrotic damage, and it can't regain hit points until the start of your next turn. Until then, the hand clings to the target.\nIf you hit an undead target, it also has disadvantage on attack rolls against you until the end of your next turn.\nCantrip Upgrade. This spell's damage increases by 1d8 when you reach 5th level (2d8), 11th level (3d8), and 17th level (4d8).",
    "color": "#6b8f5a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Necrotic"
          }
        ]
      },
      {
        "kind": "text",
        "text": "On a hit the target can’t regain hit points until the start of the caster’s next turn; an undead target also has disadvantage on attack rolls against the caster until the end of the caster’s next turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Dancing Lights",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create up to four torch-sized lights within range, making them appear as torches, lanterns, or glowing orbs that hover in the air for the duration. You can also combine the four lights into one glowing vaguely humanoid form of Medium size. Whichever form you choose, each light sheds dim light in a 10-foot radius.\nAs a bonus action on your turn, you can move the lights up to 60 feet to a new spot within range. A light must be within 20 feet of another light created by this spell, and a light winks out if it exceeds the spell's range.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of phosphorus or wychwood, or a glowworm",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster places up to four lights, each shedding dim light in a 10-foot radius, and moves them up to 60 feet as a bonus action. The GM applies it."
      }
    ]
  },
  {
    "name": "Druidcraft",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "Whispering to the spirits of nature, you create one of the following effects within range:\nYou create a tiny, harmless sensory effect that predicts what the weather will be at your location for the next 24 hours. The effect might manifest as a golden orb for clear skies, a cloud for rain, falling snowflakes for snow, and so on. This effect persists for 1 round.\nYou instantly make a flower blossom, a seed pod open, or a leaf bud bloom.\nYou create an instantaneous, harmless sensory effect, such as falling leaves, a puff of wind, the sound of a small animal, or the faint odor of skunk. The effect must fit in a 5-foot cube.\nYou instantly light or snuff out a candle, a torch, or a small campfire.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Light",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch one object that is no larger than 10 feet in any dimension. Until the spell ends, the object sheds bright light in a 20-foot radius and dim light for an additional 20 feet. The light can be colored as you like. Completely covering the object with something opaque blocks the light. The spell ends if you cast it again or dismiss it as an action.\nIf you target an object held or worn by a hostile creature, that creature must succeed on a Dexterity saving throw to avoid the spell.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a firefly or phosphorescent moss",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The touched object sheds bright light in a 20-foot radius and dim light for an additional 20 feet; a hostile creature holding or wearing it makes a Dexterity saving throw to avoid the spell. The GM applies it."
      }
    ]
  },
  {
    "name": "Mage Hand",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 0,
    "school": "Conjuration",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A spectral, floating hand appears at a point you choose within range. The hand lasts for the duration or until you dismiss it as an action. The hand vanishes if it is ever more than 30 feet away from you or if you cast this spell again.\nYou can use your action to control the hand. You can use the hand to manipulate an object, open an unlocked door or container, stow or retrieve an item from an open container, or pour the contents out of a vial. You can move the hand up to 30 feet each time you use it.\nThe hand can't attack, activate magic items, or carry more than 10 pounds.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Mending",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell repairs a single break or tear in an object you touch, such as a broken chain link, two halves of a broken key, a torn cloak, or a leaking wineskin. As long as the break or tear is no larger than 1 foot in any dimension, you mend it, leaving no trace of the former damage.\nThis spell can physically repair a magic item or construct, but the spell can't restore magic to such an object.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "two lodestones",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Message",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You point your finger toward a creature within range and whisper a message. The target (and only the target) hears the message and can reply in a whisper that only you can hear.\nYou can cast this spell through solid objects if you are familiar with the target and know it is beyond the barrier. Magical silence, 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood blocks the spell. The spell doesn't have to follow a straight line and can travel freely around corners or through openings.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a short piece of copper wire",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Minor Illusion",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 0,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a sound or an image of an object within range that lasts for the duration. The illusion also ends if you dismiss it as an action or cast this spell again.\nIf you create a sound, its volume can range from a whisper to a scream. It can be your voice, someone else's voice, a lion's roar, a beating of drums, or any other sound you choose. The sound continues unabated throughout the duration, or you can make discrete sounds at different times before the spell ends.\nIf you create an image of an object-such as a chair, muddy footprints, or a small chest-it must be no larger than a 5-foot cube. The image can't create sound, light, smell, or any other sensory effect. Physical interaction with the image reveals it to be an illusion, because things can pass through it.\nIf a creature uses its action to examine the sound or image, the creature can determine that it is an illusion with a successful Intelligence (Investigation) check against your spell save DC. If a creature discerns the illusion for what it is, the illusion becomes faint to the creature.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fleece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The GM rules on what the illusion shows and who sees through it: an Intelligence (Investigation) check against the caster’s spell save DC. The GM applies it."
      }
    ]
  },
  {
    "name": "Prestidigitation",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell is a minor magical trick that novice spellcasters use for practice. You create one of the following magical effects within Range:\nYou create an instantaneous, harmless sensory effect, such as a shower of sparks, a puff of wind, faint musical notes, or an odd odor.\nYou instantaneously light or snuff out a candle, a torch, or a small campfire.\nYou instantaneously clean or soil an object no larger than 1 cubic foot.\nYou chill, warm, or flavor up to 1 cubic foot of nonliving material for 1 hour.\nYou make a color, a small mark, or a symbol appear on an object or a surface for 1 hour.\nYou create a nonmagical trinket or an illusory image that can fit in your hand and that lasts until the end of your next turn.\nIf you cast this spell multiple times, you can have up to three of its non-instantaneous effects active at a time, and you can dismiss such an effect as an action.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Resistance",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "You touch one willing creature. Once before the spell ends, the target can roll a d4 and add the number rolled to one saving throw of its choice. It can roll the die before or after making the saving throw. The spell then ends.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a miniature cloak",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Resistance: +1d4 to one saving throw. The GM applies it.",
        "legacy": {
          "grantsBonus": {
            "applies": "save",
            "dice": {
              "count": 1,
              "sides": 4
            },
            "consume": "once",
            "optIn": true,
            "duration": "concentration",
            "label": "Resistance"
          }
        }
      }
    ]
  },
  {
    "name": "Shillelagh",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "The wood of a club or quarterstaff you are holding is imbued with nature's power. For the duration, you can use your spellcasting ability instead of Strength for the attack and damage rolls of melee attacks using that weapon, and the weapon's damage die becomes a d8. The weapon also becomes magical, if it isn't already. The spell ends if you cast it again or if you let go of the weapon.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "mistletoe, a shamrock leaf, and a club or quarterstaff",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The club or quarterstaff uses the caster’s spellcasting ability for attack and damage rolls, its damage die becomes a d8, and it counts as magical. The GM applies it."
      }
    ]
  },
  {
    "name": "Spare the Dying",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Necromancy",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You touch a living creature that has 0 hit points. The creature becomes stable. This spell has no effect on undead or constructs.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "excludeTypes": [
        "undead",
        "construct"
      ]
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature at 0 hit points that is not dead becomes stable. Applied when cast.",
        "legacy": {
          "stabilizes": true
        }
      }
    ]
  },
  {
    "name": "Thaumaturgy",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You manifest a minor wonder, a sign of supernatural power, within range. You create one of the following magical effects within Range:\nYour voice booms up to three times as loud as normal for 1 minute.\nYou cause flames to flicker, brighten, dim, or change color for 1 minute.\nYou cause harmless tremors in the ground for 1 minute.\nYou create an instantaneous sound that originates from a point of your choice within range, such as a rumble of thunder, the cry of a raven, or ominous whispers.\nYou instantaneously cause an unlocked door or window to fly open or slam shut.\nYou alter the appearance of your eyes for 1 minute. If you cast this spell multiple times, you can have up to three of its 1-minute effects active at a time, and you can dismiss such an effect as an action.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "True Strike",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 0,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You extend your hand and point a finger at a target in range. Your magic grants you a brief insight into the target's defenses. On your next turn, you gain advantage on your first attack roll against the target, provided that this spell hasn't ended.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "On the caster’s next turn, the first attack roll against the target has advantage, if the spell has not ended. The GM applies it."
      }
    ]
  },
  {
    "name": "Alarm",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Ranger",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You set an alarm against unwanted intrusion. Choose a door, a window, or an area within range that is no larger than a 20-foot cube. Until the spell ends, an alarm alerts you whenever a Tiny or larger creature touches or enters the warded area. When you cast the spell, you can designate creatures that won't set off the alarm. You also choose whether the alarm is mental or audible.\nA mental alarm alerts you with a ping in your mind if you are within 1 mile of the warded area. This ping awakens you if you are sleeping.\nAn audible alarm produces the sound of a hand bell for 10 seconds within 60 feet.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tiny bell and a piece of fine silver wire",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature that touches or enters the warded area sets off the alarm (audible within 60 feet, or a mental ping within 1 mile); the caster names creatures that do not. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Animal Friendship",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "This spell lets you convince a beast that you mean it no harm. Choose a beast that you can see within range. It must see and hear you. If the beast's Intelligence is 4 or higher, the spell fails. Otherwise, the beast must succeed on a Wisdom saving throw or be charmed by you for the spell's duration. If you or one of your companions harms the target, the spells ends.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you can affect one additional beast t level above 1st.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a morsel of food",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "beast",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 14400
      },
      {
        "kind": "text",
        "text": "A beast with Intelligence 4 or higher is not affected; the spell ends if the caster or a companion harms it. The GM applies it."
      }
    ]
  },
  {
    "name": "Charm Person",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You attempt to charm a humanoid you can see within range. It must make a Wisdom saving throw, and does so with advantage if you or your companions are fighting it. If it fails the saving throw, it is charmed by you until the spell ends or until you or your companions do anything harmful to it. The charmed creature regards you as a friendly acquaintance. When the spell ends, the creature knows it was charmed by you.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you can target one additional creature for each slot level above 1st. The creatures must be within 30 feet of each other when you target them.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "humanoid",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 600
      },
      {
        "kind": "text",
        "text": "The target saves with advantage if the caster or companions are fighting it; the charm ends if they do anything harmful to it; with more than one target, they must be within 30 feet of each other. The GM applies it."
      }
    ]
  },
  {
    "name": "Color Spray",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Illusion",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A dazzling array of flashing, colored light springs from your hand. Roll 6d10; the total is how many hit points of creatures this spell can effect. Creatures in a 15-foot cone originating from you are affected in ascending order of their current hit points (ignoring unconscious creatures and creatures that can't see).\nStarting with the creature that has the lowest current hit points, each creature affected by this spell is blinded until the end of your next turn. Subtract each creature's hit points from the total before moving on to the creature with the next lowest hit points. A creature's hit points must be equal to or less than the remaining total for that creature to be affected.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, roll an additional 2d10 for each slot level above 1st.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of powder or sand that is colored red, yellow, and blue",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 15,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cone",
        "size": 15,
        "anchor": "caster"
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Roll 6d10 (2d10 more per slot level above 1st): creatures in the cone that can see, lowest current hit points first, are Blinded until the end of the caster’s next turn while the total covers their hit points. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 2nd level or higher, roll an additional 2d10 for each slot level above 1st. The GM applies it."
    }
  },
  {
    "name": "Command",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You speak a one-word command to a creature you can see within range. The target must succeed on a Wisdom saving throw or follow the command on its next turn. The spell has no effect if the target is undead, if it doesn't understand your language, or if your command is directly harmful to it.\nSome typical commands and their effects follow. You might issue a command other than one described here. If you do so, the GM determines how the target behaves. If the target can't follow your command, the spell ends.\nApproach. The target moves toward you by the shortest and most direct route, ending its turn if it moves within 5 feet of you.\nDrop. The target drops whatever it is holding and then ends its turn.\nFlee. The target spends its turn moving away from you by the fastest available means.\nGrovel. The target falls prone and then ends its turn.\nHalt. The target doesn't move and takes no actions.\nA flying creature stays aloft, provided that it is able to do so. If it must move to stay aloft, it flies the minimum distance needed to remain in the air.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you can affect one additional creature for each slot level above 1st. The creatures must be within 30 feet of each other when you target them.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "wis",
        "dc": 0,
        "turns": 1
      },
      {
        "kind": "text",
        "text": "On a failed save the target follows the one-word command on its next turn (Approach, Drop, Flee, Grovel, Halt or another); no effect on undead, on a target that does not understand, or with a directly harmful command. The GM applies it."
      }
    ]
  },
  {
    "name": "Comprehend Languages",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you understand the literal meaning of any spoken language that you hear. You also understand any written language that you see, but you must be touching the surface on which the words are written. It takes about 1 minute to read one page of text.\nThis spell doesn't decode secret messages in a text or a glyph, such as an arcane sigil, that isn't part of a written language.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of soot and salt",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Create or Destroy Water",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "You either create or destroy water.\nCreate Water. You create up to 10 gallons of clean water within range in an open container. Alternatively, the water falls as rain in a 30-foot cube within range, extinguishing exposed flames in the area.\nDestroy Water. You destroy up to 10 gallons of water in an open container within range. Alternatively, you destroy fog in a 30-foot cube within range.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you create or destroy 10 additional gallons of water, or the size of the cube increases by 5 feet, for each slot level above 1st.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of water if creating water or a few grains of sand if destroying it",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 2nd level or higher, you create or destroy 10 additional gallons of water, or the size of the cube increases by 5 feet, for each slot level above 1st. The GM applies it."
    }
  },
  {
    "name": "Detect Evil and Good",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "For the duration, you know if there is an aberration, celestial, elemental, fey, fiend, or undead within 30 feet of you, as well as where the creature is located. Similarly, you know if there is a place or object within 30 feet of you that has been magically consecrated or desecrated.\nThe spell can penetrate most barriers, but it is blocked by 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood or dirt.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Detect Magic",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you sense the presence of magic within 30 feet of you. If you sense magic in this way, you can use your action to see a faint aura around any visible creature or object in the area that bears magic, and you learn its school of magic, if any.\nThe spell can penetrate most barriers, but it is blocked by 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood or dirt.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Detect Poison and Disease",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "For the duration, you can sense the presence and location of poisons, poisonous creatures, and diseases within 30 feet of you. You also identify the kind of poison, poisonous creature, or disease in each case.\nThe spell can penetrate most barriers, but it is blocked by 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood or dirt.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a yew leaf",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Disguise Self",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You make yourself, including your clothing, armor, weapons, and other belongings on your person, look different until the spell ends or until you use your action to dismiss it. You can seem 1 foot shorter or taller and can appear thin, fat, or in between. You can't change your body type, so you must adopt a form that has the same basic arrangement of limbs. Otherwise, the extent of the illusion is up to you.\nThe changes wrought by this spell fail to hold up to physical inspection. For example, if you use this spell to add a hat to your outfit, objects pass through the hat, and anyone who touches it would feel nothing or would feel your head and hair. If you use this spell to appear thinner than you are, the hand of someone who reaches out to touch you would bump into you while it was seemingly still in midair.\nTo discern that you are disguised, a creature can use its action to inspect your appearance and must succeed on an Intelligence (Investigation) check against your spell save DC.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Divine Favor",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "Your prayer empowers you with divine radiance. Until the spell ends, your weapon attacks deal an extra 1d4 radiant damage on a hit.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends, the caster’s weapon attacks deal an extra 1d4 radiant damage on a hit. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Expeditious Retreat",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell allows you to move at an incredible pace. When you cast this spell, and then as a bonus action on each of your turns until the spell ends, you can take the Dash action.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster takes the Dash action when casting, and can take it again as a bonus action on each turn until the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "False Life",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Bolstering yourself with a necromantic facsimile of life, you gain 1d4 + 4 temporary hit points for the duration.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you gain 5 additional temporary hit points for each slot level above 1st.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small amount of alcohol or distilled spirits",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Grants 1d4 + 4 temporary hit points, 5 more per slot level above the spell’s. Applied when cast.",
        "legacy": {
          "grantsTempHp": {
            "count": 1,
            "sides": 4,
            "flat": 4,
            "perSlotFlat": 5
          }
        }
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 2nd level or higher, you gain 5 additional temporary hit points for each slot level above 1st. Applied when cast.",
      "none": false
    }
  },
  {
    "name": "Feather Fall",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose up to five falling creatures within range. A falling creature's rate of descent slows to 60 feet per round until the spell ends. If the creature lands before the spell ends, it takes no falling damage and can land on its feet, and the spell ends for that creature.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "when you or a creature within 60 feet of you falls"
      },
      "reactionTrigger": "when you or a creature within 60 feet of you falls",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a small feather or piece of down",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 5,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Each falling creature descends 60 feet per round and takes no falling damage when it lands before the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Find Familiar",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You gain the service of a familiar, a spirit that takes an animal form you choose: bat, cat, crab, frog (toad), hawk, lizard, octopus, owl, poisonous snake, fish (quipper), rat, raven, sea horse, spider, or weasel. Appearing in an unoccupied space within range, the familiar has the statistics of the chosen form, though it is a celestial, fey, or fiend (your choice) instead of a beast.\nYour familiar acts independently of you, but it always obeys your commands. In combat, it rolls its own initiative and acts on its own turn. A familiar can't attack, but it can take other actions as normal.\nWhen the familiar drops to 0 hit points, it disappears, leaving behind no physical form. It reappears after you cast this spell again.\nWhile your familiar is within 100 feet of you, you can communicate with it telepathically. Additionally, as an action, you can see through your familiar's eyes and hear what it hears until the start of your next turn, gaining the benefits of any special senses that the familiar has. During this time, you are deaf and blind with regard to your own senses.\nAs an action, you can temporarily dismiss your familiar. It disappears into a pocket dimension where it awaits your summons. Alternatively, you can dismiss it forever. As an action while it is temporarily dismissed, you can cause it to reappear in any unoccupied space within 30 feet of you.\nYou can't have more than one familiar at a time. If you cast this spell while you already have a familiar, you instead cause it to adopt a new form. Choose one of the forms from the above list. Your familiar transforms into the chosen creature.\nFinally, when you cast a spell with a range of touch, your familiar can deliver the spell as if it had cast the spell. Your familiar must be within 100 feet of you, and it must use its reaction to deliver the spell when you cast it. If the spell requires an attack roll, you use your attack modifier for the roll.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "hour",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "10 gp worth of charcoal, incense, and herbs that must be consumed by fire in a brass brazier",
        "materialItem": {
          "key": "incense",
          "value": 10,
          "qty": 1
        },
        "goldCost": 10,
        "consumed": true
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The familiar is the GM’s to place: add the chosen form (bat, cat, crab, frog, hawk, lizard, octopus, owl, poisonous snake, fish, rat, raven, sea horse, spider or weasel) from the bestiary as a celestial, fey or fiend. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Floating Disk",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell creates a circular, horizontal plane of force, 3 feet in diameter and 1 inch thick, that floats 3 feet above the ground in an unoccupied space of your choice that you can see within range. The disk remains for the duration, and can hold up to 500 pounds. If more weight is placed on it, the spell ends, and everything on the disk falls to the ground.\nThe disk is immobile while you are within 20 feet of it. If you move more than 20 feet away from it, the disk follows you so that it remains within 20 feet of you. It can move across uneven terrain, up or down stairs, slopes and the like, but it can't cross an elevation change of 10 feet or more. For example, the disk can't move across a 10-foot deep pit, nor could it leave such a pit if it was created at the bottom.\nIf you move more than 100 feet from the disk (typically because it can't move around an obstacle to follow you), the spell ends.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of mercury",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Goodberry",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Up to ten berries appear in your hand and are infused with magic for the duration. A creature can use its action to eat one berry. Eating a berry restores 1 hit point, and the berry provides enough nourishment to sustain a creature for one day.\nThe berries lose their potency if they have not been consumed within 24 hours of the casting of this spell.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a sprig of mistletoe",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Up to ten berries; eating one takes an action, restores 1 hit point and feeds a creature for a day; they lose their potency after 24 hours. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Hellish Rebuke",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Warlock"
    ],
    "subclasses": [],
    "description": "You point your finger, and the creature that damaged you is momentarily surrounded by hellish flames. The creature must make a Dexterity saving throw. It takes 2d10 fire damage on a failed save, or half as much damage on a successful one.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, the damage increases by 1d10 for each slot level above 1st.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "in response to being damaged by a creature within 60 feet of you that you can see"
      },
      "reactionTrigger": "in response to being damaged by a creature within 60 feet of you that you can see",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 10,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      }
    ]
  },
  {
    "name": "Heroism",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Paladin"
    ],
    "subclasses": [],
    "description": "A willing creature you touch is imbued with bravery. Until the spell ends, the creature is immune to being frightened and gains temporary hit points equal to your spellcasting ability modifier at the start of each of its turns. When the spell ends, the target loses any remaining temporary hit points from this spell.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you can target one additional creature for each slot level above 1st.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends the creature is immune to being frightened and gains temporary hit points equal to the caster’s spellcasting ability modifier at the start of each of its turns; it loses them when the spell ends. The GM applies it."
      }
    ]
  },
  {
    "name": "Hideous Laughter",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A creature of your choice that you can see within range perceives everything as hilariously funny and falls into fits of laughter if this spell affects it. The target must succeed on a Wisdom saving throw or fall prone, becoming incapacitated and unable to stand up for the duration. A creature with an Intelligence score of 4 or less isn't affected.\nAt the end of each of its turns, and each time it takes damage, the target can make another Wisdom saving throw. The target has advantage on the saving throw if it's triggered by damage. On a success, the spell ends.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "tiny tarts and a feather that is waved in the air",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Incapacitated",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      },
      {
        "kind": "text",
        "text": "The target is also prone and can’t stand up; it also repeats the save, with advantage, each time it takes damage. A creature with Intelligence 4 or less isn’t affected. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Hunter's Mark",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Ranger"
    ],
    "subclasses": [],
    "description": "You choose a creature you can see within range and mystically mark it as your quarry. Until the spell ends, you deal an extra 1d6 damage to the target whenever you hit it with a weapon attack, and you have advantage on any Wisdom (Perception) or Wisdom (Survival) check you make to find it. If the target drops to 0 hit points before this spell ends, you can use a bonus action on a subsequent turn of yours to mark a new creature.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd or 4th level, you can maintain your concentration on the spell for up to 8 hours. When you use a spell slot of 5th level or higher, you can maintain your concentration on the spell for up to 24 hours.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster deals an extra 1d6 damage to the target on each hit with a weapon attack and has advantage on Wisdom (Perception) or Wisdom (Survival) checks to find it. When the target drops to 0 hit points, a bonus action moves the mark. Concentration lasts up to 8 hours with a 3rd or 4th level slot, 24 hours with 5th or higher. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 3rd or 4th level, you can maintain your concentration on the spell for up to 8 hours. When you use a spell slot of 5th level or higher, you can maintain your concentration on the spell for up to 24 hours. The GM applies it."
    }
  },
  {
    "name": "Identify",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You choose one object that you must touch throughout the casting of the spell. If it is a magic item or some other magic-imbued object, you learn its properties and how to use them, whether it requires attunement to use, and how many charges it has, if any. You learn whether any spells are affecting the item and what they are. If the item was created by a spell, you learn which spell created it.\nIf you instead touch a creature throughout the casting, you learn what spells, if any, are currently affecting it.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pearl worth at least 100 gp and an owl feather",
        "materialItem": {
          "key": "pearl",
          "value": 100,
          "qty": 1
        },
        "goldCost": 100,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Illusory Script",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You write on parchment, paper, or some other suitable writing material and imbue it with a potent illusion that lasts for the duration.\nTo you and any creatures you designate when you cast the spell, the writing appears normal, written in your hand, and conveys whatever meaning you intended when you wrote the text. To all others, the writing appears as if it were written in an unknown or magical script that is unintelligible. Alternatively, you can cause the writing to appear to be an entirely different message, written in a different hand and language, though the language must be one you know.\nShould the spell be dispelled, the original script and the illusion both disappear.\nA creature with truesight can read the hidden message.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a lead-based ink worth at least 10 gp, which the spell consumes",
        "materialItem": {
          "key": "ink",
          "value": 10,
          "qty": 1
        },
        "goldCost": 10,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Jump",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a creature. The creature's jump distance is tripled until the spell ends.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a grasshopper's hind leg",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature’s jump distance is tripled until the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Longstrider",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Ranger",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a creature. The target's speed increases by 10 feet until the spell ends.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 2nd level or higher, you can target one additional creature for each slot level above 1st.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of dirt",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "speedDelta": 10,
        "turns": 600
      }
    ]
  },
  {
    "name": "Protection from Evil and Good",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, one willing creature you touch is protected against certain types of creatures: aberrations, celestials, elementals, fey, fiends, and undead.\nThe protection grants several benefits. Creatures of those types have disadvantage on attack rolls against the target. The target also can't be charmed, frightened, or possessed by them. If the target is already charmed, frightened, or possessed by such a creature, the target has advantage on any new saving throw against the relevant effect.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "holy water or powdered silver and iron, which the spell consumes",
        "materialItem": null,
        "goldCost": 0,
        "consumed": true
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Aberrations, celestials, elementals, fey, fiends and undead have disadvantage on attack rolls against the target, and can’t charm, frighten or possess it; it has advantage on a new save against such an effect already on it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Purify Food and Drink",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin"
    ],
    "subclasses": [],
    "description": "All nonmagical food and drink within a 5-foot radius sphere centered on a point of your choice within range is purified and rendered free of poison and disease.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sanctuary",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You ward a creature within range against attack. Until the spell ends, any creature who targets the warded creature with an attack or a harmful spell must first make a Wisdom saving throw. On a failed save, the creature must choose a new target or lose the attack or spell. This spell doesn't protect the warded creature from area effects, such as the explosion of a fireball.\nIf the warded creature makes an attack, casts a spell that affects an enemy, or deals damage to another creature, this spell ends.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small silver mirror",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature that targets the warded creature with an attack or a harmful spell first makes a Wisdom saving throw; on a failure it picks a new target or loses the attack or spell. The spell ends if the warded creature attacks, casts a spell that affects an enemy, or deals damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Shield of Faith",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "A shimmering field appears and surrounds a creature of your choice within range, granting it a +2 bonus to AC for the duration.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small parchment with a bit of holy text written on it",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Shield of Faith: +2 AC. Applied when cast.",
        "legacy": {
          "grantsBonus": {
            "stat": "ac",
            "value": 2,
            "duration": "concentration",
            "optIn": false,
            "label": "Shield of Faith"
          }
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Silent Image",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create the image of an object, a creature, or some other visible phenomenon that is no larger than a 15-foot cube. The image appears at a spot within range and lasts for the duration. The image is purely visual; it isn't accompanied by sound, smell, or other sensory effects.\nYou can use your action to cause the image to move to any spot within range. As the image changes location, you can alter its appearance so that its movements appear natural for the image. For example, if you create an image of a creature and move it, you can alter the image so that it appears to be walking.\nPhysical interaction with the image reveals it to be an illusion, because things can pass through it. A creature that uses its action to examine the image can determine that it is an illusion with a successful Intelligence (Investigation) check against your spell save DC. If a creature discerns the illusion for what it is, the creature can see through the image.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fleece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The GM rules on what the image shows and who sees through it: an Intelligence (Investigation) check against the caster’s spell save DC. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Speak with Animals",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You gain the ability to comprehend and verbally communicate with beasts for the duration. The knowledge and awareness of many beasts is limited by their intelligence, but at minimum, beasts can give you information about nearby locations and monsters, including whatever they can perceive or have perceived within the past day. You might be able to persuade a beast to perform a small favor for you, at the GM's discretion.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Unseen Servant",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Bard",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell creates an invisible, mindless, shapeless, Medium force that performs simple tasks at your command until the spell ends. The servant springs into existence in an unoccupied space on the ground within range. It has AC 10, 1 hit point, and a Strength of 2, and it can't attack. If it drops to 0 hit points, the spell ends.\nOnce on each of your turns as a bonus action, you can mentally command the servant to move up to 15 feet and interact with an object. The servant can perform simple tasks that a human servant could do, such as fetching things, cleaning, mending, folding clothes, lighting fires, serving food, and pouring wine. Once you give the command, the servant performs the task to the best of its ability until it completes the task, then waits for your next command.\nIf you command the servant to perform a task that would move it more than 60 feet away from you, the spell ends.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a piece of string and a bit of wood",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The servant is the GM’s to place: AC 10, 1 hit point, Strength 2, it can’t attack; a bonus action moves it 15 feet to interact with an object. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Acid Splash",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create an acidic bubble at a point within range, where it explodes in a 5-foot-radius Sphere. Each creature in that Sphere must succeed on a Dexterity saving throw or take 1d6 Acid damage.\nCantrip Upgrade. The damage increases by 1d6 when you reach levels 5 (2d6), 11 (3d6), and 17 (4d6).",
    "color": "#8fd14f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 5
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 6,
            "flat": 0,
            "type": "Acid"
          }
        ]
      }
    ]
  },
  {
    "name": "Chill Touch",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Channeling the chill of the grave, make a melee spell attack against a target within reach. On a hit, the target takes 1d10 Necrotic damage, and it can't regain Hit Points until the end of your next turn.\nCantrip Upgrade. The damage increases by 1d10 when you reach levels 5 (2d10), 11 (3d10), and 17 (4d10).",
    "color": "#6b8f5a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 10,
            "flat": 0,
            "type": "Necrotic"
          }
        ]
      },
      {
        "kind": "text",
        "text": "On a hit the target can’t regain Hit Points until the end of the caster’s next turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Dancing Lights",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create up to four torch-size lights within range, making them appear as torches, lanterns, or glowing orbs that hover for the duration. Alternatively, you combine the four lights into one glowing Medium form that is vaguely humanlike. Whichever form you choose, each light sheds Dim Light in a 10 foot radius.\nAs a Bonus Action, you can move the lights up to 60 feet to a space within range. A light must be within 20 feet of another light created by this spell, and a light vanishes if it exceeds the spell's range.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of phosphorus",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster places up to four lights, each shedding Dim Light in a 10-foot radius, and moves them up to 60 feet as a Bonus Action. The GM applies it."
      }
    ]
  },
  {
    "name": "Elementalism",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You exert control over the elements, creating one of the following effects within range.\nBeckon Air. You create a breeze strong enough to ripple cloth, stir dust, rustle leaves, and close open doors and shutters, all in a 5-foot Cube. Doors and shutters being held open by someone or something aren't affected.\nBeckon Earth. You create a thin shroud of dust or sand that covers surfaces in a 5-foot-square area, or you cause a single word to appear in your handwriting in a patch of dirt or sand.\nBeckon Fire. You create a thin cloud of harmless embers and colored, scented smoke in a 5-foot Cube. You choose the color and scent, and the embers can light candles, torches, or lamps in that area. The smoke's scent lingers for 1 minute.\nBeckon Water. You create a spray of cool mist that lightly dampens creatures and objects in a 5-foot Cube. Alternatively, you create 1 cup of clean water either in an open container or on a surface, and the water evaporates in 1 minute.\nSculpt Element. You cause dirt, sand, fire, smoke, mist, or water that can fit in a 1-foot Cube to assume a crude shape (such as that of a creature) for 1 hour.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Guidance",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "You touch a willing creature and choose a skill. Until the spell ends, the creature adds 1d4 to any ability check using the chosen skill.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends, the creature adds 1d4 to any ability check using the skill the caster chose. The GM applies it."
      }
    ]
  },
  {
    "name": "Light",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch one Large or smaller object that isn't being worn or carried by someone else. Until the spell ends, the object sheds Bright Light in a 20-foot radius and Dim Light for an additional 20 feet. The light can be colored as you like.\nCovering the object with something opaque blocks the light. The spell ends if you cast it again.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a firefly or phosphorescent moss",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The touched object sheds Bright Light in a 20-foot radius and Dim Light for an additional 20 feet. The GM applies it."
      }
    ]
  },
  {
    "name": "Message",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You point toward a creature within range and whisper a message. The target (and only the target) hears the message and can reply in a whisper that only you can hear.\nYou can cast this spell through solid objects if you are familiar with the target and know it is beyond the barrier. Magical silence; 1 foot of stone, metal, or wood; or a thin sheet of lead blocks the spell.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a copper wire",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ]
  },
  {
    "name": "Poison Spray",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Necromancy",
    "classes": [
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You spray toxic mist at a creature within range. Make a ranged spell attack against the target. On a hit, the target takes 1d12 Poison damage.\nCantrip Upgrade. The damage increases by 1d12 when you reach levels 5 (2d12), 11 (3d12), and 17 (4d12).",
    "color": "#8fbf3f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 12,
            "flat": 0,
            "type": "Poison"
          }
        ]
      }
    ]
  },
  {
    "name": "Produce Flame",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Conjuration",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A flickering flame appears in your hand and remains there for the duration. While there, the flame emits no heat and ignites nothing, and it sheds Bright Light in a 20-foot radius and Dim Light for an additional 20 feet. The spell ends if you cast it again.\nUntil the spell ends, you can take a Magic action to hurl fire at a creature or an object within 60 feet of you. Make a ranged spell attack. On a hit, the target takes 1d8 Fire damage.\nCantrip Upgrade. The damage increases by 1d8 when you reach levels 5 (2d8), 11 (3d8), and 17 (4d8).",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {
      "custom": "produce-flame",
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ]
      },
      {
        "kind": "text",
        "text": "It stays in the caster’s hand for 10 minutes. Hurl fire from the cast panel at a creature within 60 ft: a ranged spell attack, taking an action each time; using it does not end the spell.",
        "legacy": {
          "heldAction": {
            "label": "Hurl fire",
            "verb": "hurls fire with",
            "rangeFt": 60,
            "minutes": 10,
            "endsOnUse": false,
            "sameTurnFree": false
          }
        }
      },
      {
        "kind": "text",
        "text": "The caster sheds bright light in a 20-foot radius and dim light for an additional 20 feet while the spell lasts.",
        "legacy": {
          "light": {
            "on": "caster",
            "brightFt": 20,
            "dimFt": 40
          }
        }
      }
    ]
  },
  {
    "name": "Resistance",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "You touch a willing creature and choose a damage type: Acid, Bludgeoning, Cold, Fire, Lightning, Necrotic, Piercing, Poison, Radiant, Slashing, or Thunder. When the creature takes damage of the chosen type before the spell ends, the creature reduces the total damage taken by 1d4. A creature can benefit from this spell only once per turn.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "When the creature takes damage of the type the caster chose, it reduces the total by 1d4, once per turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Shillelagh",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A Club or Quarterstaff you are holding is imbued with nature's power. For the duration, you can use your spellcasting ability instead of Strength for the attack and damage rolls of melee attacks using that weapon, and the weapon's damage die becomes a d8. If the attack deals damage, it can be Force damage or the weapon's normal damage type (your choice).\nThe spell ends early if you cast it again or if you let go of the weapon.\nCantrip Upgrade. The damage die changes when you reach levels 5 (d10), 11 (d12), and 17 (2d6).",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "mistletoe",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The Club or Quarterstaff uses the caster’s spellcasting ability for attack and damage rolls and deals Force or its normal type; its damage die is a d8, a d10 at level 5, a d12 at 11 and 2d6 at 17. The GM applies it."
      }
    ]
  },
  {
    "name": "Shocking Grasp",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Lightning springs from you to a creature that you try to touch. Make a melee spell attack against the target. On a hit, the target takes 1d8 Lightning damage, and it can't make Opportunity Attacks until the start of its next turn.\nCantrip Upgrade. The damage increases by 1d8 when you reach levels 5 (2d8), 11 (3d8), and 17 (4d8).",
    "color": "#7fa8ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Lightning"
          }
        ]
      },
      {
        "kind": "text",
        "text": "On a hit the target can’t make Opportunity Attacks until the start of its next turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Sorcerous Burst",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Sorcerer"
    ],
    "subclasses": [],
    "description": "You cast sorcerous energy at one creature or object within range. Make a ranged spell attack against the target. On a hit, the target takes 1d8 damage of a type you choose: Acid, Cold, Fire, Lightning, Poison, Psychic, or Thunder.\nIf you roll an 8 on a d8 for this spell, you can roll another d8, and add it to the damage. When you cast this spell, the maximum number of these d8s you can add to the spell's damage equals your spellcasting ability modifier.\nCantrip Upgrade. The damage increases by 1d8 when you reach levels 5 (2d8), 11 (3d8), and 17 (4d8).",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ]
      },
      {
        "kind": "text",
        "text": "Choose the damage type (Acid, Cold, Fire, Lightning, Poison, Psychic or Thunder): set it on the spell before casting. Each 8 rolled on a d8 adds another d8, up to the caster’s spellcasting ability modifier in extra dice. The GM applies it."
      }
    ]
  },
  {
    "name": "Spare the Dying",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "Choose a creature within range that has 0 Hit Points and isn't dead. The creature becomes Stable.\nCantrip Upgrade. The range doubles when you reach levels 5 (30 feet), 11 (60 feet), and 17 (120 feet).",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 15,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature at 0 hit points that is not dead becomes stable. Applied when cast.",
        "legacy": {
          "stabilizes": true
        }
      },
      {
        "kind": "text",
        "text": "The range doubles at caster levels 5 (30 feet), 11 (60 feet) and 17 (120 feet). The GM applies it."
      }
    ]
  },
  {
    "name": "Starry Wisp",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Druid"
    ],
    "subclasses": [],
    "description": "You launch a mote of light at one creature or object within range. Make a ranged spell attack against the target. On a hit, the target takes 1d8 Radiant damage, and until the end of your next turn, it emits Dim Light in a 10-foot radius and can't benefit from the Invisible condition.\nCantrip Upgrade. The damage increases by 1d8 when you reach levels 5 (2d8), 11 (3d8), and 17 (4d8).",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Radiant"
          }
        ]
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "suppress",
            "suppress": "invisibility"
          },
          "expiresIn": 1,
          "concentration": false
        }
      },
      {
        "kind": "text",
        "text": "Until the end of the caster’s next turn the target emits Dim Light in a 10-foot radius. The GM applies it."
      }
    ]
  },
  {
    "name": "Thaumaturgy",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Transmutation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You manifest a minor wonder within range. You create one of the effects below within range. If you cast this spell multiple times, you can have up to three of its 1-minute effects active at a time.\nAltered Eyes. You alter the appearance of your eyes for 1 minute.\nBooming Voice. Your voice booms up to three times as loud as normal for 1 minute. For the duration, you have Advantage on Charisma (Intimidation) checks.\nFire Play. You cause flames to flicker, brighten, dim, or change color for 1 minute.\nInvisible Hand. You instantaneously cause an unlocked door or window to fly open or slam shut.\nPhantom Sound. You create an instantaneous sound that originates from a point of your choice within range, such as a rumble of thunder, the cry of a raven, or ominous whispers.\nTremors. You cause harmless tremors in the ground for 1 minute.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster picks one of the six wonders; with Booming Voice the caster has Advantage on Charisma (Intimidation) checks for 1 minute. The GM applies it."
      }
    ]
  },
  {
    "name": "True Strike",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Guided by a flash of magical insight, you make one attack with the weapon used in the spell's casting. The attack uses your spellcasting ability for the attack and damage rolls instead of using Strength or Dexterity. If the attack deals damage, it can be Radiant damage or the weapon's normal damage type (your choice).\nCantrip Upgrade. Whether you deal Radiant damage or the weapon's normal damage type, the attack deals extra Radiant damage when you reach levels 5 (1d6), 11 (2d6), and 17 (3d6).",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a weapon with which you have proficiency and that is worth 1+ CP",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster makes one attack with the weapon used in the casting, using the spellcasting ability for attack and damage; it can deal Radiant damage; extra Radiant damage of 1d6 at level 5, 2d6 at 11 and 3d6 at 17. The GM applies it."
      }
    ]
  },
  {
    "name": "Vicious Mockery",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 0,
    "school": "Enchantment",
    "classes": [
      "Bard"
    ],
    "subclasses": [],
    "description": "You unleash a string of insults laced with subtle enchantments at one creature you can see or hear within range. The target must succeed on a Wisdom saving throw or take 1d6 Psychic damage and have Disadvantage on the next attack roll it makes before the end of its next turn.\nCantrip Upgrade. The damage increases by 1d6 when you reach levels 5 (2d6), 11 (3d6), and 17 (4d6).",
    "color": "#d67fb0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 6,
            "flat": 0,
            "type": "Psychic"
          }
        ]
      },
      {
        "kind": "status",
        "condition": "",
        "attackAdv": "disadv",
        "turns": 1
      }
    ]
  },
  {
    "name": "Animal Friendship",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Target a Beast that you can see within range. The target must succeed on a Wisdom saving throw or have the Charmed condition for the duration. If you or one of your allies deals damage to the target, the spells ends.\nUsing a Higher-Level Spell Slot. You can target one additional Beast for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a morsel of food",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "beast",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 14400
      },
      {
        "kind": "text",
        "text": "The spell ends if the caster or an ally deals damage to the target. The GM applies it."
      }
    ]
  },
  {
    "name": "Bane",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric",
      "Warlock"
    ],
    "subclasses": [],
    "description": "Up to three creatures of your choice that you can see within range must each make a Charisma saving throw. Whenever a target that fails this save makes an attack roll or a saving throw before the spell ends, the target must subtract 1d4 from the attack roll or save.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of blood",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "cha",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attack"
          },
          "effect": {
            "type": "negDie",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "save"
          },
          "effect": {
            "type": "negDie",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      }
    ]
  },
  {
    "name": "Bless",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You bless up to three creatures within range. Whenever a target makes an attack roll or a saving throw before the spell ends, the target adds 1d4 to the attack roll or save.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a Holy Symbol worth 5+ GP",
          "materialItem": {
          "key": "holy-symbol",
          "value": 5,
          "qty": 1
        },
        "goldCost": 5,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "turns": 10
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attack"
          },
          "effect": {
            "type": "die",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "save"
          },
          "effect": {
            "type": "die",
            "dice": {
              "count": 1,
              "sides": 4
            }
          }
        }
      }
    ]
  },
  {
    "name": "Charm Person",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "One Humanoid you can see within range makes a Wisdom saving throw. It does so with Advantage if you or your allies are fighting it. On a failed save, the target has the Charmed condition until the spell ends or until you or your allies damage it. The Charmed creature is Friendly to you. When the spell ends, the target knows it was Charmed by you.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "humanoid",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 600
      },
      {
        "kind": "text",
        "text": "The target saves with Advantage if the caster or allies are fighting it; the charm ends if they damage it. The GM applies it."
      }
    ]
  },
  {
    "name": "Chromatic Orb",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You hurl an orb of energy at a target within range. Choose Acid, Cold, Fire, Lightning, Poison, or Thunder for the type of orb you create, and then make a ranged spell attack against the target. On a hit, the target takes 3d8 damage of the chosen type.\nIf you roll the same number on two or more of the d8s, the orb leaps to a different target of your choice within 30 feet of the target. Make an attack roll against the new target, and make a new damage roll. The orb can't leap again unless you cast the spell with a level 2+ spell slot.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 1. The orb can leap a maximum number of times equal to the level of the slot expended, and a creature can be targeted only once by each casting of this spell.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a diamond worth 50+ GP",
          "materialItem": {
          "key": "diamond",
          "value": 50,
          "qty": 1
        },
        "goldCost": 50,
        "consumed": false
      },
      "range": 90,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "Choose the type (Acid, Cold, Fire, Lightning, Poison or Thunder): set it on the spell before casting. If two or more d8s match, the orb leaps to another target within 30 feet (more leaps with a higher slot); the GM rolls the new attack. The GM applies it."
      }
    ]
  },
  {
    "name": "Color Spray",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You launch a dazzling array of flashing, colorful light. Each creature in a 15-foot Cone originating from you must succeed on a Constitution saving throw or have the Blinded condition until the end of your next turn.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of colorful sand",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cone",
        "size": 15,
        "anchor": "caster"
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Blinded",
        "ability": "con",
        "dc": 0,
        "turns": 1
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Command",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You speak a one-word command to a creature you can see within range. The target must succeed on a Wisdom saving throw or follow the command on its next turn. Choose the command from these options:\nApproach. The target moves toward you by the shortest and most direct route, ending its turn if it moves within 5 feet of you.\nDrop. The target drops whatever it is holding and then ends its turn.\nFlee. The target spends its turn moving away from you by the fastest available means.\nGrovel. The target has the Prone condition and then ends its turn.\nHalt. On its turn, the target doesn't move and takes no action or Bonus Action.\nUsing a Higher-Level Spell Slot. You can affect one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "wis",
        "dc": 0,
        "turns": 1
      },
      {
        "kind": "text",
        "text": "On a failed save the target follows the command on its next turn: Approach, Drop, Flee, Grovel (it has the Prone condition) or Halt. The GM applies it."
      }
    ]
  },
  {
    "name": "Cure Wounds",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A creature you touch regains a number of Hit Points equal to 2d8 plus your spellcasting ability modifier.\nUsing a Higher-Level Spell Slot. The healing increases by 2d8 for each spell slot level above 1.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 2,
        "sides": 8,
        "flat": 0,
        "perSlot": {
          "count": 2,
          "sides": 8
        },
        "healsAnyType": true
      }
    ]
  },
  {
    "name": "Detect Magic",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you sense the presence of magical effects within 30 feet of yourself. If you sense such effects, you can take the Magic action to see a faint aura around any visible creature or object in the area that bears the magic, and if an effect was created by a spell, you learn the spell's school of magic.\nThe spell is blocked by 1 foot of stone, dirt, or wood; 1 inch of metal; or a thin sheet of lead.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Dissonant Whispers",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard"
    ],
    "subclasses": [],
    "description": "One creature of your choice that you can see within range hears a discordant melody in its mind. The target makes a Wisdom saving throw. On a failed save, it takes 3d6 Psychic damage and must immediately use its Reaction, if available, to move as far away from you as it can, using the safest route. On a successful save, the target takes half as much damage only.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 1.",
    "color": "#d67fb0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Psychic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "text",
        "text": "On a failed save the target must use its Reaction, if available, to move as far away from the caster as it can. The GM applies it."
      }
    ]
  },
  {
    "name": "Divine Favor",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "Until the spell ends, your attacks with weapons deal an extra 1d4 Radiant damage on a hit.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends, the caster’s attacks with weapons deal an extra 1d4 Radiant damage on a hit. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Divine Smite",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "The target takes an extra 2d8 Radiant damage from the attack. The damage increases by 1d8 if the target is a Fiend or an Undead.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 1.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 8,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "Cast right after hitting with a melee weapon or an Unarmed Strike; the damage is part of that attack. 1d8 more against a Fiend or an Undead. The GM applies it."
      }
    ]
  },
  {
    "name": "Ensnaring Strike",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Ranger"
    ],
    "subclasses": [],
    "description": "As you hit the target, grasping vines appear on it, and it makes a Strength saving throw. A Large or larger creature has Advantage on this save. On a failed save, the target has the Restrained condition until the spell ends. On a successful save, the vines shrivel away, and the spell ends.\nWhile Restrained, the target takes 1d6 Piercing damage at the start of each of its turns. The target or a creature within reach of it can take an action to make a Strength (Athletics) check against your spell save DC. On a success, the spell ends.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 1.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Restrained",
        "ability": "str",
        "dc": 0,
        "turns": 10,
        "escape": {
          "action": true,
          "ability": "str"
        }
      },
      {
        "kind": "text",
        "text": "Cast right after hitting with a weapon. A Large or larger creature has Advantage on the save. While Restrained it takes 1d6 Piercing damage (1d6 more per slot level above 1) at the start of each of its turns. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The damage increases by 1d6 for each spell slot level above 1. The GM applies it."
    }
  },
  {
    "name": "Entangle",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Grasping plants sprout from the ground in a 20-foot square within range. For the duration, these plants turn the ground in the area into Difficult Terrain. They disappear when the spell ends.\nEach creature (other than you) in the area when you cast the spell must succeed on a Strength saving throw or have the Restrained condition until the spell ends. A Restrained creature can take an action to make a Strength (Athletics) check against your spell save DC. On a success, it frees itself from the grasping plants and is no longer Restrained by them.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Restrained",
        "ability": "str",
        "dc": 0,
        "turns": 10,
        "escape": {
          "action": true,
          "ability": "str"
        }
      },
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      },
      {
        "kind": "text",
        "text": "The caster is not affected. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "False Life",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You gain 2d4 + 4 Temporary Hit Points.\nUsing a Higher-Level Spell Slot. You gain 5 additional Temporary Hit Points for each spell slot level above 1.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of alcohol",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Grants 2d4 + 4 temporary hit points, 5 more per slot level above the spell’s. Applied when cast.",
        "legacy": {
          "grantsTempHp": {
            "count": 2,
            "sides": 4,
            "flat": 4,
            "perSlotFlat": 5
          }
        }
      }
    ],
    "upcast": {
      "note": "You gain 5 additional Temporary Hit Points for each spell slot level above 1. Applied when cast.",
      "none": false
    }
  },
  {
    "name": "Feather Fall",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose up to five falling creatures within range. A falling creature's rate of descent slows to 60 feet per round until the spell ends. If a creature lands before the spell ends, the creature takes no damage from the fall, and the spell ends for that creature.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "when you or a creature you can see within 60 feet of you falls"
      },
      "reactionTrigger": "when you or a creature you can see within 60 feet of you falls",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a small feather or piece of down",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 5,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Each falling creature descends 60 feet per round and takes no damage from the fall when it lands before the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Find Familiar",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You gain the service of a familiar, a spirit that takes an animal form you choose: Bat, Cat, Frog, Hawk, Lizard, Octopus, Owl, Rat, Raven, Spider, Weasel, or another Beast that has a Challenge Rating of 0. Appearing in an unoccupied space within range, the familiar has the statistics of the chosen form (see \"Monsters\"), though it is a Celestial, Fey, or Fiend (your choice) instead of a Beast. Your familiar acts independently of you, but it obeys your commands.\nTelepathic Connection. While your familiar is within 100 feet of you, you can communicate with it telepathically. Additionally, as a Bonus Action, you can see through the familiar's eyes and hear what it hears until the start of your next turn, gaining the benefits of any special senses it has.\nFinally, when you cast a spell with a range of touch, your familiar can deliver the touch. Your familiar must be within 100 feet of you, and it must take a Reaction to deliver the touch when you cast the spell.\nCombat. The familiar is an ally to you and your allies. It rolls its own Initiative and acts on its own turn. A familiar can't attack, but it can take other actions as normal.\nDisappearance of the Familiar. When the familiar drops to 0 Hit Points, it disappears. It reappears after you cast this spell again. As a Magic action, you can temporarily dismiss the familiar to a pocket dimension. Alternatively, you can dismiss it forever. As a Magic action while it is temporarily dismissed, you can cause it to reappear in an unoccupied space within 30 feet of you. Whenever the familiar drops to 0 Hit Points or disappears into the pocket dimension, it leaves behind in its space anything it was wearing or carrying.\nOne Familiar Only. You can't have more than one familiar at a time. If you cast this spell while you have a familiar, you instead cause it to adopt a new eligible form.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "hour",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "burning incense worth 10+ GP, which the spell consumes",
        "materialItem": {
          "key": "incense",
          "value": 10,
          "qty": 1
        },
        "goldCost": 10,
        "consumed": true
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The familiar is the GM’s to place: add the chosen form (Bat, Cat, Frog, Hawk, Lizard, Octopus, Owl, Rat, Raven, Spider, Weasel or another CR 0 Beast) from the bestiary as a Celestial, Fey or Fiend. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Goodberry",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Ten berries appear in your hand and are infused with magic for the duration. A creature can take a Bonus Action to eat one berry. Eating a berry restores 1 Hit Point, and the berry provides enough nourishment to sustain a creature for one day.\nUneaten berries disappear when the spell ends.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a sprig of mistletoe",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Ten berries; eating one takes a Bonus Action, restores 1 Hit Point and feeds a creature for a day; uneaten berries disappear when the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Grease",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Nonflammable grease covers the ground in a 10 foot square centered on a point within range and turns it into Difficult Terrain for the duration.\nWhen the grease appears, each creature standing in its area must succeed on a Dexterity saving throw or have the Prone condition. A creature that enters the area or ends its turn there must also succeed on that save or fall Prone.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of pork rind or butter",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 10
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Prone",
        "ability": "dex",
        "dc": 0,
        "turns": 0
      },
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Healing Word",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "A creature of your choice that you can see within range regains Hit Points equal to 2d4 plus your spellcasting ability modifier.\nUsing a Higher-Level Spell Slot. The healing increases by 2d4 for each spell slot level above 1.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 2,
        "sides": 4,
        "flat": 0,
        "perSlot": {
          "count": 2,
          "sides": 4
        },
        "healsAnyType": true
      }
    ]
  },
  {
    "name": "Heroism",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Paladin"
    ],
    "subclasses": [],
    "description": "A willing creature you touch is imbued with bravery. Until the spell ends, the creature is immune to the Frightened condition and gains Temporary Hit Points equal to your spellcasting ability modifier at the start of each of its turns.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends the creature is immune to the Frightened condition and gains Temporary Hit Points equal to the caster’s spellcasting ability modifier at the start of each of its turns. The GM applies it."
      }
    ]
  },
  {
    "name": "Hex",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Warlock"
    ],
    "subclasses": [],
    "description": "You place a curse on a creature that you can see within range. Until the spell ends, you deal an extra 1d6 Necrotic damage to the target whenever you hit it with an attack roll. Also, choose one ability when you cast the spell. The target has Disadvantage on ability checks made with the chosen ability.\nIf the target drops to 0 Hit Points before this spell ends, you can take a Bonus Action on a later turn to curse a new creature.\nUsing a Higher-Level Spell Slot. Your Concentration can last longer with a spell slot of level 2 (up to 4 hours), 3 to 4 (up to 8 hours), or 5+ (24 hours).",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "the petrified eye of a newt",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster deals an extra 1d6 Necrotic damage to the target on each hit with an attack roll, and the target has Disadvantage on ability checks with the ability the caster chose. When the target drops to 0 Hit Points, a Bonus Action moves the curse. Concentration lasts up to 4 hours with a level 2 slot, 8 hours with 3 to 4, 24 hours with 5+. The GM applies it."
      }
    ],
    "upcast": {
      "note": "Your Concentration can last longer with a spell slot of level 2 (up to 4 hours), 3-4 (up to 8 hours), or 5+ (24 hours). The GM applies it."
    }
  },
  {
    "name": "Hideous Laughter",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "One creature of your choice that you can see within range makes a Wisdom saving throw. On a failed save, it has the Prone and Incapacitated conditions for the duration. During that time, it laughs uncontrollably if it's capable of laughter, and it can't end the Prone condition on itself.\nAt the end of each of its turns and each time it takes damage, it makes another Wisdom saving throw. The target has Advantage on the save if the save is triggered by damage. On a successful save, the spell ends.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tart and a feather",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Incapacitated",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      },
      {
        "kind": "text",
        "text": "The target also has the Prone condition and can’t end it; it also repeats the save, with Advantage, each time it takes damage. The GM applies it."
      }
    ]
  },
  {
    "name": "Hunter's Mark",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Ranger"
    ],
    "subclasses": [],
    "description": "You magically mark one creature you can see within range as your quarry. Until the spell ends, you deal an extra 1d6 Force damage to the target whenever you hit it with an attack roll. You also have Advantage on any Wisdom (Perception or Survival) check you make to find it.\nIf the target drops to 0 Hit Points before this spell ends, you can take a Bonus Action to move the mark to a new creature you can see within range.\nUsing a Higher-Level Spell Slot. Your Concentration can last longer with a spell slot of level 3 to 4 (up to 8 hours) or 5+ (up to 24 hours).",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster deals an extra 1d6 Force damage to the target on each hit with an attack roll and has Advantage on Wisdom (Perception or Survival) checks to find it. When the target drops to 0 Hit Points, a Bonus Action moves the mark. Concentration lasts up to 8 hours with a level 3 to 4 slot, 24 hours with 5+. The GM applies it."
      }
    ],
    "upcast": {
      "note": "Your Concentration can last longer with a spell slot of level 3-4 (up to 8 hours) or 5+ (up to 24 hours). The GM applies it."
    }
  },
  {
    "name": "Ice Knife",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a shard of ice and fling it at one creature within range. Make a ranged spell attack against the target. On a hit, the target takes 1d10 Piercing damage. Hit or miss, the shard then explodes. The target and each creature within 5 feet of it must succeed on a Dexterity saving throw or take 2d6 Cold damage.\nUsing a Higher-Level Spell Slot. The Cold damage increases by 1d6 for each spell slot level above 1.",
    "color": "#c0c0c0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of water or a piece of ice",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 10,
            "flat": 0,
            "type": "Piercing"
          }
        ]
      },
      {
        "kind": "text",
        "text": "Hit or miss, the shard explodes: the target and each creature within 5 feet of it make a Dexterity saving throw or take 2d6 Cold damage (1d6 more per slot level above 1). The GM applies it."
      }
    ],
    "upcast": {
      "note": "The Cold damage increases by 1d6 for each spell slot level above 1. The GM applies it."
    }
  },
  {
    "name": "Inflict Wounds",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Necromancy",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "A creature you touch makes a Constitution saving throw, taking 2d10 Necrotic damage on a failed save or half as much damage on a successful one.\nUsing a Higher-Level Spell Slot. The damage increases by 1d10 for each spell slot level above 1.",
    "color": "#6b8f5a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 10,
            "flat": 0,
            "type": "Necrotic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      }
    ]
  },
  {
    "name": "Jump",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a willing creature. Once on each of its turns until the spell ends, that creature can jump up to 30 feet by spending 10 feet of movement.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Once on each of its turns until the spell ends, the creature can jump up to 30 feet by spending 10 feet of movement. The GM applies it."
      }
    ]
  },
  {
    "name": "Protection from Evil and Good",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, one willing creature you touch is protected against creatures that are Aberrations, Celestials, Elementals, Fey, Fiends, or Undead. The protection grants several benefits. Creatures of those types have Disadvantage on attack rolls against the target. The target also can't be possessed by or gain the Charmed or Frightened conditions from them. If the target is already possessed, Charmed, or Frightened by such a creature, the target has Advantage on any new saving throw against the relevant effect.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a flask of Holy Water worth 25+ GP, which the spell consumes",
        "materialItem": {
          "key": "holy-water",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": true
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Aberrations, Celestials, Elementals, Fey, Fiends and Undead have Disadvantage on attack rolls against the target, and can’t possess it or give it the Charmed or Frightened condition; it has Advantage on a new save against such an effect already on it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Ray of Sickness",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You shoot a greenish ray at a creature within range. Make a ranged spell attack against the target. On a hit, the target takes 2d8 Poison damage and has the Poisoned condition until the end of your next turn.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 1.",
    "color": "#8fbf3f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 8,
            "flat": 0,
            "type": "Poison"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "status",
        "condition": "Poisoned",
        "turns": 1
      }
    ]
  },
  {
    "name": "Sanctuary",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Abjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You ward a creature within range. Until the spell ends, any creature who targets the warded creature with an attack roll or a damaging spell must succeed on a Wisdom saving throw or either choose a new target or lose the attack or spell. This spell doesn't protect the warded creature from areas of effect. The spell ends if the warded creature makes an attack roll, casts a spell, or deals damage.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a shard of glass from a mirror",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature that targets the warded creature with an attack roll or a damaging spell makes a Wisdom saving throw; on a failure it picks a new target or loses the attack or spell. The spell ends if the warded creature makes an attack roll, casts a spell, or deals damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Searing Smite",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Evocation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "As you hit the target, it takes an extra 1d6 Fire damage from the attack. At the start of each of its turns until the spell ends, the target takes 1d6 Fire damage and then makes a Constitution saving throw. On a failed save, the spell continues. On a successful save, the spell ends.\nUsing a Higher-Level Spell Slot. All the damage increases by 1d6 for each spell slot level above 1.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "text",
        "text": "Cast right after hitting with a melee weapon or an Unarmed Strike; the damage is part of that attack. At the start of each of its turns the target takes 1d6 Fire damage (more with a higher slot) and makes a Constitution saving throw; a success ends the spell. The GM applies it."
      }
    ]
  },
  {
    "name": "Sleep",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Each creature of your choice in a 5-foot-radius Sphere centered on a point within range must succeed on a Wisdom saving throw or have the Incapacitated condition until the end of its next turn, at which point it must repeat the save. If the target fails the second save, the target has the Unconscious condition for the duration. The spell ends on a target if it takes damage or someone within 5 feet of it takes an action to shake it out of the spell's effect.\nCreatures that don't sleep, such as elves, or that have Immunity to the Exhaustion condition automatically succeed on saves against this spell.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of sand or rose petals",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 5,
        "exempt": {
          "choose": "any"
        }
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Incapacitated",
        "ability": "wis",
        "dc": 0,
        "turns": 1
      },
      {
        "kind": "text",
        "text": "At the end of its next turn an Incapacitated target repeats the save; on a second failure it has the Unconscious condition for the duration. Damage, or a creature within 5 feet using an action to shake it, ends the spell on it. Creatures that don’t sleep, or are immune to Exhaustion, succeed automatically. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Speak with Animals",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 1,
    "school": "Divination",
    "classes": [
      "Bard",
      "Druid",
      "Ranger",
      "Warlock"
    ],
    "subclasses": [],
    "description": "For the duration, you can comprehend and verbally communicate with Beasts, and you can use any of the Influence action's skill options with them.\nMost Beasts have little to say about topics that don't pertain to survival or companionship, but at minimum, a Beast can give you information about nearby locations and monsters, including whatever it has perceived within the past day.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Acid Arrow",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "A shimmering green arrow streaks toward a target within range and bursts in a spray of acid. Make a ranged spell attack against the target. On a hit, the target takes 4d4 acid damage immediately and 2d4 acid damage at the end of its next turn. On a miss, the arrow splashes the target with acid for half as much of the initial damage and no damage at the end of its next turn.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the damage (both initial and later) increases by 1d4 for each slot level above 2nd.",
    "color": "#8fd14f",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "powdered rhubarb leaf and an adder's stomach",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 4,
            "sides": 4,
            "flat": 0,
            "type": "Acid"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 4
        }
      },
      {
        "kind": "text",
        "text": "On a hit the target takes 2d4 Acid damage more at the end of its next turn (1d4 more per slot level above 2nd); on a miss it takes half the first damage and nothing later. The GM applies it."
      }
    ]
  },
  {
    "name": "Alter Self",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You assume a different form. When you cast the spell, choose one of the following options, the effects of which last for the duration of the spell. While the spell lasts, you can end one option as an action to gain the benefits of a different one.\nAquatic Adaptation. You adapt your body to an aquatic environment, sprouting gills and growing webbing between your fingers. You can breathe underwater and gain a swimming speed equal to your walking speed.\nChange Appearance. You transform your appearance. You decide what you look like, including your height, weight, facial features, sound of your voice, hair length, coloration, and distinguishing characteristics, if any. You can make yourself appear as a member of another race, though none of your statistics change. You also can't appear as a creature of a different size than you, and your basic shape stays the same; if you're bipedal, you can't use this spell to become quadrupedal, for instance. At any time for the duration of the spell, you can use your action to change your appearance in this way again.\nNatural Weapons. You grow claws, fangs, spines, horns, or a different natural weapon of your choice. Your unarmed strikes deal 1d6 bludgeoning, piercing, or slashing damage, as appropriate to the natural weapon you chose, and you are proficient with your unarmed strikes. Finally, the natural weapon is magic and you have a +1 bonus to the attack and damage rolls you make using it.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster picks Aquatic Adaptation, Change Appearance or Natural Weapons (unarmed strikes deal 1d6 and are magic, +1 to attack and damage), and can switch as an action. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Animal Messenger",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "By means of this spell, you use an animal to deliver a message. Choose a Tiny beast you can see within range, such as a squirrel, a blue jay, or a bat. You specify a location, which you must have visited, and a recipient who matches a general description, such as \"a man or woman dressed in the uniform of the town guard\" or \"a red-haired dwarf wearing a pointed hat.\" You also speak a message of up to twenty-five words. The target beast travels for the duration of the spell toward the specified location, covering about 50 miles per 24 hours for a flying messenger, or 25 miles for other animals.\nWhen the messenger arrives, it delivers your message to the creature that you described, replicating the sound of your voice. The messenger speaks only to a creature matching the description you gave. If the messenger doesn't reach its destination before the spell ends, the message is lost, and the beast makes its way back to where you cast this spell.\nUsing a Higher-Level Spell Slot. If you cast this spell using a spell slot of 3nd level or higher, the duration of the spell increases by 48 hours for each slot level above 2nd.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a morsel of food",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A Tiny beast carries a message of up to 25 words toward a place the caster has visited, 50 miles a day flying or 25 otherwise. The GM applies it."
      }
    ],
    "upcast": {
      "note": "If you cast this spell using a spell slot of 3nd level or higher, the duration of the spell increases by 48 hours for each slot level above 2nd. The GM applies it."
    }
  },
  {
    "name": "Arcane Lock",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a closed door, window, gate, chest, or other entryway, and it becomes locked for the duration. You and the creatures you designate when you cast this spell can open the object normally. You can also set a password that, when spoken within 5 feet of the object, suppresses this spell for 1 minute. Otherwise, it is impassable until it is broken or the spell is dispelled or suppressed. Casting knock on the object suppresses arcane lock for 10 minutes.\nWhile affected by this spell, the object is more difficult to break or force open; the DC to break it or pick any locks on it increases by 10.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "gold dust worth at least 25 gp, which the spell consumes",
        "materialItem": {
          "key": "gold-dust",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The object is locked for the caster and creatures they name; the DC to break it or pick its locks rises by 10; Knock suppresses it for 10 minutes. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Arcanist's Magic Aura",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You place an illusion on a creature or an object you touch so that divination spells reveal false information about it. The target can be a willing creature or an object that isn't being carried or worn by another creature.\nWhen you cast the spell, choose one or both of the following effects. The effect lasts for the duration. If you cast this spell on the same creature or object every day for 30 days, placing the same effect on it each time, the illusion lasts until it is dispelled.\nFalse Aura. You change the way the target appears to spells and magical effects, such as detect magic, that detect magical auras. You can make a nonmagical object appear magical, a magical object appear nonmagical, or change the object's magical aura so that it appears to belong to a specific school of magic that you choose. When you use this effect on an object, you can make the false magic apparent to any creature that handles the item.\nMask. You change the way the target appears to spells and magical effects that detect creature types, such as a paladin's Divine Sense or the trigger of a symbol spell. You choose a creature type and other spells and magical effects treat the target as if it were a creature of that type or of that alignment.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small square of silk",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "False Aura or Mask (or both), for divination spells: the GM answers detections with the false information. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Augury",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "By casting gem-inlaid sticks, rolling dragon bones, laying out ornate cards, or employing some other divining tool, you receive an omen from an otherworldly entity about the results of a specific course of action that you plan to take within the next 30 minutes. The GM chooses from the following possible omens:\nWeal, for good results\nWoe, for bad results\nWeal and woe, for both good and bad results\nNothing, for results that aren't especially good or bad\nThe spell doesn't take into account any possible circumstances that might change the outcome, such as the casting of additional spells or the loss or gain of a companion.\nIf you cast the spell two or more times before completing your next long rest, there is a cumulative 25 percent chance for each casting after the first that you get a random reading. The GM makes this roll in secret.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "specially marked sticks, bones, or similar tokens worth at least 25 gp",
        "materialItem": {
          "key": "divination-tokens",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The GM chooses the omen: Weal, Woe, Weal and woe, or Nothing; each casting after the first before a long rest has a cumulative 25 percent chance of a random reading, rolled in secret. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Barkskin",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a willing creature. Until the spell ends, the target's skin has a rough, bark-like appearance, and the target's AC can't be less than 16, regardless of what kind of armor it is wearing.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a handful of oak bark",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends the creature’s AC can’t be less than 16. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Blindness/Deafness",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Necromancy",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You can blind or deafen a foe. Choose one creature that you can see within range to make a Constitution saving throw. If it fails, the target is either blinded or deafened (your choice) for the duration. At the end of each of its turns, the target can make a Constitution saving throw. On a success, the spell ends.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, you can target one additional creature for each slot level above 2nd.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Blinded",
        "ability": "con",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the CON save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "con"
          }
        }
      },
      {
        "kind": "text",
        "text": "Blinded is the default: for Deafened, set the condition on the spell before casting. The GM applies it."
      }
    ]
  },
  {
    "name": "Blur",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Your body becomes blurred, shifting and wavering to all who can see you. For the duration, any creature has disadvantage on attack rolls against you. An attacker is immune to this effect if it doesn't rely on sight, as with blindsight, or can see through illusions, as with truesight.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "disadv"
          }
        }
      },
      {
        "kind": "text",
        "text": "An attacker with blindsight or truesight is not affected. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Branding Smite",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "The next time you hit a creature with a weapon attack before this spell ends, the weapon gleams with astral radiance as you strike. The attack deals an extra 2d6 radiant damage to the target, which becomes visible if it's invisible, and the target sheds dim light in a 5-foot radius and can't become invisible until the spell ends.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the extra damage increases by 1d6 for each slot level above 2nd.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 6,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "text",
        "text": "Cast before the hit: the damage is added to the next weapon hit. Until the spell ends the target sheds dim light in a 5-foot radius and can’t become invisible. The GM applies it."
      }
    ]
  },
  {
    "name": "Calm Emotions",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric"
    ],
    "subclasses": [],
    "description": "You attempt to suppress strong emotions in a group of people. Each humanoid in a 20-foot radius sphere centered on a point you choose within range must make a Charisma saving throw; a creature can choose to fail this saving throw if it wishes. If a creature fails its saving throw, choose one of the following two effects.\nYou can suppress any effect causing a target to be charmed or frightened. When this spell ends, any suppressed effect resumes, provided that its duration has not expired in the meantime.\nAlternatively, you can make a target indifferent about creatures of your choice that it is hostile toward. This indifference ends if the target is attacked or harmed by a spell or if it witnesses any of its friends being harmed. When the spell ends, the creature becomes hostile again, unless the GM rules otherwise.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "cha",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "Only humanoids are affected, and one can choose to fail. On a failure the caster suppresses charm and fear on it, or makes it indifferent to creatures it is hostile toward. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Continual Flame",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A flame, equivalent in brightness to a torch, springs forth from an object that you touch. The effect looks like a regular flame, but it creates no heat and doesn't use oxygen. A continual flame can be covered or hidden but not smothered or quenched.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "ruby dust worth 50 gp, which the spell consumes",
        "materialItem": {
          "key": "ruby-dust",
          "value": 50,
          "qty": 1
        },
        "goldCost": 50,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A flame as bright as a torch springs from the touched object; it gives no heat and can’t be smothered. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Darkvision",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a willing creature to grant it the ability to see in the dark. For the duration, that creature has darkvision out to a range of 60 feet.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "either a pinch of dried carrot or an agate",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has darkvision out to 60 feet for the duration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Detect Thoughts",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you can read the thoughts of certain creatures. When you cast the spell and as your action on each turn until the spell ends, you can focus your mind on any one creature that you can see within 30 feet of you. If the creature you choose has an Intelligence of 3 or lower or doesn't speak any language, the creature is unaffected.\nYou initially learn the surface thoughts of the creature-what is most on its mind in that moment. As an action, you can either shift your attention to another creature's thoughts or attempt to probe deeper into the same creature's mind. If you probe deeper, the target must make a Wisdom saving throw. If it fails, you gain insight into its reasoning (if any), its emotional state, and something that looms large in its mind (such as something it worries over, loves, or hates). If it succeeds, the spell ends. Either way, the target knows that you are probing into its mind, and unless you shift your attention to another creature's thoughts, the creature can use its action on its turn to make an Intelligence check contested by your Intelligence check; if it succeeds, the spell ends.\nQuestions verbally directed at the target creature naturally shape the course of its thoughts, so this spell is particularly effective as part of an interrogation.\nYou can also use this spell to detect the presence of thinking creatures you can't see. When you cast the spell or as your action during the duration, you can search for thoughts within 30 feet of you. The spell can penetrate barriers, but 2 feet of rock, 2 inches of any metal other than lead, or a thin sheet of lead blocks you. You can't detect a creature with an Intelligence of 3 or lower or one that doesn't speak any language.\nOnce you detect the presence of a creature in this way, you can read its thoughts for the rest of the duration as described above, even if you can't see it, but it must still be within range.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a copper piece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster reads surface thoughts of a creature within 30 feet; probing deeper calls for a Wisdom saving throw, and a success ends the spell. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Enhance Ability",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Sorcerer"
    ],
    "subclasses": [],
    "description": "You touch a creature and bestow upon it a magical enhancement. Choose one of the following effects; the target gains that effect until the spell ends.\nBear's Endurance. The target has advantage on Constitution checks. It also gains 2d6 temporary hit points, which are lost when the spell ends.\nBull's Strength. The target has advantage on Strength checks, and his or her carrying capacity doubles.\nCat's Grace. The target has advantage on Dexterity checks. It also doesn't take damage from falling 20 feet or less if it isn't incapacitated.\nEagle's Splendor. The target has advantage on Charisma checks.\nFox's Cunning. The target has advantage on Intelligence checks.\nOwl's Wisdom. The target has advantage on Wisdom checks.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, you can target one additional creature for each slot level above 2nd.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "fur or a feather from a beast",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster picks Bear’s Endurance (advantage on Constitution checks and 2d6 temporary hit points), Bull’s Strength, Cat’s Grace, Eagle’s Splendor, Fox’s Cunning or Owl’s Wisdom: advantage on checks with that ability. The GM applies it."
      }
    ]
  },
  {
    "name": "Enlarge/Reduce",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You cause a creature or an object you can see within range to grow larger or smaller for the duration. Choose either a creature or an object that is neither worn nor carried. If the target is unwilling, it can make a Constitution saving throw. On a success, the spell has no effect.\nIf the target is a creature, everything it is wearing and carrying changes size with it. Any item dropped by an affected creature returns to normal size at once.\nEnlarge. The target's size doubles in all dimensions, and its weight is multiplied by eight. This growth increases its size by one category - from Medium to Large, for example. If there isn't enough room for the target to double its size, the creature or object attains the maximum possible size in the space available. Until the spell ends, the target also has advantage on Strength checks and Strength saving throws. The target's weapons also grow to match its new size. While these weapons are enlarged, the target's attacks with them deal 1d4 extra damage.\nReduce. The target's size is halved in all dimensions, and its weight is reduced to one-eighth of normal. This reduction decreases its size by one category-from Medium to Small, for example. Until the spell ends, the target also has disadvantage on Strength checks and Strength saving throws. The target's weapons also shrink to match its new size. While these weapons are reduced, the target's attacks with them deal 1d4 less damage (this can't reduce the damage below 1).",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of powdered iron",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "An unwilling target makes a Constitution saving throw. Enlarge: size one category larger, advantage on Strength checks and saves, weapon attacks deal 1d4 extra. Reduce: one smaller, disadvantage on them, 1d4 less damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Enthrall",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Warlock"
    ],
    "subclasses": [],
    "description": "You weave a distracting string of words, causing creatures of your choice that you can see within range and that can hear you to make a Wisdom saving throw. Any creature that can't be charmed succeeds on this saving throw automatically, and if you or your companions are fighting a creature, it has advantage on the save. On a failed save, the target has disadvantage on Wisdom (Perception) checks made to perceive any creature other than you until the spell ends or until the target can no longer hear you. The spell ends if you are incapacitated or can no longer speak.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 20,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "Any number of creatures the caster can see in range (the cast panel takes up to 20). A creature that can’t be charmed succeeds, and one the party is fighting has advantage. On a failure it has disadvantage on Wisdom (Perception) checks to notice anyone but the caster. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Find Steed",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "You summon a spirit that assumes the form of an unusually intelligent, strong, and loyal steed, creating a long-lasting bond with it. Appearing in an unoccupied space within range, the steed takes on a form that you choose: a warhorse, a pony, a camel, an elk, or a mastiff. (Your GM might allow other animals to be summoned as steeds.) The steed has the statistics of the chosen form, though it is a celestial, fey, or fiend (your choice) instead of its normal type. Additionally, if your steed has an Intelligence of 5 or less, its Intelligence becomes 6, and it gains the ability to understand one language of your choice that you speak.\nYour steed serves you as a mount, both in combat and out, and you have an instinctive bond with it that allows you to fight as a seamless unit. While mounted on your steed, you can make any spell you cast that targets only you also target your steed.\nWhen the steed drops to 0 hit points, it disappears, leaving behind no physical form. You can also dismiss your steed at any time as an action, causing it to disappear. In either case, casting this spell again summons the same steed, restored to its hit point maximum.\nWhile your steed is within 1 mile of you, you can communicate with each other telepathically.\nYou can't have more than one steed bonded by this spell at a time. As an action, you can release the steed from its bond at any time, causing it to disappear.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 10,
        "unit": "minutes",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The steed is the GM’s to place: add the chosen form (warhorse, pony, camel, elk or mastiff) from the bestiary as a celestial, fey or fiend. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Find Traps",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You sense the presence of any trap within range that is within line of sight. A trap, for the purpose of this spell, includes anything that would inflict a sudden or unexpected effect you consider harmful or undesirable, which was specifically intended as such by its creator. Thus, the spell would sense an area affected by the alarm spell, a glyph of warding, or a mechanical pit trap, but it would not reveal a natural weakness in the floor, an unstable ceiling, or a hidden sinkhole.\nThis spell merely reveals that a trap is present.\nYou don't learn the location of each trap, but you do learn the general nature of the danger posed by a trap you sense.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Flame Blade",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "You evoke a fiery blade in your free hand. The blade is similar in size and shape to a scimitar, and it lasts for the duration. If you let go of the blade, it disappears, but you can evoke the blade again as a bonus action.\nYou can use your action to make a melee spell attack with the fiery blade. On a hit, the target takes 3d6 fire damage.\nThe flaming blade sheds bright light in a 10-foot radius and dim light for an additional 10 feet.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for every two slot levels above 2nd.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "leaf of sumac",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ]
      },
      {
        "kind": "text",
        "text": "On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose \"Attack again\" when casting it.",
        "legacy": {
          "repeatableWhileConcentrating": true
        }
      },
      {
        "kind": "text",
        "text": "The caster sheds bright light in a 10-foot radius and dim light for an additional 10 feet while the spell lasts.",
        "legacy": {
          "light": {
            "on": "caster",
            "brightFt": 10,
            "dimFt": 20
          }
        }
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for every two slot levels above 2nd. The GM applies it."
    }
  },
  {
    "name": "Flaming Sphere",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A 5-foot diameter sphere of fire appears in an unoccupied space of your choice within range and lasts for the duration. Any creature that ends its turn within 5 feet of the sphere must make a Dexterity saving throw. The creature takes 2d6 fire damage on a failed save, or half as much damage on a successful one.\nAs a bonus action, you can move the sphere up to 30 feet. If you ram the sphere into a creature, that creature must make the saving throw against the sphere's damage, and the sphere stops moving this turn.\nWhen you move the sphere, you can direct it over barriers up to 5 feet tall and jump it across pits up to 10 feet wide. The sphere ignites flammable objects not being worn or carried, and it sheds bright light in a 20-foot radius and dim light for an additional 20 feet.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d6 for each slot level above 2nd.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of tallow, a pinch of brimstone, and a dusting of powdered iron",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 5
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "hazard",
        "turns": 10,
        "onEntry": false,
        "perTurn": false,
        "endTurn": true
      },
      {
        "kind": "text",
        "text": "The sphere hurts a creature that ends its turn within 5 feet of it; a bonus action moves it 30 feet, and ramming a creature makes it save. It hurts nobody when it appears: leave the zone without rolling for anyone in it. The GM applies it."
      }
    ]
  },
  {
    "name": "Gentle Repose",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a corpse or other remains. For the duration, the target is protected from decay and can't become undead.\nThe spell also effectively extends the time limit on raising the target from the dead, since days spent under the influence of this spell don't count against the time limit of spells such as raise dead.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of salt and one copper piece placed on each of the corpse's eyes, which must remain there for the duration",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Gust of Wind",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A line of strong wind 60 feet long and 10 feet wide blasts from you in a direction you choose for the spell's duration. Each creature that starts its turn in the line must succeed on a Strength saving throw or be pushed 15 feet away from you in a direction following the line.\nAny creature in the line must spend 2 feet of movement for every 1 foot it moves when moving closer to you.\nThe gust disperses gas or vapor, and it extinguishes candles, torches, and similar unprotected flames in the area. It causes protected flames, such as those of lanterns, to dance wildly and has a 50 percent chance to extinguish them.\nAs a bonus action on each of your turns before the spell ends, you can change the direction in which the line blasts from you.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a legume seed",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 60,
        "width": 10,
        "anchor": "caster"
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature that starts its turn in the line makes a Strength saving throw or is pushed 15 feet away; moving toward the caster costs double; a bonus action turns the line. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Heat Metal",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid"
    ],
    "subclasses": [],
    "description": "Choose a manufactured metal object, such as a metal weapon or a suit of heavy or medium metal armor, that you can see within range. You cause the object to glow red-hot. Any creature in physical contact with the object takes 2d8 fire damage when you cast the spell. Until the spell ends, you can use a bonus action on each of your subsequent turns to cause this damage again.\nIf a creature is holding or wearing the object and takes the damage from it, the creature must succeed on a Constitution saving throw or drop the object if it can. If it doesn't drop the object, it has disadvantage on attack rolls and ability checks until the start of your next turn.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d8 for each slot level above 2nd.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a piece of iron and a flame",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 8,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "A creature holding or wearing the object makes a Constitution saving throw or drops it; if it doesn’t, it has disadvantage on attack rolls and ability checks until the start of the caster’s next turn. A bonus action on later turns deals the damage again. The GM applies it."
      }
    ]
  },
  {
    "name": "Invisibility",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A creature you touch becomes invisible until the spell ends. Anything the target is wearing or carrying is invisible as long as it is on the target's person. The spell ends for a target that attacks or casts a spell.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, you can target one additional creature for each slot level above 2nd.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "an eyelash encased in gum arabic",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Invisible",
        "turns": 600
      },
      {
        "kind": "text",
        "text": "The spell ends for a target that attacks or casts a spell. The GM applies it."
      }
    ]
  },
  {
    "name": "Knock",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose an object that you can see within range. The object can be a door, a box, a chest, a set of manacles, a padlock, or another object that contains a mundane or magical means that prevents access.\nA target that is held shut by a mundane lock or that is stuck or barred becomes unlocked, unstuck, or unbarred. If the object has multiple locks, only one of them is unlocked.\nIf you choose a target that is held shut with arcane lock, that spell is suppressed for 10 minutes, during which time the target can be opened and shut normally.\nWhen you cast the spell, a loud knock, audible from as far away as 300 feet, emanates from the target object.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "One lock, bar or seal on the object opens (Arcane Lock is suppressed for 10 minutes), with a knock heard 300 feet away. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Lesser Restoration",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a creature and can end either one disease or one condition afflicting it. The condition can be blinded, deafened, paralyzed, or poisoned.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster ends one disease, or one of blinded, deafened, paralyzed or poisoned, on the creature: remove it from its conditions. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Levitate",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "One creature or loose object of your choice that you can see within range rises vertically, up to 20 feet, and remains suspended there for the duration. The spell can levitate a target that weighs up to 500 pounds. An unwilling creature that succeeds on a Constitution saving throw is unaffected.\nThe target can move only by pushing or pulling against a fixed object or surface within reach (such as a wall or a ceiling), which allows it to move as if it were climbing. You can change the target's altitude by up to 20 feet in either direction on your turn. If you are the target, you can move up or down as part of your move. Otherwise, you can use your action to move the target, which must remain within the spell's range.\nWhen the spell ends, the target floats gently to the ground if it is still aloft.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "either a small leather loop or a piece of golden wire bent into a cup shape with a long shank on one end",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The target rises up to 20 feet and hangs there; an unwilling creature that succeeds on a Constitution saving throw is unaffected. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Locate Animals or Plants",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Describe or name a specific kind of beast or plant. Concentrating on the voice of nature in your surroundings, you learn the direction and distance to the closest creature or plant of that kind within 5 miles, if any are present.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fur from a bloodhound",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Locate Object",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Describe or name an object that is familiar to you. You sense the direction to the object's location, as long as that object is within 1,000 feet of you. If the object is in motion, you know the direction of its movement.\nThe spell can locate a specific object known to you, as long as you have seen it up close-within 30 feet-at least once. Alternatively, the spell can locate the nearest object of a particular kind, such as a certain kind of apparel, jewelry, furniture, tool, or weapon.\nThis spell can't locate an object if any thickness of lead, even a thin sheet, blocks a direct path between you and the object.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a forked twig",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Magic Mouth",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You implant a message within an object in range, a message that is uttered when a trigger condition is met. Choose an object that you can see and that isn't being worn or carried by another creature. Then speak the message, which must be 25 words or less, though it can be delivered over as long as 10 minutes. Finally, determine the circumstance that will trigger the spell to deliver your message.\nWhen that circumstance occurs, a magical mouth appears on the object and recites the message in your voice and at the same volume you spoke. If the object you chose has a mouth or something that looks like a mouth (for example, the mouth of a statue), the magical mouth appears there so that the words appear to come from the object's mouth. When you cast this spell, you can have the spell end after it delivers its message, or it can remain and repeat its message whenever the trigger occurs.\nThe triggering circumstance can be as general or as detailed as you like, though it must be based on visual or audible conditions that occur within 30 feet of the object. For example, you could instruct the mouth to speak when any creature moves within 30 feet of the object or when a silver bell rings within 30 feet of it.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small bit of honeycomb and jade dust worth at least 10 gp, which the spell consumes",
        "materialItem": {
          "key": "jade-dust",
          "value": 10,
          "qty": 1
        },
        "goldCost": 10,
        "consumed": true
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Magic Weapon",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Paladin",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a nonmagical weapon. Until the spell ends, that weapon becomes a magic weapon with a +1 bonus to attack rolls and damage rolls.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, the bonus increases to +2. When you use a spell slot of 6th level or higher, the bonus increases to +3.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The weapon is magic, with +1 to attack and damage rolls (+2 with a 4th or 5th level slot, +3 with 6th or higher). The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 4th level or higher, the bonus increases to +2. When you use a spell slot of 6th level or higher, the bonus increases to +3. The GM applies it."
    }
  },
  {
    "name": "Mirror Image",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Three illusory duplicates of yourself appear in your space. Until the spell ends, the duplicates move with you and mimic your actions, shifting position so it's impossible to track which image is real. You can use your action to dismiss the illusory duplicates.\nEach time a creature targets you with an attack during the spell's duration, roll a d20 to determine whether the attack instead targets one of your duplicates.\nIf you have three duplicates, you must roll a 6 or higher to change the attack's target to a duplicate. With two duplicates, you must roll an 8 or higher. With one duplicate, you must roll an 11 or higher.\nA duplicate's AC equals 10 + your Dexterity modifier. If an attack hits a duplicate, the duplicate is destroyed. A duplicate can be destroyed only by an attack that hits it. It ignores all other damage and effects. The spell ends when all three duplicates are destroyed.\nA creature is unaffected by this spell if it can't see, if it relies on senses other than sight, such as blindsight, or if it can perceive illusions as false, as with truesight.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Three duplicates: when a creature attacks the caster, roll a d20 (6 or higher with three, 8 with two, 11 with one) to hit a duplicate instead; a duplicate has AC 10 + the caster’s Dexterity modifier. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Pass without Trace",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A veil of shadows and silence radiates from you, masking you and your companions from detection. For the duration, each creature you choose within 30 feet of you (including you) has a +10 bonus to Dexterity (Stealth) checks and can't be tracked except by magical means. A creature that receives this bonus leaves behind no tracks or other traces of its passage.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "ashes from a burned leaf of mistletoe and a sprig of spruce",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster and creatures they choose within 30 feet have +10 to Dexterity (Stealth) checks and leave no tracks. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Prayer of Healing",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "Up to six creatures of your choice that you can see within range each regain hit points equal to 2d8 + your spellcasting ability modifier. This spell has no effect on undead or constructs.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the healing increases by 1d8 for each slot level above 2nd.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 10,
        "unit": "minutes",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 6,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 2,
        "sides": 8,
        "flat": 0,
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      }
    ]
  },
  {
    "name": "Protection from Poison",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a creature. If it is poisoned, you neutralize the poison. If more than one poison afflicts the target, you neutralize one poison that you know is present, or you neutralize one at random.\nFor the duration, the target has advantage on saving throws against being poisoned, and it has resistance to poison damage.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The poison ends on the creature; for the duration it has advantage on saves against being poisoned and resistance to poison damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Ray of Enfeeblement",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Necromancy",
    "classes": [
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A black beam of enervating energy springs from your finger toward a creature within range. Make a ranged spell attack against the target. On a hit, the target deals only half damage with weapon attacks that use Strength until the spell ends.\nAt the end of each of the target's turns, it can make a Constitution saving throw against the spell. On a success, the spell ends.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Make a ranged spell attack. On a hit the target deals only half damage with weapon attacks that use Strength until the spell ends, and repeats a Constitution saving throw at the end of each of its turns, ending the spell on a success. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Rope Trick",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a length of rope that is up to 60 feet long. One end of the rope then rises into the air until the whole rope hangs perpendicular to the ground. At the upper end of the rope, an invisible entrance opens to an extradimensional space that lasts until the spell ends.\nThe extradimensional space can be reached by climbing to the top of the rope. The space can hold as many as eight Medium or smaller creatures. The rope can be pulled into the space, making the rope disappear from view outside the space.\nAttacks and spells can't cross through the entrance into or out of the extradimensional space, but those inside can see out of it as if through a 3-foot-by-5-foot window centered on the rope.\nAnything inside the extradimensional space drops out when the spell ends.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "powdered corn extract and a twisted loop of parchment",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "See Invisibility",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you see invisible creatures and objects as if they were visible, and you can see into the Ethereal Plane. Ethereal creatures and objects appear ghostly and translucent.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of talc and a small sprinkling of powdered silver",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Silence",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Cleric",
      "Ranger"
    ],
    "subclasses": [],
    "description": "For the duration, no sound can be created within or pass through a 20-foot radius sphere centered on a point you choose within range. Any creature or object entirely inside the sphere is immune to thunder damage, and creatures are deafened while entirely inside it. Casting a spell that includes a verbal component is impossible there.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "No sound in the sphere: a creature or object entirely inside is immune to thunder damage and deafened, and no spell with a verbal component can be cast there. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Spider Climb",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, one willing creature you touch gains the ability to move up, down, and across vertical surfaces and upside down along ceilings, while leaving its hands free. The target also gains a climbing speed equal to its walking speed.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of bitumen and a spider",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature can climb walls and ceilings with its hands free, and gains a climbing speed equal to its walking speed. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Spike Growth",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "The ground in a 20-foot radius centered on a point within range twists and sprouts hard spikes and thorns. The area becomes difficult terrain for the duration. When a creature moves into or within the area, it takes 2d4 piercing damage for every 5 feet it travels.\nThe transformation of the ground is camouflaged to look natural. Any creature that can't see the area at the time the spell is cast must make a Wisdom (Perception) check against your spell save DC to recognize the terrain as hazardous before entering it.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "seven sharp thorns or seven small twigs, each sharpened to a point",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      },
      {
        "kind": "text",
        "text": "A creature takes 2d4 Piercing damage for every 5 feet it moves in the area. A creature that can’t see the area when it is made needs a Wisdom (Perception) check against the spell save DC to notice it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Spiritual Weapon",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You create a floating, spectral weapon within range that lasts for the duration or until you cast this spell again. When you cast the spell, you can make a melee spell attack against a creature within 5 feet of the weapon. On a hit, the target takes force damage equal to 1d8 + your spellcasting ability modifier.\nAs a bonus action on your turn, you can move the weapon up to 20 feet and repeat the attack against a creature within 5 feet of it.\nThe weapon can take whatever form you choose. Clerics of deities who are associated with a particular weapon (as St. Cuthbert is known for his mace and Thor for his hammer) make this spell's effect resemble that weapon.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d8 for every two slot levels above 2nd.",
    "color": "#b06bd6",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Force"
          }
        ],
        "addSpellMod": true
      },
      {
        "kind": "text",
        "text": "A bonus action on later turns moves the weapon 20 feet and attacks again, until the spell ends. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d8 for every two slot levels above 2nd. The GM applies it."
    }
  },
  {
    "name": "Suggestion",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You suggest a course of activity (limited to a sentence or two) and magically influence a creature you can see within range that can hear and understand you. Creatures that can't be charmed are immune to this effect. The suggestion must be worded in such a manner as to make the course of action sound reasonable. Asking the creature to stab itself, throw itself onto a spear, immolate itself, or do some other obviously harmful act ends the spell.\nThe target must make a Wisdom saving throw. On a failed save, it pursues the course of action you described to the best of its ability. The suggested course of action can continue for the entire duration. If the suggested activity can be completed in a shorter time, the spell ends when the subject finishes what it was asked to do.\nYou can also specify conditions that will trigger a special activity during the duration. For example, you might suggest that a knight give her warhorse to the first beggar she meets. If the condition isn't met before the spell expires, the activity isn't performed.\nIf you or any of your companions damage the target, the spell ends.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a snake's tongue and either a bit of honeycomb or a drop of sweet oil",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "wis",
        "dc": 0,
        "turns": 4800
      },
      {
        "kind": "text",
        "text": "A creature that can’t be charmed is immune. On a failure it pursues the suggested course of action; the spell ends if the caster or a companion damages it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Warding Bond",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "This spell wards a willing creature you touch and creates a mystic connection between you and the target until the spell ends. While the target is within 60 feet of you, it gains a +1 bonus to AC and saving throws, and it has resistance to all damage. Also, each time it takes damage, you take the same amount of damage.\nThe spell ends if you drop to 0 hit points or if you and the target become separated by more than 60 feet. It also ends if the spell is cast again on either of the connected creatures. You can also dismiss the spell as an action.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pair of platinum rings worth at least 50 gp each, which you and the target must wear for the duration",
        "materialItem": {
          "key": "platinum-ring",
          "value": 50,
          "qty": 2
        },
        "goldCost": 50,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Within 60 feet of the caster the creature has +1 to AC and saving throws and resistance to all damage, and the caster takes the same damage it takes. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Zone of Truth",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You create a magical zone that guards against deception in a 15-foot radius sphere centered on a point of your choice within range. Until the spell ends, a creature that enters the spell's area for the first time on a turn or starts its turn there must make a Charisma saving throw. On a failed save, a creature can't speak a deliberate lie while in the radius. You know whether each creature succeeds or fails on its saving throw.\nAn affected creature is aware of the spell and can thus avoid answering questions to which it would normally respond with a lie. Such a creature can be evasive in its answers as long as it remains within the boundaries of the truth.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 15
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "cha",
        "dc": 0,
        "turns": 100
      },
      {
        "kind": "text",
        "text": "On a failed save a creature can’t speak a deliberate lie while in the area; it saves again when it enters the area or starts its turn there. The caster knows who succeeds. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Aid",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "Choose up to three creatures within range. Each target's Hit Point maximum and current Hit Points increase by 5 for the duration.\nUsing a Higher-Level Spell Slot. Each target's Hit Points increase by 5 for each spell slot level above 2.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a strip of white cloth",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 3,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "aid"
    },
    "effects": [
      {
        "kind": "text",
        "text": "Raises the hit point maximum by 5, 5 more per slot level above the spell's.",
        "legacy": {
          "hpMaxBonus": {
            "base": 5,
            "perSlot": 5,
            "hours": 8
          }
        }
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Alter Self",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You alter your physical form. Choose one of the following options. Its effects last for the duration, during which you can take a Magic action to replace the option you chose with a different one.\nAquatic Adaptation. You sprout gills and grow webs between your fingers. You can breathe underwater and gain a Swim Speed equal to your Speed.\nChange Appearance. You alter your appearance. You decide what you look like, including your height, weight, facial features, sound of your voice, hair length, coloration, and other distinguishing characteristics. You can make yourself appear as a member of another species, though none of your statistics change. You can't appear as a creature of a different size, and your basic shape stays the same; if you're bipedal, you can't use this spell to become quadrupedal, for instance. For the duration, you can take a Magic action to change your appearance in this way again.\nNatural Weapons. You grow claws (Slashing), fangs (Piercing), horns (Piercing), or hooves (Bludgeoning). When you use your Unarmed Strike to deal damage with that new growth, it deals 1d6 damage of the type in parentheses instead of dealing the normal damage for your Unarmed Strike, and you use your spellcasting ability modifier for the attack and damage rolls rather than using Strength.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster picks Aquatic Adaptation, Change Appearance or Natural Weapons (an Unarmed Strike deals 1d6 of the growth’s type and uses the spellcasting ability for attack and damage), and can switch as a Magic action. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Animal Messenger",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A Tiny Beast of your choice that you can see within range must succeed on a Charisma saving throw, or it attempts to deliver a message for you (if the target's Challenge Rating isn't 0, it automatically succeeds). You specify a location you have visited and a recipient who matches a general description, such as \"a person dressed in the uniform of the town guard\" or \"a red-haired dwarf wearing a pointed hat.\" You also communicate a message of up to twenty-five words. The Beast travels for the duration toward the specified location, covering about 25 miles per 24 hours or 50 miles if the Beast can fly.\nWhen the Beast arrives, it delivers your message to the creature that you described, mimicking your communication. If the Beast doesn't reach its destination before the spell ends, the message is lost, and the Beast returns to where you cast the spell.\nUsing a Higher-Level Spell Slot. The spell's duration increases by 48 hours for each spell slot level above 2.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a morsel of food",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A Tiny Beast makes a Charisma saving throw (one whose Challenge Rating is not 0 succeeds); on a failure it carries a message of up to 25 words toward a place the caster has visited, 25 miles a day or 50 flying. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The spell's duration increases by 48 hours for each spell slot level above 2. The GM applies it."
    }
  },
  {
    "name": "Arcane Lock",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a closed door, window, gate, container, or hatch and magically lock it for the duration. This lock can't be unlocked by any nonmagical means. You and any creatures you designate when you cast the spell can open and close the object despite the lock. You can also set a password that, when spoken within 5 feet of the object, unlocks it for 1 minute.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "gold dust worth 25+ GP, which the spell consumes",
        "materialItem": {
          "key": "gold-dust",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The object is locked, and no nonmagical means can unlock it; the caster and creatures they name open it normally; a password unlocks it for 1 minute. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Arcanist's Magic Aura",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "With a touch, you place an illusion on a willing creature or an object that isn't being worn or carried. A creature gains the Mask effect below, and an object gains the False Aura effect below. The effect lasts for the duration. If you cast the spell on the same target every day for 30 days, the illusion lasts until dispelled.\nMask (Creature). Choose a creature type other than the target's actual type. Spells and other magical effects treat the target as if it were a creature of the chosen type.\nFalse Aura (Object). You change the way the target appears to spells and magical effects that detect magical auras, such as Detect Magic. You can make a nonmagical object appear magical, make a magic item appear nonmagical, or change the object's aura so that it appears to belong to a school of magic you choose.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small square of silk",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature gains Mask, an object False Aura: the GM answers detections with the false information. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Augury",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Cleric",
      "Druid",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You receive an omen from an otherworldly entity about the results of a course of action that you plan to take within the next 30 minutes. The GM chooses the omen from the Omens table.\nTable: Omens\n| Omen         | For Results That Will Be … |\n|---|---|\n| Weal         | Good                       |\n| Woe          | Bad                        |\n| Weal and woe | Good and bad               |\n| Indifference | Neither good nor bad       |\nThe spell doesn't account for circumstances, such as other spells, that might change the results.\nIf you cast the spell more than once before finishing a Long Rest, there is a cumulative 25 percent chance for each casting after the first that you get no answer.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "specially marked sticks, bones, cards, or other divinatory tokens worth 25+ GP",
        "materialItem": {
          "key": "divination-tokens",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The GM chooses the omen: Weal, Woe, Weal and woe, or Indifference; each casting after the first before a Long Rest has a cumulative 25 percent chance of no answer. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Barkskin",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a willing creature. Until the spell ends, the target's skin assumes a bark-like appearance, and the target has an Armor Class of 17 if its AC is lower than that.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends the creature’s Armor Class is 17 if it is lower. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Blindness/Deafness",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "One creature that you can see within range must succeed on a Constitution saving throw, or it has the Blinded or Deafened condition (your choice) for the duration. At the end of each of its turns, the target repeats the save, ending the spell on itself on a success.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 2.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Blinded",
        "ability": "con",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the CON save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "con"
          }
        }
      },
      {
        "kind": "text",
        "text": "Blinded is the default: for Deafened, set the condition on the spell before casting. The GM applies it."
      }
    ]
  },
  {
    "name": "Continual Flame",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Cleric",
      "Druid",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A flame springs from an object that you touch. The effect casts Bright Light in a 20-foot radius and Dim Light for an additional 20 feet. It looks like a regular flame, but it creates no heat and consumes no fuel. The flame can be covered or hidden but not smothered or quenched.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "ruby dust worth 50+ GP, which the spell consumes",
        "materialItem": {
          "key": "ruby-dust",
          "value": 50,
          "qty": 1
        },
        "goldCost": 50,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A flame springs from the touched object: Bright Light in a 20-foot radius and Dim Light for 20 feet more; it gives no heat and can’t be smothered. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Darkvision",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, a willing creature you touch has Darkvision with a range of 150 feet.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a dried carrot",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has Darkvision out to 150 feet for the duration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Detect Thoughts",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You activate one of the effects below. Until the spell ends, you can activate either effect as a Magic action on your later turns.\nSense Thoughts. You sense the presence of thoughts within 30 feet of yourself that belong to creatures that know languages or are telepathic. You don't read the thoughts, but you know that a thinking creature is present.\nThe spell is blocked by 1 foot of stone, dirt, or wood; 1 inch of metal; or a thin sheet of lead.\nRead Thoughts. Target one creature you can see within 30 feet of yourself or one creature within 30 feet of yourself that you detected with the Sense Thoughts option. You learn what is most on the target's mind right now. If the target doesn't know any languages and isn't telepathic, you learn nothing.\nAs a Magic action on your next turn, you can try to probe deeper into the target's mind. If you probe deeper, the target makes a Wisdom saving throw. On a failed save, you discern the target's reasoning, emotions, and something that looms large in its mind (such as a worry, love, or hate). On a successful save, the spell ends. Either way, the target knows that you are probing into its mind, and until you shift your attention away from the target's mind, the target can take an action on its turn to make an Intelligence (Arcana) check against your spell save DC, ending the spell on a success.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "1 Copper Piece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Sense Thoughts finds thinking creatures within 30 feet; Read Thoughts reads one; probing deeper calls for a Wisdom saving throw, and a success ends the spell. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Dragon's Breath",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch one willing creature, and choose Acid, Cold, Fire, Lightning, or Poison. Until the spell ends, the target can take a Magic action to exhale a 15-foot Cone. Each creature in that area makes a Dexterity saving throw, taking 3d6 damage of the chosen type on a failed save or half as much damage on a successful one.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 2.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a hot pepper",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Until the spell ends the creature can take a Magic action to exhale a 15-foot Cone of the chosen type (Acid, Cold, Fire, Lightning or Poison): a Dexterity saving throw for 3d6 damage, half on a success (1d6 more per slot level above 2). Cast it from that creature’s turn as an area. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The damage increases by 1d6 for each spell slot level above 2. The GM applies it."
    }
  },
  {
    "name": "Enhance Ability",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a creature and choose Strength, Dexterity, Intelligence, Wisdom, or Charisma. For the duration, the target has Advantage on ability checks using the chosen ability.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 2. You can choose a different ability for each target.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "fur or a feather",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has Advantage on ability checks with the ability the caster chose. The GM applies it."
      }
    ]
  },
  {
    "name": "Enlarge/Reduce",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, the spell enlarges or reduces a creature or an object you can see within range (see the chosen effect below). A targeted object must be neither worn nor carried. If the target is an unwilling creature, it can make a Constitution saving throw. On a successful save, the spell has no effect.\nEverything that a targeted creature is wearing and carrying changes size with it. Any item it drops returns to normal size at once. A thrown weapon or piece of ammunition returns to normal size immediately after it hits or misses a target.\nEnlarge. The target's size increases by one category - from Medium to Large, for example. The target also has Advantage on Strength checks and Strength saving throws. The target's attacks with its enlarged weapons or Unarmed Strikes deal an extra 1d4 damage on a hit.\nReduce. The target's size decreases by one category - from Medium to Small, for example. The target also has Disadvantage on Strength checks and Strength saving throws. The target's attacks with its reduced weapons or Unarmed Strikes deal 1d4 less damage on a hit (this can't reduce the damage below 1).",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of powdered iron",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "An unwilling target makes a Constitution saving throw. Enlarge: size one category larger, Advantage on Strength checks and saves, weapon and Unarmed Strike attacks deal 1d4 extra. Reduce: one smaller, Disadvantage on them, 1d4 less damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Enthrall",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Warlock"
    ],
    "subclasses": [],
    "description": "You weave a distracting string of words, causing creatures of your choice that you can see within range to make a Wisdom saving throw. Any creature you or your companions are fighting automatically succeeds on this save. On a failed save, a target has a −10 penalty to Wisdom (Perception) checks and Passive Perception until the spell ends.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 20,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "Any number of creatures the caster can see in range (the cast panel takes up to 20). A creature the party is fighting succeeds. On a failure it has a -10 penalty to Wisdom (Perception) checks and Passive Perception. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Find Steed",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "You summon an otherworldly being that appears as a loyal steed in an unoccupied space of your choice within range. This creature uses the Otherworldly Steed stat block. If you already have a steed from this spell, the steed is replaced by the new one.\nThe steed resembles a Large, rideable animal of your choice, such as a horse, a camel, a dire wolf, or an elk. Whenever you cast the spell, choose the steed's creature type - Celestial, Fey, or Fiend which determines certain traits in the stat block.\nCombat. The steed is an ally to you and your allies. In combat, it shares your Initiative count, and it functions as a controlled mount while you ride it (as defined in the rules on mounted combat). If you have the Incapacitated condition, the steed takes its turn immediately after yours and acts independently, focusing on protecting you.\nDisappearance of the Steed. The steed disappears if it drops to 0 Hit Points or if you die. When it disappears, it leaves behind anything it was wearing or carrying. If you cast this spell again, you decide whether you summon the steed that disappeared or a different one.\nUsing a Higher-Level Spell Slot. Use the spell slot's level for the spell's level in the stat block.\n> #### Otherworldly Steed\n>\n> Large Celestial, Fey, or Fiend (Your Choice), Neutral\n>\n> AC 10 + 1 per spell level\n>\n> HP 5 + 10 per spell level (the steed has a number of Hit Dice [d10s] equal to the spell's level)\n>\n> Speed 60 ft., Fly 60 ft. (requires level 4+ spell)\n>\n> | Attribute | Score | Mod | Save |\n> |-----------|-------|-----|------|\n> | Str       | 18    | +4  | +4   |\n> | Dex       | 12    | +1  | +1   |\n> | Con       | 14    | +2  | +2   |\n> | Int       | 6     | -2  | -2   |\n> | Wis       | 12    | +1  | +1   |\n> | Cha       | 8     | -1  | -1   |\n>\n> Senses Passive Perception 11\n>\n> Languages Telepathy 1 mile (works only with you)\n>\n> CR None (XP 0; PB equals your Proficiency Bonus)\n>\n> ##### Traits\n>\n> Life Bond. When you regain Hit Points from a level 1+ spell, the steed regains the same number of Hit Points if you're within 5 feet of it.\n>\n> ##### Actions\n>\n> Otherworldly Slam. Melee Attack Roll: Bonus equals your spell attack modifier, reach 5 ft. Hit: 1d8 plus the spell's level of Radiant (Celestial), Psychic (Fey), or Necrotic (Fiend) damage.\n>\n> ##### Bonus Actions\n>\n> Fell Glare (Fiend Only; Recharges after a Long Rest). Wisdom Saving Throw: DC equals your spell save DC, one creature within 60 feet the steed can see. Failure: The target has the Frightened condition until the end of your next turn.\n>\n> Fey Step (Fey Only; Recharges after a Long Rest). The steed teleports, along with its rider, to an unoccupied space of your choice up to 60 feet away from itself.\n>\n> Healing Touch (Celestial Only; Recharges after a Long Rest). One creature within 5 feet of the steed regains a number of Hit Points equal to 2d8 plus the spell's level.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The steed is the GM’s to place: the Otherworldly Steed stat block of the description, at the slot’s level. The GM applies it."
      }
    ],
    "upcast": {
      "note": "Use the spell slot's level for the spell's level in the stat block. The GM applies it."
    }
  },
  {
    "name": "Flame Blade",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Sorcerer"
    ],
    "subclasses": [],
    "description": "You evoke a fiery blade in your free hand. The blade is similar in size and shape to a scimitar, and it lasts for the duration. If you let go of the blade, it disappears, but you can evoke it again as a Bonus Action.\nAs a Magic action, you can make a melee spell attack with the fiery blade. On a hit, the target takes Fire damage equal to 3d6 plus your spellcasting ability modifier.\nThe flaming blade sheds Bright Light in a 10-foot radius and Dim Light for an additional 10 feet.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 2.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a sumac leaf",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        },
        "addSpellMod": true
      },
      {
        "kind": "text",
        "text": "On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose \"Attack again\" when casting it.",
        "legacy": {
          "repeatableWhileConcentrating": true
        }
      },
      {
        "kind": "text",
        "text": "The caster sheds bright light in a 10-foot radius and dim light for an additional 10 feet while the spell lasts.",
        "legacy": {
          "light": {
            "on": "caster",
            "brightFt": 10,
            "dimFt": 20
          }
        }
      }
    ]
  },
  {
    "name": "Flaming Sphere",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a 5-foot-diameter sphere of fire in an unoccupied space on the ground within range. It lasts for the duration. Any creature that ends its turn within 5 feet of the sphere makes a Dexterity saving throw, taking 2d6 Fire damage on a failed save or half as much damage on a successful one.\nAs a Bonus Action, you can move the sphere up to 30 feet, rolling it along the ground. If you move the sphere into a creature's space, that creature makes the save against the sphere, and the sphere stops moving for the turn.\nWhen you move the sphere, you can direct it over barriers up to 5 feet tall and jump it across pits up to 10 feet wide. Flammable objects that aren't being worn or carried start burning if touched by the sphere, and it sheds Bright Light in a 20-foot radius and Dim Light for an additional 20 feet.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 2.",
    "color": "#e0662a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a ball of wax",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 5
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 6,
            "flat": 0,
            "type": "Fire"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "hazard",
        "turns": 10,
        "onEntry": false,
        "perTurn": false,
        "endTurn": true
      },
      {
        "kind": "text",
        "text": "The sphere hurts a creature that ends its turn within 5 feet of it; a Bonus Action rolls it 30 feet, and moving into a creature’s space makes it save. It hurts nobody when it appears: leave the zone without rolling for anyone in it. The GM applies it."
      }
    ]
  },
  {
    "name": "Gentle Repose",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Paladin",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a corpse or other remains. For the duration, the target is protected from decay and can't become Undead.\nThe spell also effectively extends the time limit on raising the target from the dead, since days spent under the influence of this spell don't count against the time limit of spells such as Raise Dead.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "2 Copper Pieces, which the spell consumes",
        "materialItem": null,
        "goldCost": 0,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Gust of Wind",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A Line of strong wind 60 feet long and 10 feet wide blasts from you in a direction you choose for the duration. Each creature in the Line must succeed on a Strength saving throw or be pushed 15 feet away from you in a direction following the Line. A creature that ends its turn in the Line must make the same save.\nAny creature in the Line must spend 2 feet of movement for every 1 foot it moves when moving closer to you.\nThe gust disperses gas or vapor, and it extinguishes candles and similar unprotected flames in the area. It causes protected flames, such as those of lanterns, to dance wildly and has a 50 percent chance to extinguish them.\nAs a Bonus Action on your later turns, you can change the direction in which the Line blasts from you.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a legume seed",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 60,
        "width": 10,
        "anchor": "caster"
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Each creature in the line makes a Strength saving throw or is pushed 15 feet away, and so does one that ends its turn there; moving toward the caster costs double; a Bonus Action turns the line. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Hold Person",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose a Humanoid that you can see within range. The target must succeed on a Wisdom saving throw or have the Paralyzed condition for the duration. At the end of each of its turns, the target repeats the save, ending the spell on itself on a success.\nUsing a Higher-Level Spell Slot. You can target one additional Humanoid for each spell slot level above 2.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a straight piece of iron",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true,
      "restriction": "humanoid",
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Paralyzed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      }
    ]
  },
  {
    "name": "Invisibility",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A creature you touch has the Invisible condition until the spell ends. The spell ends early immediately after the target makes an attack roll, deals damage, or casts a spell.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 2.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "an eyelash in gum arabic",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Invisible",
        "turns": 600
      },
      {
        "kind": "text",
        "text": "The spell ends early right after the target makes an attack roll, deals damage or casts a spell. The GM applies it."
      }
    ]
  },
  {
    "name": "Lesser Restoration",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a creature and end one condition on it: Blinded, Deafened, Paralyzed, or Poisoned.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster ends one of Blinded, Deafened, Paralyzed or Poisoned on the creature: remove it from its conditions. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Magic Weapon",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Paladin",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a nonmagical weapon. Until the spell ends, that weapon becomes a magic weapon with a +1 bonus to attack rolls and damage rolls. The spell ends early if you cast it again.\nUsing a Higher-Level Spell Slot. The bonus increases to +2 with a level 3-5 spell slot. The bonus increases to +3 with a level 6+ spell slot.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The weapon is magic, with +1 to attack and damage rolls (+2 with a level 3 to 5 slot, +3 with 6 or higher); casting it again ends the first. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The bonus increases to +2 with a level 3-5 spell slot. The bonus increases to +3 with a level 6+ spell slot. The GM applies it."
    }
  },
  {
    "name": "Mind Spike",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Divination",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You drive a spike of psionic energy into the mind of one creature you can see within range. The target makes a Wisdom saving throw, taking 3d8 Psychic damage on a failed save or half as much damage on a successful one. On a failed save, you also always know the target's location until the spell ends, but only while the two of you are on the same plane of existence. While you have this knowledge, the target can't become hidden from you, and if it has the Invisible condition, it gains no benefit from that condition against you.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 2.",
    "color": "#d67fb0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Psychic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "On a failed save the caster knows where the target is until the spell ends, and it can’t hide from the caster or benefit from being Invisible against them. The GM applies it."
      }
    ]
  },
  {
    "name": "Mirror Image",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Three illusory duplicates of yourself appear in your space. Until the spell ends, the duplicates move with you and mimic your actions, shifting position so it's impossible to track which image is real.\nEach time a creature hits you with an attack roll during the spell's duration, roll a d6 for each of your remaining duplicates. If any of the d6s rolls a 3 or higher, one of the duplicates is hit instead of you, and the duplicate is destroyed. The duplicates otherwise ignore all other damage and effects. The spell ends when all three duplicates are destroyed.\nA creature is unaffected by this spell if it has the Blinded condition, Blindsight, or Truesight.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Three duplicates: when a creature hits the caster with an attack roll, roll a d6 for each; any 3 or higher means a duplicate is hit and destroyed instead. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Moonbeam",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A silvery beam of pale light shines down in a 5-foot-radius, 40-foot-high Cylinder centered on a point within range. Until the spell ends, Dim Light fills the Cylinder, and you can take a Magic action on later turns to move the Cylinder up to 60 feet.\nWhen the Cylinder appears, each creature in it makes a Constitution saving throw. On a failed save, a creature takes 2d10 Radiant damage, and if the creature is shape-shifted (as a result of the Polymorph spell, for example), it reverts to its true form and can't shape-shift until it leaves the Cylinder. On a successful save, a creature takes half as much damage only. A creature also makes this save when the spell's area moves into its space and when it enters the spell's area or ends its turn there. A creature makes this save only once per turn.\nUsing a Higher-Level Spell Slot. The damage increases by 1d10 for each spell slot level above 2.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a moonseed leaf",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 5,
        "height": 40,
        "movable": {
          "byAction": true,
          "rangeFt": 60
        }
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 10,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      },
      {
        "kind": "hazard",
        "turns": 10,
        "onEntry": true,
        "perTurn": false,
        "endTurn": true,
        "light": {
          "dimFt": 5
        }
      },
      {
        "kind": "text",
        "text": "A shape-shifted creature that fails reverts to its true form. A creature makes the save only once per turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Phantasmal Force",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You attempt to craft an illusion in the mind of a creature you can see within range. The target makes an Intelligence saving throw. On a failed save, you create a phantasmal object, creature, or other phenomenon that is no larger than a 10-foot Cube and that is perceivable only to the target for the duration. The phantasm includes sound, temperature, and other stimuli.\nThe target can take a Study action to examine the phantasm with an Intelligence (Investigation) check against your spell save DC. If the check succeeds, the target realizes that the phantasm is an illusion, and the spell ends.\nWhile affected by the spell, the target treats the phantasm as if it were real and rationalizes any illogical outcomes from interacting with it. For example, if the target steps through a phantasmal bridge and survives the fall, it believes the bridge exists and something else caused it to fall.\nAn affected target can even take damage from the illusion if the phantasm represents a dangerous creature or hazard. On each of your turns, such a phantasm can deal 2d8 Psychic damage to the target if it is in the phantasm's area or within 5 feet of the phantasm. The target perceives the damage as a type appropriate to the illusion.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fleece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "int",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "On each of the caster’s turns the phantasm can deal 2d8 Psychic damage to the target if it is in or within 5 feet of the phantasm. A Study action and an Intelligence (Investigation) check against the spell save DC ends it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Prayer of Healing",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "Up to five creatures of your choice who remain within range for the spell's entire casting gain the benefits of a Short Rest and also regain 2d8 Hit Points. A creature can't be affected by this spell again until that creature finishes a Long Rest.\nUsing a Higher-Level Spell Slot. The healing increases by 1d8 for each spell slot level above 2.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 10,
        "unit": "minutes",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 5,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 2,
        "sides": 8,
        "flat": 0,
        "addSpellMod": false,
        "healsAnyType": true,
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "Each creature also gains the benefits of a Short Rest, and can’t be affected again until it finishes a Long Rest. The GM applies it."
      }
    ]
  },
  {
    "name": "Ray of Enfeeblement",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Necromancy",
    "classes": [
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A beam of enervating energy shoots from you toward a creature within range. The target must make a Constitution saving throw. On a successful save, the target has Disadvantage on the next attack roll it makes until the start of your next turn.\nOn a failed save, the target has Disadvantage on Strength-based D20 Tests for the duration. During that time, it also subtracts 1d8 from all its damage rolls. The target repeats the save at the end of each of its turns, ending the spell on a success.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "",
        "ability": "con",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the CON save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "con"
          }
        }
      },
      {
        "kind": "text",
        "text": "On a failed save the target has Disadvantage on Strength-based D20 Tests and subtracts 1d8 from its damage rolls; on a success it has Disadvantage on its next attack roll before the caster’s next turn. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Shatter",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A loud noise erupts from a point of your choice within range. Each creature in a 10-foot-radius Sphere centered there makes a Constitution saving throw, taking 3d8 Thunder damage on a failed save or half as much damage on a successful one. A Construct has Disadvantage on the save.\nA nonmagical object that isn't being worn or carried also takes the damage if it's in the spell's area.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 2.",
    "color": "#9a9ad6",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a chip of mica",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 10
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "con",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Thunder"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "text",
        "text": "A Construct has Disadvantage on the save. The GM applies it."
      }
    ]
  },
  {
    "name": "Shining Smite",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Paladin"
    ],
    "subclasses": [],
    "description": "The target hit by the strike takes an extra 2d6 Radiant damage from the attack. Until the spell ends, the target sheds Bright Light in a 5-foot radius, attack rolls against it have Advantage, and it can't benefit from the Invisible condition.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 2.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "auto": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 2,
            "sides": 6,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "adv"
          }
        }
      },
      {
        "kind": "modifier",
        "modifier": {
          "applies": {
            "kind": "attackedBy"
          },
          "effect": {
            "type": "suppress",
            "suppress": "invisibility"
          }
        }
      },
      {
        "kind": "text",
        "text": "Cast right after hitting with a melee weapon or an Unarmed Strike; the damage is part of that attack. The target sheds Bright Light in a 5-foot radius. The GM applies it."
      }
    ]
  },
  {
    "name": "Spider Climb",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, one willing creature you touch gains the ability to move up, down, and across vertical surfaces and along ceilings, while leaving its hands free. The target also gains a Climb Speed equal to its Speed.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 2.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of bitumen and a spider",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature can climb walls and ceilings with its hands free, and gains a Climb Speed equal to its Speed. The GM applies it."
      }
    ]
  },
  {
    "name": "Spiritual Weapon",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Evocation",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "You create a floating, spectral force that resembles a weapon of your choice and lasts for the duration. The force appears within range in a space of your choice, and you can immediately make one melee spell attack against one creature within 5 feet of the force. On a hit, the target takes Force damage equal to 1d8 plus your spellcasting ability modifier.\nAs a Bonus Action on your later turns, you can move the force up to 20 feet and repeat the attack against a creature within 5 feet of it.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for every slot level above 2.",
    "color": "#b06bd6",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 1,
            "sides": 8,
            "flat": 0,
            "type": "Force"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        },
        "addSpellMod": true
      },
      {
        "kind": "text",
        "text": "A Bonus Action on later turns moves the force 20 feet and attacks again, until the spell ends. The GM applies it."
      }
    ]
  },
  {
    "name": "Suggestion",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Enchantment",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You suggest a course of activity - described in no more than 25 words - to one creature you can see within range that can hear and understand you. The suggestion must sound achievable and not involve anything that would obviously deal damage to the target or its allies. For example, you could say, \"Fetch the key to the cult's treasure vault, and give the key to me.\" Or you could say, \"Stop fighting, leave this library peacefully, and don't return.\"\nThe target must succeed on a Wisdom saving throw or have the Charmed condition for the duration or until you or your allies deal damage to the target. The Charmed target pursues the suggestion to the best of its ability. The suggested activity can continue for the entire duration, but if the suggested activity can be completed in a shorter time, the spell ends for the target upon completing it.",
    "color": "#d6a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a drop of honey",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 4800
      },
      {
        "kind": "text",
        "text": "The Charmed target pursues the suggestion; the spell ends if the caster or an ally damages it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Warding Bond",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 2,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You touch another creature that is willing and create a mystic connection between you and the target until the spell ends. While the target is within 60 feet of you, it gains a +1 bonus to AC and saving throws, and it has Resistance to all damage. Also, each time it takes damage, you take the same amount of damage.\nThe spell ends if you drop to 0 Hit Points or if you and the target become separated by more than 60 feet. It also ends if the spell is cast again on either of the connected creatures.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pair of platinum rings worth 50+ GP each, which you and the target must wear for the duration",
        "materialItem": {
          "key": "platinum-ring",
          "value": 50,
          "qty": 2
        },
        "goldCost": 50,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Within 60 feet of the caster the creature has +1 to AC and saving throws and Resistance to all damage, and the caster takes the same damage it takes. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Animate Dead",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell creates an undead servant. Choose a pile of bones or a corpse of a Medium or Small humanoid within range. Your spell imbues the target with a foul mimicry of life, raising it as an undead creature. The target becomes a skeleton if you chose bones or a zombie if you chose a corpse (the GM has the creature's game statistics).\nOn each of your turns, you can use a bonus action to mentally command any creature you made with this spell if the creature is within 60 feet of you (if you control multiple creatures, you can command any or all of them at the same time, issuing the same command to each one). You decide what action the creature will take and where it will move during its next turn, or you can issue a general command, such as to guard a particular chamber or corridor. If you issue no commands, the creature only defends itself against hostile creatures. Once given an order, the creature continues to follow it until its task is complete.\nThe creature is under your control for 24 hours, after which it stops obeying any command you've given it. To maintain control of the creature for another 24 hours, you must cast this spell on the creature again before the current 24-hour period ends. This use of the spell reasserts your control over up to four creatures you have animated with this spell, rather than animating a new one.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, you animate or reassert control over two additional undead creatures for each slot level above 3rd. Each of the creatures must come from a different corpse or pile of bones.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of blood, a piece of flesh, and a pinch of bone dust",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The undead is the GM’s to place: a Skeleton from bones or a Zombie from a corpse, from the bestiary, under the caster’s command for 24 hours; uncommanded, it only defends itself. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 4th level or higher, you animate or reassert control over two additional undead creatures for each slot level above 3rd. Each of the creatures must come from a different corpse or pile of bones. The GM applies it."
    }
  },
  {
    "name": "Beacon of Hope",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "This spell bestows hope and vitality. Choose any number of creatures within range. For the duration, each target has advantage on Wisdom saving throws and death saving throws, and regains the maximum number of hit points possible from any healing.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 20,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Any number of creatures in range (the cast panel takes up to 20). Each has advantage on Wisdom saving throws and death saving throws, and regains the most hit points possible from any healing. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Bestow Curse",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a creature, and that creature must succeed on a Wisdom saving throw or become cursed for the duration of the spell. When you cast this spell, choose the nature of the curse from the following options:\nChoose one ability score. While cursed, the target has disadvantage on ability checks and saving throws made with that ability score.\nWhile cursed, the target has disadvantage on attack rolls against you.\nWhile cursed, the target must make a Wisdom saving throw at the start of each of its turns. If it fails, it wastes its action that turn doing nothing.\nWhile the target is cursed, your attacks and spells deal an extra 1d8 necrotic damage to the target.\nA remove curse spell ends this effect. At the GM's option, you may choose an alternative curse effect, but it should be no more powerful than those described above. The GM has final say on such a curse's effect.\nUsing a Higher-Level Spell Slot. If you cast this spell using a spell slot of 4th level or higher, the duration is concentration, up to 10 minutes. If you use a spell slot of 5th level or higher, the duration is 8 hours. If you use a spell slot of 7th level or higher, the duration is 24 hours. If you use a 9th level spell slot, the spell lasts until it is dispelled. Using a spell slot of 5th level or higher grants a duration that doesn't require concentration.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Cursed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The caster picks the curse: disadvantage on checks and saves with one ability; disadvantage on attacks against the caster; a Wisdom save each turn or waste its action; or 1d8 extra necrotic damage from the caster’s attacks and spells. The GM applies it."
      }
    ],
    "upcast": {
      "note": "If you cast this spell using a spell slot of 4th level or higher, the duration is concentration, up to 10 minutes. If you use a spell slot of 5th level or higher, the duration is 8 hours. If you use a spell slot of 7th level or higher, the duration is 24 hours. If you use a 9th level spell slot, the spell lasts until it is dispelled. Using a spell slot of 5th level or higher grants a duration that doesn't require concentration. The GM applies it."
    }
  },
  {
    "name": "Blink",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Roll a d20 at the end of each of your turns for the duration of the spell. On a roll of 11 or higher, you vanish from your current plane of existence and appear in the Ethereal Plane (the spell fails and the casting is wasted if you were already on that plane). At the start of your next turn, and when the spell ends if you are on the Ethereal Plane, you return to an unoccupied space of your choice that you can see within 10 feet of the space you vanished from. If no unoccupied space is available within that range, you appear in the nearest unoccupied space (chosen at random if more than one space is equally near). You can dismiss this spell as an action.\nWhile on the Ethereal Plane, you can see and hear the plane you originated from, which is cast in shades of gray, and you can't see anything there more than 60 feet away. You can only affect and be affected by other creatures on the Ethereal Plane. Creatures that aren't there can't perceive you or interact with you, unless they have the ability to do so.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "At the end of each of the caster’s turns, roll a d20: on 11 or higher the caster goes to the Ethereal Plane until the start of its next turn. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Call Lightning",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Druid"
    ],
    "subclasses": [],
    "description": "A storm cloud appears in the shape of a cylinder that is 10 feet tall with a 60-foot radius, centered on a point you can see within range directly above you. The spell fails if you can't see a point in the air where the storm cloud could appear (for example, if you are in a room that can't accommodate the cloud).\nWhen you cast the spell, choose a point you can see under the cloud. A bolt of lightning flashes down from the cloud to that point. Each creature within 5 feet of that point must make a Dexterity saving throw. A creature takes 3d10 lightning damage on a failed save, or half as much damage on a successful one. On each of your turns until the spell ends, you can use your action to call down lightning in this way again, targeting the same point or a different one.\nIf you are outdoors in stormy conditions when you cast this spell, the spell gives you control over the existing storm instead of creating a new one. Under such conditions, the spell's damage increases by 1d10.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th or higher level, the damage increases by 1d10 for each slot level above 3rd.",
    "color": "#7fa8ff",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 5
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 10,
            "flat": 0,
            "type": "Lightning"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      },
      {
        "kind": "text",
        "text": "On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose \"Attack again\" when casting it.",
        "legacy": {
          "repeatableWhileConcentrating": true
        }
      },
      {
        "kind": "text",
        "text": "The point must be under the storm cloud (a 60-foot radius above the caster). Outdoors in a storm, the damage is 1d10 more. The GM applies it."
      }
    ]
  },
  {
    "name": "Clairvoyance",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create an invisible sensor within range in a location familiar to you (a place you have visited or seen before) or in an obvious location that is unfamiliar to you (such as behind a door, around a corner, or in a grove of trees). The sensor remains in place for the duration, and it can't be attacked or otherwise interacted with.\nWhen you cast the spell, you choose seeing or hearing. You can use the chosen sense through the sensor as if you were in its space. As your action, you can switch between seeing and hearing.\nA creature that can see the sensor (such as a creature benefiting from see invisibility or truesight) sees a luminous, intangible orb about the size of your fist.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 10,
        "unit": "minutes",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a focus worth at least 100 gp, either a jeweled horn for hearing or a glass eye for seeing",
        "materialItem": {
          "key": "scrying-focus",
          "value": 100,
          "qty": 1
        },
        "goldCost": 100,
        "consumed": false
      },
      "range": 5280,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "An invisible sensor in a familiar or obvious place within a mile: the caster sees or hears through it, and switches as an action. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Conjure Animals",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You summon fey spirits that take the form of beasts and appear in unoccupied spaces that you can see within range. Choose one of the following options for what appears:\nOne beast of challenge rating 2 or lower\nTwo beasts of challenge rating 1 or lower\nFour beasts of challenge rating 1/2 or lower\nEight beasts of challenge rating 1/4 or lower\nEach beast is also considered fey, and it disappears when it drops to 0 hit points or when the spell ends.\nThe summoned creatures are friendly to you and your companions. Roll initiative for the summoned creatures as a group, which has its own turns. They obey any verbal commands that you issue to them (no action required by you). If you don't issue any commands to them, they defend themselves from hostile creatures, but otherwise take no actions.\nThe GM has the creatures' statistics.\nUsing a Higher-Level Spell Slot. When you cast this spell using certain higher-level spell slots, you choose one of the summoning options above, and more creatures appear: twice as many with a 5th-level slot, three times as many with a 7th-level slot, and four times as many with a 9th-level slot.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The beasts are the GM’s to place, from the bestiary: one of CR 2, two of CR 1, four of CR 1/2 or eight of CR 1/4, as fey, rolling initiative as a group. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using certain higher-level spell slots, you choose one of the summoning options above, and more creatures appear: twice as many with a 5th-level slot, three times as many with a 7th-level slot, and four times as many with a 9th-level slot. The GM applies it."
    }
  },
  {
    "name": "Create Food and Water",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You create 45 pounds of food and 30 gallons of water on the ground or in containers within range, enough to sustain up to fifteen humanoids or five steeds for 24 hours. The food is bland but nourishing, and spoils if uneaten after 24 hours. The water is clean and doesn't go bad.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Daylight",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger",
      "Sorcerer"
    ],
    "subclasses": [],
    "description": "A 60-foot radius sphere of light spreads out from a point you choose within range. The sphere is bright light and sheds dim light for an additional 60 feet.\nIf you chose a point on an object you are holding or one that isn't being worn or carried, the light shines from the object and moves with it. Completely covering the affected object with an opaque object, such as a bowl or a helm, blocks the light.\nIf any of this spell's area overlaps with an area of darkness created by a spell of 3rd level or lower, the spell that created the darkness is dispelled.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 60
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The sphere is bright light, with dim light for 60 feet more; it dispels darkness from a spell of 3rd level or lower that it overlaps. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Fear",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You project a phantasmal image of a creature's worst fears. Each creature in a 30-foot cone must succeed on a Wisdom saving throw or drop whatever it is holding and become frightened for the duration.\nWhile frightened by this spell, a creature must take the Dash action and move away from you by the safest available route on each of its turns, unless there is nowhere to move. If the creature ends its turn in a location where it doesn't have line of sight to you, the creature can make a Wisdom saving throw. On a successful save, the spell ends for that creature.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a white feather or the heart of a hen",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cone",
        "size": 30,
        "anchor": "caster"
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Frightened",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "A frightened creature drops what it holds, and dashes away from the caster each turn; it saves again when it ends a turn out of the caster’s sight. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Fly",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a willing creature. The target gains a flying speed of 60 feet for the duration. When the spell ends, the target falls if it is still aloft, unless it can stop the fall.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, you can target one additional creature for each slot level above 3rd.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a wing feather from any bird",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has a flying speed of 60 feet for the duration. The GM applies it."
      }
    ]
  },
  {
    "name": "Gaseous Form",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You transform a willing creature you touch, along with everything it's wearing and carrying, into a misty cloud for the duration. The spell ends if the creature drops to 0 hit points. An incorporeal creature isn't affected.\nWhile in this form, the target's only method of movement is a flying speed of 10 feet. The target can enter and occupy the space of another creature. The target has resistance to nonmagical damage, and it has advantage on Strength, Dexterity, and Constitution saving throws. The target can pass through small holes, narrow openings, and even mere cracks, though it treats liquids as though they were solid surfaces. The target can't fall and remains hovering in the air even when stunned or otherwise incapacitated.\nWhile in the form of a misty cloud, the target can't talk or manipulate objects, and any objects it was carrying or holding can't be dropped, used, or otherwise interacted with. The target can't attack or cast spells.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of gauze and a wisp of smoke",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature is a misty cloud: fly speed 10 feet, resistance to nonmagical damage, advantage on Strength, Dexterity and Constitution saves; it can’t attack, cast spells, talk or handle objects. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Glyph of Warding",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "When you cast this spell, you inscribe a glyph that harms other creatures, either upon a surface (such as a table or a section of floor or wall) or within an object that can be closed (such as a book, a scroll, or a treasure chest) to conceal the glyph. The glyph can cover an area no larger than 10 feet in diameter. If the surface or object is moved more than 10 feet from where you cast this spell, the glyph is broken, and the spell ends without being triggered.\nThe glyph is nearly invisible and requires a successful Intelligence (Investigation) check against your spell save DC to be found.\nYou decide what triggers the glyph when you cast the spell. For glyphs inscribed on a surface, the most typical triggers include touching or standing on the glyph, removing another object covering the glyph, approaching within a certain distance of the glyph, or manipulating the object on which the glyph is inscribed. For glyphs inscribed within an object, the most common triggers include opening that object, approaching within a certain distance of the object, or seeing or reading the glyph. Once a glyph is triggered, this spell ends.\nYou can further refine the trigger so the spell activates only under certain circumstances or according to physical characteristics (such as height or weight), creature kind (for example, the ward could be set to affect aberrations or drow), or alignment. You can also set conditions for creatures that don't trigger the glyph, such as those who say a certain password.\nWhen you inscribe the glyph, choose explosive runes or a spell glyph.\nExplosive Runes. When triggered, the glyph erupts with magical energy in a 20-foot radius sphere centered on the glyph. The sphere spreads around corners. Each creature in the area must make a Dexterity saving throw. A creature takes 5d8 acid, cold, fire, lightning, or thunder damage on a failed saving throw (your choice when you create the glyph), or half as much damage on a successful one.\nSpell Glyph. You can store a prepared spell of 3rd level or lower in the glyph by casting it as part of creating the glyph. The spell must target a single creature or an area. The spell being stored has no immediate effect when cast in this way. When the glyph is triggered, the stored spell is cast. If the spell has a target, it targets the creature that triggered the glyph. If the spell affects an area, the area is centered on that creature. If the spell summons hostile creatures or creates harmful objects or traps, they appear as close as possible to the intruder and attack it. If the spell requires concentration, it lasts until the end of its full duration.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, the damage of an explosive runes glyph increases by 1d8 for each slot level above 3rd. If you create a spell glyph, you can store any spell of up to the same level as the slot you use for the glyph of warding.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "hour",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "incense and powdered diamond worth at least 200 gp, which the spell consumes",
        "materialItem": {
          "key": "diamond-dust",
          "value": 200,
          "qty": 1
        },
        "goldCost": 200,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The glyph is the GM’s to place and trigger; it is found with an Intelligence (Investigation) check against the spell save DC. Explosive runes: a 20-foot sphere, Dexterity save, 5d8 of the chosen type, half on a success. A spell glyph holds a spell of 3rd level or lower. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 4th level or higher, the damage of an explosive runes glyph increases by 1d8 for each slot level above 3rd. If you create a spell glyph, you can store any spell of up to the same level as the slot you use for the glyph of warding. The GM applies it."
    }
  },
  {
    "name": "Hypnotic Pattern",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a twisting pattern of colors that weaves through the air inside a 30-foot cube within range. The pattern appears for a moment and vanishes. Each creature in the area who sees the pattern must make a Wisdom saving throw. On a failed save, the creature becomes charmed for the duration. While charmed by this spell, the creature is incapacitated and has a speed of 0.\nThe spell ends for an affected creature if it takes any damage or if someone else uses an action to shake the creature out of its stupor.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": true,
        "materialDesc": "a glowing stick of incense or a crystal vial filled with phosphorescent material",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 30
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Charmed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "Only a creature that sees the pattern saves. A charmed creature is also incapacitated with a speed of 0; damage, or another creature’s action to shake it, ends the spell on it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Magic Circle",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a 10-foot radius, 20-foot tall cylinder of magical energy centered on a point on the ground that you can see within range. Glowing runes appear wherever the cylinder intersects with the floor or other surface.\nChoose one or more of the following types of creatures: celestials, elementals, fey, fiends, or undead. The circle affects a creature of the chosen type in the following ways:\nThe creature can't willingly enter the cylinder by nonmagical means. If the creature tries to use teleportation or interplanar travel to do so, it must first succeed on a Charisma saving throw.\nThe creature has disadvantage on attack rolls against targets within the cylinder.\nTargets within the cylinder can't be charmed, frightened, or possessed by the creature.\nWhen you cast this spell, you can elect to cause its magic to operate in the reverse direction, preventing a creature of the specified type from leaving the cylinder and protecting targets outside it.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 4th level or higher, the duration increases by 1 hour for each slot level above 3rd.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "holy water or powdered silver and iron worth at least 100 gp, which the spell consumes",
        "materialItem": {
          "key": "powdered-silver",
          "value": 100,
          "qty": 1
        },
        "goldCost": 100,
        "consumed": true
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 10,
        "height": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Against the chosen types (celestials, elementals, fey, fiends, undead): they can’t enter by nonmagical means, have disadvantage on attacks into the cylinder, and can’t charm, frighten or possess those inside; or the reverse, to hold one in. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 4th level or higher, the duration increases by 1 hour for each slot level above 3rd. The GM applies it."
    }
  },
  {
    "name": "Major Image",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create the image of an object, a creature, or some other visible phenomenon that is no larger than a 20-foot cube. The image appears at a spot that you can see within range and lasts for the duration. It seems completely real, including sounds, smells, and temperature appropriate to the thing depicted. You can't create sufficient heat or cold to cause damage, a sound loud enough to deal thunder damage or deafen a creature, or a smell that might sicken a creature (like a troglodyte's stench).\nAs long as you are within range of the illusion, you can use your action to cause the image to move to any other spot within range. As the image changes location, you can alter its appearance so that its movements appear natural for the image. For example, if you create an image of a creature and move it, you can alter the image so that it appears to be walking. Similarly, you can cause the illusion to make different sounds at different times, even making it carry on a conversation, for example.\nPhysical interaction with the image reveals it to be an illusion, because things can pass through it. A creature that uses its action to examine the image can determine that it is an illusion with a successful Intelligence (Investigation) check against your spell save DC. If a creature discerns the illusion for what it is, the creature can see through the image, and its other sensory qualities become faint to the creature.\nUsing a Higher-Level Spell Slot. When you cast this spell using a spell slot of 6th level or higher, the spell lasts until dispelled, without requiring your concentration.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fleece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The GM rules on the image and who sees through it: an Intelligence (Investigation) check against the caster’s spell save DC. The GM applies it."
      }
    ],
    "upcast": {
      "note": "When you cast this spell using a spell slot of 6th level or higher, the spell lasts until dispelled, without requiring your concentration. The GM applies it."
    }
  },
  {
    "name": "Meld into Stone",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Cleric",
      "Druid"
    ],
    "subclasses": [],
    "description": "You step into a stone object or surface large enough to fully contain your body, melding yourself and all the equipment you carry with the stone for the duration. Using your movement, you step into the stone at a point you can touch. Nothing of your presence remains visible or otherwise detectable by nonmagical senses.\nWhile merged with the stone, you can't see what occurs outside it, and any Wisdom (Perception) checks you make to hear sounds outside it are made with disadvantage. You remain aware of the passage of time and can cast spells on yourself while merged in the stone. You can use your movement to leave the stone where you entered it, which ends the spell. You otherwise can't move.\nMinor physical damage to the stone doesn't harm you, but its partial destruction or a change in its shape (to the extent that you no longer fit within it) expels you and deals 6d6 bludgeoning damage to you. The stone's complete destruction (or transmutation into a different substance) expels you and deals 50 bludgeoning damage to you. If expelled, you fall prone in an unoccupied space closest to where you first entered.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster merges into stone; damage to the stone can expel them. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Nondetection",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Ranger",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you hide a target that you touch from divination magic. The target can be a willing creature or a place or an object no larger than 10 feet in any dimension. The target can't be targeted by any divination magic or perceived through magical scrying sensors.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of diamond dust worth 25 gp sprinkled over the target, which the spell consumes",
        "materialItem": {
          "key": "diamond-dust",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Divination magic can’t target the creature, place or object, nor can scrying sensors perceive it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Phantom Steed",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Illusion",
    "classes": [
      "Wizard"
    ],
    "subclasses": [],
    "description": "A Large quasi-real, horselike creature appears on the ground in an unoccupied space of your choice within range. You decide the creature's appearance, but it is equipped with a saddle, bit, and bridle. Any of the equipment created by the spell vanishes in a puff of smoke if it is carried more than 10 feet away from the steed.\nFor the duration, you or a creature you choose can ride the steed. The creature uses the statistics for a riding horse, except it has a speed of 100 feet and can travel 10 miles in an hour, or 13 miles at a fast pace. When the spell ends, the steed gradually fades, giving the rider 1 minute to dismount. The spell ends if you use an action to dismiss it or if the steed takes any damage.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The steed is the GM’s to place: speed 100 feet, it carries the caster or one creature the caster picks, and vanishes if it takes damage. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Plant Growth",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "This spell channels vitality into plants within a specific area. There are two possible uses for the spell, granting either immediate or long-term benefits.\nIf you cast this spell using 1 action, choose a point within range. All normal plants in a 100-foot radius centered on that point become thick and overgrown. A creature moving through the area must spend 4 feet of movement for every 1 foot it moves.\nYou can exclude one or more areas of any size within the spell's area from being affected.\nIf you cast this spell over 8 hours, you enrich the land. All plants in a half-mile radius centered on a point within range become enriched for 1 year. The plants yield twice the normal amount of food when harvested.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 100
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Overgrowth (as an action): a creature moving through costs 4 feet of movement per foot; the caster may exclude parts. Cast over 8 hours instead, it enriches the land for a year. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Protection from Energy",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, the willing creature you touch has resistance to one damage type of your choice: acid, cold, fire, lightning, or thunder.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has resistance to one type the caster picks (acid, cold, fire, lightning or thunder) for the duration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Remove Curse",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Cleric",
      "Paladin",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "At your touch, all curses affecting one creature or object end. If the object is a cursed magic item, its curse remains, but the spell breaks its owner's attunement to the object so it can be removed or discarded.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Every curse on the creature or object ends: remove Cursed from its conditions; a cursed item stays cursed, but its attunement breaks. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Revivify",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Paladin"
    ],
    "subclasses": [],
    "description": "You touch a creature that has died within the last minute. That creature returns to life with 1 hit point. This spell can't return to life a creature that has died of old age, nor can it restore any missing body parts.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "diamonds worth 300 gp, which the spell consumes",
        "materialItem": {
          "key": "diamond",
          "value": 300,
          "qty": 1
        },
        "goldCost": 300,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature dead for less than a minute returns to life with 1 hit point: clear Dead and set its hit points to 1. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sending",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You send a short message of twenty-five words or less to a creature with which you are familiar. The creature hears the message in its mind, recognizes you as the sender if it knows you, and can answer in a like manner immediately. The spell enables creatures with Intelligence scores of at least 1 to understand the meaning of your message.\nYou can send the message across any distance and even to other planes of existence, but if the target is on a different plane than you, there is a 5 percent chance that the message doesn't arrive.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a short piece of fine copper wire",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster sends a message of 25 words or less to a creature they know; it can answer at once. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sleet Storm",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, freezing rain and sleet fall in a 20-foot tall cylinder with a 40-foot radius centered on a point you choose within range. The area is heavily obscured, and exposed flames in the area are doused.\nThe ground in the area is covered with slick ice, making it difficult terrain. When a creature enters the spell's area for the first time on a turn or starts its turn there, it must make a Dexterity saving throw. On a failed save, it falls prone.\nIf a creature starts its turn in the spell's area and is concentrating on a spell, the creature must make a successful Constitution saving throw against your spell save DC or lose concentration.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of dust and a few drops of water",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 40,
        "height": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      },
      {
        "kind": "text",
        "text": "The area is heavily obscured. A creature entering it on a turn or starting its turn there makes a Dexterity saving throw or falls prone; one concentrating there makes a Constitution save or loses concentration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Slow",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You alter time around up to six creatures of your choice in a 40-foot cube within range. Each target must succeed on a Wisdom saving throw or be affected by this spell for the duration.\nAn affected target's speed is halved, it takes a -2 penalty to AC and Dexterity saving throws, and it can't use reactions. On its turn, it can use either an action or a bonus action, not both. Regardless of the creature's abilities or magic items, it can't make more than one melee or ranged attack during its turn.\nIf the creature attempts to cast a spell with a casting time of 1 action, roll a d20. On an 11 or higher, the spell doesn't take effect until the creature's next turn, and the creature must use its action on that turn to complete the spell. If it can't, the spell is wasted.\nA creature affected by this spell makes another Wisdom saving throw at the end of each of its turns. On a successful save, the effect ends for it.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of molasses",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 40,
        "exempt": {
          "choose": "any"
        }
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Slowed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      },
      {
        "kind": "text",
        "text": "Up to six creatures. Speed halved, -2 to AC and Dexterity saves, no reactions, an action or a bonus action but not both, one attack a turn; a spell of 1 action may be delayed a turn (d20, 11 or higher). The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Speak with Dead",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Bard",
      "Cleric"
    ],
    "subclasses": [],
    "description": "You grant the semblance of life and intelligence to a corpse of your choice within range, allowing it to answer the questions you pose. The corpse must still have a mouth and can't be undead. The spell fails if the corpse was the target of this spell within the last 10 days.\nUntil the spell ends, you can ask the corpse up to five questions. The corpse knows only what it knew in life, including the languages it knew. Answers are usually brief, cryptic, or repetitive, and the corpse is under no compulsion to offer a truthful answer if you are hostile to it or it recognizes you as an enemy. This spell doesn't return the creature's soul to its body, only its animating spirit. Thus, the corpse can't learn new information, doesn't comprehend anything that has happened since it died, and can't speculate about future events.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "burning incense",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The corpse answers up to five questions; it is under no compulsion to be truthful. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Speak with Plants",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You imbue plants within 30 feet of you with limited sentience and animation, giving them the ability to communicate with you and follow your simple commands. You can question plants about events in the spell's area within the past day, gaining information about creatures that have passed, weather, and other circumstances.\nYou can also turn difficult terrain caused by plant growth (such as thickets and undergrowth) into ordinary terrain that lasts for the duration. Or you can turn ordinary terrain where plants are present into difficult terrain that lasts for the duration, causing vines and branches to hinder pursuers, for example.\nPlants might be able to perform other tasks on your behalf, at the GM's discretion. The spell doesn't enable plants to uproot themselves and move about, but they can freely move branches, tendrils, and stalks.\nIf a plant creature is in the area, you can communicate with it as if you shared a common language, but you gain no magical ability to influence it.\nThis spell can cause the plants created by the entangle spell to release a restrained creature.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [
      {
        "shape": "emanation",
        "size": 30
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Nothing to roll: it works as its description says. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Stinking Cloud",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a 20-foot radius sphere of yellow, nauseating gas centered on a point within range. The cloud spreads around corners, and its area is heavily obscured. The cloud lingers in the air for the duration.\nEach creature that is completely within the cloud at the start of its turn must make a Constitution saving throw against poison. On a failed save, the creature spends its action that turn retching and reeling. Creatures that don't need to breathe or are immune to poison automatically succeed on this saving throw.\nA moderate wind (at least 10 miles per hour) disperses the cloud after 4 rounds. A strong wind (at least 20 miles per hour) disperses it after 1 round.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a rotten egg or several skunk cabbage leaves",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "fog"
        }
      },
      {
        "kind": "text",
        "text": "A creature starting its turn in the cloud makes a Constitution saving throw against poison or spends its action retching; one that doesn’t breathe or is immune to poison succeeds. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Tiny Hut",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A 10-foot radius immobile dome of force springs into existence around and above you and remains stationary for the duration. The spell ends if you leave its area.\nNine creatures of Medium size or smaller can fit inside the dome with you. The spell fails if its area includes a larger creature or more than nine creatures. Creatures and objects within the dome when you cast this spell can move through it freely. All other creatures and objects are barred from passing through it. Spells and other magical effects can't extend through the dome or be cast through it. The atmosphere inside the space is comfortable and dry, regardless of the weather outside.\nUntil the spell ends, you can command the interior to become dimly lit or dark. The dome is opaque from the outside, of any color you choose, but it is transparent from the inside.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a small crystal bead",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A 10-foot dome of force around the caster: up to nine Medium creatures inside, nothing else passes in, and no spell passes through it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Tongues",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell grants the creature you touch the ability to understand any spoken language it hears. Moreover, when the target speaks, any creature that knows at least one language and can hear the target understands what it says.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a small clay model of a ziggurat",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature understands any spoken language, and is understood by any creature that knows a language. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Water Breathing",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Druid",
      "Ranger",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell grants up to ten willing creatures you can see within range the ability to breathe underwater until the spell ends. Affected creatures also retain their normal mode of respiration.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a short reed or piece of straw",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 10,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Up to ten willing creatures breathe underwater for the duration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Water Walk",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "edition": "shared",
    "source": "srd-both",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Cleric",
      "Druid",
      "Ranger",
      "Sorcerer"
    ],
    "subclasses": [],
    "description": "This spell grants the ability to move across any liquid surface-such as water, acid, mud, snow, quicksand, or lava-as if it were harmless solid ground (creatures crossing molten lava can still take damage from the heat). Up to ten willing creatures you can see within range gain this ability for the duration.\nIf you target a creature submerged in a liquid, the spell carries the target to the surface of the liquid at a rate of 60 feet per round.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a piece of cork",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 30,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 10,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Up to ten willing creatures move across any liquid as if it were solid ground for the duration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Wind Wall",
    "schemaVersion": 3,
    "rulesVersion": "2014",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A wall of strong wind rises from the ground at a point you choose within range. You can make the wall up to 50 feet long, 15 feet high, and 1 foot thick. You can shape the wall in any way you choose so long as it makes one continuous path along the ground. The wall lasts for the duration.\nWhen the wall appears, each creature within its area must make a Strength saving throw. A creature takes 3d8 bludgeoning damage on a failed save, or half as much damage on a successful one.\nThe strong wind keeps fog, smoke, and other gases at bay. Small or smaller flying creatures or objects can't pass through the wall. Loose, lightweight materials brought into the wall fly upward. Arrows, bolts, and other ordinary projectiles launched at targets behind the wall are deflected upward and automatically miss. (Boulders hurled by giants or siege engines, and similar projectiles, are unaffected.) Creatures in gaseous form can't pass through it.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a tiny fan and a feather of exotic origin",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 50,
        "width": 1,
        "anchor": "point"
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "str",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Bludgeoning"
          }
        ]
      },
      {
        "kind": "text",
        "text": "Small or smaller flyers can’t pass the wall, and ordinary arrows and bolts shot through it miss. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Animate Dead",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose a pile of bones or a corpse of a Medium or Small Humanoid within range. The target becomes an Undead creature: a Skeleton if you chose bones or a Zombie if you chose a corpse (see \"Monsters\" for the stat blocks).\nOn each of your turns, you can take a Bonus Action to mentally command any creature you made with this spell if the creature is within 60 feet of you (if you control multiple creatures, you can command any of them at the same time, issuing the same command to each one). You decide what action the creature will take and where it will move on its next turn, or you can issue a general command, such as to guard a chamber or corridor. If you issue no commands, the creature takes the Dodge action and moves only to avoid harm. Once given an order, the creature continues to follow it until its task is complete.\nThe creature is under your control for 24 hours, after which it stops obeying any command you've given it. To maintain control of the creature for another 24 hours, you must cast this spell on the creature again before the current 24-hour period ends. This use of the spell reasserts your control over up to four creatures you have animated with this spell rather than animating a new creature.\nUsing a Higher-Level Spell Slot. You animate or reassert control over two additional Undead creatures for each spell slot level above 3. Each of the creatures must come from a different corpse or pile of bones.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of blood, a piece of flesh, and a pinch of bone dust",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The undead is the GM’s to place: a Skeleton from bones or a Zombie from a corpse, from the bestiary, under the caster’s command for 24 hours; uncommanded, it takes the Dodge action and moves only to avoid harm. The GM applies it."
      }
    ],
    "upcast": {
      "note": "You animate or reassert control over two additional Undead creatures for each spell slot level above 3. Each of the creatures must come from a different corpse or pile of bones. The GM applies it."
    }
  },
  {
    "name": "Bestow Curse",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a creature, which must succeed on a Wisdom saving throw or become cursed for the duration. Until the curse ends, the target suffers one of the following effects of your choice:\nChoose one ability. The target has Disadvantage on ability checks and saving throws made with that ability.\nThe target has Disadvantage on attack rolls against you.\nIn combat, the target must succeed on a Wisdom saving throw at the start of each of its turns or be forced to take the Dodge action on that turn.\nIf you deal damage to the target with an attack roll or a spell, the target takes an extra 1d8 Necrotic damage.\nUsing a Higher-Level Spell Slot. If you cast this spell using a level 4 spell slot, you can maintain Concentration on it for up to 10 minutes. If you use a level 5+ spell slot, the spell doesn't require Concentration, and the duration becomes 8 hours (level 5-6 slot) or 24 hours (level 7-8 slot). If you use a level 9 spell slot, the spell lasts until dispelled.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Cursed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The caster picks the curse: Disadvantage on checks and saves with one ability; Disadvantage on attacks against the caster; in combat a Wisdom save each turn or take the Dodge action; or 1d8 extra Necrotic damage when the caster damages it with an attack roll or a spell. The GM applies it."
      }
    ],
    "upcast": {
      "note": "If you cast this spell using a level 4 spell slot, you can maintain Concentration on it for up to 10 minutes. If you use a level 5+ spell slot, the spell doesn't require Concentration, and the duration becomes 8 hours (level 5-6 slot) or 24 hours (level 7-8 slot). If you use a level 9 spell slot, the spell lasts until dispelled. The GM applies it."
    }
  },
  {
    "name": "Blink",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Roll 1d6 at the end of each of your turns for the duration. On a roll of 4-6, you vanish from your current plane of existence and appear in the Ethereal Plane (the spell ends instantly if you are already on that plane). While on the Ethereal Plane, you can perceive the plane you left, which is cast in shades of gray, but you can't see anything there more than 60 feet away. You can affect and be affected only by other creatures on the Ethereal Plane, and creatures on the other plane can't perceive you unless they have a special ability that lets them perceive things on the Ethereal Plane.\nYou return to the other plane at the start of your next turn and when the spell ends if you are on the Ethereal Plane. You return to an unoccupied space of your choice that you can see within 10 feet of the space you left. If no unoccupied space is available within that range, you appear in the nearest unoccupied space.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "At the end of each of the caster’s turns, roll 1d6: on 4 to 6 the caster goes to the Ethereal Plane until the start of its next turn. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Clairvoyance",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create an Invisible sensor within range in a location familiar to you (a place you have visited or seen before) or in an obvious location that is unfamiliar to you (such as behind a door, around a corner, or in a grove of trees). The intangible, invulnerable sensor remains in place for the duration.\nWhen you cast the spell, choose seeing or hearing. You can use the chosen sense through the sensor as if you were in its space. As a Bonus Action, you can switch between seeing and hearing.\nA creature that sees the sensor (such as a creature benefiting from See Invisibility or Truesight) sees a luminous orb about the size of your fist.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 10,
        "unit": "minutes",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a focus worth 100+ GP, either a jeweled horn for hearing or a glass eye for seeing",
        "materialItem": {
          "key": "scrying-focus",
          "value": 100,
          "qty": 1
        },
        "goldCost": 100,
        "consumed": false
      },
      "range": 5280,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "An Invisible sensor in a familiar or obvious place within a mile: the caster sees or hears through it, and switches as a Bonus Action. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Conjure Animals",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You conjure nature spirits that appear as a Large pack of spectral, intangible animals in an unoccupied space you can see within range. The pack lasts for the duration, and you choose the spirits' animal form, such as wolves, serpents, or birds.\nYou have Advantage on Strength saving throws while you're within 5 feet of the pack, and when you move on your turn, you can also move the pack up to 30 feet to an unoccupied space you can see.\nWhenever the pack moves within 10 feet of a creature you can see and whenever a creature you can see enters a space within 10 feet of the pack or ends its turn there, you can force that creature to make a Dexterity saving throw. On a failed save, the creature takes 3d10 Slashing damage. A creature makes this save only once per turn.\nUsing a Higher-Level Spell Slot. The damage increases by 1d10 for each spell slot level above 3.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "dex",
        "dc": 0,
        "half": false
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 10,
            "flat": 0,
            "type": "Slashing"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 10
        }
      },
      {
        "kind": "text",
        "text": "A Large pack of spirits in a space within range; the caster has Advantage on Strength saves within 5 feet of it and moves it 30 feet on their turn. Roll this for a creature the pack moves within 10 feet of, or that enters or ends its turn within 10 feet of it, once per turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Counterspell",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You attempt to interrupt a creature in the process of casting a spell. The creature makes a Constitution saving throw. On a failed save, the spell dissipates with no effect, and the action, Bonus Action, or Reaction used to cast it is wasted. If that spell was cast with a spell slot, the slot isn't expended.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "reaction",
        "amount": 1,
        "unit": "reaction",
        "trigger": "when you see a creature within 60 feet of yourself casting a spell with Verbal, Somatic, or Material components"
      },
      "reactionTrigger": "when you see a creature within 60 feet of yourself casting a spell with Verbal, Somatic, or Material components",
      "ritual": false,
      "components": {
        "verbal": false,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature casting the spell makes a Constitution saving throw against the caster’s spell save DC: on a failure its spell has no effect, the action used to cast it is wasted, and a slot it used is not spent. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Dispel Magic",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Choose one creature, object, or magical effect within range. Any ongoing spell of level 3 or lower on the target ends. For each ongoing spell of level 4 or higher on the target, make an ability check using your spellcasting ability (DC 10 plus that spell's level). On a successful check, the spell ends.\nUsing a Higher-Level Spell Slot. You automatically end a spell on the target if the spell's level is equal to or less than the level of the spell slot you use.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Ends spells on a creature: each of level 3 or lower (or the slot’s level) ends; a higher one ends on a spellcasting check against DC 10 + its level. Applied when cast; a spell on an object or an effect is the GM’s.",
        "legacy": {
          "interrupt": {
            "kind": "ongoing",
            "autoBelowLevel": 3,
            "checkDc": "10+level",
            "checkAbility": "spellcasting",
            "scalesWithSlot": true
          }
        }
      }
    ],
    "upcast": {
      "autoBelowSlotLevel": true,
      "note": "A higher slot automatically ends a spell of that level or lower."
    }
  },
  {
    "name": "Fly",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You touch a willing creature. For the duration, the target gains a Fly Speed of 60 feet and can hover. When the spell ends, the target falls if it is still aloft unless it can stop the fall.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 3.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a feather",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature has a Fly Speed of 60 feet and can hover for the duration. The GM applies it."
      }
    ]
  },
  {
    "name": "Gaseous Form",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A willing creature you touch shape-shifts, along with everything it's wearing and carrying, into a misty cloud for the duration. The spell ends on the target if it drops to 0 Hit Points or if it takes a Magic action to end the spell on itself.\nWhile in this form, the target's only method of movement is a Fly Speed of 10 feet, and it can hover. The target can enter and occupy the space of another creature. The target has Resistance to Bludgeoning, Piercing, and Slashing damage; it has Immunity to the Prone condition; and it has Advantage on Strength, Dexterity, and Constitution saving throws. The target can pass through narrow openings, but it treats liquids as though they were solid surfaces.\nThe target can't talk or manipulate objects, and any objects it was carrying or holding can't be dropped, used, or otherwise interacted with. Finally, the target can't attack or cast spells.\nUsing a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 3.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of gauze",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true,
      "perSlot": 1
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature is a misty cloud: Fly Speed 10 feet and hover, Resistance to Bludgeoning, Piercing and Slashing damage, immune to Prone, Advantage on Strength, Dexterity and Constitution saves; it can’t attack, cast spells, talk or handle objects. The GM applies it."
      }
    ]
  },
  {
    "name": "Glyph of Warding",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You inscribe a glyph that later unleashes a magical effect. You inscribe it either on a surface (such as a table or a section of floor) or within an object that can be closed (such as a book or chest) to conceal the glyph. The glyph can cover an area no larger than 10 feet in diameter. If the surface or object is moved more than 10 feet from where you cast this spell, the glyph is broken, and the spell ends without being triggered.\nThe glyph is nearly imperceptible and requires a successful Wisdom (Perception) check against your spell save DC to notice.\nWhen you inscribe the glyph, you set its trigger and choose whether it's an explosive rune or a spell glyph, as explained below.\nSet the Trigger. You decide what triggers the glyph when you cast the spell. For glyphs inscribed on a surface, common triggers include touching or stepping on the glyph, removing another object covering it, or approaching within a certain distance of it. For glyphs inscribed within an object, common triggers include opening that object or seeing the glyph. Once a glyph is triggered, this spell ends.\nYou can refine the trigger so that only creatures of certain types activate it (for example, the glyph could be set to affect Aberrations). You can also set conditions for creatures that don't trigger the glyph, such as those who say a certain password.\nExplosive Rune. When triggered, the glyph erupts with magical energy in a 20-foot-radius Sphere centered on the glyph. Each creature in the area makes a Dexterity saving throw. A creature takes 5d8 Acid, Cold, Fire, Lightning, or Thunder damage (your choice when you create the glyph) on a failed save or half as much damage on a successful one.\nSpell Glyph. You can store a prepared spell of level 3 or lower in the glyph by casting it as part of creating the glyph. The spell must target a single creature or an area. The spell being stored has no immediate effect when cast in this way.\nWhen the glyph is triggered, the stored spell takes effect. If the spell has a target, it targets the creature that triggered the glyph. If the spell affects an area, the area is centered on that creature. If the spell summons Hostile creatures or creates harmful objects or traps, they appear as close as possible to the intruder and attack it. If the spell requires Concentration, it lasts until the end of its full duration.\nUsing a Higher-Level Spell Slot. The damage of an explosive rune increases by 1d8 for each spell slot level above 3. If you create a spell glyph, you can store any spell of up to the same level as the spell slot you use for the Glyph of Warding.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "hour",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "powdered diamond worth 200+ GP, which the spell consumes",
        "materialItem": {
          "key": "diamond-dust",
          "value": 200,
          "qty": 1
        },
        "goldCost": 200,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The glyph is the GM’s to place and trigger; it is noticed with a Wisdom (Perception) check against the spell save DC. Explosive rune: a 20-foot Sphere, Dexterity save, 5d8 of the chosen type, half on a success. A spell glyph holds a spell of level 3 or lower. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The damage of an explosive rune increases by 1d8 for each spell slot level above 3. If you create a spell glyph, you can store any spell of up to the same level as the spell slot you use for the Glyph of Warding. The GM applies it."
    }
  },
  {
    "name": "Major Image",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Illusion",
    "classes": [
      "Bard",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create the image of an object, a creature, or some other visible phenomenon that is no larger than a 20-foot Cube. The image appears at a spot that you can see within range and lasts for the duration. It seems real, including sounds, smells, and temperature appropriate to the thing depicted, but it can't deal damage or cause conditions.\nIf you are within range of the illusion, you can take a Magic action to cause the image to move to any other spot within range. As the image changes location, you can alter its appearance so that its movements appear natural for the image. For example, if you create an image of a creature and move it, you can alter the image so that it appears to be walking. Similarly, you can cause the illusion to make different sounds at different times, even making it carry on a conversation, for example.\nPhysical interaction with the image reveals it to be an illusion, for things can pass through it. A creature that takes a Study action to examine the image can determine that it is an illusion with a successful Intelligence (Investigation) check against your spell save DC. If a creature discerns the illusion for what it is, the creature can see through the image, and its other sensory qualities become faint to the creature.\nUsing a Higher-Level Spell Slot. The spell lasts until dispelled, without requiring Concentration, if cast with a level 4+ spell slot.",
    "color": "#b0a8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a bit of fleece",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The image can’t deal damage or cause conditions. The GM rules on who sees through it: an Intelligence (Investigation) check against the caster’s spell save DC. The GM applies it."
      }
    ],
    "upcast": {
      "note": "The spell lasts until dispelled, without requiring Concentration, if cast with a level 4+ spell slot. The GM applies it."
    }
  },
  {
    "name": "Mass Healing Word",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Cleric"
    ],
    "subclasses": [],
    "description": "Up to six creatures of your choice that you can see within range regain Hit Points equal to 2d4 plus your spellcasting ability modifier.\nUsing a Higher-Level Spell Slot. The healing increases by 1d4 for each spell slot level above 3.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "bonus",
        "amount": 1,
        "unit": "bonus action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 60,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 6,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "heal",
        "count": 2,
        "sides": 4,
        "flat": 0,
        "healsAnyType": true,
        "perSlot": {
          "count": 1,
          "sides": 4
        }
      }
    ]
  },
  {
    "name": "Meld into Stone",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Cleric",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You step into a stone object or surface large enough to fully contain your body, merging yourself and your equipment with the stone for the duration. You must touch the stone to do so. Nothing of your presence remains visible or otherwise detectable by nonmagical senses.\nWhile merged with the stone, you can't see what occurs outside it, and any Wisdom (Perception) checks you make to hear sounds outside it are made with Disadvantage. You remain aware of the passage of time and can cast spells on yourself while merged in the stone. You can use 5 feet of movement to leave the stone where you entered it, which ends the spell. You otherwise can't move.\nMinor physical damage to the stone doesn't harm you, but its partial destruction or a change in its shape (to the extent that you no longer fit within it) expels you and deals 6d6 Force damage to you. The stone's complete destruction (or transmutation into a different substance) expels you and deals 50 Force damage to you. If expelled, you move into an unoccupied space closest to where you first entered and have the Prone condition.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster merges into stone; damage to the stone can expel them. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Nondetection",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Abjuration",
    "classes": [
      "Bard",
      "Ranger",
      "Wizard"
    ],
    "subclasses": [],
    "description": "For the duration, you hide a target that you touch from Divination spells. The target can be a willing creature, or it can be a place or an object no larger than 10 feet in any dimension. The target can't be targeted by any Divination spell or perceived through magical scrying sensors.",
    "color": "#9ec8e0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a pinch of diamond dust worth 25+ GP, which the spell consumes",
        "materialItem": {
          "key": "diamond-dust",
          "value": 25,
          "qty": 1
        },
        "goldCost": 25,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Divination spells can’t target the creature, place or object, nor can scrying sensors perceive it. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Plant Growth",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "This spell channels vitality into plants. The casting time you use determines whether the spell has the Overgrowth or the Enrichment effect below.\nOvergrowth. Choose a point within range. All normal plants in a 100-foot-radius Sphere centered on that point become thick and overgrown. A creature moving through that area must spend 4 feet of movement for every 1 foot it moves. You can exclude one or more areas of any size within the spell's area from being affected.\nEnrichment. All plants in a half-mile radius centered on a point within range become enriched for 365 days. The plants yield twice the normal amount of food when harvested. They can benefit from only one Plant Growth per year.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": false
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 100
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "Overgrowth (as an action): a creature moving through costs 4 feet of movement per foot; the caster may exclude parts. Enrichment (over 8 hours) enriches the land for 365 days, once a year. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Revivify",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Cleric",
      "Druid",
      "Paladin",
      "Ranger"
    ],
    "subclasses": [],
    "description": "You touch a creature that has died within the last minute. That creature revives with 1 Hit Point. This spell can't revive a creature that has died of old age, nor does it restore any missing body parts.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a diamond worth 300+ GP, which the spell consumes",
        "materialItem": {
          "key": "diamond",
          "value": 300,
          "qty": 1
        },
        "goldCost": 300,
        "consumed": true
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A creature dead for less than a minute revives with 1 Hit Point: clear Dead and set its Hit Points to 1. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sending",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You send a short message of 25 words or fewer to a creature you have met or a creature described to you by someone who has met it. The target hears the message in its mind, recognizes you as the sender if it knows you, and can answer in a like manner immediately. The spell enables targets to understand the meaning of your message.\nYou can send the message across any distance and even to other planes of existence, but if the target is on a different plane than you, there is a 5 percent chance that the message doesn't arrive. You know if the delivery fails.\nUpon receiving your message, a creature can block your ability to reach it again with this spell for 8 hours. If you try to send another message during that time, you learn that you are blocked, and the spell fails.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a copper wire",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The caster sends a message of 25 words or fewer to a creature they have met or had described; it can answer at once. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Sleet Storm",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Druid",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "Until the spell ends, sleet falls in a 40-foot-tall, 20-foot-radius Cylinder centered on a point you choose within range. The area is Heavily Obscured, and exposed flames in the area are doused.\nGround in the Cylinder is Difficult Terrain. When a creature enters the Cylinder for the first time on a turn or starts its turn there, it must succeed on a Dexterity saving throw or have the Prone condition and lose Concentration.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a miniature umbrella",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 150,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cylinder",
        "size": 20,
        "height": 40
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "difficult"
        }
      },
      {
        "kind": "text",
        "text": "The area is Heavily Obscured. A creature entering it on a turn or starting its turn there makes a Dexterity saving throw or has the Prone condition and loses Concentration. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Slow",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Transmutation",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You alter time around up to six creatures of your choice in a 40-foot Cube within range. Each target must succeed on a Wisdom saving throw or be affected by this spell for the duration.\nAn affected target's Speed is halved, it takes a −2 penalty to AC and Dexterity saving throws, and it can't take Reactions. On its turns, it can take either an action or a Bonus Action, not both, and it can make only one attack if it takes the Attack action. If it casts a spell with a Somatic component, there is a 25 percent chance the spell fails as a result of the target making the spell's gestures too slowly.\nAn affected target repeats the save at the end of each of its turns, ending the spell on itself on a success.",
    "color": "#c8b07a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a drop of molasses",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "cube",
        "size": 40,
        "exempt": {
          "choose": "any"
        }
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "status",
        "condition": "Slowed",
        "ability": "wis",
        "dc": 0,
        "turns": 10
      },
      {
        "kind": "text",
        "text": "The target repeats the WIS save at the end of each of its turns. The GM rolls it.",
        "legacy": {
          "repeatSave": {
            "at": "end",
            "ability": "wis"
          }
        }
      },
      {
        "kind": "text",
        "text": "Up to six creatures. Speed halved, -2 to AC and Dexterity saves, no Reactions, an action or a Bonus Action but not both, one attack with the Attack action; a spell with a Somatic component fails on 25 percent. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Speak with Dead",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Bard",
      "Cleric",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You grant the semblance of life to a corpse of your choice within range, allowing it to answer questions you pose. The corpse must have a mouth, and this spell fails if the deceased creature was Undead when it died. The spell also fails if the corpse was the target of this spell within the past 10 days.\nUntil the spell ends, you can ask the corpse up to five questions. The corpse knows only what it knew in life, including the languages it knew. Answers are usually brief, cryptic, or repetitive, and the corpse is under no compulsion to offer a truthful answer if you are antagonistic toward it or it recognizes you as an enemy. This spell doesn't return the creature's soul to its body, only its animating spirit. Thus, the corpse can't learn new information, doesn't comprehend anything that has happened since it died, and can't speculate about future events.",
    "color": "#7a9a7a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "burning incense",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 10,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The corpse answers up to five questions; it is under no compulsion to be truthful. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Spirit Guardians",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Cleric"
    ],
    "subclasses": [],
    "description": "Protective spirits flit around you in a 15-foot Emanation for the duration. If you are good or neutral, their spectral form appears angelic or fey (your choice). If you are evil, they appear fiendish.\nWhen you cast this spell, you can designate creatures to be unaffected by it. Any other creature's Speed is halved in the Emanation, and whenever the Emanation enters a creature's space and whenever a creature enters the Emanation or ends its turn there, the creature must make a Wisdom saving throw. On a failed save, the creature takes 3d8 Radiant damage (if you are good or neutral) or 3d8 Necrotic damage (if you are evil). On a successful save, the creature takes half as much damage. A creature makes this save only once per turn.\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 3.",
    "color": "#fff1a8",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a prayer scroll",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 15,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "emanation",
        "size": 15,
        "exempt": {
          "choose": "any"
        }
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "wis",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 8,
            "flat": 0,
            "type": "Radiant"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 8
        }
      },
      {
        "kind": "hazard",
        "turns": 100,
        "onEntry": true,
        "perTurn": false,
        "endTurn": true
      },
      {
        "kind": "text",
        "text": "A creature in the area has its speed halved while it stands in the zone the spell leaves; the creatures the caster spares are not slowed.",
        "legacy": {
          "halvesSpeed": true
        }
      },
      {
        "kind": "text",
        "text": "An evil caster’s spirits deal Necrotic damage instead. A creature makes the save only once per turn. The GM applies it."
      }
    ]
  },
  {
    "name": "Stinking Cloud",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Conjuration",
    "classes": [
      "Bard",
      "Sorcerer",
      "Wizard"
    ],
    "subclasses": [],
    "description": "You create a 20-foot-radius Sphere of yellow, nauseating gas centered on a point within range. The cloud is Heavily Obscured. The cloud lingers in the air for the duration or until a strong wind (such as the one created by Gust of Wind) disperses it.\nEach creature that starts its turn in the Sphere must succeed on a Constitution saving throw or have the Poisoned condition until the end of the current turn. While Poisoned in this way, the creature can't take an action or a Bonus Action.",
    "color": "#c6a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a rotten egg",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 90,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "sphere",
        "size": 20
      }
    ],
    "resolution": {},
    "effects": [
      {
        "kind": "zone",
        "zone": {
          "kind": "fog"
        }
      },
      {
        "kind": "text",
        "text": "A creature starting its turn in the Sphere makes a Constitution saving throw or has the Poisoned condition until the end of that turn, and can’t take an action or a Bonus Action. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Tiny Hut",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Bard",
      "Wizard"
    ],
    "subclasses": [],
    "description": "A 10-foot Emanation springs into existence around you and remains stationary for the duration. The spell fails when you cast it if the Emanation isn't big enough to fully encapsulate all creatures in its area.\nCreatures and objects within the Emanation when you cast the spell can move through it freely. All other creatures and objects are barred from passing through it. Spells of level 3 or lower can't be cast through it, and the effects of such spells can't extend into it.\nThe atmosphere inside the Emanation is comfortable and dry, regardless of the weather outside. Until the spell ends, you can command the interior to have Dim Light or Darkness (no action required). The Emanation is opaque from the outside and of any color you choose, but it's transparent from the inside.\nThe spell ends early if you leave the Emanation or if you cast it again.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "time",
        "amount": 1,
        "unit": "minute",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": true,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a crystal bead",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 0,
      "concentration": false
    },
    "targeting": {
      "kind": "self",
      "count": 0,
      "mustSee": false,
      "lineOfEffect": false
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "A 10-foot Emanation around the caster: creatures inside can pass, nothing else can, and spells of level 3 or lower can’t pass in. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Tongues",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Divination",
    "classes": [
      "Bard",
      "Cleric",
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "This spell grants the creature you touch the ability to understand any spoken or signed language that it hears or sees. Moreover, when the target communicates by speaking or signing, any creature that knows at least one language can understand it if that creature can hear the speech or see the signing.",
    "color": "#9edcc0",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": false,
        "material": true,
        "materialDesc": "a miniature ziggurat",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": false
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {},
    "effects": [
      {
        "kind": "text",
        "text": "The creature understands any spoken or signed language, and is understood by any creature that knows a language. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  },
  {
    "name": "Vampiric Touch",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Necromancy",
    "classes": [
      "Sorcerer",
      "Warlock",
      "Wizard"
    ],
    "subclasses": [],
    "description": "The touch of your shadow-wreathed hand can siphon life force from others to heal your wounds. Make a melee spell attack against one creature within reach. On a hit, the target takes 3d6 Necrotic damage, and you regain Hit Points equal to half the amount of Necrotic damage dealt.\nUntil the spell ends, you can make the attack again on each of your turns as a Magic action, targeting the same creature or a different one.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 3.",
    "color": "#6b8f5a",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": false,
        "materialDesc": "",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 5,
      "concentration": true
    },
    "targeting": {
      "kind": "creature",
      "count": 1,
      "mustSee": true,
      "lineOfEffect": true
    },
    "areas": [],
    "resolution": {
      "custom": "vampiric-touch",
      "attack": true,
      "melee": true
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 3,
            "sides": 6,
            "flat": 0,
            "type": "Necrotic"
          }
        ],
        "perSlot": {
          "count": 1,
          "sides": 6
        }
      },
      {
        "kind": "lifeSteal",
        "fraction": 0.5,
        "type": "Necrotic"
      },
      {
        "kind": "text",
        "text": "On each later turn, while concentrating, the caster may use an action to make the attack again, with no slot: choose \"Attack again\" when casting it.",
        "legacy": {
          "repeatableWhileConcentrating": true
        }
      }
    ]
  },
  {
    "name": "Wind Wall",
    "schemaVersion": 3,
    "edition": "2024",
    "rulesVersion": "2024",
    "source": "srd-5.2.1",
    "level": 3,
    "school": "Evocation",
    "classes": [
      "Druid",
      "Ranger"
    ],
    "subclasses": [],
    "description": "A wall of strong wind rises from the ground at a point you choose within range. You can make the wall up to 50 feet long, 15 feet high, and 1 foot thick. You can shape the wall in any way you choose so long as it makes one continuous path along the ground. The wall lasts for the duration.\nWhen the wall appears, each creature in its area makes a Strength saving throw, taking 4d8 Bludgeoning damage on a failed save or half as much damage on a successful one.\nThe strong wind keeps fog, smoke, and other gases at bay. Small or smaller flying creatures or objects can't pass through the wall. Loose, lightweight materials brought into the wall fly upward. Arrows, bolts, and other ordinary projectiles launched at targets behind the wall are deflected upward and miss automatically. Boulders hurled by Giants or siege engines, and similar projectiles, are unaffected. Creatures in gaseous form can't pass through it.",
    "color": "#e0a86b",
    "casting": {
      "time": {
        "type": "action",
        "amount": 1,
        "unit": "action",
        "trigger": ""
      },
      "reactionTrigger": "",
      "ritual": false,
      "components": {
        "verbal": true,
        "somatic": true,
        "material": true,
        "materialDesc": "a fan and a feather",
        "materialItem": null,
        "goldCost": 0,
        "consumed": false
      },
      "range": 120,
      "concentration": true
    },
    "targeting": {
      "kind": "area",
      "count": 1,
      "mustSee": false,
      "lineOfEffect": true
    },
    "areas": [
      {
        "shape": "line",
        "size": 50,
        "width": 1,
        "anchor": "point"
      }
    ],
    "resolution": {
      "attack": false,
      "save": {
        "on": true,
        "ability": "str",
        "dc": 0,
        "half": true
      }
    },
    "effects": [
      {
        "kind": "damage",
        "parts": [
          {
            "count": 4,
            "sides": 8,
            "flat": 0,
            "type": "Bludgeoning"
          }
        ]
      },
      {
        "kind": "text",
        "text": "Small or smaller flyers can’t pass the wall, and ordinary arrows and bolts shot through it miss. The GM applies it."
      }
    ],
    "upcast": {
      "none": true
    }
  }
];
var STANDARD_SPELLS = SPELL_LIBRARY.map((typeof spellRecordFromV3 === 'function') ? spellRecordFromV3
  : require('./spell-schema.js').spellRecordFromV3);


// ============================================================================
// GENERATED by tools/enrich-presets.js - DO NOT EDIT BY HAND (v9.75)
// ----------------------------------------------------------------------------
// Structured mechanics for the built-in presets, derived once at build time
// from their stat-block prose. The prose above is unchanged and remains the
// human-readable description; these fields are the authoritative MECHANICS, so
// no runtime path has to re-parse English to spawn a creature.
// Regenerate with: node tools/enrich-presets.js --write
// ============================================================================
var PRESET_MECHANICS = {
  "bnb:robin": {"speeds":{"walk":10,"fly":30},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_robin_dive_peck","name":"Dive Peck","equipped":true,"attacks":[{"id":"atk_bnb_robin_dive_peck","name":"Dive Peck","toHit":4,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:blue_tit": {"speeds":{"walk":10,"fly":35},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_blue_tit_peck","name":"Peck","equipped":true,"attacks":[{"id":"atk_bnb_blue_tit_peck","name":"Peck","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:great_tit": {"speeds":{"walk":10,"fly":35},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_great_tit_peck","name":"Peck","equipped":true,"attacks":[{"id":"atk_bnb_great_tit_peck","name":"Peck","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:red_wing": {"speeds":{"walk":10,"fly":40},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_red_wing_wing_buffet","name":"Wing Buffet","equipped":true,"attacks":[{"id":"atk_bnb_red_wing_wing_buffet","name":"Wing Buffet","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Bludgeoning"}]}]}]},
  "bnb:sparrow": {"speeds":{"walk":15,"fly":45},"speed":15,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_sparrow_beak_strike","name":"Beak Strike","equipped":true,"attacks":[{"id":"atk_bnb_sparrow_beak_strike","name":"Beak Strike","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:hedgehog": {"speeds":{"walk":25},"speed":25,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_hedgehog_snout_butt","name":"Snout Butt","equipped":true,"attacks":[{"id":"atk_bnb_hedgehog_snout_butt","name":"Snout Butt","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":1,"type":"Bludgeoning"}]}]}]},
  "bnb:ferret": {"speeds":{"walk":35,"climb":20},"speed":35,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_ferret_ferocious_bite","name":"Ferocious Bite","equipped":true,"attacks":[{"id":"atk_bnb_ferret_ferocious_bite","name":"Ferocious Bite","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:smooth_newt": {"speeds":{"walk":20,"swim":25},"speed":20,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_smooth_newt_tail_lash","name":"Tail Lash","equipped":true,"attacks":[{"id":"atk_bnb_smooth_newt_tail_lash","name":"Tail Lash","toHit":3,"range":10,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Bludgeoning"}]}]}]},
  "bnb:bank_vole": {"speeds":{"walk":20,"burrow":10},"speed":20},
  "bnb:house_spider": {"speeds":{"walk":25,"climb":25},"speed":25,"weapons":[{"id":"wpn_bnb_house_spider_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_house_spider_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"},{"count":1,"sides":4,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:bullfinch": {"speeds":{"walk":10,"fly":40},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_bullfinch_powerful_beak","name":"Powerful Beak","equipped":true,"attacks":[{"id":"atk_bnb_bullfinch_powerful_beak","name":"Powerful Beak","toHit":4,"range":5,"damage":[{"count":2,"sides":6,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:starling": {"speeds":{"walk":10,"fly":40},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_starling_wing_strike","name":"Wing Strike","equipped":true,"attacks":[{"id":"atk_bnb_starling_wing_strike","name":"Wing Strike","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":0,"type":"Bludgeoning"}]}]}]},
  "bnb:house_martin": {"speeds":{"walk":10,"fly":50},"speed":10,"sizeCategory":"Medium","size":"Medium"},
  "bnb:swallow": {"speeds":{"walk":10,"fly":60},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_swallow_razor_dive","name":"Razor Dive","equipped":true,"attacks":[{"id":"atk_bnb_swallow_razor_dive","name":"Razor Dive","toHit":6,"range":5,"damage":[{"count":2,"sides":8,"modifier":3,"type":"Piercing"}]}]}]},
  "bnb:owl": {"speeds":{"walk":10,"fly":50},"speed":10,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_owl_talons","name":"Talons","equipped":true,"attacks":[{"id":"atk_bnb_owl_talons","name":"Talons","toHit":7,"range":5,"damage":[{"count":2,"sides":10,"modifier":4,"type":"Slashing"}]}]},{"id":"wpn_bnb_owl_beak","name":"Beak","equipped":true,"attacks":[{"id":"atk_bnb_owl_beak","name":"Beak","toHit":7,"range":5,"damage":[{"count":2,"sides":8,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:mink": {"speeds":{"walk":35,"swim":25},"speed":35,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_mink_ferocious_bite","name":"Ferocious Bite","equipped":true,"attacks":[{"id":"atk_bnb_mink_ferocious_bite","name":"Ferocious Bite","toHit":5,"range":5,"damage":[{"count":2,"sides":8,"modifier":3,"type":"Piercing"}]}]}]},
  "bnb:polecat": {"speeds":{"walk":40,"climb":25},"speed":40,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_polecat_vicious_bite","name":"Vicious Bite","equipped":true,"attacks":[{"id":"atk_bnb_polecat_vicious_bite","name":"Vicious Bite","toHit":6,"range":5,"damage":[{"count":2,"sides":10,"modifier":3,"type":"Piercing"}]}]}]},
  "bnb:great_crested_newt": {"speeds":{"walk":25,"swim":30},"speed":25,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_great_crested_newt_tail_sweep","name":"Tail Sweep","equipped":true,"attacks":[{"id":"atk_bnb_great_crested_newt_tail_sweep","name":"Tail Sweep","toHit":4,"range":10,"damage":[{"count":1,"sides":10,"modifier":2,"type":"Bludgeoning"}]}]}]},
  "bnb:rhinoceros_beetle": {"speeds":{"walk":25,"fly":20},"speed":25,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_rhinoceros_beetle_horn_strike","name":"Horn Strike","equipped":true,"attacks":[{"id":"atk_bnb_rhinoceros_beetle_horn_strike","name":"Horn Strike","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"}]}]}]},
  "bnb:stag_beetle": {"speeds":{"walk":20,"fly":20},"speed":20,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_stag_beetle_mandible_clamp","name":"Mandible Clamp","equipped":true,"attacks":[{"id":"atk_bnb_stag_beetle_mandible_clamp","name":"Mandible Clamp","toHit":5,"range":5,"damage":[{"count":2,"sides":6,"modifier":3,"type":"Piercing"}]}]}]},
  "bnb:bushcricket": {"speeds":{"walk":30,"fly":20},"speed":30,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_bushcricket_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_bushcricket_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":1,"type":"Piercing"}]}]}]},
  "bnb:rose_chafer": {"speeds":{"walk":15,"fly":25},"speed":15,"sizeCategory":"Small","size":"Small","weapons":[{"id":"wpn_bnb_rose_chafer_mandible_nip","name":"Mandible Nip","equipped":true,"attacks":[{"id":"atk_bnb_rose_chafer_mandible_nip","name":"Mandible Nip","toHit":2,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:common_pipistrelle": {"speeds":{"walk":5,"fly":30},"speed":5,"sizeCategory":"Small","size":"Small","weapons":[{"id":"wpn_bnb_common_pipistrelle_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_common_pipistrelle_bite","name":"Bite","toHit":2,"range":5,"damage":[{"count":1,"sides":3,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:notch_eared_bat": {"speeds":{"walk":5,"fly":30},"speed":5,"sizeCategory":"Small","size":"Small","weapons":[{"id":"wpn_bnb_notch_eared_bat_dive_bite","name":"Dive Bite","equipped":true,"attacks":[{"id":"atk_bnb_notch_eared_bat_dive_bite","name":"Dive Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:soprano_pipistrelle": {"speeds":{"walk":5,"fly":35},"speed":5,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_soprano_pipistrelle_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_soprano_pipistrelle_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:lesser_noctule": {"speeds":{"walk":5,"fly":40},"speed":5,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_lesser_noctule_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_lesser_noctule_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:common_noctule": {"speeds":{"walk":5,"fly":45},"speed":5,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_common_noctule_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_common_noctule_bite","name":"Bite","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"}]}]}]},
  "bnb:greater_noctule": {"speeds":{"walk":5,"fly":50},"speed":5,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_greater_noctule_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_greater_noctule_bite","name":"Bite","toHit":6,"range":5,"damage":[{"count":2,"sides":8,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:garden_spider": {"speeds":{"walk":25,"climb":25},"speed":25,"weapons":[{"id":"wpn_bnb_garden_spider_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_garden_spider_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"},{"count":1,"sides":4,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:ladybird_spider": {"speeds":{"walk":25,"climb":25},"speed":25,"weapons":[{"id":"wpn_bnb_ladybird_spider_venomous_bite","name":"Venomous Bite","equipped":true,"attacks":[{"id":"atk_bnb_ladybird_spider_venomous_bite","name":"Venomous Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"},{"count":2,"sides":4,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:wasp_spider": {"speeds":{"walk":30,"climb":30},"speed":30,"weapons":[{"id":"wpn_bnb_wasp_spider_venom_bite","name":"Venom Bite","equipped":true,"attacks":[{"id":"atk_bnb_wasp_spider_venom_bite","name":"Venom Bite","toHit":4,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Piercing"},{"count":2,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:tubeweb_spider": {"speeds":{"walk":30,"climb":30},"speed":30,"weapons":[{"id":"wpn_bnb_tubeweb_spider_venomous_bite","name":"Venomous Bite","equipped":true,"attacks":[{"id":"atk_bnb_tubeweb_spider_venomous_bite","name":"Venomous Bite","toHit":5,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"},{"count":3,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:wolf_spider": {"speeds":{"walk":40,"climb":30},"speed":40,"weapons":[{"id":"wpn_bnb_wolf_spider_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_wolf_spider_bite","name":"Bite","toHit":6,"range":5,"damage":[{"count":2,"sides":6,"modifier":3,"type":"Piercing"},{"count":3,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:cave_spider": {"speeds":{"walk":40,"climb":40},"speed":40,"weapons":[{"id":"wpn_bnb_cave_spider_massive_bite","name":"Massive Bite","equipped":true,"attacks":[{"id":"atk_bnb_cave_spider_massive_bite","name":"Massive Bite","toHit":7,"range":5,"damage":[{"count":2,"sides":10,"modifier":5,"type":"Piercing"},{"count":4,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:ladybug": {"speeds":{"walk":15,"fly":20},"speed":15,"weapons":[{"id":"wpn_bnb_ladybug_mandible_bite","name":"Mandible Bite","equipped":true,"attacks":[{"id":"atk_bnb_ladybug_mandible_bite","name":"Mandible Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:pillbug": {"speeds":{"walk":10},"speed":10,"weapons":[{"id":"wpn_bnb_pillbug_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_pillbug_bite","name":"Bite","toHit":2,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:waterscorpion": {"speeds":{"walk":10,"swim":25},"speed":10,"weapons":[{"id":"wpn_bnb_waterscorpion_piercing_beak","name":"Piercing Beak","equipped":true,"attacks":[{"id":"atk_bnb_waterscorpion_piercing_beak","name":"Piercing Beak","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"},{"count":1,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:praying_mantis": {"speeds":{"walk":30,"fly":20},"speed":30,"sizeCategory":"Medium","size":"Medium"},
  "bnb:emperor_dragonfly": {"speeds":{"walk":5,"fly":60},"speed":5,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_emperor_dragonfly_mandible_strike","name":"Mandible Strike","equipped":true,"attacks":[{"id":"atk_bnb_emperor_dragonfly_mandible_strike","name":"Mandible Strike","toHit":7,"range":5,"damage":[{"count":2,"sides":8,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:bumblebee": {"speeds":{"walk":10,"fly":30},"speed":10,"weapons":[{"id":"wpn_bnb_bumblebee_sting","name":"Sting","equipped":true,"attacks":[{"id":"atk_bnb_bumblebee_sting","name":"Sting","toHit":3,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"},{"count":1,"sides":4,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:honeybee": {"speeds":{"walk":10,"fly":30},"speed":10,"weapons":[{"id":"wpn_bnb_honeybee_sting","name":"Sting","equipped":true,"attacks":[{"id":"atk_bnb_honeybee_sting","name":"Sting","toHit":2,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"},{"count":1,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:yellow_jacket": {"speeds":{"walk":10,"fly":35},"speed":10},
  "bnb:hornet": {"speeds":{"walk":10,"fly":40},"speed":10,"sizeCategory":"Medium","size":"Medium","weapons":[{"id":"wpn_bnb_hornet_venom_sting","name":"Venom Sting","equipped":true,"attacks":[{"id":"atk_bnb_hornet_venom_sting","name":"Venom Sting","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"},{"count":2,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:mole_cricket": {"speeds":{"walk":25,"fly":20,"burrow":15},"speed":25,"weapons":[{"id":"wpn_bnb_mole_cricket_forelegs_strike","name":"Forelegs Strike","equipped":true,"attacks":[{"id":"atk_bnb_mole_cricket_forelegs_strike","name":"Forelegs Strike","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":1,"type":"Slashing"}]}]}]},
  "bnb:six_spot_burnet": {"speeds":{"walk":10,"fly":25},"speed":10,"sizeCategory":"Small","size":"Small"},
  "bnb:mimic_hoverfly": {"speeds":{"walk":5,"fly":30},"speed":5,"sizeCategory":"Small","size":"Small"},
  "bnb:pine_weevil": {"speeds":{"walk":20,"climb":20},"speed":20,"weapons":[{"id":"wpn_bnb_pine_weevil_gnaw","name":"Gnaw","equipped":true,"attacks":[{"id":"atk_bnb_pine_weevil_gnaw","name":"Gnaw","toHit":2,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:leech": {"speeds":{"walk":10,"swim":25},"speed":10,"weapons":[{"id":"wpn_bnb_leech_latch_on","name":"Latch On","equipped":true,"attacks":[{"id":"atk_bnb_leech_latch_on","name":"Latch On","toHit":4,"range":5,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:jay": {"speeds":{"walk":15,"fly":35},"speed":15,"weapons":[{"id":"wpn_bnb_jay_beak_strike","name":"Beak Strike","equipped":true,"attacks":[{"id":"atk_bnb_jay_beak_strike","name":"Beak Strike","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Piercing"}]}]}]},
  "bnb:jackdaw": {"speeds":{"walk":15,"fly":40},"speed":15,"weapons":[{"id":"wpn_bnb_jackdaw_beak_strike","name":"Beak Strike","equipped":true,"attacks":[{"id":"atk_bnb_jackdaw_beak_strike","name":"Beak Strike","toHit":4,"range":5,"damage":[{"count":1,"sides":8,"modifier":2,"type":"Piercing"}]}]}]},
  "bnb:magpie": {"speeds":{"walk":15,"fly":40},"speed":15,"weapons":[{"id":"wpn_bnb_magpie_beak_and_claw","name":"Beak and Claw","equipped":true,"attacks":[{"id":"atk_bnb_magpie_beak_and_claw","name":"Beak and Claw","toHit":5,"range":5,"damage":[{"count":2,"sides":6,"modifier":3,"type":"Piercing"}]}]}]},
  "bnb:crow": {"speeds":{"walk":15,"fly":45},"speed":15,"weapons":[{"id":"wpn_bnb_crow_beak_and_claw","name":"Beak and Claw","equipped":true,"attacks":[{"id":"atk_bnb_crow_beak_and_claw","name":"Beak and Claw","toHit":6,"range":5,"damage":[{"count":2,"sides":8,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:raven_wild": {"speeds":{"walk":10,"fly":50},"speed":10,"weapons":[{"id":"wpn_bnb_raven_wild_beak_strike","name":"Beak Strike","equipped":true,"attacks":[{"id":"atk_bnb_raven_wild_beak_strike","name":"Beak Strike","toHit":10,"range":5,"damage":[{"count":3,"sides":10,"modifier":6,"type":"Piercing"}]}]},{"id":"wpn_bnb_raven_wild_wing_slam","name":"Wing Slam","equipped":true,"attacks":[{"id":"atk_bnb_raven_wild_wing_slam","name":"Wing Slam","toHit":10,"range":10,"damage":[{"count":2,"sides":8,"modifier":6,"type":"Bludgeoning"}]}]}]},
  "bnb:sparrowhawk": {"speeds":{"walk":10,"fly":55},"speed":10,"weapons":[{"id":"wpn_bnb_sparrowhawk_talon_strike","name":"Talon Strike","equipped":true,"attacks":[{"id":"atk_bnb_sparrowhawk_talon_strike","name":"Talon Strike","toHit":7,"range":5,"damage":[{"count":2,"sides":8,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:red_kite": {"speeds":{"walk":10,"fly":55},"speed":10,"weapons":[{"id":"wpn_bnb_red_kite_talon_strike","name":"Talon Strike","equipped":true,"attacks":[{"id":"atk_bnb_red_kite_talon_strike","name":"Talon Strike","toHit":8,"range":5,"damage":[{"count":2,"sides":10,"modifier":5,"type":"Slashing"}]}]}]},
  "bnb:kestrel": {"speeds":{"walk":10,"fly":60},"speed":10,"weapons":[{"id":"wpn_bnb_kestrel_talon_strike","name":"Talon Strike","equipped":true,"attacks":[{"id":"atk_bnb_kestrel_talon_strike","name":"Talon Strike","toHit":9,"range":5,"damage":[{"count":3,"sides":8,"modifier":5,"type":"Piercing"}]}]}]},
  "bnb:pine_marten": {"speeds":{"walk":40,"climb":40},"speed":40,"weapons":[{"id":"wpn_bnb_pine_marten_ferocious_bite","name":"Ferocious Bite","equipped":true,"attacks":[{"id":"atk_bnb_pine_marten_ferocious_bite","name":"Ferocious Bite","toHit":7,"range":5,"damage":[{"count":2,"sides":10,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:adder": {"speeds":{"walk":30,"swim":20},"speed":30,"weapons":[{"id":"wpn_bnb_adder_venomous_bite","name":"Venomous Bite","equipped":true,"attacks":[{"id":"atk_bnb_adder_venomous_bite","name":"Venomous Bite","toHit":5,"range":5,"damage":[{"count":1,"sides":6,"modifier":2,"type":"Piercing"},{"count":3,"sides":6,"modifier":0,"type":"Poison"}]}]}]},
  "bnb:natterjack_toad": {"speeds":{"walk":20,"swim":15},"speed":20,"weapons":[{"id":"wpn_bnb_natterjack_toad_tongue_lash","name":"Tongue Lash","equipped":true,"attacks":[{"id":"atk_bnb_natterjack_toad_tongue_lash","name":"Tongue Lash","toHit":2,"range":10,"damage":[{"count":1,"sides":4,"modifier":0,"type":"Bludgeoning"}]}]}]},
  "bnb:sand_lizard": {"speeds":{"walk":30,"burrow":15},"speed":30,"weapons":[{"id":"wpn_bnb_sand_lizard_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_sand_lizard_bite","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":1,"type":"Piercing"}]}]},{"id":"wpn_bnb_sand_lizard_tail_slam","name":"Tail Slam","equipped":true,"attacks":[{"id":"atk_bnb_sand_lizard_tail_slam","name":"Tail Slam","toHit":3,"range":10,"damage":[{"count":1,"sides":6,"modifier":0,"type":"Bludgeoning"}]}]}]},
  "bnb:fire_salamander": {"speeds":{"walk":25,"swim":20},"speed":25},
  "bnb:roe_deer": {"speeds":{"walk":50},"speed":50,"weapons":[{"id":"wpn_bnb_roe_deer_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_roe_deer_hooves","name":"Hooves","toHit":8,"range":5,"damage":[{"count":2,"sides":8,"modifier":6,"type":"Bludgeoning"}]}]}]},
  "bnb:fallow_deer": {"speeds":{"walk":50},"speed":50,"weapons":[{"id":"wpn_bnb_fallow_deer_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_fallow_deer_hooves","name":"Hooves","toHit":9,"range":5,"damage":[{"count":2,"sides":10,"modifier":7,"type":"Bludgeoning"}]}]}]},
  "bnb:red_deer": {"speeds":{"walk":50},"speed":50,"weapons":[{"id":"wpn_bnb_red_deer_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_red_deer_hooves","name":"Hooves","toHit":11,"range":5,"damage":[{"count":3,"sides":10,"modifier":9,"type":"Bludgeoning"}]}]}]},
  "bnb:feral_goat": {"speeds":{"walk":40,"climb":35},"speed":40,"weapons":[{"id":"wpn_bnb_feral_goat_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_feral_goat_hooves","name":"Hooves","toHit":7,"range":5,"damage":[{"count":2,"sides":6,"modifier":5,"type":"Bludgeoning"}]}]}]},
  "bnb:ibex": {"speeds":{"walk":40,"climb":40},"speed":40,"weapons":[{"id":"wpn_bnb_ibex_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_ibex_hooves","name":"Hooves","toHit":8,"range":5,"damage":[{"count":2,"sides":8,"modifier":6,"type":"Bludgeoning"}]}]}]},
  "bnb:reindeer": {"speeds":{"walk":50,"swim":25},"speed":50,"weapons":[{"id":"wpn_bnb_reindeer_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_reindeer_hooves","name":"Hooves","toHit":8,"range":5,"damage":[{"count":2,"sides":10,"modifier":6,"type":"Bludgeoning"}]}]}]},
  "bnb:swine": {"speeds":{"walk":40},"speed":40,"weapons":[{"id":"wpn_bnb_swine_tusks","name":"Tusks","equipped":true,"attacks":[{"id":"atk_bnb_swine_tusks","name":"Tusks","toHit":9,"range":5,"damage":[{"count":3,"sides":8,"modifier":7,"type":"Piercing"}]}]}]},
  "bnb:horse": {"speeds":{"walk":60},"speed":60,"weapons":[{"id":"wpn_bnb_horse_hooves","name":"Hooves","equipped":true,"attacks":[{"id":"atk_bnb_horse_hooves","name":"Hooves","toHit":10,"range":5,"damage":[{"count":3,"sides":10,"modifier":8,"type":"Bludgeoning"}]}]}]},
  "bnb:bison": {"speeds":{"walk":50},"speed":50,"weapons":[{"id":"wpn_bnb_bison_gore","name":"Gore","equipped":true,"attacks":[{"id":"atk_bnb_bison_gore","name":"Gore","toHit":12,"range":5,"damage":[{"count":4,"sides":10,"modifier":10,"type":"Piercing"}]}]}]},
  "bnb:brown_bear": {"speeds":{"walk":40,"climb":30,"swim":30},"speed":40,"weapons":[{"id":"wpn_bnb_brown_bear_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_brown_bear_bite","name":"Bite","toHit":11,"range":5,"damage":[{"count":3,"sides":10,"modifier":9,"type":"Piercing"}]}]},{"id":"wpn_bnb_brown_bear_claws","name":"Claws","equipped":true,"attacks":[{"id":"atk_bnb_brown_bear_claws","name":"Claws","toHit":11,"range":5,"damage":[{"count":2,"sides":12,"modifier":9,"type":"Slashing"}]}]}]},
  "bnb:lupulella_wolf": {"speeds":{"walk":50},"speed":50,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_lupulella_wolf_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_lupulella_wolf_bite","name":"Bite","toHit":6,"range":5,"damage":[{"count":2,"sides":10,"modifier":4,"type":"Piercing"}]}]}]},
  "bnb:lupus_wolf": {"speeds":{"walk":50},"speed":50,"sizeCategory":"Large","size":"Large","weapons":[{"id":"wpn_bnb_lupus_wolf_bite","name":"Bite","equipped":true,"attacks":[{"id":"atk_bnb_lupus_wolf_bite","name":"Bite","toHit":8,"range":5,"damage":[{"count":3,"sides":10,"modifier":5,"type":"Piercing"}]}]}]},
  "bnb:aenocyon_wolf": {"speeds":{"walk":60},"speed":60,"weapons":[{"id":"wpn_bnb_aenocyon_wolf_titanic_bite","name":"Titanic Bite","equipped":true,"attacks":[{"id":"atk_bnb_aenocyon_wolf_titanic_bite","name":"Titanic Bite","toHit":10,"range":10,"damage":[{"count":4,"sides":12,"modifier":8,"type":"Piercing"}]}]}]},
  "builtin:goblin": {"speeds":{"walk":30},"speed":30},
  "builtin:commoner": {"speeds":{"walk":30},"speed":30},
  "builtin:guard": {"speeds":{"walk":30},"speed":30},
  "builtin:bandit": {"speeds":{"walk":30},"speed":30},
  "builtin:wolf": {"speeds":{"walk":40},"speed":40},
  "builtin:skeleton": {"speeds":{"walk":30},"speed":30},
  "builtin:chest": {"speeds":{"walk":30},"speed":30},
  "builtin:torch": {"speeds":{"walk":30},"speed":30},
  "builtin:candle": {"speeds":{"walk":30},"speed":30},
  "builtin:pouch": {"speeds":{"walk":30},"speed":30},
  "builtin:lever": {"speeds":{"walk":30},"speed":30},
  "builtin:key": {"speeds":{"walk":30},"speed":30},
  "builtin:book": {"speeds":{"walk":30},"speed":30},
  "builtin:door": {"speeds":{"walk":30},"speed":30},
  "builtin:reinforced_door": {"speeds":{"walk":30},"speed":30},
  "builtin:trap_door": {"speeds":{"walk":30},"speed":30},
  "builtin:reinforced_trap_door": {"speeds":{"walk":30},"speed":30},
  "builtin:unfinished_puppet": {"speeds":{"walk":30},"speed":30,"sizeCategory":"Medium","size":"Medium"},
  "builtin:jake": {"speeds":{"walk":30},"speed":30,"sizeCategory":"Medium","size":"Medium"},
  "builtin:tully": {"speeds":{"walk":35},"speed":35,"sizeCategory":"Medium","size":"Medium"},
  "builtin:coalan": {"speeds":{"walk":30},"speed":30},
  "builtin:yevgeny": {"speeds":{"walk":30},"speed":30},
  "builtin:ernest_broken": {"speeds":{"walk":30},"speed":30,"sizeCategory":"Medium","size":"Medium"},
  "builtin:laughing_puppet": {"speeds":{"walk":35,"climb":35},"speed":35,"sizeCategory":"Small","size":"Small"},
  "builtin:angmar": {"speeds":{"walk":30},"speed":30},
  "builtin:barry": {"speeds":{"walk":30},"speed":30},
  "builtin:ivar": {"speeds":{"walk":30},"speed":30},
  "builtin:charles": {"speeds":{"walk":30},"speed":30},
  "builtin:elisia": {"speeds":{"walk":30},"speed":30},
  "builtin:marta": {"speeds":{"walk":30},"speed":30},
  "builtin:oswin": {"speeds":{"walk":30},"speed":30},
  "builtin:gerrit": {"speeds":{"walk":30},"speed":30},
  "builtin:pip": {"speeds":{"walk":35},"speed":35},
  "builtin:npc_male_commoner": {"speeds":{"walk":30},"speed":30},
  "builtin:npc_female_commoner": {"speeds":{"walk":30},"speed":30},
  "builtin:npc_local_elite": {"speeds":{"walk":30},"speed":30},
  "builtin:npc_fighter_guard": {"speeds":{"walk":30},"speed":30},
  "builtin:npc_ranger_guard": {"speeds":{"walk":30},"speed":30},
  "builtin:young_child": {"speeds":{"walk":25},"speed":25},
  "builtin:child": {"speeds":{"walk":30},"speed":30},
  "builtin:teen": {"speeds":{"walk":30},"speed":30},
  "builtin:blacksmith": {"speeds":{"walk":30},"speed":30},
  "builtin:sick_village_guard": {"speeds":{"walk":25},"speed":25},
  "builtin:village_guard": {"speeds":{"walk":30},"speed":30},
  "builtin:priest": {"speeds":{"walk":30},"speed":30},
  "builtin:tavernkeeper": {"speeds":{"walk":30},"speed":30},
  "builtin:tinkerer": {"speeds":{"walk":30},"speed":30},
  "builtin:fisherman": {"speeds":{"walk":30},"speed":30},
  "builtin:orc": {"speeds":{"walk":30},"speed":30},
  "builtin:dog": {"speeds":{"walk":40},"speed":40},
  "builtin:cat": {"speeds":{"walk":40},"speed":40},
  "builtin:pigeon": {"speeds":{"walk":10},"speed":10},
  "builtin:large_toad": {"speeds":{"walk":20},"speed":20},
  "builtin:eagle": {"speeds":{"walk":10},"speed":10},
  "builtin:boar": {"speeds":{"walk":40},"speed":40},
  "builtin:elk": {"speeds":{"walk":50},"speed":50},
  "builtin:horse": {"speeds":{"walk":60},"speed":60},
  "builtin:chicken": {"speeds":{"walk":10},"speed":10},
  "builtin:donkey": {"speeds":{"walk":40},"speed":40},
  "builtin:mule": {"speeds":{"walk":40},"speed":40},
  "builtin:slime": {"speeds":{"walk":10},"speed":10},
  "srd:dog": {"speeds":{"walk":40},"speed":40,"weapons":[{"id":"wpn_dog","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_dog","name":"Bite","toHit":3,"range":5,"damage":[{"count":1,"sides":6,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:cat": {"speeds":{"walk":40,"climb":30},"speed":40,"weapons":[{"id":"wpn_cat","name":"Claws","equipped":true,"hands":0,"attacks":[{"id":"atk_cat","name":"Claws","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Slashing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:bat": {"speeds":{"walk":5,"fly":30},"speed":5,"weapons":[{"id":"wpn_bat","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_bat","name":"Bite","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:crab": {"speeds":{"walk":20,"swim":20},"speed":20,"weapons":[{"id":"wpn_crab","name":"Claw","equipped":true,"hands":0,"attacks":[{"id":"atk_crab","name":"Claw","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Bludgeoning"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:frog": {"speeds":{"walk":20,"swim":20},"speed":20},
  "srd:hawk": {"speeds":{"walk":10,"fly":60},"speed":10,"weapons":[{"id":"wpn_hawk","name":"Talons","equipped":true,"hands":0,"attacks":[{"id":"atk_hawk","name":"Talons","toHit":5,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Slashing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:lizard": {"speeds":{"walk":20,"climb":20},"speed":20,"weapons":[{"id":"wpn_lizard","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_lizard","name":"Bite","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:octopus": {"speeds":{"walk":5,"swim":30},"speed":5,"weapons":[{"id":"wpn_octopus","name":"Tentacles","equipped":true,"hands":0,"attacks":[{"id":"atk_octopus","name":"Tentacles","toHit":4,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Bludgeoning"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:owl": {"speeds":{"walk":5,"fly":60},"speed":5,"weapons":[{"id":"wpn_owl","name":"Talons","equipped":true,"hands":0,"attacks":[{"id":"atk_owl","name":"Talons","toHit":3,"range":5,"damage":[{"count":0,"sides":4,"modifier":0,"type":"Slashing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:snake": {"speeds":{"walk":30,"swim":30},"speed":30,"weapons":[{"id":"wpn_snake","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_snake","name":"Bite","toHit":5,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:quipper": {"speeds":{"walk":30,"swim":40},"speed":30,"weapons":[{"id":"wpn_quipper","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_quipper","name":"Bite","toHit":5,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:rat": {"speeds":{"walk":20,"burrow":10},"speed":20,"weapons":[{"id":"wpn_rat","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_rat","name":"Bite","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:raven": {"speeds":{"walk":10,"fly":50},"speed":10,"weapons":[{"id":"wpn_raven","name":"Beak","equipped":true,"hands":0,"attacks":[{"id":"atk_raven","name":"Beak","toHit":4,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:seahorse": {"speeds":{"walk":30,"swim":20},"speed":30},
  "srd:spider": {"speeds":{"walk":20,"climb":20},"speed":20,"weapons":[{"id":"wpn_spider","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_spider","name":"Bite","toHit":4,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:weasel": {"speeds":{"walk":30},"speed":30,"weapons":[{"id":"wpn_weasel","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_weasel","name":"Bite","toHit":5,"range":5,"damage":[{"count":0,"sides":4,"modifier":1,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
  "srd:mouse": {"speeds":{"walk":20,"burrow":10},"speed":20,"weapons":[{"id":"wpn_mouse","name":"Bite","equipped":true,"hands":0,"attacks":[{"id":"atk_mouse","name":"Bite","toHit":0,"range":5,"damage":[{"count":0,"sides":4,"modifier":0,"type":"Piercing"}],"uses":{"max":0,"current":0,"per":""},"consumes":{"name":"","qty":1},"mode":"toHit","save":{"ability":"DEX","dc":12},"saveDamage":"half"}]}]},
};
BUILTIN_TOKEN_PRESETS = BUILTIN_TOKEN_PRESETS.map(function (p) {
  var m = PRESET_MECHANICS[p.id];
  return m ? Object.assign({}, p, { entity: Object.assign({}, p.entity, m) }) : p;
});

if (typeof module !== 'undefined' && module.exports) { module.exports = { BNB_TOKEN_PRESETS: BNB_TOKEN_PRESETS, BUILTIN_TOKEN_PRESETS: BUILTIN_TOKEN_PRESETS, SRD_FAMILIAR_PRESETS: SRD_FAMILIAR_PRESETS, SRD_2024_CREATURE_PRESETS: SRD_2024_CREATURE_PRESETS, STANDARD_SPELLS: (typeof STANDARD_SPELLS !== 'undefined' ? STANDARD_SPELLS : []), SPELL_LIBRARY: (typeof SPELL_LIBRARY !== 'undefined' ? SPELL_LIBRARY : []) }; }
