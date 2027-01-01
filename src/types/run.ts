/** The state of a run. */
import type {
  BossFight,
  DelayedAction,
  Drop,
  Effect,
  Enemy,
  FirePatch,
  FloatingText,
  Hero,
  Keg,
  Orb,
  Pickaxe,
  Shot,
  SnowHeap,
  Stowaway,
  Telegraph,
  Wisp,
} from './entities.ts';
import type {
  AffixId,
  BoonId,
  ClassId,
  HordeKind,
  CurseId,
  EliteKind,
  EvolutionId,
  KeepsakeId,
  PowerId,
  SlotId,
  SpecialId,
  StatId,
  Tally,
  TileId,
  UpgradeId,
} from './ids.ts';
import type { Glacier } from './glacier.ts';
import type { Lake } from './lake.ts';
import type { GameMap } from './map.ts';
import type { Ride } from './ride.ts';
import type { RunRecord } from './saves.ts';

export interface Item {
  slot: SlotId;
  /** Yellow items are rare, and blue ones are not. */
  isRare: boolean;
  name: string;
  bonuses: Partial<Record<AffixId, number>>;
  effect: SpecialId;
  /** Strength of the effect. */
  strength: number;
  /** Came from the run before, and cannot be kept again. */
  wasKept?: boolean;
}

export type Items = Partial<Record<SlotId, Item>>;
/** A rank for each power owned. */
export type Powers = Partial<Record<PowerId, number>>;
/** How often each stat was picked. */
export type Stats = Partial<Record<StatId, number>>;
/** A rank for each permanent upgrade owned. */
export type Upgrades = Partial<Record<UpgradeId, number>>;
/** A rank for each keepsake, counting from 1. */
export type Keepsakes = Partial<Record<KeepsakeId, number>>;

/** The player's totals, plus the strength of each special effect they wear. */
export interface Totals extends Partial<Record<SpecialId, number>> {
  // these are multipliers, where 1 changes nothing
  damage: number;
  cooldown: number;
  area: number;
  speed: number;
  gold: number;
  xp: number;

  maxHealth: number;
  /** From 0 to 1. */
  criticalChance: number;
  /** Taken off every hit. */
  armor: number;
  /** Health per second. */
  regeneration: number;
  maxDodges: number;
}

export interface Route {
  tile: TileId;
  curse?: CurseId;
  boon?: BoonId;
}

/** A ready-made player, for practice. */
export interface Build {
  classId: ClassId;
  level: number;
  gold: number;
  powers: Powers;
  items: Items;
  health: number;
  stats: Stats;
  /** Evolved from the start, even if the player has not unlocked evolutions yet. */
  evolutions?: EvolutionId[];
  /** Far beyond what a run can give, so it does not earn gold. */
  isBusted?: boolean;
}

export interface PowerOffer {
  power: PowerId;
  isSold: boolean;
}

/** What each key or button does in the open dialog. */
export type Actions = Record<string, () => void>;

/** How busy a map was. */
export interface Pace {
  killsPerSecond: number;
  /** Share of the time with hardly any kills. */
  quietPercent: number;
  /** Share of the time with a yellow elite awake. */
  yellowPercent: number;
  /** Seconds. */
  longestRewardGap: number;
  /** In the map's first minute. */
  openingKillsPerSecond: number;
}

/** What is counted during a map to work out its pace. */
export interface PaceCounters {
  samples: number;
  quietSamples: number;
  yellowSeconds: number;
  /** Kills in the run when the map began. */
  startKills: number;
  lastRewardAt: number;
  longestRewardGap: number;
  /** Kills on this map at each sample. */
  killHistory: number[];
}

/** One finished map, for the result screen. */
export interface MapSummary {
  pace: Pace;
  name: string;
  seconds: number;
  levelsGained: number;
  averageGateFight: number;
}

/** The last flame on its way down to the player, at the beginning of act 1. */
export interface Opening {
  /** Seconds since it began, and how many of them the flame falls. */
  age: number;
  fallSeconds: number;
  /** Whether the player reads what the flame is for afterwards. */
  hasWords: boolean;
}

/** The whole current run. */
export interface RunState {
  /** Seconds played. */
  time: number;
  isOver: boolean;
  hero: Hero;
  totals: Totals;
  map: GameMap;
  /** Only on the last train. */
  ride: Ride | null;
  /** While it plays, nothing else moves. */
  opening: Opening | null;
  /** Only in the glacier of the frozen sea. */
  glacier: Glacier | null;
  /** Only on the frozen lake. */
  lake: Lake | null;

  // ---------- dialogs ----------
  /** Actions of the open dialog. The game stands still while there is one. */
  dialogActions: Actions | null;
  /** Screens that show the bank, and so have to follow it: 'start' or 'upgrades'. */
  openScreen: string;
  isShopOpen: boolean;
  /** What the open level-up offers, in order. */
  choices: string[] | null;
  /** What the open route choice offers, in order. */
  routeOffers: Route[] | null;
  /** Choices that still have to be shown. */
  pendingLevelUps: number;
  pendingItems: Item[];
  startingPicks: number;
  /** Powers that were earned by clearing a wave. */
  bonusPicks: number;

