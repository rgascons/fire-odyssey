/** The frozen things of the glacier: gates, cannons and their lanes, the chest, and warmth. */
import type {
  Enemy,
  FrozenCannon,
  FrozenGate,
  Glacier,
  Point,
  Position,
  SnowHeap,
  Lighthouse,
} from '../types/index.ts';
import { context } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';
import { ENCOUNTERS, REWARDS } from '../data/encounters.ts';
import { CHARGE_LENGTH, CHARGE_WIDTH } from '../enemies/icebreaker.ts';
import { heapRadius, RISING_SECONDS } from '../enemies/drifts.ts';
import { SNUFF_RADIUS, SNUFF_SECONDS } from '../enemies/snuffers.ts';
import { state } from '../game/state.ts';
import {
  BLAST_SECONDS,
  LANE_LENGTH,
  LANE_WIDTH,
  WARMTH_RADIUS,
  warmthRadius,
} from '../game/thawing.ts';
import { BEAM_HALF_WIDTH, BEAM_LENGTH, LIGHT_RADIUS } from '../world/lighthouses.ts';
import { drawDisc, drawOutlinedText, strokeLine, traceSlice } from './shapes.ts';
import { drawSprite, getSprite } from './sprites.ts';
import { toScreen, viewWidth, zoom } from './view.ts';

const FLAME_COLOR = '#ffb04a';
const FONT = '"Alegreya Sans",sans-serif';

/** A ring around something frozen that fills as it thaws. */
function drawThaw(x: number, y: number, radius: number, thaw: number) {
  drawDisc(x, y, radius, '#ffffff14', '#ffffff88', 2.5);
  if (thaw > 0) {
    traceSlice(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * thaw);
    context.fillStyle = `${FLAME_COLOR}77`;
    context.fill();
  }
}

/** How far the flame warms, which is what everything here is about. */
function drawWarmth(now: number) {
  const { x, y } = state.hero;
  const isDimmed = state.warmth < 0.9;
  // it flickers and turns cold at the edge while somebody drinks from it
  const flicker = isDimmed ? Math.sin(now / 37) * 5 : 0;
  const radius = warmthRadius() + Math.sin(now / 230) * 3 + flicker;
  const gradient = context.createRadialGradient(x, y, radius * 0.2, x, y, radius);
  gradient.addColorStop(0, `${FLAME_COLOR}40`);
  gradient.addColorStop(1, `${FLAME_COLOR}08`);
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
  drawDisc(x, y, radius, null, isDimmed ? '#8fd0ffcc' : `${FLAME_COLOR}66`, isDimmed ? 4 : 2);
}

/** Where a cannon will fire: hardly visible while it is frozen, and bright just before the shot. */
function drawLane(cannon: FrozenCannon, now: number) {
  const { x, y, directionX, directionY, fuseSeconds, blastSeconds } = cannon;
  const start: Point = [x + directionX * 40, y + directionY * 40];
  const end: Point = [x + directionX * LANE_LENGTH, y + directionY * LANE_LENGTH];
  context.lineCap = 'butt';
  if (blastSeconds > 0) {
    const share = blastSeconds / BLAST_SECONDS;
    context.globalAlpha = share;
    strokeLine(start, end, '#ff8a2e', LANE_WIDTH * 2);
    strokeLine(start, end, '#ffe0a0', LANE_WIDTH * 1.1 * share);
    context.globalAlpha = 1;
  } else if (fuseSeconds > 0) {
    const isBright = Math.floor(now / 90) % 2 === 0;
    strokeLine(start, end, isBright ? '#ffb04a66' : '#ffb04a33', LANE_WIDTH * 2);
  } else {
    strokeLine(start, end, '#2f5e7822', LANE_WIDTH * 2);
  }
  context.lineCap = 'round';
}

/** The lane of an Icebreaker, which gets brighter until it charges. */
function drawChargeLane({ x, y, charge }: Enemy, now: number) {
  if (!charge || charge.phase !== 'aim') {
    return;
  }
  const { directionX, directionY, secondsLeft } = charge;
  const end: Point = [x + directionX * CHARGE_LENGTH, y + directionY * CHARGE_LENGTH];
  const urgency = 1 - secondsLeft;
  context.lineCap = 'butt';
  strokeLine([x, y], end, '#5a0f0a44', CHARGE_WIDTH * 2 + 8);
  const alpha = Math.round((0.25 + 0.35 * urgency + 0.1 * Math.sin(now / 50)) * 255);
  strokeLine([x, y], end, `#ff3b2a${alpha.toString(16).padStart(2, '0')}`, CHARGE_WIDTH * 2);
  context.lineCap = 'round';
}

/** The circle that a lighthouse lights, and its two beams. */
function drawLight({ x, y, isLit, beamAngle }: Lighthouse) {
  if (!isLit) {
    drawDisc(x, y, 62, '#ffffff10', '#ffffff66', 2.5);
    return;
  }
  drawDisc(x, y, LIGHT_RADIUS, '#ffd98a1c', '#ffd98a99', 3);
  for (const side of [0, Math.PI]) {
    const angle = beamAngle + side;
    traceSlice(x, y, BEAM_LENGTH, angle - BEAM_HALF_WIDTH, angle + BEAM_HALF_WIDTH);
    context.closePath();
    context.fillStyle = '#ffe9a86b';
    context.fill();
  }
}

/** What the flame does on the ground of any frozen place, in ground coordinates. */
export function drawFrozenGround(now: number) {
  state.map.lighthouses.forEach(drawLight);
  drawWarmth(now);
  for (const cannon of state.map.cannons) {
    drawLane(cannon, now);
    if (cannon.restSeconds === 0 && cannon.fuseSeconds <= 0) {
      drawThaw(cannon.x, cannon.y, 60, cannon.thaw);
    }
  }
  state.enemies.forEach((enemy) => drawChargeLane(enemy, now));
  state.enemies.forEach(drawSnuffing);
}

