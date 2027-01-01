/** The deck of Gloom's ship, and everything that Gloom does on it. */
import type {
  AnchorHaul,
  AnchorSwing,
  BossEnemy,
  DeckLane,
  GloomFight,
  Point,
} from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp, TAU } from '../core/utils.ts';
import {
  chainAngle,
  FLIGHT_SECONDS,
  HAUL_RADIUS,
  HAUL_WINDUP,
  SWING_HALF_ANGLE,
  SWING_REACH,
  SWING_WINDUP,
} from '../enemies/gloom-anchor.ts';
import {
  DARKNESS_COLOR,
  sightHalfAngle,
  WHIRL_SECONDS,
  WHIRL_WINDUP,
} from '../enemies/gloom-eye.ts';
import { DECK_LANE_HALF_WIDTH, LANE_BLAST_SECONDS } from '../enemies/gloom.ts';
import { state } from '../game/state.ts';
import { warmthRadius } from '../game/thawing.ts';
import { DECK_HALF_LENGTH, DECK_HALF_WIDTH, placeOnDeck, railDistance } from '../world/deck-map.ts';
import type { AddLight } from './darkness.ts';
import { drawDarknessBreakOut } from './gloom-fall.ts';
import { drawDisc, drawOutlinedText, fillCircle, strokeLine, traceSlice } from './shapes.ts';
import { drawShip, drawShipGround, SHIP_DECK_HEIGHT, shipLights } from './gloom-ship.ts';
import { drawSprite, getSprite } from './sprites.ts';
import { toScreen, zoom } from './view.ts';

const FONT = '"Alegreya Sans",sans-serif';
const SIGHT_LENGTH = 700;
const SIGHT_COLOR = '#ffe9a8';
/** Cold, because the flame gets weak in it. Red is only for what hits. */
const SEEN_COLOR = '#a5e6ff';
/** The ice is blue already, so there it has to be brighter. */
const SEEN_COLOR_ON_ICE = '#f4fdff';
/** For someone of ordinary size. */
const EYE_HEIGHT = 73;
const ANCHOR_HEIGHT = 30;
const CHAIN_LINKS = 11;
const RAIL_SPACING = 74;
/** Seconds the darkness takes to fade once Gloom has let go. */
const FADE_SECONDS = 2;
const WISP_COUNT = 6;

/** Gloom and the fight, while the eye is open. */
function findGloom(): { boss: BossEnemy; gloom: GloomFight; isOpen: boolean } | null {
  const fight = state.bossFight;
  if (!fight?.gloom || !fight.boss || fight.isWon || fight.state === 'sleep') {
    return null;
  }
  return { boss: fight.boss, gloom: fight.gloom, isOpen: fight.state !== 'crash' };
}

/** How dark it is on the deck. It clears up when the fight is over. */
export function darknessOnDeck() {
  const fight = state.bossFight;
  if (!fight?.gloom) {
    return 0;
  }
  const sinceEnd = fight.isWon ? (state.time - fight.endedAt) / FADE_SECONDS : 0;
  return fight.gloom.darkness * clamp(1 - sinceEnd, 0, 1);
}

// ---------- on the ground ----------

/** What the eye sees. The color says whether that is the player. */
function drawSight({ x, y }: BossEnemy, gloom: GloomFight) {
  const { eyeAngle, seesHero, pauseSeconds, ship } = gloom;
  const halfAngle = sightHalfAngle(gloom);
  const seenColor = ship ? SEEN_COLOR_ON_ICE : SEEN_COLOR;
  const color = seesHero ? seenColor : SIGHT_COLOR;
  const start = eyeAngle - halfAngle;
  const end = eyeAngle + halfAngle;
  const gradient = context.createRadialGradient(x, y, 40, x, y, SIGHT_LENGTH);
  gradient.addColorStop(0, `${color}cc`);
  gradient.addColorStop(0.55, `${color}77`);
  gradient.addColorStop(1, `${color}00`);
  traceSlice(x, y, SIGHT_LENGTH, start, end);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();
  const blink = pauseSeconds > 0 ? 6 : 3;
  for (const angle of [start, end]) {
    const edge: Point = [x + Math.cos(angle) * 460, y + Math.sin(angle) * 460];
    strokeLine([x, y], edge, `${color}aa`, blink);
  }
}

