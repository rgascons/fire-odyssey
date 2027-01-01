/** The ground of the glacier: chambers in a row, and the tunnels that the player melts to them. */
import type { Capsule, Circle, GameMap, Point, Position, IceTunnel } from '../types/index.ts';
import { hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { TILESETS } from '../data/tiles.ts';
import { createEmptyMap, layGrid, placeDecorations } from './map.ts';

/** On, which is to the right on screen. */
export const FORWARD = -Math.PI / 4;
const CHAMBER_DISTANCE = 1230;
const FIRST_RADIUS = 300;
const RADIUS: [min: number, max: number] = [410, 460];
const TUNNEL_RADIUS = 92;
const ICE_SHARE = 0.74;

function circle({ x, y, radius }: Circle): Capsule {
  return { startX: x, startY: y, endX: x, endY: y, radius };
}

/** Where every chamber will be. They wander a little to the left and right. */
export function planChambers(count: number): Circle[] {
  const chambers: Circle[] = [{ x: 0, y: 0, radius: FIRST_RADIUS }];
  while (chambers.length <= count) {
    const { x, y } = chambers.at(-1)!;
    const angle = FORWARD + randomBetween(-0.22, 0.22);
    chambers.push({
      x: x + Math.cos(angle) * CHAMBER_DISTANCE,
      y: y + Math.sin(angle) * CHAMBER_DISTANCE,
      radius: randomBetween(...RADIUS),
    });
  }
  return chambers;
}

/** A map with the whole way through the glacier around it, but only the first chamber open. */
export function createGlacierMap(chambers: Circle[]): GameMap {
  const corners = chambers.map(({ x, y }): Point => [x, y]);
  const map = createEmptyMap(corners, TUNNEL_RADIUS * 2.2);
  map.ground.push(...chambers.map(circle));
  placeDecorations(map, TILESETS.glacier);
  openChamber(map, chambers[0]);
  return map;
}

/** Leaves nothing but one chamber. Whatever lies behind the player has frozen shut. */
export function openChamber(map: GameMap, chamber: Circle) {
  map.ground = [circle(chamber)];
  map.ice = createIce(chamber);
  map.iceSpots = [];
  layGrid(map);
}

/** A sheet of ice in the middle of a chamber, with bays so that no two look alike. */
function createIce({ x, y, radius }: Circle): Capsule[] {
  const ice = [circle({ x, y, radius: radius * ICE_SHARE })];
  for (let bay = 0; bay < 5; bay++) {
    const angle = random() * TAU;
    const reach = radius * randomBetween(0.45, 0.58);
    ice.push(
      circle({
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach,
        radius: radius * randomBetween(0.26, 0.34),
      }),
    );
  }
  return ice;
}

/** Begins a tunnel from a gate to the next chamber, which is there but cannot be reached yet. */
export function startTunnel(
  map: GameMap,
  gate: Position,
  chamber: Circle,
  next: Circle,
): IceTunnel {
  const length = hypot(next.x - gate.x, next.y - gate.y);
  // it begins inside the chamber, so that there is no step to get into it
  const inward = hypot(gate.x - chamber.x, gate.y - chamber.y);
  const start = {
    x: gate.x + ((chamber.x - gate.x) / inward) * TUNNEL_RADIUS,
    y: gate.y + ((chamber.y - gate.y) / inward) * TUNNEL_RADIUS,
  };
  const ground: Capsule = {
    startX: start.x,
    startY: start.y,
    endX: next.x,
    endY: next.y,
    radius: TUNNEL_RADIUS,
  };
  map.ground.push(ground, circle(next));
  map.ice = [...map.ice, ...createIce(next)];
  layGrid(map); // with all of it open, because nobody but the player will be on the way
  const end = { x: next.x, y: next.y };
  const tunnel: IceTunnel = { start, end, length, dug: 0, ground, crewAt: [] };
  melt(tunnel, TUNNEL_RADIUS);
  return tunnel;
}

/** Melts a tunnel on, and returns where its end is now. */
export function melt(tunnel: IceTunnel, distance: number): Position {
  const { start, end, length, ground } = tunnel;
  tunnel.dug = Math.min(length, Math.max(tunnel.dug, distance));
  const share = tunnel.dug / length;
  ground.endX = start.x + (end.x - start.x) * share;
  ground.endY = start.y + (end.y - start.y) * share;
  return { x: ground.endX, y: ground.endY };
}
