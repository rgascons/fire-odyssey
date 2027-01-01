/** Maps and everything that is part of them. */
import type { FrozenCannon } from './glacier.ts';
import type { Circle, Point, Position } from './ids.ts';
import type { Pack } from './entities.ts';

export type ObstacleKind =
  | 'column'
  | 'grave'
  | 'crucible'
  | 'crystal'
  | 'stump'
  | 'fire'
  | 'stall'
  | 'log'
  | 'cart'
  | 'ore'
  | 'hole'
  | 'geode'
  | 'bow'
  | 'stern'
  | 'crate'
  | 'lighthouse'
  | 'cannon'
  | 'helm';
export type SceneryKind =
  | 'tree'
  | 'arch'
  | 'chimney'
  | 'crystal'
  | 'redtree'
  | 'timber'
  | 'stalagmite'
  | 'geode'
  | 'wreck'
  | 'berg';

/** One piece of walkable ground: a line with rounded ends, `radius` wide on each side. */
export interface Capsule {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  radius: number;
}

export interface Obstacle extends Circle {
  kind: ObstacleKind;
  /** One of the boss arena's columns, which he can break. */
  isPillar?: boolean;
}

/** A channel across the path that fills with molten metal now and then. */
export interface MoltenStream extends Capsule {
  /** Shifts its rhythm, so that not all of them flow at once. */
  offsetSeconds: number;
  /** Until it burns monsters again. */
  burnCooldown: number;
}

/** A place where an Icebreaker has cracked the ice, and then the water there. */
export interface IceSpot extends Circle {
  /** Until it breaks. */
  breakingSeconds: number;
  /** Until the water has frozen over. 0 while there is still ice. */
  waterSeconds: number;
  /** Until the cold hurts elites in it again. */
  coldCooldown: number;
  /** Whether it has frozen over, and is about to be forgotten. */
  isGone?: boolean;
}

export interface Decoration extends Position {
  kind: SceneryKind | 'pad';
  scale: number;
}

export interface Shrine extends Position {
  /** How long the player has stood on it. */
  chargeSeconds: number;
  isUsed: boolean;
}

/** A place in the camp that does something when the player steps onto it. */
export interface Station extends Circle {
  kind: 'pool' | 'shop';
  isUsed?: boolean;
  isHeroInside?: boolean;
}

export interface Gate extends Position {
  /** Direction of the path here. */
  directionX: number;
  directionY: number;
  /** Direction across the path. */
  normalX: number;
  normalY: number;
  halfWidth: number;
  isOpen: boolean;
  isBossGate: boolean;
  /** 0 when it is sunk into the ground, and 1 when it is fully up. */
  raisedAmount: number;
  distanceAlongPath: number;
  /** Where its guards wait. */
  guardX: number;
  guardY: number;
  /** The first gate is 0. */
  index: number;
  guards?: Pack;
}

/** A ship that broke in two. Its middle is where the way leads through. */
export interface Ship extends Position {
  bow: Position;
  stern: Position;
  /** Whether somebody aboard has not seen the player yet, and until they jump down. */
  hasCrew: boolean;
  jumpSeconds: number;
}

export interface Lighthouse extends Position {
  /** For good, once the flame has passed it. */
  isLit: boolean;
  /** Where one of its two beams points. */
  beamAngle: number;
}

export interface GameMap {
  /** The corners of the path, and how far along it each one is. */
  corners: Point[];
  cornerDistances: number[];
  /** Length of the whole path. */
  length: number;
  exit: Point;
  ground: Capsule[];

  gates: Gate[];
  shrines: Shrine[];
  obstacles: Obstacle[];
  /** Only in the smelter. */
  streams: MoltenStream[];
  /** Only on the frozen sea: its sheets of ice, and where an Icebreaker broke them. */
  ice: Capsule[];
  iceSpots: IceSpot[];
  /** Only there as well: ship's cannons that thaw near the flame. */
  cannons: FrozenCannon[];
  /** Only in the ship graveyard. */
  ships: Ship[];
  /** Only on the lighthouse road. */
  lighthouses: Lighthouse[];
  /** Only on the frozen lake: stranded ships, and where the guards of each sleep. */
  islands: (Position & { guards: Position })[];
  decorations: Decoration[];
  /** Only on the last map. */
  arena?: Circle;
  isCamp?: boolean;
  /** Only at the camp. */
  stations?: Station[];

  /** The corner of the grid over the map, and its size in cells. */
  gridX: number;
  gridY: number;
  columns: number;
  rows: number;
  /** For each cell: 1 if it can be walked on, not looking at gates. */
  walkable: Uint8Array;
  /** For each cell: the index of the gate that stands there, or -1. */
  gateInCell: Int8Array;
  /** For each cell: how many steps it is from the player, or -1 if there is no way. */
  stepsToHero: Int16Array;
  /** The cells with a way to the player, nearest first. Only `reachableCount` of them count. */
  reachableCells: Int32Array;
  reachableCount: number;
}
