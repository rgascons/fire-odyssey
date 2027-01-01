/** Things in the air: falling bells, orbs, bolts, lightning and sparks. */
import type { ArcEffect, Hazard, Point, Shot } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { CAST_SECONDS } from '../enemies/acolyte.ts';
import { isDrinking } from '../enemies/snuffers.ts';
import { bossFights, hasRouteEffect, state } from '../game/state.ts';
import { drawBell, drawPrism } from './blocks.ts';
import { drawAt, fillCircle, strokeLine } from './shapes.ts';
import { toScreen, viewHeight, viewWidth, zoom } from './view.ts';
import { drawCords, drawHooks } from './yellows.ts';

/** How fast bells fall, in map units per second. */
const BELL_SPEED = 620;
/** Seconds of flight that the tail of a shot shows. */
const TAIL_SECONDS = 0.05;

function drawFallingBell(
  { x, y, secondsLeft }: { x: number; y: number; secondsLeft: number },
  scale: number,
  bodyColor: string,
  rimColor: string,
) {
  const position = toScreen(x, y, Math.max(0, secondsLeft) * BELL_SPEED);
  drawAt(position, zoom * scale, () => drawBell(context, bodyColor, rimColor));
}

function drawFallingRock({ x, y, secondsLeft }: { x: number; y: number; secondsLeft: number }) {
  const position = toScreen(x, y, Math.max(0, secondsLeft) * BELL_SPEED);
  drawAt(position, zoom, () => {
    drawPrism(context, 0, 4, 30, 30, '#6e6673', 0.7);
    drawPrism(context, -4, -24, 19, 14, '#7f7786', 0.5);
  });
}

/** A cannonball that comes down steeply, with its glow behind it. */
function drawFallingShell({ x, y, secondsLeft }: Hazard) {
  const at = (seconds: number) => toScreen(x, y, Math.max(0, seconds) * BELL_SPEED * 1.2);
  for (const delay of [0.14, 0.1, 0.06]) {
    fillCircle(...at(secondsLeft + delay), (17 - delay * 70) * zoom, '#ff8a2e66');
  }
  fillCircle(...at(secondsLeft), 15 * zoom, '#1d1a22');
  const [shineX, shineY] = at(secondsLeft);
  fillCircle(shineX - 5 * zoom, shineY - 5 * zoom, 4 * zoom, '#8a8f98');
}

/** Whatever a boss lets fall onto the arena. */
function drawFallingHazards() {
  for (const hazard of bossFights().flatMap(({ hazards }) => hazards)) {
    if (hazard.secondsLeft >= hazard.totalSeconds) {
      continue;
    }
    if (hazard.kind === 'bell') {
      drawFallingBell(hazard, 1.7, '#1f5c58', '#7fd6c8');
    } else if (hazard.kind === 'rock') {
      drawFallingRock(hazard);
    } else if (hazard.kind === 'shell') {
      drawFallingShell(hazard);
    }
  }
}

/** The glow that grows over a monster about to throw orbs. */
function drawCasting() {
  for (const enemy of state.enemies) {
    if (enemy.castSeconds > 0) {
      const [x, y] = toScreen(enemy.x, enemy.y, (enemy.isBoss ? 66 : 50) * enemy.scale);
      const progress = 1 - enemy.castSeconds / CAST_SECONDS;
      fillCircle(x, y, (8 + 16 * progress) * zoom, '#ff7ad966');
      fillCircle(x, y, (2 + 6 * progress) * zoom, '#fff');
    }
  }
}

function drawOrbs() {
  for (const orb of state.orbs) {
    const [x, y] = toScreen(orb.x, orb.y, 16);
    if (orb.isWhisper) {
      fillCircle(x, y, 9.5 * zoom, '#ff5fd2');
      fillCircle(x, y, 7 * zoom, '#2a1038');
      continue;
    }
    fillCircle(x, y, 14 * zoom, '#3a0f33');
    fillCircle(x, y, 11.5 * zoom, '#ff5fd2');
    fillCircle(x, y, 5.5 * zoom, '#fff');
  }
}

