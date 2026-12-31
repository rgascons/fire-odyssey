/** The opening: it is dark, and the last flame comes down from the sky and lights the ground. */
import type { Opening } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp } from '../core/utils.ts';
import { LANDING_SECONDS } from '../game/opening.ts';
import { state } from '../game/state.ts';
import { fillCircle, fillPolygon } from './shapes.ts';
import { toScreen, viewHeight, viewWidth, zoom } from './view.ts';

const DARKNESS = '4, 8, 12';
/** Where the player catches it, above the ground. */
const HAND_HEIGHT = 34;
const FLAME_HEIGHT = 40;
const SPARK_COUNT = 14;

/** The same flame as on the icon: two kites, which flicker. */
function drawFlame(x: number, y: number, size: number, now: number) {
  const flicker = 1 + 0.08 * Math.sin(now / 55) + 0.05 * Math.sin(now / 23);
  const kite = (scale: number, color: string) => {
    const half = (size * scale) / 2;
    fillPolygon(
      [
        [x + Math.sin(now / 90) * half * 0.12, y - half * flicker * 1.05],
        [x + half * 0.55, y],
        [x, y + half],
        [x - half * 0.55, y],
      ],
      color,
    );
  };
  kite(1, '#ff8a2e');
  kite(0.82, '#ffd23f');
  kite(0.42, '#fff6d8');
}

/** Sparks that stay behind while it comes down. */
function drawSparks(x: number, y: number, now: number) {
  for (let spark = 0; spark < SPARK_COUNT; spark++) {
    const age = (now / 900 + spark / SPARK_COUNT) % 1;
    const drift = Math.sin(spark * 7.3 + now / 260) * 16 * age;
    context.globalAlpha = 1 - age;
    fillCircle(x + drift * zoom, y - age * 120 * zoom, (2.6 - 1.8 * age) * zoom, '#ffb04a');
  }
  context.globalAlpha = 1;
}

/** Everything is dark except around the flame, and gets light once the player has it. */
function drawDark(x: number, y: number, radius: number, opacity: number) {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${DARKNESS}, 0)`);
  gradient.addColorStop(0.35, `rgba(${DARKNESS}, ${0.45 * opacity})`);
  gradient.addColorStop(1, `rgba(${DARKNESS}, ${opacity})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);
}

/** Its warm light, on whatever is around it. */
function drawGlow(x: number, y: number, radius: number, opacity: number) {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(255, 176, 74, ${opacity})`);
  gradient.addColorStop(0.3, `rgba(255, 138, 46, ${opacity * 0.4})`);
  gradient.addColorStop(1, 'rgba(255, 110, 30, 0)');
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Draws the opening over everything else. */
export function drawOpening(now: number, { age, fallSeconds }: Opening) {
  const fallen = clamp(age / fallSeconds, 0, 1);
  const landed = clamp((age - fallSeconds) / LANDING_SECONDS, 0, 1);
  const [heroX, heroY] = toScreen(state.hero.x, state.hero.y, HAND_HEIGHT);
  // it slows down as it gets closer, and sways like a leaf
  const left = (1 - fallen) ** 2;
  const x = heroX + Math.sin(fallen * 9) * 46 * zoom * (1 - fallen);
  const y = heroY - left * (heroY + 80);

  drawDark(x, y, (150 + 130 * fallen + 900 * landed) * zoom, 0.97 * (1 - landed));
  if (landed >= 1) {
    return;
  }
  const flicker = 1 + 0.06 * Math.sin(now / 70);
  drawGlow(x, y, (120 + 90 * fallen) * zoom * flicker, 0.6 * (1 - landed));
  const size = FLAME_HEIGHT * zoom * (1 - landed);
  if (landed === 0) {
    drawSparks(x, y, now);
  }
  drawFlame(x, y, size, now);
}
