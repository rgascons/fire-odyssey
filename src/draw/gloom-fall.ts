/** The darkness that gets out when Gloom falls. It covers everything for a moment, and then it races away. */
import type { BossFight } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import { DARKNESS_COLOR } from '../enemies/gloom-eye.ts';
import { DARKNESS_SECONDS, RACE_BEGINS } from '../enemies/gloom-fall.ts';
import { state } from '../game/state.ts';
import { SHIP_DECK_HEIGHT } from './gloom-ship.ts';
import { toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const BURST_SECONDS = 1.7;
const BURST_PUFFS = 90;
const RACE_PUFFS = 150;
/** How long it keeps pouring out. */
const POUR_SECONDS = 3.2;
const BOLTS = 9;
const BOLT_SECONDS = 2.4;
/** Not too fast, because quick flickering is hard on the eyes. */
const BOLT_CHANGES_PER_SECOND = 6;
const FLASH_SECONDS = 0.16;
const PUFF_SIZE = 64;
const BLACK = '#14052c';

/**
 * The puffs are painted this much smaller than the screen and then enlarged. They are blurry
 * anyway, and hundreds of them at full size would be too much for a phone.
 */
const RESOLUTION = 0.25;

const puffs = new Map<string, HTMLCanvasElement>();
let cachedLayer: HTMLCanvasElement | null = null;

/** Paints on the small layer, and then puts it on the screen. */
function paintSmall(paint: (layer: CanvasRenderingContext2D) => void, opacity: number) {
  cachedLayer ??= document.createElement('canvas');
  const width = Math.ceil(viewWidth * RESOLUTION);
  const height = Math.ceil(viewHeight * RESOLUTION);
  if (cachedLayer.width !== width || cachedLayer.height !== height) {
    cachedLayer.width = width;
    cachedLayer.height = height;
  }
  const layer = cachedLayer.getContext('2d')!;
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(0, 0, width, height);
  layer.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0);
  paint(layer);
  context.globalAlpha = opacity;
  context.drawImage(cachedLayer, 0, 0, width / RESOLUTION, height / RESOLUTION);
  context.globalAlpha = 1;
}

/** A puff with a soft edge, painted once, because there are hundreds of them. */
function getPuff(color: string) {
  let puff = puffs.get(color);
  if (!puff) {
    puff = document.createElement('canvas');
    puff.width = PUFF_SIZE;
    puff.height = PUFF_SIZE;
    const paint = puff.getContext('2d')!;
    const middle = PUFF_SIZE / 2;
    const gradient = paint.createRadialGradient(middle, middle, 0, middle, middle, middle);
    gradient.addColorStop(0, `${color}e6`);
    gradient.addColorStop(0.45, `${color}99`);
    gradient.addColorStop(1, `${color}00`);
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, PUFF_SIZE, PUFF_SIZE);
    puffs.set(color, puff);
  }
  return puff;
}

function drawPuff(
  layer: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  index: number,
) {
  const isVisible = x > -radius && x < viewWidth + radius && y > -radius && y < viewHeight + radius;
  if (isVisible) {
    const color = index % 3 ? BLACK : DARKNESS_COLOR;
    layer.drawImage(getPuff(color), x - radius, y - radius, radius * 2, radius * 2);
  }
}

/** A number from 0 to 1 that is always the same for the same index. */
function luckOf(index: number) {
  const noise = Math.sin(index * 78.233) * 43758.5453;
  return noise - Math.floor(noise);
}

/** Out in every direction at once, fast and then slower, until it fills the screen. */
function drawBurst(startX: number, startY: number, since: number) {
  const share = clamp(since / BURST_SECONDS, 0, 1);
  const reach = 1 - (1 - share) ** 3;
  const opacity = clamp((1 - share) * 2.2, 0, 1);
  paintSmall((layer) => {
    for (let index = 0; index < BURST_PUFFS; index++) {
      const luck = luckOf(index);
      const angle = (index * TAU) / BURST_PUFFS + luck;
      const distance = reach * (120 + luck * 620) * zoom;
      const radius = (50 + 130 * reach * (0.4 + luck)) * zoom;
      const x = startX + Math.cos(angle) * distance;
      drawPuff(layer, x, startY + Math.sin(angle) * distance * 0.62, radius, index);
    }
  }, opacity);
}

/** Back along the way the player came: slow at first, and then it cannot be stopped. */
function drawRace(startX: number, startY: number, since: number, fade: number) {
  paintSmall((layer) => {
    for (let index = 0; index < RACE_PUFFS; index++) {
      const luck = luckOf(index + 500);
      const age = since * (0.8 + luck * 0.5) - (index / RACE_PUFFS) * POUR_SECONDS;
      if (age <= 0) {
        continue;
      }
      const distance = age * age * 460 + age * 150;
      const spread = (luck - 0.5) * 2 * (30 + age * 290) + Math.sin(age * 5 + index) * 34;
      const radius = (54 + luck * 74 + age * 34) * zoom;
      drawPuff(layer, startX - distance * zoom, startY + spread * zoom * 0.75, radius, index);
    }
  }, fade);
}

/** Purple lightning that jumps out of the ship. Each bolt is there for a moment, and then elsewhere. */
function drawBolts(startX: number, startY: number, since: number) {
  const beat = Math.floor(since * BOLT_CHANGES_PER_SECOND);
  context.lineCap = 'round';
  for (let bolt = 0; bolt < BOLTS; bolt++) {
    if (luckOf(beat * 17 + bolt) < 0.45 + (since / BOLT_SECONDS) * 0.5) {
      continue;
    }
    const angle = luckOf(beat * 31 + bolt * 7) * TAU;
    const length = (220 + luckOf(bolt + beat) * 420) * zoom;
    context.beginPath();
    context.moveTo(startX, startY);
    for (let step = 1; step <= 6; step++) {
      const bend = (luckOf(beat * 13 + bolt * 5 + step) - 0.5) * 0.7;
      const distance = (length * step) / 6;
      context.lineTo(
        startX + Math.cos(angle + bend) * distance,
        startY + Math.sin(angle + bend) * distance * 0.7,
      );
    }
    context.strokeStyle = '#9a5cff88';
    context.lineWidth = 10 * zoom;
    context.stroke();
    context.strokeStyle = '#f0e2ff';
    context.lineWidth = 3 * zoom;
    context.stroke();
  }
}

function cover(color: string, opacity: number) {
  context.globalAlpha = clamp(opacity, 0, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, viewWidth, viewHeight);
  context.globalAlpha = 1;
}

export function drawDarknessBreakOut({ isWon, endedAt, boss, gloom }: BossFight) {
  const since = state.time - endedAt;
  if (!isWon || !boss || since > DARKNESS_SECONDS) {
    return;
  }
  const height = gloom?.ship ? SHIP_DECK_HEIGHT + 40 : 60;
  const [startX, startY] = toScreen(boss.x, boss.y, height);
  const fade = clamp((DARKNESS_SECONDS - since) * 0.7, 0, 1);
  // the whole world goes dark, and the light comes back as the darkness leaves
  cover('#12032b', Math.min(since * 2.6, 0.8) * clamp((DARKNESS_SECONDS - since) / 4, 0, 1));
  if (since > RACE_BEGINS) {
    drawRace(startX, startY, since - RACE_BEGINS, fade);
  }
  if (since < BURST_SECONDS) {
    drawBurst(startX, startY, since);
  }
  if (since < BOLT_SECONDS) {
    drawBolts(startX, startY, since);
  }
  cover('#f4ecff', 1 - since / FLASH_SECONDS);
}