  // ---------- what the player owns ----------
  classId: ClassId;
  level: number;
  xp: number;
  /** XP from this level to the next. */
  xpNeeded: number;
  gold: number;
  goldSpent: number;
  powers: Powers;
  evolutions: Partial<Record<EvolutionId, boolean>>;
  items: Items;
  stats: Stats;
  upgrades: Upgrades;
  /** What the player brought along. */
  keepsakes: Keepsakes;
  /** How often the player can still survive a deadly hit. */
  secondWinds: number;

  // ---------- where the player is ----------
  /** The number of the act, counting from 1. */
  act: number;
  /** See data/acts.ts for how stages are numbered. On the train, this counts the waves from 0. */
  stage: number;
  stageStartedAt: number;
  stageStartLevel: number;
  route: Route;
  visitedTiles: TileId[];
  /** From 0 at the start of the map to 1 at its exit, now and at the farthest. */
  progress: number;
  bestProgress: number;
  /** The stretch between two gates that the player is in. */
  zone: number;

  // ---------- the camp store ----------
  shopOffers: PowerOffer[] | null;
  hasBoughtPower: boolean;
  gambleCount: number;

  // ---------- on the map ----------
  enemies: Enemy[];
  shots: Shot[];
  orbs: Orb[];
  firePatches: FirePatch[];
  snowHeaps: SnowHeap[];
  /** How far the player's flame warms, as a share of its usual reach. */
  warmth: number;
  telegraphs: Telegraph[];
  delayedActions: DelayedAction[];
  drops: Drop[];
  effects: Effect[];
  floatingTexts: FloatingText[];
  bossFight: BossFight | null;
  bossCrashes: number;
  /** Whether this run was the first to beat its act. */
  isFirstActWin: boolean;
  /** Whether this ride was the first to reach the end of the line. */
  isFirstRideWin: boolean;
  /** Monsters and other surprises whose trick has been explained in this run. Once is enough. */
  explained: Set<HordeKind | 'shipCrew' | 'lighthouse' | 'deep' | 'gloom' | 'whirl' | 'ship'>;
  /** A secret class that joined the player in this run. */
  freedClass: ClassId | null;

  // ---------- where monsters come from ----------
  /** Monsters of this zone that have not appeared yet. */
  reserves: number;
  roamingPacksLeft: number;
  spawnCooldown: number;
  /** Seconds without progress, and the progress at which that was last reset. */
  lingerSeconds: number;
  lingerMark: number;
  lingerWarnedAt: number;
  directorCredits: number;
  directorCooldown: number;
  nextPackKind: EliteKind;
  secondsSincePack: number;
  /** Until another ordinary monster may start a leap. */
  leapCooldown: number;
  pathfindingCooldown: number;

  // ---------- the player's powers ----------
  /** Seconds until each power fires. */
  powerCooldowns: Powers;
  scytheAngle: number;
  scythes: [x: number, y: number, angle: number][];
  orbsCut: number;
  smokeCooldown: number;
  enemiesInSmoke: number;
  /** Distance walked since Burning wake last left fire. */
  distanceSinceFire: number;
  /** Distance walked since the last Thundering shockwave. */
  distanceSinceStride: number;
  kegs: Keg[];
  pickaxes: Pickaxe[];
  /** Until lightning jumps between stuck pickaxes again. */
  rodCooldown: number;
  lanternCooldown: number;
  wisps: Wisp[];
  /** When the iron plate of a Plated item is back. */
  plateReadyAt: number;
  /** When Spiteful items may strike back again. */
  nextSpiteAt: number;

  // ---------- keepsakes ----------
  /** How often the open choice can still be exchanged for another. */
  rerollsLeft: number;
  stowaway: Stowaway | null;
  perfectTimingReadyAt: number;
  hourglassReadyAt: number;
  /** While this lasts, monsters almost stand still. */
  hourglassSeconds: number;
  /** How much faster powers recharge because of recent kills. 0.2 is 20%. */
  frenzy: number;
  frenzySeconds: number;
  /** Who was already rammed in this dodge. */
  rammedEnemies: Set<Enemy>;
  /** Health on top of the player's own, which is lost first. */
  shield: number;

  // ---------- on screen ----------
  screenShake: number;
  /** Seconds, as the player sees them, that the game still runs slower. */
  slowMotionSeconds: number;
  messageSeconds: number;

  // ---------- for the run log, on this map ----------
  record: RunRecord;
  mapSummaries: MapSummary[];
  gateFightSeconds: number[];
  damageDealt: Tally;
  damageTaken: Tally;
  hitsTaken: Tally;
  healingDone: Tally;
  attacksDodged: Tally;
  enemyAttacks: Tally;
  dodgeCount: number;
  kills: number;
  eliteKills: number;
  lastHitBy?: string;
  damageSinceSample: number;
  sampleCooldown: number;
  killsAtLastSample: number;
  paceCounters: PaceCounters;
}