/** The light that a Snuffer drinks runs from the player's flame to its snuffer. */
function drawStolenLight(now: number) {
  const { hero } = state;
  for (const snuffer of state.enemies.filter(isDrinking)) {
    const start = toScreen(hero.x, hero.y, 40);
    const [endX, endY] = toScreen(snuffer.x, snuffer.y, 50 * snuffer.scale);
    const sag = 26 * zoom;
    const pointAt = (share: number): Point => [
      start[0] + (endX - start[0]) * share,
      start[1] + (endY - start[1]) * share - Math.sin(Math.PI * share) * sag,
    ];
    for (let step = 0; step < 14; step++) {
      strokeLine(pointAt(step / 14), pointAt((step + 1) / 14), '#ffb04a66', 5 * zoom);
    }
    for (let spark = 0; spark < 5; spark++) {
      const [x, y] = pointAt((now / 620 + spark / 5) % 1);
      fillCircle(x, y, 6.5 * zoom, '#ff8a2e');
      fillCircle(x, y, 3.5 * zoom, '#fff0c2');
    }
    fillCircle(endX, endY, (9 + 2 * Math.sin(now / 90)) * zoom, '#ffb04a99');
  }
}

/** The bright heart of each wisp. */
function drawWispLights(now: number) {
  for (const wisp of state.wisps) {
    const [x, y] = toScreen(wisp.x, wisp.y, 24 + Math.sin(now / 220 + wisp.x) * 5);
    fillCircle(x, y, 17 * zoom, '#d8f59a66');
    fillCircle(x, y, 9 * zoom, '#f7ffe0');
  }
}

function drawShot(shot: Shot) {
  const height = shot.isIceShard ? 16 : 18;
  const head = toScreen(shot.x, shot.y, height);
  const tail = toScreen(
    shot.x - shot.velocityX * TAIL_SECONDS,
    shot.y - shot.velocityY * TAIL_SECONDS,
    height,
  );
  if (shot.isWhisper) {
    fillCircle(...head, 6.5 * zoom, '#b79cff');
    fillCircle(...head, 4.6 * zoom, '#2a1d47');
  } else if (shot.isIceShard) {
    strokeLine(tail, head, '#3f9fd0', 7 * zoom);
    strokeLine(tail, head, '#e9fbff', 3 * zoom);
  } else {
    strokeLine(tail, head, '#ff6b4a', 8 * zoom);
    fillCircle(...head, 6 * zoom, '#fff0c2');
  }
}

/** Lightning: a line that wobbles on its way from one target to the next. */
function strokeLightning({ points, secondsLeft }: ArcEffect, color: string, lineWidth: number) {
  const [first, ...rest] = points.map(([x, y]) => toScreen(x, y, 16));
  context.strokeStyle = color;
  context.lineWidth = lineWidth * zoom;
  context.beginPath();
  context.moveTo(...first);
  let [previousX, previousY] = first;
  rest.forEach(([x, y], index) => {
    const jump = index + 1;
    const wobbleX = Math.sin(jump * 9 + secondsLeft * 90) * 11 * zoom;
    const wobbleY = Math.cos(jump * 7 + secondsLeft * 70) * 9 * zoom;
    context.lineTo((x + previousX) / 2 + wobbleX, (y + previousY) / 2 + wobbleY);
    context.lineTo(x, y);
    [previousX, previousY] = [x, y];
  });
  context.stroke();
}

function drawAirEffects() {
  for (const effect of state.effects) {
    if (effect.kind === 'particle') {
      const [x, y] = toScreen(effect.x, effect.y, effect.height);
      const size = 6 * zoom * effect.secondsLeft * 2;
      context.fillStyle = effect.color;
      context.fillRect(x - size / 2, y - size / 2, size, size);
    } else if (effect.kind === 'arc') {
      strokeLightning(effect, '#8f5be8', 7);
      strokeLightning(effect, '#fff', 2.5);
    } else if (effect.kind === 'bell') {
      drawFallingBell(effect, 1.5, '#e9b04f', '#ffd98a');
    }
  }
}

/** Draws everything in the air, over the actors. */
export function drawAir(now: number) {
  drawFallingHazards();
  drawCasting();
  drawHooks();
  drawCords(now);
  drawOrbs();
  drawStolenLight(now);
  drawWispLights(now);
  state.shots.forEach(drawShot);
  drawAirEffects();
}

/** The Nightfall curse: the player only sees what is close. */
export function drawNight() {
  if (!hasRouteEffect('night') || state.isOver) {
    return;
  }
  const [x, y] = toScreen(state.hero.x, state.hero.y, 20);
  const range = zoom * (state.bossFight ? 1.2 : 1);
  const gradient = context.createRadialGradient(x, y, 170 * range, x, y, 390 * range);
  gradient.addColorStop(0, '#04080c00');
  gradient.addColorStop(1, '#04080cf2');
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);
}
