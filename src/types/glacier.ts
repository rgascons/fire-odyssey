/** The glacier of the frozen sea, which the player melts a way through. */
import type { Circle, Position } from './ids.ts';
import type { Capsule } from './map.ts';

export type EncounterId = 'crew' | 'broadside' | 'grudge' | 'chest' | 'icebreaker' | 'vanshee';
export type RewardId = 'item' | 'power' | 'heal' | 'level' | 'gold' | 'vanshee';

/** A pack that waits in a chamber. `yellow` is any of them. */
export type GlacierPack = 'blue' | 'yellow' | 'icebreaker';

/** What waits in the next chamber. */
export interface Encounter {
  name: string;
  description: string;
  /** Monsters that come out of the walls, at the first and at the last chamber. */
  monsterCount: [first: number, last: number];
  /**
   * How many of them give XP, at the first and at the last chamber. All of them unless this is
   * given. For encounters that go on until the player ends them.
   */
  xpCount?: [first: number, last: number];
  /** How many of them are there at once, at the first and at the last chamber. */
  crowdSize: [first: number, last: number];
  /** Groups that stand frozen in the chamber. */
  frozenGroups: number;
  cannonCount: number;
  /** Who comes along in the first chambers, and who in the later ones. */
  elites: [early: GlacierPack[], late: GlacierPack[]];
}

export interface Reward {
  name: string;
  color: string;
}

/** Something that the player's flame melts. `thaw` goes from 0 to 1. */
interface Frozen extends Position {
  thaw: number;
}

/** A way on. Melting one makes the others disappear. */
export interface FrozenGate extends Frozen {
  encounter: EncounterId;
  reward: RewardId;
}

/** A ship's cannon, which fires along its lane once it has thawed, and freezes again. */
export interface FrozenCannon extends Frozen {
  directionX: number;
  directionY: number;
  /** Until it fires, once its fuse burns. */
  fuseSeconds: number;
  /** Until it can be thawed again. */
  restSeconds: number;
  /** While the blast can still be seen. */
  blastSeconds: number;
}

/** The way from one chamber to the next, which opens in front of the player. */
export interface IceTunnel {
  start: Position;
  end: Position;
  length: number;
  /** How far it has been melted. */
  dug: number;
  ground: Capsule;
  /** Where along it crew is still to be woken, as shares of its length. */
  crewAt: number[];
}

export interface Glacier {
  phase: 'choosing' | 'digging' | 'fighting' | 'resting';
  /** The chamber the player is in, counted from 0. The first has no encounter. */
  number: number;
  chambers: Circle[];
  gates: FrozenGate[];
  chest: Frozen | null;
  tunnel: IceTunnel | null;
  encounter: EncounterId | null;
  reward: RewardId | null;
  /** Monsters that still have to come out of the walls. */
  monstersLeft: number;
  /** How many have come out of them in this chamber. */
  monstersSent: number;
  spawnCooldown: number;
  /** Until the next gates appear. */
  restSeconds: number;
  hasExplainedGates: boolean;
}
