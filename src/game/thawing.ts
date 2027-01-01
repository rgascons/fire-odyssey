/**
 * What the player's flame does to the frozen things around it. Monsters break out, cannons fire, and
 * chests open.
 */
import type { Enemy, FrozenCannon, Glacier, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { canBeHit, damageEnemy } from './combat.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { isInLight } from '../world/lighthouses.ts';
import { enemyHealthScale, state } from './state.ts';

/** How far the warmth of the flame reaches, if nobody dims it. */
export const WARMTH_RADIUS = 175;
export const ICE_COLOR = '#c9f1ff';
/** Seconds near the flame until something has thawed. */
const MONSTER_SECONDS = 1.15;
/** Hardly any time, and from a little farther away: running past is enough. */
const CANNON_SECONDS = 0.12;
const CANNON_REACH = 1.15;
export const CHEST_SECONDS = 11;

const FUSE_SECONDS = 0.9;
const CANNON_REST_SECONDS = 9;
export const BLAST_SECONDS = 0.35;
export const LANE_WIDTH = 92;
export const LANE_LENGTH = 960;
/** An ordinary monster does not survive this. */
const CANNON_DAMAGE = 75;
/** The share of its health that an elite loses, and how long it is stunned. */
const ELITE_SHARE = 0.5;
const ELITE_STUN_SECONDS = 2.6;

/** How far the flame reaches right now. Snuffers dim it. */
export function warmthRadius() {
  return WARMTH_RADIUS * state.warmth;
}

/**
 * Whether the flame reaches something, or whether it is within a share of that. The light of a
 * lighthouse is as warm as the flame it came from.
 */
export function isWarm({ x, y }: Position, share = 1) {
  const isNear = hypot(x - state.hero.x, y - state.hero.y) < warmthRadius() * share;
  return isNear || isInLight({ x, y });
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
    if (!ice || ice.isThick || !isWarm(enemy)) {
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

/**
 * Lights the fuse of every cannon that the player passes, as soon as there is somebody to hit. So
 * nobody has to stop for one, and no shot is wasted.
 */
export function updateCannons(deltaSeconds: number) {
  for (const cannon of state.map.cannons) {
    cannon.blastSeconds = Math.max(0, cannon.blastSeconds - deltaSeconds);
    cannon.restSeconds = Math.max(0, cannon.restSeconds - deltaSeconds);
    if (cannon.fuseSeconds > 0) {
      cannon.fuseSeconds -= deltaSeconds;
      if (cannon.fuseSeconds <= 0) {
        fireCannon(cannon);
      }
    } else if (cannon.restSeconds === 0 && isWarm(cannon, CANNON_REACH)) {
      cannon.thaw = Math.min(1, cannon.thaw + deltaSeconds / CANNON_SECONDS);
      if (cannon.thaw >= 1 && hasTarget(cannon)) {
        cannon.fuseSeconds = FUSE_SECONDS;
        sounds.fuse();
      }
    }
  }
}

function hasTarget(cannon: FrozenCannon) {
  return state.enemies.some((enemy) => canBeHit(enemy) && isInLane(cannon, enemy));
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
    if (canBeHit(enemy) && isInLane(cannon, enemy, enemy.radius)) {
      hitWithCannon(cannon, enemy);
    }
  }
}

/** Nobody ordinary survives. Elites lose half of what they have left, and are stunned. */
function hitWithCannon(cannon: FrozenCannon, enemy: Enemy) {
  const usualDamage = CANNON_DAMAGE * enemyHealthScale();
  damageEnemy(enemy, enemy.elite ? enemy.health * ELITE_SHARE : usualDamage, {
    isRaw: true,
    ignoresBonuses: true,
    source: 'ship’s cannon',
    origin: cannon,
    knockbackX: cannon.directionX * 520,
    knockbackY: cannon.directionY * 520,
  });
  if (enemy.elite && !enemy.isDead) {
    enemy.stunSeconds = Math.max(enemy.stunSeconds, ELITE_STUN_SECONDS);
    enemy.charge = null; // an Icebreaker stops in its tracks
    emitRing(enemy.x, enemy.y, 85, 0.35, '#ffb04a', true);
    emitParticles(enemy.x, enemy.y, '#ffb04a', 16);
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
