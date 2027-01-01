/**
 * The deck of Gloom's ship, stuck in the ice. Gloom stands at the wheel, in the middle of it. And the
 * open ice around it, for when it has broken loose.
 */
import type { GameMap, Position } from '../types/index.ts';
import { TILESETS } from '../data/tiles.ts';
import { createEmptyMap, layGrid, placeDecorations } from './map.ts';

/** The bow points to the right on screen. */
const DIRECTION = -Math.PI / 4;
const ALONG = { x: Math.cos(DIRECTION), y: Math.sin(DIRECTION) };
/** Half the width of the deck, and how far it goes on to both sides before it gets round. */
export const DECK_HALF_WIDTH = 400;
export const DECK_HALF_LENGTH = 230;
/** Where the player comes aboard, and where they leave. */
const ENTRANCE = -430;
const EXIT = 470;
const HELM_RADIUS = 40;
const ICE_RADIUS = 780;
const SHORE = 55;
const ICE_EXIT = 480;

/** A place on the deck, by how far along the ship it is and how far to the side. */
export function placeOnDeck(along: number, across: number): Position {
  return { x: ALONG.x * along - ALONG.y * across, y: ALONG.y * along + ALONG.x * across };
}

/** How far along the ship something is, from the middle. */
export function alongDeck({ x, y }: Position) {
  return x * ALONG.x + y * ALONG.y;
}

/** How far the rail is from the middle line at a point along the ship. */
export function railDistance(along: number) {
  const beyond = Math.max(0, Math.abs(along) - DECK_HALF_LENGTH);
  return Math.sqrt(Math.max(0, DECK_HALF_WIDTH ** 2 - beyond ** 2));
}

/** Where the player comes aboard. */
export function deckEntrance() {
  return placeOnDeck(ENTRANCE, 0);
}

/** Nothing but ice, with the middle where the ship was, and the way out where its bow pointed. */
export function createOpenIceMap(): GameMap {
  const end = placeOnDeck(ICE_EXIT, 0);
  const map = createEmptyMap(
    [
      [0, 0],
      [end.x, end.y],
    ],
    ICE_RADIUS,
  );
  const circle = { startX: 0, startY: 0, endX: 0, endY: 0 };
  map.ground = [{ ...circle, radius: ICE_RADIUS }];
  map.ice = [{ ...circle, radius: ICE_RADIUS - SHORE }];
  map.arena = { x: 0, y: 0, radius: ICE_RADIUS };
  layGrid(map);
  placeDecorations(map, TILESETS.lake);
  // a ship that lies there would be in the way of one that sails
  map.decorations = map.decorations.filter(({ kind }) => kind !== 'wreck');
  return map;
}

export function createDeckMap(): GameMap {
  const [start, end] = [deckEntrance(), placeOnDeck(EXIT, 0)];
  const map = createEmptyMap(
    [
      [start.x, start.y],
      [end.x, end.y],
    ],
    DECK_HALF_WIDTH,
  );
  const [stern, bow] = [placeOnDeck(-DECK_HALF_LENGTH, 0), placeOnDeck(DECK_HALF_LENGTH, 0)];
  map.ground = [
    { startX: stern.x, startY: stern.y, endX: bow.x, endY: bow.y, radius: DECK_HALF_WIDTH },
  ];
  map.arena = { x: 0, y: 0, radius: DECK_HALF_WIDTH + DECK_HALF_LENGTH };
  map.obstacles.push({ x: 0, y: 0, radius: HELM_RADIUS, kind: 'helm' });
  layGrid(map);
  placeDecorations(map, TILESETS.deck);
  return map;
}
