/**
 * What the player's flame does to the frozen things around it. Monsters break out, cannons fire, and
 * chests open.
 */
import type { Enemy, FrozenCannon, Glacier, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { damageEnemy } from './combat.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { enemyHealthScale, state } from './state.ts';

/** How far the warmth of the flame reaches, if nobody dims it. */
export const WARMTH_RADIUS = 175;
export const ICE_COLOR = '#c9f1ff';
/** Seconds near the flame until something has thawed. */
const MONSTER_SECONDS = 1.15;
const CANNON_SECONDS = 0.7;
export const CHEST_SECONDS = 11;

const FUSE_SECONDS = 0.9;
const CANNON_REST_SECONDS = 6;
export const BLAST_SECONDS = 0.35;
export const LANE_WIDTH = 66;
export const LANE_LENGTH = 960;
/** An ordinary monster does not survive this, and an elite loses a good part of its health. */
const CANNON_DAMAGE = 75;

/** How far the flame reaches right now. Snuffers dim it. */
export function warmthRadius() {
  return WARMTH_RADIUS * state.warmth;
}

/** Whether the flame reaches something, or whether it is within a share of that. */
export function isWarm({ x, y }: Position, share = 1) {
  return hypot(x - state.hero.x, y - state.hero.y) < warmthRadius() * share;
}

/** Locks a monster in a block of ice. Nothing can hurt it before it has broken out. */
export function freezeSolid(enemy: Enemy) {
  enemy.ice = { thaw: 0 };
  enemy.isAsleep = true;
}

/** Wakes the monsters near the flame. */
export function thawMonsters(deltaSeconds: number) {
  for (const enemy of state.enemies) {
    const { ice } = enemy;
    if (!ice || !isWarm(enemy)) {
      continue;
    }
    ice.thaw += deltaSeconds / MONSTER_SECONDS;
    if (ice.thaw >= 1) {
      enemy.ice = undefined;
      enemy.isAsleep = false;
      emitParticles(enemy.x, enemy.y, ICE_COLOR, 9);
      emitRing(enemy.x, enemy.y, 38, 0.25, ICE_COLOR);
      sounds.shieldBreak();
    }
  }
}

/** Thaws the cannons near the flame, and lets those fire whose fuse has burned down. */
export function updateCannons({ cannons }: Glacier, deltaSeconds: number) {
  for (const cannon of cannons) {
    cannon.blastSeconds = Math.max(0, cannon.blastSeconds - deltaSeconds);
    cannon.restSeconds = Math.max(0, cannon.restSeconds - deltaSeconds);
    if (cannon.fuseSeconds > 0) {
      cannon.fuseSeconds -= deltaSeconds;
      if (cannon.fuseSeconds <= 0) {
        fireCannon(cannon);
      }
    } else if (cannon.restSeconds === 0 && isWarm(cannon, 0.75)) {
      cannon.thaw += deltaSeconds / CANNON_SECONDS;
      if (cannon.thaw >= 1) {
        cannon.fuseSeconds = FUSE_SECONDS;
        sounds.fuse();
      }
    }
  }
}

/** Whether a place is in the lane of a cannon. */
export function isInLane(cannon: FrozenCannon, { x, y }: Position, margin = 0) {
  const dx = x - cannon.x;
  const dy = y - cannon.y;
  const along = dx * cannon.directionX + dy * cannon.directionY;
  const across = Math.abs(dx * -cannon.directionY + dy * cannon.directionX);
  return along > 0 && along < LANE_LENGTH && across < LANE_WIDTH + margin;
}

function fireCannon(cannon: FrozenCannon) {
  cannon.thaw = 0;
  cannon.restSeconds = CANNON_REST_SECONDS;
  cannon.blastSeconds = BLAST_SECONDS;
  sounds.cannon();
  shakeScreen(13);
  emitRing(cannon.x, cannon.y, 110, 0.3, '#ffb04a', true);
  for (let step = 1; step <= 6; step++) {
    const distance = step * 120;
    emitParticles(
      cannon.x + cannon.directionX * distance,
      cannon.y + cannon.directionY * distance,
      step % 2 ? '#ffb04a' : '#8a8f98',
      5,
    );
  }
  for (const enemy of state.enemies) {
    if (enemy.isDead || !isInLane(cannon, enemy, enemy.radius)) {
      continue;
    }
    damageEnemy(enemy, CANNON_DAMAGE * enemyHealthScale(), {
      isRaw: true,
      ignoresBonuses: true,
      source: 'ship’s cannon',
      origin: cannon,
      knockbackX: cannon.directionX * 520,
      knockbackY: cannon.directionY * 520,
    });
  }
}

/** Melts a chest while the player is close. Returns whether it is open. */
export function thawChest({ chest }: Glacier, deltaSeconds: number) {
  if (!chest) {
    return false;
  }
  if (isWarm(chest)) {
    chest.thaw = Math.min(1, chest.thaw + deltaSeconds / CHEST_SECONDS);
  }
  return chest.thaw >= 1;
}
