/**
 * The lamps of the mines, which give off darkness instead of light. Whoever stands in it is hard to
 * hurt, so it has a bright rim: the player has to see exactly where it ends.
 */
import type { Enemy } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { TAU } from '../core/utils.ts';
import { isLitLamp, LAMP_COLOR, LAMPLIGHT_RADIUS } from '../enemies/lamplight.ts';
import { state } from '../game/state.ts';
import { drawDisc, fillCircle } from './shapes.ts';
import { toScreen, zoom } from './view.ts';

const PUFF_COUNT = 7;
const WISP_COUNT = 5;

/** The darkness on the ground around every lamp. */
export function drawLampDarkness(now: number) {
  for (const lamp of state.enemies.filter(isLitLamp)) {
    const { x, y } = lamp;
    const radius = LAMPLIGHT_RADIUS + Math.sin(now / 260 + x) * 4;
    const gradient = context.createRadialGradient(x, y, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, 'rgba(10, 2, 22, 0.84)');
    gradient.addColorStop(0.7, 'rgba(28, 7, 58, 0.64)');
    gradient.addColorStop(1, 'rgba(70, 24, 128, 0.46)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
    for (let puff = 0; puff < PUFF_COUNT; puff++) {
      const angle = (now / 2600) * (puff % 2 ? 1 : -1) + (puff * TAU) / PUFF_COUNT;
      const distance = radius * (0.45 + 0.3 * Math.sin(now / 1100 + puff * 2));
      drawDisc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 34, '#12042644');
    }
    drawDisc(x, y, radius, null, `${LAMP_COLOR}cc`, 4);
  }
}

/** The lamp on the Foreman's back: a black flame, with darkness rising from it. */
export function drawBossLamp(boss: Enemy, height: number, now: number) {
  const [x, y] = toScreen(boss.x, boss.y, height + 110 * boss.scale);
  const flicker = 1 + Math.sin(now / 90) * 0.06;
  for (let wisp = 0; wisp < WISP_COUNT; wisp++) {
    const age = (now / 1500 + wisp / WISP_COUNT) % 1;
    const drift = Math.sin(now / 420 + wisp * 4) * 14 * age;
    context.globalAlpha = 0.6 * (1 - age);
    fillCircle(x + drift * zoom, y - age * 62 * zoom, (13 - 8 * age) * zoom, '#1c0838');
  }
  context.globalAlpha = 1;
  fillCircle(x, y, 34 * zoom * flicker, `${LAMP_COLOR}3a`);
  fillCircle(x, y, 21 * zoom * flicker, `${LAMP_COLOR}aa`);
  fillCircle(x, y, 15 * zoom, '#0b0216');
}