/** Before the eye whirls, a ring fills up the way that it is going to turn. */
function drawWhirlWarning({ x, y, fight }: BossEnemy, { eyeAngle, eyeSpin, whirl }: GloomFight) {
  const windup = whirl ? fight.stateSeconds - WHIRL_SECONDS : 0;
  if (windup <= 0) {
    return;
  }
  const end = eyeAngle + eyeSpin * TAU * clamp(1 - windup / WHIRL_WINDUP, 0.02, 1);
  for (const radius of [115, 210]) {
    context.beginPath();
    context.arc(x, y, radius, eyeAngle, end, eyeSpin < 0);
    context.strokeStyle = SEEN_COLOR;
    context.lineWidth = 9;
    context.stroke();
    // the tip of an arrow
    const tip: Point = [x + Math.cos(end) * radius, y + Math.sin(end) * radius];
    for (const side of [-20, 20]) {
      const back = end - eyeSpin * 0.2;
      strokeLine(
        tip,
        [x + Math.cos(back) * (radius + side), y + Math.sin(back) * (radius + side)],
        SEEN_COLOR,
        9,
      );
    }
  }
}

/** The lane along which the anchor is about to come back, right past Gloom. */
function drawHaulLane({ from, to, secondsLeft }: AnchorHaul) {
  const fraction = clamp(1 - secondsLeft / HAUL_WINDUP, 0, 1);
  const line = (color: string, width: number) =>
    strokeLine([from.x, from.y], [to.x, to.y], color, width);
  line('#fff3e0', HAUL_RADIUS * 2 + 7);
  line('#6b2a1c', HAUL_RADIUS * 2);
  line('#ff3b2a', HAUL_RADIUS * 2 * fraction);
}

/** The half of the deck that the anchor is about to sweep. It fills up until it does. */
function drawSwingWarning({ x, y }: BossEnemy, swing: AnchorSwing) {
  const start = swing.middle - SWING_HALF_ANGLE;
  const end = swing.middle + SWING_HALF_ANGLE;
  const fraction = swing.phase === 'windUp' ? 1 - swing.secondsLeft / SWING_WINDUP : 1;
  traceSlice(x, y, SWING_REACH, start, end);
  context.closePath();
  context.fillStyle = '#5a0f0a66';
  context.fill();
  context.strokeStyle = '#fff3e0';
  context.lineWidth = 4;
  context.stroke();
  traceSlice(x, y, SWING_REACH * clamp(fraction, 0, 1), start, end);
  context.closePath();
  context.fillStyle = '#ff3b2a77';
  context.fill();
}

function drawLane({ along, secondsLeft, totalSeconds, blastSeconds }: DeckLane, now: number) {
  if (secondsLeft > totalSeconds) {
    return;
  }
  const reach = railDistance(along) - 12;
  const far = placeOnDeck(along, -reach);
  const near = placeOnDeck(along, reach);
  const line = (color: string, width: number) =>
    strokeLine([far.x, far.y], [near.x, near.y], color, width);
  const width = DECK_LANE_HALF_WIDTH * 2;
  context.lineCap = 'butt';
  if (blastSeconds > 0) {
    const share = blastSeconds / LANE_BLAST_SECONDS;
    context.globalAlpha = share;
    line('#ff8a2e', width);
    line('#ffe0a0', width * 0.55 * share);
    context.globalAlpha = 1;
  } else {
    const fraction = 1 - secondsLeft / totalSeconds;
    line('#fff3e0', width + 7);
    line('#6b2a1c', width);
    line(Math.floor(now / 90) % 2 ? '#ff6b3a' : '#ff3b2a', width * fraction);
  }
  context.lineCap = 'round';
}

/** How close the flame has to be, and how far the ice has melted. */
function drawMelting({ x, y, ice }: BossEnemy, isSeen: boolean) {
  if (!ice) {
    return;
  }
  const radius = warmthRadius();
  drawDisc(x, y, radius, null, '#c9f1ffaa', 3);
  if (ice.thaw > 0) {
    traceSlice(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * ice.thaw);
    context.fillStyle = isSeen ? `${SEEN_COLOR}66` : '#ffb04a66';
    context.fill();
  }
}

/** How high above the ground Gloom stands. */
export function gloomHeight({ ship }: GloomFight) {
  return ship ? SHIP_DECK_HEIGHT : 0;
}

/** Everything of the fight that lies flat on the deck, or on the ice. */
export function drawGloomGround(now: number) {
  const fight = state.bossFight;
  if (fight?.gloom?.ship && fight.boss) {
    drawShipGround(fight.boss, fight.gloom.ship);
  }
  const found = findGloom();
  if (!found) {
    return;
  }
  const { boss, gloom, isOpen } = found;
  if (isOpen) {
    if (!gloom.ship || gloom.ship.switchSeconds <= 0) {
      drawSight(boss, gloom);
    }
    drawMelting(boss, gloom.seesHero);
  }
  context.globalAlpha = 0.8;
  gloom.lanes.forEach((lane) => drawLane(lane, now));
  if (gloom.haul) {
    drawHaulLane(gloom.haul);
  }
  context.globalAlpha = 1;
  drawWhirlWarning(boss, gloom);
  if (gloom.swing) {
    drawSwingWarning(boss, gloom.swing);
  }
}

