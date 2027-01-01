/** Gloom's ship under way, seen from any side, with its wake, and the darkness at the very end. */
import type { BossEnemy, BossFight, GloomShip, Point, Position } from '../types/index.ts';
import { context } from '../core/dom.ts';
import { clamp } from '../core/utils.ts';
import {
  HULL_RADIUS,
  KEEL_HALF_LENGTH,
  litAngle,
  RAM_LENGTH,
  RAM_WINDUP,
  SLAM_REACH,
  SLAM_WINDUP,
} from '../enemies/gloom-ship.ts';
import { state } from '../game/state.ts';
import { shadeColor } from './blocks.ts';
import { drawDisc, fillCircle, fillPolygon, strokeLine } from './shapes.ts';
import { toScreen, zoom } from './view.ts';

/** How high the deck is above the ice. Gloom stands on it. */
export const SHIP_DECK_HEIGHT = 66;
const HULL_COLOR = '#4a3a4c';
const LIT_COLOR = '#a5e6ff';
const MAST_COLOR = '#5e4c5a';
const SAIL_COLOR = '#8b92a3';
/** Seconds after the fight until the empty ship drifts on, and how fast. */
const DRIFT_DELAY = 1.2;
const DRIFT_SPEED = 85;

/** The outline of the deck from the bow around to the bow: how far forward, and to the side. */
const OUTLINE: Point[] = [
  [KEEL_HALF_LENGTH + 92, 0],
  [KEEL_HALF_LENGTH + 48, 36],
  [KEEL_HALF_LENGTH - 20, 64],
  [20, HULL_RADIUS],
  [-KEEL_HALF_LENGTH + 20, 70],
  [-KEEL_HALF_LENGTH - 48, 48],
  [-KEEL_HALF_LENGTH - 48, -48],
  [-KEEL_HALF_LENGTH + 20, -70],
  [20, -HULL_RADIUS],
  [KEEL_HALF_LENGTH - 20, -64],
  [KEEL_HALF_LENGTH + 48, -36],
];
/** The hull is narrower where it meets the ice. */
const KEEL_SHARE = 0.78;
/** Where windows are along each side. */
const WINDOWS = [-120, -75, -30, 15, 60, 105];

/** Where the ship is drawn. Once its captain has fallen, it drifts on by itself. */
function shownPlace({ boss, isWon, endedAt, gloom }: BossFight): Position {
  const { x, y } = boss!;
  const { heading } = gloom!.ship!;
  const drift = isWon ? Math.max(0, state.time - endedAt - DRIFT_DELAY) * DRIFT_SPEED : 0;
  return { x: x + Math.cos(heading) * drift, y: y + Math.sin(heading) * drift };
}

/** Turns places on the ship into places on screen. */
function createProjection({ x, y }: Position, { heading }: GloomShip) {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return (along: number, across: number, height: number) =>
    toScreen(x + cos * along - sin * across, y + sin * along + cos * across, height);
}

type Project = ReturnType<typeof createProjection>;

/** Whether a side that faces this way on the ground can be seen. */
function isFacingViewer(heading: number, forward: number, sideways: number) {
  const x = Math.cos(heading) * forward - Math.sin(heading) * sideways;
  const y = Math.sin(heading) * forward + Math.cos(heading) * sideways;
  return x + y > 0;
}

function drawHull(project: Project, ship: GloomShip) {
  OUTLINE.forEach(([startAlong, startAcross], index) => {
    const [endAlong, endAcross] = OUTLINE[(index + 1) % OUTLINE.length];
    const forward = endAcross - startAcross;
    const sideways = startAlong - endAlong;
    if (!isFacingViewer(ship.heading, forward, sideways)) {
      return;
    }
    // light comes from the upper left, as for everything else
    const length = Math.hypot(forward, sideways);
    const x = (Math.cos(ship.heading) * forward - Math.sin(ship.heading) * sideways) / length;
    const shade = -0.18 - 0.3 * x;
    const top = SHIP_DECK_HEIGHT + 9;
    const wall = (low: number, high: number, color: string) => {
      const shareAt = (height: number) => KEEL_SHARE + (1 - KEEL_SHARE) * (height / top);
      const at = (along: number, across: number, height: number) =>
        project(along * shareAt(height), across * shareAt(height), height);
      fillPolygon(
        [
          at(startAlong, startAcross, low),
          at(endAlong, endAcross, low),
          at(endAlong, endAcross, high),
          at(startAlong, startAcross, high),
        ],
        color,
      );
    };
    wall(0, top, shadeColor(HULL_COLOR, clamp(shade, -0.6, 0.3)));
    wall(0, 9, '#dfeaf2');
    wall(30, 34, '#00000033');
    wall(top - 9, top, shadeColor('#6d5866', clamp(shade + 0.1, -0.6, 0.4)));
  });
}

