/** Things in flight: the player's bolts and ice shards, and the monsters' orbs. */
import type { Enemy, Orb, Shot } from '../types/index.ts';
import { hypot } from '../core/utils.ts';
import { canBeHit, damageEnemy, damageHero } from './combat.ts';
import { emitParticles } from './effects.ts';
import { leaveCometTrail } from './evolutions.ts';
import { BOLT_SPEED } from './powers.ts';
import { state } from './state.ts';

const SHOT_RADIUS = 11;
const ORB_COLOR = '#ff7ad9';
/** How fast one flies that hung in the air before. */
const RELEASED_ORB_SPEED = 265;
/** The angles, in radians, at which a forking bolt splits. */
const FORK_ANGLES = [-0.5, 0.5];

/** Moves the player's shots and lets them hit. */
export function updateShots(deltaSeconds: number) {
  // forking adds shots while this runs; they move for the first time in the same tick
  for (const shot of state.shots) {
    shot.secondsLeft -= deltaSeconds;
    shot.x += shot.velocityX * deltaSeconds;
    shot.y += shot.velocityY * deltaSeconds;
    leaveCometTrail(shot, deltaSeconds);
    hitEnemies(shot);
  }
  state.shots = state.shots.filter((shot) => shot.secondsLeft > 0);
}

function hitEnemies(shot: Shot) {
  for (const enemy of state.enemies) {
    if (!isHitting(shot, enemy)) {
      continue;
    }
    const { push = 0.22 } = shot;
    shot.alreadyHit.add(enemy);
    damageEnemy(enemy, shot.damage, {
      source: shot.source ?? 'bolt',
      origin: {
        x: enemy.x - shot.velocityX,
        y: enemy.y - shot.velocityY,
      },
      knockbackX: shot.velocityX * push,
      knockbackY: shot.velocityY * push,
    });
    forkShot(shot);
    if (shot.pierceLeft <= 0) {
      shot.secondsLeft = 0;
      return;
    }
    shot.pierceLeft--;
  }
}

function isHitting(shot: Shot, enemy: Enemy) {
  const isTouching = hypot(enemy.x - shot.x, enemy.y - shot.y) < enemy.radius + SHOT_RADIUS;
  return isTouching && canBeHit(enemy) && !shot.alreadyHit.has(enemy);
}

/** Forking items split a bolt in two, the first time it hits. */
function forkShot(shot: Shot) {
  if (!shot.forkDamage) {
    return;
  }
  const damage = shot.damage * shot.forkDamage;
  const angle = Math.atan2(shot.velocityY, shot.velocityX);
  shot.forkDamage = 0;
  for (const turn of FORK_ANGLES) {
    state.shots.push({
      x: shot.x,
      y: shot.y,
      velocityX: Math.cos(angle + turn) * BOLT_SPEED,
      velocityY: Math.sin(angle + turn) * BOLT_SPEED,
      secondsLeft: 0.45,
      damage,
      pierceLeft: 0,
      alreadyHit: new Set(shot.alreadyHit),
    });
  }
}

/** Moves the orbs thrown at the player and lets them hit. */
export function updateOrbs(deltaSeconds: number) {
  for (const orb of state.orbs) {
    orb.secondsLeft -= deltaSeconds;
    letHangingOrbGo(orb, deltaSeconds);
    orb.x += orb.velocityX * deltaSeconds;
    orb.y += orb.velocityY * deltaSeconds;
    if (isBlocked(orb)) {
      burstOrb(orb, 4);
    } else {
      hitHero(orb);
    }
    if (state.isOver) {
      return;
    }
  }
  state.orbs = state.orbs.filter((orb) => orb.secondsLeft > 0);
}

/** Some orbs hang in the air at first, and then fly to where the player is. */
function letHangingOrbGo(orb: Orb, deltaSeconds: number) {
  if (!orb.waitSeconds) {
    return;
  }
  orb.waitSeconds = Math.max(0, orb.waitSeconds - deltaSeconds);
  if (orb.waitSeconds === 0) {
    const { hero } = state;
    const distance = hypot(hero.x - orb.x, hero.y - orb.y) || 1;
    orb.velocityX = ((hero.x - orb.x) / distance) * RELEASED_ORB_SPEED;
    orb.velocityY = ((hero.y - orb.y) / distance) * RELEASED_ORB_SPEED;
  }
}

/** Obstacles and closed gates stop orbs. */
function isBlocked(orb: Orb) {
  const isInObstacle = state.map.obstacles.some(
    ({ kind, x, y, radius }) => kind !== 'hole' && hypot(x - orb.x, y - orb.y) < radius + 5,
  );
  return (
    isInObstacle ||
    state.map.gates.some((gate) => {
      const dx = orb.x - gate.x;
      const dy = orb.y - gate.y;
      const along = Math.abs(dx * gate.directionX + dy * gate.directionY);
      const across = Math.abs(dx * gate.normalX + dy * gate.normalY);
      return !gate.isOpen && along < 16 && across < gate.halfWidth;
    })
  );
}

function hitHero(orb: Orb) {
  const { hero } = state;
  const isDodging = hero.dashSeconds > 0;
  const isTouching = hypot(hero.x - orb.x, hero.y - orb.y) < (orb.isWhisper ? 17 : 21);
  if (!isTouching || (isDodging && hero.hasDodgedHit)) {
    return;
  }
  const hasHurt = damageHero(orb.damage, orb.name ?? 'acolyte orb', orb.shooter);
  // an orb passes through a dodging player, and is spent on anyone else
  if (hasHurt || !isDodging) {
    burstOrb(orb, 6);
  }
}

function burstOrb(orb: Orb, particleCount: number) {
  orb.secondsLeft = 0;
  emitParticles(orb.x, orb.y, ORB_COLOR, particleCount);
}
