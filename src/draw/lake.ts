/** The frozen lake: what moves under the ice, its islands, and the ship at its end. */
import type { DeepShadow, GameMap, Lake, Point, Position } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, hypot, TAU } from '../core/utils.ts';
import { BURST_SECONDS, RISE_RADIUS, RISE_SECONDS } from '../enemies/deep-shadow.ts';
import { state } from '../game/state.ts';
import { WARMTH_RADIUS } from '../game/thawing.ts';
import { ISLAND_RADIUS } from '../world/lake-map.ts';
import { drawWarning } from './ground.ts';
import { drawDisc, drawOutlinedText, strokeLine, traceSlice } from './shapes.ts';
import { drawSprite, getSprite } from './sprites.ts';
import { isOnScreen, toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const FONT = '"Alegreya Sans",sans-serif';
/** The ship lies behind the way aboard. */
const SHIP_OFFSET = { x: 120, y: -120 };
const SHIP_SCALE = 3.4;
/** An island is pointed at from this far away. */
const ISLAND_HINT_DISTANCE = 1500;

/** Long and dark, with a tail that swings. Nobody ever sees more than that through the ice. */
function drawShadow({ x, y }: DeepShadow, now: number) {
  const { hero } = state;
  const heading = Math.atan2(hero.y - y, hero.x - x);
  context.fillStyle = '#0c2c4055';
  for (let part = 0; part < 7; part++) {
    const swing = Math.sin(now / 420 - part * 0.6) * part * 7;
    const back = part * 52;
    const partX = x - Math.cos(heading) * back - Math.sin(heading) * swing;
    const partY = y - Math.sin(heading) * back + Math.cos(heading) * swing;
    context.beginPath();
    context.arc(partX, partY, 96 - part * 12, 0, TAU);
    context.fill();
  }
}

function drawRising({ x, y, secondsLeft }: DeepShadow, now: number) {
  const progress = 1 - secondsLeft / RISE_SECONDS;
  drawDisc(x, y, RISE_RADIUS * (0.45 + 0.5 * progress), '#0c2c4099');
  drawWarning(x, y, RISE_RADIUS, progress, 'rock');
  const shake = Math.sin(now / 15) * 3;
  for (let crack = 0; crack < 11; crack++) {
    const angle = (crack * TAU) / 11 + 0.3 * Math.sin(crack * 7);
    const reach = RISE_RADIUS * (0.6 + 0.4 * progress);
    const middle: Point = [
      x + Math.cos(angle + 0.16) * reach * 0.55 + shake,
      y + Math.sin(angle + 0.16) * reach * 0.55,
    ];
    strokeLine([x, y], middle, '#f4fcff', 4);
    strokeLine(middle, [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach], '#f4fcff', 2.5);
  }
}

/** What lies on the lake, in ground coordinates. */
export function drawLakeGround(now: number, { shadow, ladder }: Lake, { islands }: GameMap) {
  for (const { x, y } of islands) {
    drawDisc(x, y, ISLAND_RADIUS, '#eaf3f8', '#f8fcfe', 5);
  }
  if (shadow.phase === 'follow') {
    drawShadow(shadow, now);
  } else if (shadow.phase === 'rise') {
    drawRising(shadow, now);
  }
  drawDisc(ladder.x, ladder.y, WARMTH_RADIUS * 0.95, '#ffffff14', '#ffffff99', 3);
  if (ladder.thaw > 0) {
    traceSlice(
      ladder.x,
      ladder.y,
      WARMTH_RADIUS * 0.95,
      -Math.PI / 2,
      -Math.PI / 2 + TAU * ladder.thaw,
    );
    context.fillStyle = '#ffb04a55';
    context.fill();
  }
}

/** Everything of it that stands up. */
export function lakeDrawables(now: number, { shadow, ladder }: Lake) {
  const things: (Position & { draw: () => void })[] = [
    { ...ladder, draw: () => drawLadder(ladder) },
    {
      x: ladder.x + SHIP_OFFSET.x - 60,
      y: ladder.y + SHIP_OFFSET.y - 60,
      draw: () => drawShip(ladder, now),
    },
  ];
  if (shadow.phase === 'burst') {
    things.push({ x: shadow.x, y: shadow.y, draw: () => drawDeepOne(shadow) });
  }
  return things;
}

function drawLadder({ x, y, thaw }: Lake['ladder']) {
  drawSprite(getSprite('ladder'), x, y, { scale: 1.3 });
  if (thaw < 1) {
    context.globalAlpha = 0.7 * (1 - thaw * 0.7);
    drawSprite(getSprite('iceBlock'), x, y, { scale: 2 });
    context.globalAlpha = 1;
  }
}

function drawShip({ x, y }: Position, now: number) {
  const shipX = x + SHIP_OFFSET.x;
  const shipY = y + SHIP_OFFSET.y;
  drawSprite(getSprite('gloomShip'), shipX, shipY, { scale: SHIP_SCALE });
  const [lampX, lampY] = toScreen(shipX, shipY, 52 * SHIP_SCALE);
  context.globalAlpha = 0.35 + 0.1 * Math.sin(now / 500);
  context.fillStyle = '#ffd98a';
  context.beginPath();
  context.arc(lampX + 17 * SHIP_SCALE * zoom, lampY, 26 * zoom, 0, TAU);
  context.fill();
  context.globalAlpha = 1;
}

/** Out of the water and back into it, in an arc. */
function drawDeepOne({ x, y, secondsLeft }: DeepShadow) {
  const share = clamp(secondsLeft / BURST_SECONDS, 0, 1);
  const height = Math.sin(Math.PI * share) * 46 - 22;
  context.globalAlpha = Math.min(1, share * 4);
  drawSprite(getSprite('deepOne'), x, y, { height, scale: 2.3, stretch: 1.05 });
  context.globalAlpha = 1;
}

/** How far down the horizon is: below the health and the progress on a narrow screen. */
const HORIZON = { wide: 128, narrow: 168 };
const NARROW_WIDTH = 560;

/**
 * While it is out of sight, the ship shows on the horizon, small at first, and larger as the player
 * gets closer. Up there it is not in the way of a fight.
 */
export function drawShipAhead({ ladder }: Lake, now: number) {
  const [x, y] = toScreen(ladder.x + SHIP_OFFSET.x, ladder.y + SHIP_OFFSET.y);
  if (isOnScreen([x, y], { side: 160, top: 60, bottom: 160 })) {
    return;
  }
  const size = 0.38 + 0.5 * state.progress;
  const margin = 75 * size + 10;
  const shownX = clamp(x, margin, viewWidth - margin);
  const shownY = viewWidth < NARROW_WIDTH ? HORIZON.narrow : HORIZON.wide;
  const width = 130 * size;
  const height = 180 * size;
  context.globalAlpha = 0.6;
  context.drawImage(
    getSprite('gloomShip'),
    shownX - width / 2,
    shownY - height * 0.7,
    width,
    height,
  );
  context.globalAlpha = 0.5 + 0.2 * Math.sin(now / 500);
  context.fillStyle = '#ffd98a';
  context.beginPath();
  context.arc(shownX + 33 * size, shownY - 47 * size + 20 * size * 0.3, 7 * size + 2, 0, TAU);
  context.fill();
  context.globalAlpha = 1;
}

/** A golden mark towards islands that still have their guards, and how far the way aboard is. */
export function drawLakeLabels({ ladder }: Lake, { islands }: GameMap) {
  const { hero } = state;
  for (const island of islands) {
    const isGuarded = state.enemies.some(
      ({ pack, x, y }) =>
        pack?.alwaysDropsItem && hypot(x - island.guards.x, y - island.guards.y) < 420,
    );
    const distance = hypot(island.x - hero.x, island.y - hero.y);
    if (isGuarded && distance > 420 && distance < ISLAND_HINT_DISTANCE) {
      drawIslandMark(island);
    }
  }
  if (ladder.thaw > 0 && ladder.thaw < 1) {
    const [x, y] = toScreen(ladder.x, ladder.y, 105);
    context.textAlign = 'center';
    context.font = `800 19px ${FONT}`;
    drawOutlinedText(`${Math.floor(ladder.thaw * 100)}%`, x, y, '#ffd23f', 4);
  }
}

function drawIslandMark(island: Position) {
  const [x, y] = toScreen(island.x, island.y, 30);
  const dx = x - viewWidth / 2;
  const dy = y - viewHeight / 2;
  const distance = hypot(dx, dy) || 1;
  const ring = Math.min(viewWidth, viewHeight) * 0.4;
  if (distance < ring) {
    return;
  }
  context.save();
  context.translate(
    viewWidth / 2 + (dx / distance) * ring,
    viewHeight / 2 + (dy / distance) * ring * 0.9,
  );
  context.rotate(Math.PI / 4);
  context.fillStyle = '#ffd23f';
  context.strokeStyle = '#0a1d1d';
  context.lineWidth = 3;
  context.globalAlpha = 0.9;
  context.strokeRect(-6, -6, 12, 12);
  context.fillRect(-6, -6, 12, 12);
  context.restore();
}
