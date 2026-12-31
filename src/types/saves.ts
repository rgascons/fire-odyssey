/** What is saved, and where to. */
import type { Item, Keepsakes, Pace, Powers, Route, Stats, Upgrades } from './run.ts';
import type { ClassId, KeepsakeId, Tally } from './ids.ts';

export type RunResult = 'won' | 'died' | 'quit';

/** Progress that lasts from one run to the next. */
export interface Bank {
  gold: number;
  upgrades: Upgrades;
  /** Classes that were bought. Free ones are not listed. */
  unlockedClasses: ClassId[];
  /** The highest act whose boss was defeated in a full run, or 0. Bosses unlock new things. */
  actsBeaten: number;
  /** How many stations of the last train each class has reached. Each was worth a ticket. */
  stationsReached: Partial<Record<ClassId, number>>;
  /** The keepsakes that were unlocked, with their ranks. */
  keepsakes: Keepsakes;
  /** The ones that come along on the next full run. */
  packedKeepsakes: KeepsakeId[];
  /** Whether the last train has reached the end of its line in a full run. */
  hasFinishedRide: boolean;
  /** Whether the player has read what the last flame is for. */
  hasSeenOpening: boolean;
  /** What the next full run begins with. */
  keptItem?: Item;
  /** The last extra payment collected, so that none is collected twice. */
  lastPaymentId?: string;
}

export interface LogEvent {
  /** Seconds into the run. */
  time: number;
  stage: number;
  kind: string;
  [detail: string]: unknown;
}

export type SlimItem = Pick<Item, 'name' | 'slot' | 'isRare' | 'effect' | 'bonuses'>;

/** How one map went. */
export interface MapRecord extends Route {
  pace: Pace;
  stage: number;
  seconds: number;
  levelsGained: number;
  reachPercent: number;
  damageDealt: Tally;
  damageTaken: Tally;
  hitsTaken: Tally;
  healingDone: Tally;
  dodgeCount: number;
  attacksDodged: Tally;
  enemyAttacks: Tally;
  stats: Stats;
  powers: Powers;
  evolutions: string[];
  items: SlimItem[];
  gold: number;
}

/** The log of one run. */
export interface RunRecord {
  id: string;
  /** Version of the game. */
  version: string;
  /** Milliseconds. */
  startedAt: number;
  /** Only 'start' counts. All others are practice, and 'train' is a ride for practice. */
  startedFrom: 'start' | 'practice' | 'boss' | 'busted' | 'train';
  /** Whether this was a ride on the last train. */
  isRide?: boolean;
  act: number;
  classId: ClassId;
  events: LogEvent[];
  /**
   * One row every few seconds: time, stage, progress in percent, health, maximum health, level,
   * gold, kills, enemies awake, damage per second.
   */
  samples: number[][];
  maps: MapRecord[];
  upgrades?: Upgrades;
  keepsakes?: Keepsakes;
  result?: RunResult;
  goldKept?: number;
  killedBy?: string;
}

/** A place to keep documents. Paths look like `runs/abc`. */
export interface Store {
  /** Files on this computer, or the storage of the player's browser. */
  kind: 'files' | 'browser';
  doc: (path: string) => StoredDocument;
}

export interface StoredDocument {
  get: () => Promise<DocumentSnapshot>;
  set: (data: object) => Promise<unknown>;
}

export interface DocumentSnapshot {
  exists: boolean;
  data: () => unknown;
}