// ---------- everything that stands up ----------

/** Whether Gloom faces the left of the screen. */
export function isLookingLeft({ eyeAngle }: GloomFight) {
  return Math.cos(eyeAngle) < Math.sin(eyeAngle);
}

/** The eye shines through the ice. From behind, only its glow can be seen. */
export function drawEye(boss: BossEnemy, gloom: GloomFight, now: number) {
  drawWisps(boss, gloom, now);
  if (boss.fight.state === 'crash' || boss.fight.state === 'sleep' || boss.fight.isWon) {
    return;
  }
  const { eyeAngle, seesHero } = gloom;
  const sideways = (Math.cos(eyeAngle) - Math.sin(eyeAngle)) * 17;
  const towards = Math.cos(eyeAngle) + Math.sin(eyeAngle);
  const [x, y] = toScreen(
    boss.x,
    boss.y,
    EYE_HEIGHT * boss.scale + gloomHeight(gloom) - towards * 5,
  );
  const color = seesHero ? SEEN_COLOR : SIGHT_COLOR;
  const pulse = 1 + Math.sin(now / 110) * 0.08;
  fillCircle(x + sideways * zoom, y, 24 * zoom * pulse, `${color}44`);
  if (towards > -0.5) {
    fillCircle(x + sideways * zoom, y, 9 * zoom, color);
    fillCircle(x + sideways * zoom, y, 4.5 * zoom, '#fffdf2');
  }
}

/** Darkness that leaks out of the cracks, more of it with every burst. */
function drawWisps({ x, y }: BossEnemy, gloom: GloomFight, now: number) {
  const { darkness } = gloom;
  if (darkness <= 0) {
    return;
  }
  const [screenX, screenY] = toScreen(x, y, 40 + gloomHeight(gloom));
  for (let wisp = 0; wisp < WISP_COUNT; wisp++) {
    const age = (now / 1700 + wisp / WISP_COUNT) % 1;
    const drift = Math.sin(wisp * 2.4) * (30 + 50 * age);
    context.globalAlpha = 0.5 * darkness * (1 - age);
    fillCircle(
      screenX + drift * zoom,
      screenY - age * 130 * zoom,
      (20 - 9 * age) * zoom,
      wisp % 2 ? DARKNESS_COLOR : '#1c0838',
    );
  }
  context.globalAlpha = 1;
}

/** The chain from Gloom's hand, with the anchor at its end. */
function drawAnchor({ x, y }: BossEnemy, swing: AnchorSwing) {
  const angle = chainAngle(swing);
  const reach = swing.phase === 'windUp' ? 105 : SWING_REACH - 25;
  const at = (share: number) =>
    toScreen(
      x + Math.cos(angle) * reach * share,
      y + Math.sin(angle) * reach * share,
      ANCHOR_HEIGHT + 30 * (1 - share),
    );
  for (let link = 2; link < CHAIN_LINKS; link++) {
    const [linkX, linkY] = at(link / CHAIN_LINKS);
    fillCircle(linkX, linkY, 5.5 * zoom, '#232a33');
    fillCircle(linkX, linkY, 3.2 * zoom, '#98a3b0');
  }
  drawSprite(getSprite('anchor'), x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, {
    height: ANCHOR_HEIGHT - 12,
    scale: 1.25,
  });
}

/** Once Gloom has left the wheel the anchor is always somewhere on the deck, or in the air. */
function drawLooseAnchor(boss: BossEnemy, gloom: GloomFight) {
  const { anchor, flight } = gloom;
  if (!anchor) {
    return;
  }
  const { fight } = boss;
  const inAir = flight ? clamp(1 - fight.stateSeconds / FLIGHT_SECONDS, 0, 1) : 0;
  const start = flight ? flight.from : anchor;
  const end = flight ? flight.to : anchor;
  const x = start.x + (end.x - start.x) * inAir;
  const y = start.y + (end.y - start.y) * inAir;
  const height = flight ? 60 * (1 - inAir) + Math.sin(Math.PI * inAir) * 120 : 0;
  const [handX, handY] = toScreen(boss.x, boss.y, 62 + gloomHeight(gloom));
  const [endX, endY] = toScreen(x, y, height + 38);
  for (let link = 1; link < CHAIN_LINKS; link++) {
    const share = link / CHAIN_LINKS;
    const slack = Math.sin(Math.PI * share) * 16 * zoom;
    const linkX = handX + (endX - handX) * share;
    const linkY = handY + (endY - handY) * share + slack;
    fillCircle(linkX, linkY, 5.5 * zoom, '#232a33');
    fillCircle(linkX, linkY, 3.2 * zoom, '#98a3b0');
  }
  drawSprite(getSprite('anchor'), x, y, { height, scale: 1.35 });
}

