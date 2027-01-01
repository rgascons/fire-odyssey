/** How the bot fights Gloom: close enough to melt the ice, and where the eye is not looking. */
import type {
  AnchorHaul,
  AnchorSwing,
  BossEnemy,
  GloomFight,
  GloomShip,
  Position,
} from '../../src/types/index.ts';
import { HAUL_RADIUS, SWING_HALF_ANGLE, SWING_REACH } from '../../src/enemies/gloom-anchor.ts';
import { SIGHT_HALF_ANGLE, WHIRL_SECONDS, WHIRL_TURN } from '../../src/enemies/gloom-eye.ts';
import {
  distanceToHull,
  HULL_RADIUS,
  KEEL_HALF_LENGTH,
  litAngle,
  SLAM_REACH,
} from '../../src/enemies/gloom-ship.ts';
import { isInDeckLane } from '../../src/enemies/gloom.ts';
import { state } from '../../src/game/state.ts';
import { closestPointOnLine, distanceToGround } from '../../src/world/geometry.ts';
import { angleDifference } from '../../src/core/utils.ts';
import { angleBetween } from './steering.ts';

/** Inside of this distance the ice melts even while the eye makes the flame smaller. */
const MELTING_DISTANCE = 118;
const LANE_LEAD_SECONDS = 0.95;
/** How far ahead it thinks the eye turns. */
const EYE_LEAD_SECONDS = 0.45;
const EYE_TURN = 0.8;
const SWING_LEAD_SECONDS = 0.16;

type Notices = (attack: object) => boolean;

function isInHaulLane({ from, to }: AnchorHaul, x: number, y: number, margin: number) {
  const point = closestPointOnLine(from.x, from.y, to.x, to.y, x, y);
  return Math.hypot(point.x - x, point.y - y) < HAUL_RADIUS + margin;
}

/** Whether the light is about to come past while the eye goes all the way around. */
function isLightComing({ x, y, fight }: BossEnemy, { eyeAngle, eyeSpin }: GloomFight) {
  const { hero } = state;
  const ahead = eyeSpin * angleDifference(Math.atan2(hero.y - y, hero.x - x), eyeAngle);
  const secondsAway = (ahead - 0.3) / WHIRL_TURN;
  return fight.stateSeconds < WHIRL_SECONDS && ahead > 0 && secondsAway < 0.07;
}

/** Where a place is, seen from the ship: how far forward, and how far towards its lit side. */
function seenFromShip(x: number, y: number, boss: BossEnemy, ship: GloomShip) {
  const lit = litAngle(ship);
  const [dx, dy] = [x - boss.x, y - boss.y];
  return {
    along: dx * Math.cos(ship.heading) + dy * Math.sin(ship.heading),
    towardsLight: dx * Math.cos(lit) + dy * Math.sin(lit),
  };
}

/** Where to run to: along the dark side, or first around the stern to get there. */
function goalBesideShip(boss: BossEnemy, ship: GloomShip, ignoresEye: boolean) {
  const { hero } = state;
  const { along, towardsLight } = seenFromShip(hero.x, hero.y, boss, ship);
  const lit = litAngle(ship);
  const at = (forward: number, aside: number) => ({
    x: boss.x + Math.cos(ship.heading) * forward + Math.cos(lit) * aside,
    y: boss.y + Math.sin(ship.heading) * forward + Math.sin(lit) * aside,
  });
  if (boss.ice && !ignoresEye && towardsLight > -60) {
    return along > -KEEL_HALF_LENGTH - 60 ? at(-KEEL_HALF_LENGTH - 130, 150) : at(-290, -130);
  }
  return at(25, towardsLight > 0 ? 128 : -128);
}

/** The same once the ship is under way. */
function dangerBesideShip(
  x: number,
  y: number,
  boss: BossEnemy,
  gloom: GloomFight,
  notices: Notices,
  ignoresEye: boolean,
) {
  const ship = gloom.ship!;
  const goal = goalBesideShip(boss, ship, ignoresEye);
  let danger = Math.hypot(x - goal.x, y - goal.y) / 90;
  danger += Math.max(0, 1 - distanceToHull(boss, ship, { x, y }) / 24) * 2;
  const { along, towardsLight } = seenFromShip(x, y, boss, ship);
  const isBeforeBow = along > KEEL_HALF_LENGTH * 0.7 && Math.abs(towardsLight) < HULL_RADIUS + 28;
  if (isBeforeBow && (along < 330 || (ship.ram && notices(ship.ram)))) {
    danger += 5;
  }
  const isInStrip =
    Math.abs(along) < KEEL_HALF_LENGTH + 70 &&
    towardsLight < 0 &&
    -towardsLight < HULL_RADIUS + SLAM_REACH + 24;
  if (ship.slam && isInStrip && notices(ship.slam)) {
    danger += 5;
  }
  const { haul } = gloom;
  return danger + (haul && notices(haul) && isInHaulLane(haul, x, y, 24) ? 5 : 0);
}

