/**
 * Central balance sheet. Tweak numbers here; the engine and UI read from this file.
 *
 * Shared combat stats on every unit:
 *   hp, defense, damage, attackSpeed, moveSpeed, range, evasion, tags
 *
 * attackSpeed is shots per second. range and moveSpeed are in canvas pixels
 * (tile size is 20px). evasion is a 0–1 chance to miss, before terrain bonuses.
 */

export const TILE = 20;
export const COLS = 48;
export const ROWS = 32;
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;

export const TERRAIN = {
  DEEP: 0,
  SHALLOW: 1,
  ISLAND: 2,
};

export const TAGS = {
  ANTI_SUB: 'anti-sub',
  ANTI_AIR: 'anti-air',
  SHORE: 'shore',
  HEAVY: 'heavy',
  AGILE: 'agile',
  SUB: 'sub',
  AIR: 'air',
  STATIC: 'static',
};

/** Global combat and AI knobs. */
export const BALANCE = {
  armorScale: 100,
  minHitChance: 0.18,
  maxHitChance: 0.96,
  shallowCruiserCarrierSpeed: 0.55,
  shallowDestroyerSpeed: 1.28,
  shallowTorpedoBoatSpeed: 1.35,
  shallowDestroyerEvasion: 0.14,
  shallowTorpedoBoatEvasion: 0.1,
  subVsHeavy: 2.15,
  depthChargeVsSub: 1.85,
  shoreVsDefense: 1.55,
  shoreVsIsland: 1.55,
  diveVsShip: 1.25,
  diveVsDefense: 1.7,
  torpedoVsHeavy: 2.05,
  torpedoVsAgile: 0.42,
  aaVsPlane: 1.45,
  fighterVsPlane: 1.35,
  carrierPlaneCapPerSquadron: 2,
  carrierLaunchInterval: 3.4,
  planeFuelSeconds: 14,
  planeRearmSeconds: 2.2,
  shipSeparation: 16,
  battleTimeout: 180,
  logLimit: 80,
};

export const SHIPS = {
  cv: {
    id: 'cv',
    name: 'Fleet Carrier',
    short: 'CV',
    role: 'Air wing flagship. High HP, weak guns, must be screened.',
    cost: 10,
    hp: 240,
    defense: 26,
    damage: 7,
    attackSpeed: 0.55,
    moveSpeed: 26,
    range: 78,
    evasion: 0.07,
    tags: [TAGS.HEAVY, TAGS.ANTI_AIR],
    radius: 18,
    squadronSlots: 3,
    aaRange: 70,
    aaDamage: 9,
  },
  ss: {
    id: 'ss',
    name: 'Submarine',
    short: 'SS',
    role: 'Torpedo burst vs carriers and cruisers. Deep water only. Cannot hit islands.',
    cost: 4,
    hp: 62,
    defense: 8,
    damage: 34,
    attackSpeed: 0.32,
    moveSpeed: 50,
    range: 62,
    evasion: 0.36,
    tags: [TAGS.SUB],
    radius: 11,
  },
  dd: {
    id: 'dd',
    name: 'Destroyer',
    short: 'DD',
    role: 'Agile escort. Depth charges vs subs, decent AA, bonus in shallows.',
    cost: 3,
    hp: 86,
    defense: 13,
    damage: 14,
    attackSpeed: 1.15,
    moveSpeed: 62,
    range: 92,
    evasion: 0.3,
    tags: [TAGS.ANTI_SUB, TAGS.ANTI_AIR, TAGS.AGILE],
    radius: 12,
    aaRange: 78,
    aaDamage: 11,
  },
  ca: {
    id: 'ca',
    name: 'Cruiser',
    short: 'CA',
    role: 'Armored gun platform. Strong AA and shore bombardment. Slow in shallows.',
    cost: 6,
    hp: 188,
    defense: 32,
    damage: 26,
    attackSpeed: 0.75,
    moveSpeed: 36,
    range: 132,
    evasion: 0.11,
    tags: [TAGS.HEAVY, TAGS.ANTI_AIR, TAGS.SHORE],
    radius: 15,
    aaRange: 96,
    aaDamage: 16,
  },
  tb: {
    id: 'tb',
    name: 'Torpedo Boat',
    short: 'TB',
    role: 'Cheap swarm craft. Fragile, very agile, thrives in shallow water.',
    cost: 1,
    hp: 34,
    defense: 5,
    damage: 11,
    attackSpeed: 1.25,
    moveSpeed: 76,
    range: 58,
    evasion: 0.4,
    tags: [TAGS.AGILE],
    radius: 8,
  },
};

