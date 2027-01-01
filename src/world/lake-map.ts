/** The frozen lake: no path, but ice as far as one can see, with a few stranded ships on it. */
import type { GameMap, Point, Position } from '../types/index.ts';
import { random, randomBetween } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { createCannon, HULL_RADIUS } from './graveyard.ts';
import { createEmptyMap, layGrid, placeDecorations } from './map.ts';

/** To the right on screen, like every path. */
const DIRECTION = -Math.PI / 4;
const LENGTH = 6400;
const HALF_WIDTH = 780;
/** Snow along the shore, as the slow way around. */
const SHORE = 70;
/** How far the shore is behind the player at the start, and behind the ship at the end. */
const MARGIN = 520;
/** Where the islands are along the way, as shares of it. They take turns to the left and right. */
const ISLANDS = [0.2, 0.38, 0.56, 0.75];
export const ISLAND_RADIUS = 205;
/** Where the guards of an island sleep, and where its cannon stands. */
const GUARD_OFFSET = 165;
const CANNON_OFFSET = 200;

/** A place on the lake, by how far along it is and how far to the side. */
function placeAt(along: number, across: number): Position {
  const x = Math.cos(DIRECTION);
  const y = Math.sin(DIRECTION);
  return { x: x * along - y * across, y: y * along + x * across };
}

/** Everything but its monsters. The way ends at the ship. */
export function createLakeMap(): GameMap {
  const end = placeAt(LENGTH, 0);
  const corners: Point[] = [
    [0, 0],
    [end.x, end.y],
  ];
  const map = createEmptyMap(corners, HALF_WIDTH);
  const first = placeAt(HALF_WIDTH - MARGIN, 0);
  const last = placeAt(LENGTH - HALF_WIDTH + MARGIN, 0);
  const lake = { startX: first.x, startY: first.y, endX: last.x, endY: last.y };
  map.ground = [{ ...lake, radius: HALF_WIDTH }];
  map.ice = [{ ...lake, radius: HALF_WIDTH - SHORE }];
  const firstSide = random() < 0.5 ? 1 : -1;
  ISLANDS.forEach((share, index) => {
    const side = index % 2 ? -firstSide : firstSide;
    placeIsland(map, LENGTH * share, side * randomBetween(330, 480), side);
  });
  layGrid(map);
  placeDecorations(map, TILESETS.lake);
  return map;
}

function placeIsland(map: GameMap, along: number, across: number, side: number) {
  const island = placeAt(along, across);
  const guards = placeAt(along, across - side * GUARD_OFFSET);
  map.islands.push({ ...island, guards });
  map.obstacles.push({ ...island, radius: HULL_RADIUS, kind: side > 0 ? 'bow' : 'stern' });
  // it fires across the guards, and on over the lake
  map.cannons.push(createCannon(placeAt(along - CANNON_OFFSET, across - side * 60), guards));
}
