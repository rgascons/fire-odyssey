/**
 * The ship graveyard. Ships broke in two where the path is, and leave a narrow way between their
 * halves. Their cannons are frozen beside it: once the player's flame has thawed one, it fires along
 * the path.
 */
import type { FrozenCannon, GameMap, Position } from '../types/index.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { describeSegment, isFarFromGates, SEGMENTS_PER_GATE } from './map.ts';

export const HULL_RADIUS = 64;
/** How far the middle of a hull is from the edge of the path. */
const HULL_INSET = 50;
const HULL_FRACTIONS: [min: number, max: number] = [0.44, 0.56];
/** How far beyond the hulls a cannon stands, and how far from the edge of the path. */
const CANNON_AHEAD = 120;
const CANNON_INSET = 62;
/** Where the lane of a cannon meets the middle of the path. */
const LANE_REACH = 560;
/** Most of them point the way the player is going. The others help against those who follow. */
const FORWARD_SHARE = 0.7;
/** A cannon that waits this far in front of the guards of a gate. */
const GUARD_CANNON_DISTANCE = 430;
const ICE_SHARE = 0.62;
/** The share of the ships with somebody aboard. */
const CREW_SHARE = 0.6;

export function createCannon({ x, y }: Position, aim: Position): FrozenCannon {
  const distance = hypot(aim.x - x, aim.y - y) || 1;
  return {
    x,
    y,
    directionX: (aim.x - x) / distance,
    directionY: (aim.y - y) / distance,
    thaw: 0,
    fuseSeconds: 0,
    restSeconds: 0,
    blastSeconds: 0,
  };
}

/** Puts everything on a finished path that makes it a graveyard for ships. */
export function placeFleet(map: GameMap, halfWidth: number, hasBoss: boolean) {
  const segmentCount = map.corners.length - 1;
  for (let segment = 0; segment < segmentCount; segment++) {
    if (hasBoss && segment === segmentCount - 1) {
      continue;
    }
    if (segment % SEGMENTS_PER_GATE === SEGMENTS_PER_GATE - 1) {
      placeGuardCannon(map, segment, halfWidth);
    } else {
      placeShip(map, segment, halfWidth);
      placeIce(map, segment, halfWidth);
    }
  }
}

/** Turns a place on a stretch of the path, along it and to its side, into one on the map. */
export function placeOn(map: GameMap, segment: number) {
  const { startX, startY, directionX, directionY, length } = describeSegment(map, segment);
  const at = (along: number, across: number): Position => ({
    x: startX + directionX * along - directionY * across,
    y: startY + directionY * along + directionX * across,
  });
  return { at, length };
}

/** Not at the very start, where the player has only just arrived. */
function hasCrew(segment: number) {
  return segment > 0 && random() < CREW_SHARE;
}

/** Both halves of a ship, and one of its cannons. */
function placeShip(map: GameMap, segment: number, halfWidth: number) {
  const { at, length } = placeOn(map, segment);
  const along = length * randomBetween(...HULL_FRACTIONS);
  const across = halfWidth - HULL_INSET;
  const side = random() < 0.5 ? 1 : -1;
  const bow = at(along - 25, side * across);
  const stern = at(along + 25, -side * across);
  // the path is clear around them, or something small might close the way
  map.obstacles = map.obstacles.filter(
    ({ x, y }) => ![bow, stern].some((hull) => hypot(hull.x - x, hull.y - y) < HULL_RADIUS * 3),
  );
  map.obstacles.push(
    { ...bow, radius: HULL_RADIUS, kind: 'bow' },
    { ...stern, radius: HULL_RADIUS, kind: 'stern' },
  );
  map.ships.push({ ...at(along, 0), bow, stern, hasCrew: hasCrew(segment), jumpSeconds: 0 });
  // every other ship still has a cannon
  if (map.ships.length % 2 === 0) {
    return;
  }
  const way = random() < FORWARD_SHARE ? 1 : -1;
  const cannonAlong = along + way * CANNON_AHEAD;
  map.cannons.push(
    createCannon(
      at(cannonAlong, side * (halfWidth - CANNON_INSET)),
      at(cannonAlong + way * LANE_REACH, 0),
    ),
  );
}

/** One that points at the guards of a gate: a loud way to begin that fight. */
function placeGuardCannon(map: GameMap, segment: number, halfWidth: number) {
  const gate = map.gates[(segment + 1) / SEGMENTS_PER_GATE - 1];
  const side = random() < 0.5 ? 1 : -1;
  const back = GUARD_CANNON_DISTANCE;
  const across = halfWidth - CANNON_INSET;
  const place = {
    x: gate.guardX - gate.directionX * back + gate.normalX * across * side,
    y: gate.guardY - gate.directionY * back + gate.normalY * across * side,
  };
  if (isFarFromGates(map, place.x, place.y, 200)) {
    map.cannons.push(createCannon(place, { x: gate.guardX, y: gate.guardY }));
  }
}

/** A sheet of ice at one end of a stretch, but never in its middle, where a ship may be. */
export function placeIce(map: GameMap, segment: number, halfWidth: number) {
  const { at, length } = placeOn(map, segment);
  const [start, end] = random() < 0.5 && segment > 0 ? [0.08, 0.26] : [0.76, 0.92];
  const from = at(length * start, randomBetween(-30, 30));
  const to = at(length * end, randomBetween(-30, 30));
  map.ice.push({
    startX: from.x,
    startY: from.y,
    endX: to.x,
    endY: to.y,
    radius: halfWidth * ICE_SHARE,
  });
}
