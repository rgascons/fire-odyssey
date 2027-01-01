/** The ice of the frozen sea, its cracks, and the water where it broke. */
import type { IceSpot, Point } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';
import { state } from '../game/state.ts';
import { FREEZING_SECONDS, isOnIce, isWater, waterRadius } from '../world/ice.ts';
import { drawDisc, fillPolygon, strokeLine } from './shapes.ts';
import { isOnScreen, toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const ICE_COLOR = '#8fc4dc';
const RIM_COLOR = '#e6f5fb';
const CRACK_COLOR = '#f4fcff';
const DEEP_WATER = '#0b2536';

/** Paints every sheet of ice in one color, widened by a margin. */
function strokeIce(color: string, margin: number) {
  for (const { startX, startY, endX, endY, radius } of state.map.ice) {
    const start = toScreen(startX, startY);
    const end = toScreen(endX, endY);
    const reach = (radius + margin) * zoom + 40;
    const isVisible =
      Math.max(start[0], end[0]) >= -reach &&
      Math.min(start[0], end[0]) <= viewWidth + reach &&
      Math.max(start[1], end[1]) >= -reach &&
      Math.min(start[1], end[1]) <= viewHeight + reach;
    if (isVisible) {
      strokeLine([startX, startY], [endX + 0.01, endY], color, (radius + margin) * 2);
    }
  }
}

/** Streaks in the ice, always in the same places: they show how fast one slides. */
function drawStreaks() {
  state.map.ice.forEach(({ startX, startY, endX, endY, radius }, sheet) => {
    for (let streak = 0; streak < 7; streak++) {
      const share = ((streak * 37 + sheet * 13) % 100) / 100;
      const across = (((streak * 61 + sheet * 29) % 100) / 100 - 0.5) * radius * 1.3;
      const x = startX + (endX - startX) * share + across;
      const y = startY + (endY - startY) * share - across;
      if (!isOnScreen(toScreen(x, y), { side: 120, top: 80, bottom: 80 })) {
        continue;
      }
      const length = 26 + ((streak * 17) % 30);
      strokeLine([x - length, y - length * 0.35], [x + length, y + length * 0.35], '#ffffff55', 3);
      strokeLine(
        [x - length * 0.3, y + 9],
        [x + length * 0.7, y + 9 + length * 0.35],
        '#ffffff33',
        2,
      );
    }
  });
}

const MARK_SPACING = 155;
/** How far from the player marks are drawn. Nothing beyond that is on the screen. */
const MARKS_REACH = 1250;

/** A number from 0 to 1 that is always the same for the same square of the lake. */
function markNoise(column: number, row: number, salt: number) {
  const value = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Streaks, old cracks and darker spots all over the lake, always in the same places. */
function drawWideIce() {
  const { x: heroX, y: heroY } = state.hero;
  const count = Math.ceil(MARKS_REACH / MARK_SPACING);
  const middleColumn = Math.round(heroX / MARK_SPACING);
  const middleRow = Math.round(heroY / MARK_SPACING);
  for (let column = middleColumn - count; column <= middleColumn + count; column++) {
    for (let row = middleRow - count; row <= middleRow + count; row++) {
      const x = (column + markNoise(column, row, 1)) * MARK_SPACING;
      const y = (row + markNoise(column, row, 2)) * MARK_SPACING;
      const isVisible = isOnScreen(toScreen(x, y), { side: 120, top: 80, bottom: 80 });
      if (isVisible && isOnIce({ x, y })) {
        drawMark(x, y, markNoise(column, row, 3), 24 + 46 * markNoise(column, row, 4));
      }
    }
  }
}

function drawMark(x: number, y: number, kind: number, length: number) {
  if (kind < 0.2) {
    drawDisc(x, y, length * 0.9, '#6fa9c43d');
    return;
  }
  if (kind < 0.34) {
    const middle: Point = [x + length * 0.5, y - length * 0.35];
    strokeLine([x, y], middle, '#e6f5fb77', 2.5);
    strokeLine(middle, [x + length * 1.1, y - length * 0.1], '#e6f5fb77', 2);
    strokeLine(middle, [x + length * 0.7, y - length], '#e6f5fb66', 2);
    return;
  }
  strokeLine([x - length, y - length * 0.35], [x + length, y + length * 0.35], '#ffffff4d', 3);
}

/** Cracks that shoot out from the middle, and tremble until the ice breaks. */
function drawCracks({ x, y, radius }: IceSpot, now: number) {
  const shake = Math.sin(now / 16) * 2.5;
  drawDisc(x, y, radius, '#1d567299', '#ff6b4a', 3);
  for (let crack = 0; crack < 7; crack++) {
    const angle = (crack * TAU) / 7 + ((x * 7 + y * 3) % 10) / 10;
    const reach = radius * (0.75 + 0.25 * Math.sin(crack * 5));
    const middle: Point = [
      x + Math.cos(angle + 0.2) * reach * 0.5 + shake,
      y + Math.sin(angle + 0.2) * reach * 0.5,
    ];
    const end: Point = [x + Math.cos(angle) * reach + shake, y + Math.sin(angle) * reach];
    strokeLine([x + shake, y], middle, CRACK_COLOR, 4);
    strokeLine(middle, end, CRACK_COLOR, 2.5);
  }
}

/** Dark water with floes at its edge. A thin skin of ice closes it again at the end. */
function drawWater(spot: IceSpot, now: number) {
  const { x, y, radius, waterSeconds } = spot;
  const open = waterRadius(spot);
  if (waterSeconds < FREEZING_SECONDS) {
    drawDisc(x, y, radius, '#6fa9c4');
  }
  drawDisc(x, y, open + 5, RIM_COLOR);
  drawDisc(x, y, open, '#1c4d68');
  drawDisc(x + 5, y + 5, Math.max(0, open - 9), DEEP_WATER);
  drawDisc(x, y, open * (0.3 + 0.12 * Math.sin(now / 420 + x)), null, '#4f93b0aa', 2);
  for (let floe = 0; floe < 5; floe++) {
    const angle = (floe * TAU) / 5 + now / 5200 + x;
    const distance = open * 0.7;
    const [floeX, floeY] = [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
    const size = open * (0.12 + 0.04 * (floe % 3));
    fillPolygon(
      [0, 1, 2, 3, 4].map((corner): Point => {
        const turn = angle + (corner * TAU) / 5 + floe;
        const reach = size * (corner % 2 ? 1 : 0.75);
        return [floeX + Math.cos(turn) * reach, floeY + Math.sin(turn) * reach];
      }),
      '#d9f0fa',
    );
  }
}

/** Draws all of it, in ground coordinates. */
export function drawIce(now: number) {
  const { ice, iceSpots } = state.map;
  if (ice.length === 0) {
    return;
  }
  context.lineCap = 'round';
  strokeIce(RIM_COLOR, 5);
  strokeIce(ICE_COLOR, 0);
  if (state.route.tile === 'lake') {
    drawWideIce();
  } else {
    drawStreaks();
  }
  for (const spot of iceSpots) {
    if (isWater(spot)) {
      drawWater(spot, now);
    } else {
      drawCracks(spot, now);
    }
  }
}