/** One side is lit, and the other is as dark as it can be. In between, the light flickers. */
function drawWindows(project: Project, ship: GloomShip, isOpen: boolean, now: number) {
  for (const side of [-1, 1]) {
    if (!isFacingViewer(ship.heading, 0, side)) {
      continue;
    }
    const isLit = isOpen && side === ship.side && ship.switchSeconds <= 0;
    const flickers = ship.switchSeconds > 0 && Math.floor(now / 70) % 3 === 0;
    for (const along of WINDOWS) {
      const across = side * (HULL_RADIUS * 0.94 - Math.abs(along) * 0.06);
      const [x, y] = project(along, across, 47);
      const size = 7.5 * zoom;
      if (isLit || flickers) {
        fillCircle(x, y, size * 2.2, `${LIT_COLOR}44`);
      }
      context.fillStyle = isLit || flickers ? LIT_COLOR : '#140e18';
      context.fillRect(x - size * 0.8, y - size, size * 1.6, size * 2);
    }
  }
}

function drawDeck(project: Project) {
  const edge = OUTLINE.map(([along, across]) => project(along, across, SHIP_DECK_HEIGHT + 9));
  fillPolygon(edge, '#7d6875');
  const inside = OUTLINE.map(([along, across]) =>
    project(along * 0.94, across * 0.88, SHIP_DECK_HEIGHT),
  );
  fillPolygon(inside, '#6a5a64');
  for (const across of [-45, -27, -9, 9, 27, 45]) {
    const reach = KEEL_HALF_LENGTH + 30 - Math.abs(across) * 0.4;
    strokeLine(
      project(-reach, across, SHIP_DECK_HEIGHT),
      project(reach, across, SHIP_DECK_HEIGHT),
      '#4d404966',
      2 * zoom,
    );
  }
}

/** A mast with what is left of its sail, which swells in the wind. */
function drawMast(project: Project, along: number, height: number, ship: GloomShip) {
  const foot = project(along, 0, SHIP_DECK_HEIGHT);
  const top = project(along - 6, 0, SHIP_DECK_HEIGHT + height);
  strokeLine(foot, top, MAST_COLOR, 9 * zoom);
  const wind = clamp(ship.speed / 128, 0, 1.6) * 20;
  const high = SHIP_DECK_HEIGHT + height * 0.9;
  const low = SHIP_DECK_HEIGHT + height * 0.42;
  strokeLine(project(along, -74, high), project(along, 74, high), MAST_COLOR, 6 * zoom);
  context.globalAlpha *= 0.86;
  fillPolygon(
    [
      project(along, -68, high),
      project(along, 68, high),
      project(along + wind, 60, (high + low) / 2),
      project(along + wind * 0.8, 52, low),
      project(along + wind, 26, low + 18),
      project(along + wind, 4, low - 8),
      project(along + wind, -22, low + 22),
      project(along + wind * 0.8, -54, low - 2),
      project(along + wind, -62, (high + low) / 2),
    ],
    SAIL_COLOR,
  );
  context.globalAlpha /= 0.86;
}

/** Whether the ship stands between the player and the viewer. */
function isHidingHero(place: Position) {
  const { hero } = state;
  const behind = place.x + place.y - hero.x - hero.y;
  const sideways = Math.abs(hero.x - hero.y - (place.x - place.y));
  return behind > 0 && behind < 420 && sideways < 380;
}

/** The whole ship, without its captain. Clear enough to see whoever runs along behind it. */
export function drawShip(fight: BossFight, now: number) {
  const ship = fight.gloom!.ship!;
  const place = shownPlace(fight);
  const project = createProjection(place, ship);
  context.globalAlpha = isHidingHero(place) ? 0.55 : 1;
  const isSternFirst = isFacingViewer(ship.heading, 1, 0);
  const masts: [along: number, height: number][] = [
    [-112, 150],
    [88, 172],
  ];
  if (!isSternFirst) {
    masts.reverse();
  }
  drawHull(project, ship);
  drawWindows(project, ship, !fight.isWon && fight.state !== 'crash', now);
  drawDeck(project);
  for (const [along, height] of masts) {
    drawMast(project, along, height, ship);
  }
  // the figurehead has long broken off
  strokeLine(
    project(KEEL_HALF_LENGTH + 80, 0, SHIP_DECK_HEIGHT + 6),
    project(KEEL_HALF_LENGTH + 150, 0, SHIP_DECK_HEIGHT + 34),
    MAST_COLOR,
    7 * zoom,
  );
  context.globalAlpha = 1;
}