export const AIRCRAFT = {
  fighter: {
    id: 'fighter',
    name: 'Fighter',
    short: 'F',
    role: 'Intercepts enemy aircraft and screens the fleet.',
    hp: 30,
    defense: 4,
    damage: 13,
    attackSpeed: 1.45,
    moveSpeed: 128,
    range: 30,
    evasion: 0.38,
    tags: [TAGS.AIR, TAGS.ANTI_AIR],
    radius: 8,
  },
  dive: {
    id: 'dive',
    name: 'Dive Bomber',
    short: 'DB',
    role: 'High damage vs ships and island defenses.',
    hp: 34,
    defense: 6,
    damage: 34,
    attackSpeed: 0.48,
    moveSpeed: 108,
    range: 34,
    evasion: 0.2,
    tags: [TAGS.AIR, TAGS.SHORE],
    radius: 9,
  },
  torpedo: {
    id: 'torpedo',
    name: 'Torpedo Bomber',
    short: 'TB',
    role: 'Massive hits on heavy ships; weak vs fast agile boats.',
    hp: 32,
    defense: 5,
    damage: 50,
    attackSpeed: 0.38,
    moveSpeed: 100,
    range: 32,
    evasion: 0.18,
    tags: [TAGS.AIR],
    radius: 10,
  },
};

export const DEFENSES = {
  aa: {
    id: 'aa',
    name: 'AA Battery',
    short: 'AA',
    role: 'Island anti-air guns. Engage aircraft first, then nearby ships.',
    hp: 78,
    defense: 16,
    damage: 13,
    attackSpeed: 1.25,
    moveSpeed: 0,
    range: 118,
    evasion: 0,
    tags: [TAGS.ANTI_AIR, TAGS.STATIC],
    radius: 10,
  },
  shore: {
    id: 'shore',
    name: 'Coastal Battery',
    short: 'CB',
    role: 'Heavy shore guns. Punish ships that close on the island.',
    hp: 110,
    defense: 24,
    damage: 26,
    attackSpeed: 0.5,
    moveSpeed: 0,
    range: 148,
    evasion: 0,
    tags: [TAGS.SHORE, TAGS.STATIC],
    radius: 12,
  },
};

export const ISLAND_CORE = {
  id: 'island',
  name: 'Island Garrison',
  short: 'ISL',
    hp: 360,
  defense: 30,
  damage: 0,
  attackSpeed: 0,
  moveSpeed: 0,
  range: 0,
  evasion: 0,
  tags: [TAGS.STATIC],
  radius: 22,
};

export const SHIP_ORDER = ['cv', 'ca', 'dd', 'ss', 'tb'];
export const AIRCRAFT_ORDER = ['fighter', 'dive', 'torpedo'];

export const DEFAULT_LOADOUT = ['fighter', 'dive', 'torpedo'];

export function getCatalog(kind, classId) {
  if (kind === 'ship') return SHIPS[classId];
  if (kind === 'plane') return AIRCRAFT[classId];
  if (kind === 'defense') return DEFENSES[classId];
  if (kind === 'island') return ISLAND_CORE;
  return null;
}

export function hasTag(unit, tag) {
  return Boolean(unit?.tags?.includes(tag));
}

export function isHeavy(unit) {
  return hasTag(unit, TAGS.HEAVY) || unit?.classId === 'cv' || unit?.classId === 'ca';
}

export function isAgileBoat(unit) {
  return unit?.kind === 'ship' && (unit.classId === 'dd' || unit.classId === 'tb' || hasTag(unit, TAGS.AGILE));
}