/** How bad a place on the deck is. Lower is better. */
export function dangerOnDeck(
  x: number,
  y: number,
  boss: BossEnemy,
  gloom: GloomFight,
  notices: Notices,
  ignoresEye: boolean,
) {
  if (gloom.ship) {
    return dangerBesideShip(x, y, boss, gloom, notices, ignoresEye);
  }
  const distance = Math.hypot(x - boss.x, y - boss.y);
  const angle = Math.atan2(y - boss.y, x - boss.x);
  let danger = distanceToGround(state.map.ground, x, y) > -35 ? 3 : 0;
  danger += Math.abs(distance - MELTING_DISTANCE) / 90;
  if (distance < boss.radius + 32 && boss.ice) {
    danger += 3;
  }
  if (boss.ice && !ignoresEye && !gloom.whirl) {
    const soon = gloom.eyeAngle + gloom.eyeSpin * EYE_TURN * EYE_LEAD_SECONDS;
    const inside = SIGHT_HALF_ANGLE + 0.15 - angleBetween(angle, soon);
    danger += inside > 0 ? 1 + inside * 1.5 : 0;
  }
  return danger + dangerOfAttacks(x, y, boss, gloom, notices);
}

function dangerOfAttacks(
  x: number,
  y: number,
  boss: BossEnemy,
  { swing, lanes, haul }: GloomFight,
  notices: Notices,
) {
  let danger = haul && notices(haul) && isInHaulLane(haul, x, y, 24) ? 5 : 0;
  for (const lane of lanes) {
    if (
      lane.blastSeconds <= 0 &&
      lane.secondsLeft < LANE_LEAD_SECONDS &&
      isInDeckLane(lane, { x, y }, 18) &&
      notices(lane)
    ) {
      danger += 5;
    }
  }
  if (swing && notices(swing)) {
    const beside = angleBetween(Math.atan2(y - boss.y, x - boss.x), swing.middle);
    const isInReach = Math.hypot(x - boss.x, y - boss.y) < SWING_REACH + 15;
    const inside = SWING_HALF_ANGLE + 0.15 - beside;
    danger += isInReach && inside > 0 ? 4 + inside : 0;
  }
  return danger;
}

/** Whether something is about to hit the player where they are. */
export function isAboutToBeHitOnDeck(
  boss: BossEnemy,
  gloom: GloomFight,
  leadSeconds: number,
  succeedsFor: Notices,
) {
  const { hero } = state;
  const { swing, lanes, haul, whirl, anchor, ship } = gloom;
  if (ship?.ram && isShipComing(boss, ship)) {
    return succeedsFor(ship.ram);
  }
  if (ship?.slam && isSlamComing(boss, ship)) {
    return succeedsFor(ship.slam);
  }
  if (whirl && !whirl.hasHit) {
    return isLightComing(boss, gloom) && succeedsFor(whirl);
  }
  if (haul && anchor && isAnchorComing(haul, anchor)) {
    return succeedsFor(haul);
  }
  const isInLane = lanes.some(
    (lane) =>
      lane.blastSeconds <= 0 &&
      lane.secondsLeft < leadSeconds &&
      isInDeckLane(lane, hero, 8) &&
      succeedsFor(lane),
  );
  return isInLane || (swing !== null && isSwingComing(boss, swing) && succeedsFor(swing));
}

/** Whether the anchor is about to hit the player on its way back. */
function isAnchorComing(haul: AnchorHaul, anchor: Position) {
  const { hero } = state;
  const isClose = Math.hypot(anchor.x - hero.x, anchor.y - hero.y) < 190;
  const isLoose = !haul.hasHit && haul.secondsLeft <= 0;
  return isLoose && isClose && isInHaulLane(haul, hero.x, hero.y, 8);
}

/** Whether its dark side is about to slam into the player. */
function isSlamComing(boss: BossEnemy, ship: GloomShip) {
  const { hero } = state;
  const distance = distanceToHull(boss, ship, hero);
  const { towardsLight } = seenFromShip(hero.x, hero.y, boss, ship);
  const secondsAway = (ship.slam?.secondsLeft ?? 9) + Math.max(0, distance) / 460;
  return towardsLight < 0 && distance < SLAM_REACH + 20 && secondsAway < SWING_LEAD_SECONDS;
}

/** Whether the ship is about to ram the player. */
function isShipComing(boss: BossEnemy, ship: GloomShip) {
  const { hero } = state;
  const { along, towardsLight } = seenFromShip(hero.x, hero.y, boss, ship);
  const isInTheWay = along > 0 && along < 330 && Math.abs(towardsLight) < HULL_RADIUS + 16;
  return isInTheWay && ship.ram !== null && ship.ram.secondsLeft < SWING_LEAD_SECONDS;
}

/** Whether the anchor is about to sweep over the player. */
function isSwingComing(boss: BossEnemy, swing: AnchorSwing) {
  const { hero } = state;
  const isSweeping = swing.phase === 'swing' || swing.secondsLeft < SWING_LEAD_SECONDS;
  const angle = Math.atan2(hero.y - boss.y, hero.x - boss.x);
  return (
    isSweeping &&
    !swing.hasHit &&
    Math.hypot(hero.x - boss.x, hero.y - boss.y) < SWING_REACH + 10 &&
    angleBetween(angle, swing.middle) < SWING_HALF_ANGLE + 0.1
  );
}