/** What only the glacier has. */
export function drawGlacierGround({ gates, chest }: Glacier) {
  for (const { x, y, thaw } of gates) {
    drawThaw(x, y, 78, thaw);
  }
  if (chest) {
    drawThaw(chest.x, chest.y, WARMTH_RADIUS * 0.62, chest.thaw);
  }
}

/** The cold closes in on a Snuffer until it lets go. */
function drawSnuffing({ x, y, snuffSeconds }: Enemy) {
  if (!snuffSeconds) {
    return;
  }
  drawDisc(x, y, SNUFF_RADIUS, '#bfeaff22', '#bfeaff', 3);
  drawDisc(x, y, SNUFF_RADIUS * (snuffSeconds / SNUFF_SECONDS), null, '#ffffff', 4);
}

/** Snow that shakes harder and harder before it gets up. */
function drawHeap(heap: SnowHeap, now: number) {
  const urgency = heap.risingSeconds / RISING_SECONDS;
  const shake = Math.sin(now / 17 + heap.x) * 5 * urgency;
  drawSprite(getSprite('snowHeap'), heap.x + shake, heap.y - shake, {
    scale: (heapRadius(heap) / 18) * (1 + 0.25 * urgency),
    stretch: 1 + 0.15 * urgency,
  });
}

type Standing = Position & { draw: () => void };

/** Cannons and heaps of snow, which any frozen place can have. */
export function frozenDrawables(now: number): Standing[] {
  return [
    ...state.map.cannons.map((cannon) => ({ ...cannon, draw: () => drawCannon(cannon) })),
    ...state.snowHeaps.map((heap) => ({ ...heap, draw: () => drawHeap(heap, now) })),
  ];
}

/** The gates and the chest of the glacier. */
export function glacierDrawables(now: number, { gates, chest }: Glacier): Standing[] {
  return [
    ...gates.map((gate) => ({ ...gate, draw: () => drawGate(gate, now) })),
    ...(chest ? [{ ...chest, draw: () => drawChest(chest) }] : []),
  ];
}

/** Whether the player stands behind something tall at a place. */
export function isBehind(x: number, y: number) {
  const { hero } = state;
  const isFarther = hero.x + hero.y < x + y;
  return isFarther && Math.hypot(hero.x - x, hero.y - y) < 190;
}

function drawGate({ x, y, thaw, reward }: FrozenGate, now: number) {
  const shake = thaw > 0 ? Math.sin(now / 25) * 2 * thaw : 0;
  // clear enough to see the player behind it
  context.globalAlpha = isBehind(x, y) ? 0.5 : 0.92 - 0.35 * thaw;
  drawSprite(getSprite('berg'), x + shake, y - shake, { scale: 1.5 - 0.3 * thaw });
  context.globalAlpha = 1;
  // what waits behind it glows through the ice
  const [screenX, screenY] = toScreen(x, y, 52);
  context.globalAlpha = 0.5 + 0.2 * Math.sin(now / 300 + x);
  context.fillStyle = REWARDS[reward].color;
  context.beginPath();
  context.arc(screenX, screenY, 17 * zoom, 0, TAU);
  context.fill();
  context.globalAlpha = 1;
}

/** A block of ice around something, which thins as it thaws. */
function drawIceAround(x: number, y: number, thaw: number, scale: number, height = 0) {
  context.globalAlpha = 0.66 * (1 - thaw * 0.7);
  drawSprite(getSprite('iceBlock'), x, y, { scale, height });
  context.globalAlpha = 1;
}

function drawCannon({
  x,
  y,
  thaw,
  directionX,
  directionY,
  restSeconds,
  fuseSeconds,
}: FrozenCannon) {
  drawSprite(getSprite('cannon'), x, y, { scale: 1.35, isFlipped: directionX - directionY < 0 });
  if (restSeconds === 0 && fuseSeconds <= 0 && thaw < 1) {
    drawIceAround(x, y, thaw, 1.75);
  }
}

function drawChest({ x, y, thaw }: { x: number; y: number; thaw: number }) {
  drawSprite(getSprite('chest'), x, y, { scale: 1.25 });
  drawIceAround(x, y, thaw, 1.75);
}

/** A monster that is locked in ice. */
export function drawIceBlock(enemy: Enemy, height = 0) {
  if (enemy.ice) {
    // Gloom has been out here for a very long time
    const thickness = enemy.isBoss && enemy.fight.gloom ? 1.5 - 0.3 * enemy.ice.thaw : 1.02;
    drawIceAround(enemy.x, enemy.y, enemy.ice.thaw, thickness * enemy.scale, height);
  }
}

// ---------- words ----------

/** Over every gate: what waits there, and what it brings. */
export function drawGlacierLabels({ gates, chest }: Glacier) {
  context.textAlign = 'center';
  const isNarrow = viewWidth < 560;
  for (const gate of gates) {
    const [x, y] = toScreen(gate.x, gate.y, 116);
    const { name, color } = REWARDS[gate.reward];
    context.font = `800 ${isNarrow ? 15 : 18}px ${FONT}`;
    drawOutlinedText(ENCOUNTERS[gate.encounter].name, x, y, '#f3ead8', 4);
    context.font = `800 ${isNarrow ? 14 : 16}px ${FONT}`;
    drawOutlinedText(name, x, y + (isNarrow ? 17 : 20), color, 4);
  }
  if (chest) {
    const [x, y] = toScreen(chest.x, chest.y, 92);
    context.font = `800 17px ${FONT}`;
    drawOutlinedText(`${Math.floor(chest.thaw * 100)}%`, x, y, '#ffd23f', 4);
  }
}