// ---------- on the ice ----------

/** Floes that drift apart behind the stern, and freeze together again. */
function drawWake({ wake }: GloomShip) {
  for (const { x, y, secondsLeft } of wake) {
    const age = 1 - secondsLeft / 3;
    const radius = 62 + 24 * age;
    drawDisc(x, y, radius, `rgba(38, 88, 114, ${0.5 * (1 - age)})`);
  }
  for (const [index, { x, y, secondsLeft }] of wake.entries()) {
    const age = 1 - secondsLeft / 3;
    context.globalAlpha = 1 - age;
    for (const turn of [0, 2.1, 4.2]) {
      const angle = turn + index * 1.7;
      const reach = 28 + 34 * age;
      const size = 9 + ((index * 5 + turn * 3) % 9);
      drawDisc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, size, '#e6f5fb');
    }
  }
  context.globalAlpha = 1;
}

/** Full speed ahead is about to come, and whoever is in the lane should not be. */
function drawRamLane({ x, y }: BossEnemy, { heading, ram }: GloomShip) {
  if (!ram || ram.secondsLeft <= 0) {
    return;
  }
  const at = (distance: number): Point => [
    x + Math.cos(heading) * distance,
    y + Math.sin(heading) * distance,
  ];
  const fraction = clamp(1 - ram.secondsLeft / RAM_WINDUP, 0, 1);
  const bow = KEEL_HALF_LENGTH + 70;
  context.lineCap = 'butt';
  strokeLine(at(bow), at(bow + RAM_LENGTH), '#fff3e0', HULL_RADIUS * 2 + 8);
  strokeLine(at(bow), at(bow + RAM_LENGTH), '#6b2a1c', HULL_RADIUS * 2);
  strokeLine(at(bow), at(bow + RAM_LENGTH * fraction), '#ff3b2a', HULL_RADIUS * 2);
  context.lineCap = 'round';
}

/** The strip along the dark side that the hull is about to slam into. */
function drawSlamStrip({ x, y }: BossEnemy, ship: GloomShip) {
  const { slam, heading } = ship;
  if (!slam) {
    return;
  }
  const dark = litAngle(ship) + Math.PI;
  const at = (along: number, aside: number): Point => [
    x + Math.cos(heading) * along + Math.cos(dark) * aside,
    y + Math.sin(heading) * along + Math.sin(dark) * aside,
  ];
  const strip = (share: number): Point[] => {
    const outer = HULL_RADIUS + SLAM_REACH * share;
    const [stern, bow] = [-KEEL_HALF_LENGTH - 50, KEEL_HALF_LENGTH + 50];
    return [
      at(stern, HULL_RADIUS * 0.5),
      at(bow, HULL_RADIUS * 0.5),
      at(bow - 20, outer),
      at(stern + 20, outer),
    ];
  };
  fillPolygon(strip(1), '#6b2a1c');
  context.strokeStyle = '#fff3e0';
  context.lineWidth = 4;
  context.stroke();
  fillPolygon(strip(clamp(1 - slam.secondsLeft / SLAM_WINDUP, 0, 1)), '#ff3b2a');
}

export function drawShipGround(boss: BossEnemy, ship: GloomShip) {
  drawWake(ship);
  context.globalAlpha = 0.75;
  drawRamLane(boss, ship);
  drawSlamStrip(boss, ship);
  context.globalAlpha = 1;
  // its shadow on the ice
  const along = { x: Math.cos(ship.heading), y: Math.sin(ship.heading) };
  const place = shownPlace(boss.fight);
  strokeLine(
    [place.x - along.x * KEEL_HALF_LENGTH + 12, place.y - along.y * KEEL_HALF_LENGTH + 12],
    [place.x + along.x * KEEL_HALF_LENGTH + 12, place.y + along.y * KEEL_HALF_LENGTH + 12],
    '#0c223055',
    HULL_RADIUS * 2,
  );
}

// ---------- in the dark ----------

/** What makes the ship and its lane stand out in the dark. */
export function shipLights({ x, y }: BossEnemy, { heading, ram }: GloomShip) {
  const lights: (Position & { radius: number })[] = [];
  for (const along of [-KEEL_HALF_LENGTH, 0, KEEL_HALF_LENGTH]) {
    lights.push({
      x: x + Math.cos(heading) * along,
      y: y + Math.sin(heading) * along,
      radius: 190,
    });
  }
  for (let along = 260; ram && along < RAM_LENGTH + 200; along += 90) {
    lights.push({
      x: x + Math.cos(heading) * along,
      y: y + Math.sin(heading) * along,
      radius: 130,
    });
  }
  return lights;
}