interface Standing {
  x: number;
  y: number;
  draw: () => void;
}

/** The far rail behind everyone, and the near one in front of them. */
function railPosts(): Standing[] {
  const posts: Standing[] = [];
  const end = DECK_HALF_LENGTH + DECK_HALF_WIDTH - 26;
  for (let along = -end; along <= end; along += RAIL_SPACING) {
    for (const side of [-1, 1]) {
      const { x, y } = placeOnDeck(along, side * (railDistance(along) + 4));
      posts.push({ x, y, draw: () => drawSprite(getSprite('rail'), x, y, { scale: 1.3 }) });
    }
  }
  return posts;
}

function masts(): Standing[] {
  return [-270, 20, 300].map((along) => {
    const { x, y } = placeOnDeck(along, -railDistance(along) - 50);
    return { x, y, draw: () => drawSprite(getSprite('mast'), x, y, { scale: 2.6 }) };
  });
}

/** What stands on the deck or around it, a cannon at the end of every lane, and the ship. */
export function deckDrawables(now: number): Standing[] {
  const fight = state.bossFight;
  const things = state.route.tile === 'deck' ? [...railPosts(), ...masts()] : [];
  if (fight?.gloom?.ship && fight.boss) {
    const { x, y } = fight.boss;
    things.push({ x: x - 1, y: y - 1, draw: () => drawShip(fight, now) });
  }
  const found = findGloom();
  if (!found) {
    return things;
  }
  const { boss, gloom } = found;
  for (const { along, side, secondsLeft, totalSeconds } of gloom.lanes) {
    if (secondsLeft <= totalSeconds) {
      const { x, y } = placeOnDeck(along, side * (railDistance(along) - 6));
      const draw = () => drawSprite(getSprite('cannon'), x, y, { scale: 1.35 });
      things.push({ x, y, draw });
    }
  }
  const { swing, anchor } = gloom;
  if (anchor && !swing) {
    things.push({ ...anchor, draw: () => drawLooseAnchor(boss, gloom) });
  }
  if (swing) {
    const angle = chainAngle(swing);
    things.push({
      x: boss.x + Math.cos(angle) * 60,
      y: boss.y + Math.sin(angle) * 60,
      draw: () => drawAnchor(boss, swing),
    });
  }
  return things;
}

// ---------- light and words ----------

/** The eye, and every attack. The dark never hides what is about to hit. */
export function addGloomLights(add: AddLight) {
  const found = findGloom();
  if (!found) {
    return;
  }
  const { boss, gloom, isOpen } = found;
  add(boss, 170, 0.9);
  if (gloom.ship) {
    shipLights(boss, gloom.ship).forEach((light) => add(light, light.radius));
  }
  const shine = (angle: number, from: number, to: number, growth: number, strength: number) => {
    for (let distance = from; distance <= to; distance += 70) {
      const place = {
        x: boss.x + Math.cos(angle) * distance,
        y: boss.y + Math.sin(angle) * distance,
      };
      add(place, 50 + distance * growth, strength);
    }
  };
  if (isOpen) {
    shine(gloom.eyeAngle, 70, 560, 0.62, 0.5);
  }
  if (gloom.swing) {
    for (const turn of [-0.7, -0.35, 0, 0.35, 0.7]) {
      shine(gloom.swing.middle + turn, 120, SWING_REACH, 0.25, 0.75);
    }
  }
  for (const { x, y, radius } of boss.fight.hazards) {
    add({ x, y }, radius * 1.6);
  }
  if (gloom.haul) {
    const { from, to } = gloom.haul;
    for (let share = 0; share <= 1; share += 0.1) {
      add({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }, 105);
    }
  }
  for (const { along, secondsLeft, totalSeconds } of gloom.lanes) {
    const reach = railDistance(along);
    for (let across = -reach; secondsLeft <= totalSeconds && across <= reach; across += 75) {
      add(placeOnDeck(along, across), 110);
    }
  }
}

/** How much of the ice has melted, and the darkness that gets out at the very end. */
export function drawGloomLabel() {
  if (state.bossFight?.gloom) {
    drawDarknessBreakOut(state.bossFight);
  }
  const found = findGloom();
  const ice = found?.boss.ice;
  if (!found || !ice || ice.thaw <= 0) {
    return;
  }
  const { x, y } = found.boss;
  const color = found.gloom.seesHero ? SEEN_COLOR : '#ffd23f';
  context.textAlign = 'center';
  context.font = `800 21px ${FONT}`;
  drawOutlinedText(
    `${Math.floor(ice.thaw * 100)}%`,
    ...toScreen(x, y, 205 + gloomHeight(found.gloom)),
    color,
    4,
  );
}
