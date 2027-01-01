/** Gloom's anchor: it sweeps the deck, and off the wheel Gloom also throws it and hauls it back. */
import type { BossEnemy, BossFight, GloomFight, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, hypot, random } from '../core/utils.ts';
import { GLOOM } from '../data/boss.ts';
import { canBeHit, damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { keepOnGround } from '../world/paths.ts';
import { getStuck, setBossState } from './boss-moves.ts';
import { hitCrew } from './gloom-crew.ts';

const WOOD_COLOR = '#6b5560';
/** How far the anchor reaches, and how far to both sides of its middle, in radians. */
export const SWING_REACH = 330;
export const SWING_HALF_ANGLE = 0.9;
export const SWING_WINDUP = 1;
const SWING_SECONDS = 0.36;
/** It hits whoever is within this angle of the chain. */
const CHAIN_HALF_WIDTH = 0.28;

/** From the mark on the deck until the anchor lands on it, and how long it is in the air. */
const THROW_SECONDS = 1;
export const FLIGHT_SECONDS = 0.35;
export const LANDING_RADIUS = 92;
/** How long the lane is marked before Gloom hauls it back. */
export const HAUL_WINDUP = 0.8;
const HAUL_SPEED = 980;
export const HAUL_RADIUS = 50;
/** It flies past Gloom, and this far out on the other side: the blind one. */
const OVERSHOOT = 260;
/** Gloom drags it along on this much chain. */
const DRAG_LENGTH = 125;
const DRAG_SPEED = 420;

/** Where Gloom believes the player is. */
export function lastSeenPlace({ x, y }: Position, gloom: GloomFight): Position {
  return (
    gloom.lastSeen ?? {
      x: x + Math.cos(gloom.eyeAngle) * 200,
      y: y + Math.sin(gloom.eyeAngle) * 200,
    }
  );
}

export function startSwing(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  const target = lastSeenPlace(boss, gloom);
  setBossState(fight, 'swing', SWING_WINDUP + SWING_SECONDS);
  gloom.swing = {
    phase: 'windUp',
    secondsLeft: SWING_WINDUP,
    middle: Math.atan2(target.y - boss.y, target.x - boss.x),
    spin: random() < 0.5 ? -1 : 1,
    hasHit: false,
    alreadyHit: new Set(),
  };
  addToTally(state.enemyAttacks, 'anchor');
  sounds.crouch();
}

/** Where the chain is right now. */
export function chainAngle({ phase, secondsLeft, middle, spin }: NonNullable<GloomFight['swing']>) {
  const share = phase === 'windUp' ? 0 : 1 - secondsLeft / SWING_SECONDS;
  return middle + spin * SWING_HALF_ANGLE * (2 * share - 1);
}

export function updateSwing(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { swing } = fight.gloom!;
  if (!swing) {
    getStuck(fight);
    return;
  }
  swing.secondsLeft -= deltaSeconds;
  if (swing.phase === 'windUp') {
    if (swing.secondsLeft <= 0) {
      swing.phase = 'swing';
      swing.secondsLeft = SWING_SECONDS;
      sounds.throwHook();
      shakeScreen(6);
    }
    return;
  }
  sweep(boss, swing);
  if (swing.secondsLeft <= 0 && !state.isOver) {
    fight.gloom!.swing = null;
    sounds.slam();
    getStuck(fight);
  }
}

/** Hits everyone the chain passes: the player once, and the crew as well. */
function sweep(boss: BossEnemy, swing: NonNullable<GloomFight['swing']>) {
  const angle = chainAngle(swing);
  const isPassing = ({ x, y }: Position, margin: number) =>
    hypot(x - boss.x, y - boss.y) < SWING_REACH + margin &&
    Math.abs(angleDifference(Math.atan2(y - boss.y, x - boss.x), angle)) < CHAIN_HALF_WIDTH;
  for (const enemy of state.enemies) {
    if (enemy !== boss && canBeHit(enemy) && isPassing(enemy, 0) && !swing.alreadyHit.has(enemy)) {
      swing.alreadyHit.add(enemy);
      hitCrew(enemy, 'anchor', -Math.sin(angle) * swing.spin, Math.cos(angle) * swing.spin);
    }
  }
  if (!swing.hasHit && isPassing(state.hero, 8)) {
    swing.hasHit = damageHero(GLOOM.anchorDamage * enemyDamageScale(), 'anchor', boss);
  }
}

// ---------- thrown, and hauled back ----------

export function startThrow(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  const target = lastSeenPlace(boss, gloom);
  keepOnGround(target, 40);
  setBossState(fight, 'throw', THROW_SECONDS);
  gloom.flight = { from: { x: boss.x, y: boss.y }, to: target };
  fight.hazards.push({
    ...target,
    radius: LANDING_RADIUS,
    secondsLeft: THROW_SECONDS,
    totalSeconds: THROW_SECONDS,
    damage: GLOOM.throwDamage,
    name: 'thrown anchor',
  });
  addToTally(state.enemyAttacks, 'thrown anchor');
  sounds.throwHook();
}

/** The mark on the deck hurts the player by itself. Here it lands on the crew, and gets stuck. */
export function updateThrow(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  if (fight.stateSeconds > 0) {
    return;
  }
  if (!gloom.flight) {
    getStuck(fight);
    return;
  }
  const { x, y } = gloom.flight.to;
  for (const enemy of state.enemies) {
    const distance = hypot(enemy.x - x, enemy.y - y) || 1;
    if (enemy !== boss && canBeHit(enemy) && distance < LANDING_RADIUS) {
      hitCrew(enemy, 'anchor', (enemy.x - x) / distance, (enemy.y - y) / distance);
    }
  }
  emitParticles(x, y, WOOD_COLOR, 18);
  gloom.flight = null;
  gloom.anchor = { x, y };
  startHaul(boss, fight, gloom);
}

function startHaul(boss: BossEnemy, fight: BossFight, gloom: GloomFight) {
  const { x, y } = gloom.anchor!;
  const length = hypot(boss.x - x, boss.y - y) || 1;
  const directionX = (boss.x - x) / length;
  const directionY = (boss.y - y) / length;
  setBossState(fight, 'haul', HAUL_WINDUP + (length + OVERSHOOT) / HAUL_SPEED);
  gloom.haul = {
    from: { x, y },
    to: { x: boss.x + directionX * OVERSHOOT, y: boss.y + directionY * OVERSHOOT },
    directionX,
    directionY,
    secondsLeft: HAUL_WINDUP,
    hasHit: false,
    alreadyHit: new Set(),
  };
  addToTally(state.enemyAttacks, 'hauled anchor');
  sounds.crouch();
}

export function updateHaul(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { haul, anchor } = fight.gloom!;
  if (!haul || !anchor || fight.stateSeconds <= 0) {
    fight.gloom!.haul = null;
    getStuck(fight);
    return;
  }
  if (haul.secondsLeft > 0) {
    haul.secondsLeft -= deltaSeconds;
    if (haul.secondsLeft <= 0) {
      sounds.dash();
      shakeScreen(7);
    }
    return;
  }
  anchor.x += haul.directionX * HAUL_SPEED * deltaSeconds;
  anchor.y += haul.directionY * HAUL_SPEED * deltaSeconds;
  for (const enemy of state.enemies) {
    const isTouching = hypot(enemy.x - anchor.x, enemy.y - anchor.y) < HAUL_RADIUS + enemy.radius;
    if (enemy !== boss && isTouching && canBeHit(enemy) && !haul.alreadyHit.has(enemy)) {
      haul.alreadyHit.add(enemy);
      hitCrew(enemy, 'anchor', haul.directionX, haul.directionY);
    }
  }
  const { hero } = state;
  if (!haul.hasHit && hypot(hero.x - anchor.x, hero.y - anchor.y) < HAUL_RADIUS + 8) {
    haul.hasHit = damageHero(GLOOM.haulDamage * enemyDamageScale(), 'hauled anchor', boss);
  }
}

/** It scrapes over the deck behind Gloom. That hurts nobody. */
export function dragAnchor(
  { x, y }: BossEnemy,
  { anchor, haul, flight }: GloomFight,
  seconds: number,
) {
  if (!anchor || haul || flight) {
    return;
  }
  const distance = hypot(anchor.x - x, anchor.y - y);
  if (distance > DRAG_LENGTH) {
    const step = Math.min(distance - DRAG_LENGTH, DRAG_SPEED * seconds);
    anchor.x += ((x - anchor.x) / distance) * step;
    anchor.y += ((y - anchor.y) / distance) * step;
  }
}

/** Whatever Gloom was doing with it, it drops to the deck. */
export function dropAnchor(boss: BossEnemy, fight: BossFight) {
  Object.assign(fight.gloom!, { swing: null, flight: null, haul: null });
  fight.hazards = [];
  emitRing(boss.x, boss.y, 60, 0.25, WOOD_COLOR);
}
