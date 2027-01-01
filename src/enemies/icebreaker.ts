/**
 * The Icebreaker, a yellow elite. It marks a lane, charges down it, and crushes whatever is in the
 * way: the player, its own side, and the ice under everyone.
 */
import type { Charge, EliteEnemy, HordeEnemy } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random } from '../core/utils.ts';
import { damageEnemy, damageHero } from '../game/combat.ts';
import { emitParticles, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyHealthScale, state } from '../game/state.ts';
import { distanceToGround } from '../world/geometry.ts';
import { crackIce } from '../world/ice.ts';

const AIM_SECONDS = 0.95;
/** It follows the player until this long before it starts. */
const LOCK_SECONDS = 0.35;
const CHARGE_SPEED = 640;
export const CHARGE_LENGTH = 720;
export const CHARGE_WIDTH = 46;
const STUCK_SECONDS = 1.7;
const SECONDS_BETWEEN_CHARGES = 1.6;
const MIN_DISTANCE = 110;
const MAX_DISTANCE = 620;
const DAMAGE_MULTIPLIER = 1.9;
/** What it does to its own side, before the health scale. */
const CRUSH_DAMAGE = 45;
/** Charges that follow each other without a pause, and how many there are where it lives. */
const CHAIN_LENGTH = 2;
const CHAIN_LENGTH_AT_HOME = 3;

/** Begins to aim if it is ready and the player is far enough away. */
export function tryStartCharge(enemy: EliteEnemy, distance: number) {
  const isReady = (enemy.abilityCooldown ?? 0) <= 0 && enemy.stunSeconds <= 0;
  if (enemy.charge || !isReady || distance < MIN_DISTANCE || distance > MAX_DISTANCE) {
    return;
  }
  const isAtHome = state.glacier?.encounter === 'icebreaker' || enemy.pack.isHunter;
  enemy.charge = aim(enemy, (isAtHome ? CHAIN_LENGTH_AT_HOME : CHAIN_LENGTH) - 1);
}

function aim(enemy: EliteEnemy, chargesLeft: number): Charge {
  addToTally(state.enemyAttacks, 'icebreaker charge');
  sounds.crouch();
  const charge: Charge = {
    phase: 'aim',
    secondsLeft: AIM_SECONDS,
    directionX: 1,
    directionY: 0,
    distanceLeft: CHARGE_LENGTH,
    chargesLeft,
    alreadyHit: new Set(),
  };
  turnToHero(enemy, charge);
  return charge;
}

function turnToHero(enemy: EliteEnemy, charge: Charge) {
  const { hero } = state;
  const distance = hypot(hero.x - enemy.x, hero.y - enemy.y) || 1;
  charge.directionX = (hero.x - enemy.x) / distance;
  charge.directionY = (hero.y - enemy.y) / distance;
}

export function updateCharge(enemy: EliteEnemy, charge: Charge, deltaSeconds: number) {
  if (charge.phase === 'aim') {
    charge.secondsLeft -= deltaSeconds;
    if (charge.secondsLeft > LOCK_SECONDS) {
      turnToHero(enemy, charge);
    }
    if (charge.secondsLeft <= 0) {
      charge.phase = 'rush';
      sounds.slam();
    }
    return;
  }
  const step = CHARGE_SPEED * deltaSeconds;
  const nextX = enemy.x + charge.directionX * step;
  const nextY = enemy.y + charge.directionY * step;
  charge.distanceLeft -= step;
  const hitsWall = distanceToGround(state.map.ground, nextX, nextY) > -enemy.radius;
  if (hitsWall || charge.distanceLeft <= 0) {
    stopCharge(enemy, charge, hitsWall);
    return;
  }
  enemy.x = nextX;
  enemy.y = nextY;
  crackIce(enemy);
  crush(enemy, charge);
  if (random() < 0.5) {
    emitParticles(enemy.x, enemy.y, '#d9f0fa', 2);
  }
}

/** Against the wall it is stuck for longer, which is the best moment to hit it. */
function stopCharge(enemy: EliteEnemy, charge: Charge, hitsWall: boolean) {
  shakeScreen(hitsWall ? 10 : 4);
  if (hitsWall) {
    emitParticles(enemy.x, enemy.y, '#d9f0fa', 16);
  }
  if (!hitsWall && charge.chargesLeft > 0) {
    enemy.charge = aim(enemy, charge.chargesLeft - 1);
    return;
  }
  enemy.charge = null;
  enemy.stunSeconds = hitsWall ? STUCK_SECONDS * 1.4 : STUCK_SECONDS;
  enemy.abilityCooldown = enemy.stunSeconds + SECONDS_BETWEEN_CHARGES;
}

function crush(enemy: EliteEnemy, charge: Charge) {
  const { hero } = state;
  const reach = CHARGE_WIDTH + 10;
  if (!charge.hasHitHero && hypot(hero.x - enemy.x, hero.y - enemy.y) < reach) {
    const isHurt = damageHero(enemy.damage * DAMAGE_MULTIPLIER, 'icebreaker charge', enemy);
    charge.hasHitHero = isHurt;
  }
  for (const other of state.enemies as (HordeEnemy | EliteEnemy)[]) {
    const isInTheWay = hypot(other.x - enemy.x, other.y - enemy.y) < reach + other.radius * 0.5;
    if (
      other === enemy ||
      other.elite ||
      other.isDead ||
      !isInTheWay ||
      charge.alreadyHit.has(other)
    ) {
      continue;
    }
    charge.alreadyHit.add(other);
    damageEnemy(other, CRUSH_DAMAGE * enemyHealthScale(), {
      isRaw: true,
      ignoresBonuses: true,
      source: 'icebreaker',
      knockbackX: charge.directionX * 400,
      knockbackY: charge.directionY * 400,
    });
  }
}
