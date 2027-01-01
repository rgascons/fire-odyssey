/**
 * The shadow under the frozen lake. It follows the player, who hardly ever sees more of it than
 * that. But where they stay in one place for too long the ice cracks in a wide ring, and a moment
 * later it comes up and swallows whoever is still there, monsters as well.
 */
import type { DeepShadow, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { damageEnemy, damageHero, killEnemy } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { breakOpen } from '../world/ice.ts';

const FOLLOW_SPEED = 165;
/** Moving around within this distance does not count as going anywhere. */
export const STILL_RADIUS = 140;
export const PATIENCE_SECONDS = 3.4;
/** Between the first crack and the moment it comes up. */
export const RISE_SECONDS = 1.25;
export const RISE_RADIUS = 165;
/** How long it can be seen. */
export const BURST_SECONDS = 1;
const COOLDOWN_SECONDS = 9;
const DAMAGE = 20;
/** The share of its health that an elite loses. Everyone ordinary is gone. */
const ELITE_SHARE = 0.3;
/** What is left of the ice where it came up. */
const HOLE_RADIUS = 125;
const HOLE_SECONDS = 9;
const THROW_SPEED = 430;
const WATER_COLOR = '#bfe6f5';

export function createShadow({ x, y }: Position): DeepShadow {
  return {
    x: x - 500,
    y: y + 500,
    phase: 'follow',
    secondsLeft: 0,
    cooldown: 6,
    anchorX: x,
    anchorY: y,
    stillSeconds: 0,
  };
}

export function updateShadow(shadow: DeepShadow, deltaSeconds: number) {
  shadow.cooldown -= deltaSeconds;
  if (shadow.phase === 'follow') {
    follow(shadow, deltaSeconds);
    return;
  }
  shadow.secondsLeft -= deltaSeconds;
  if (shadow.secondsLeft > 0) {
    return;
  }
  if (shadow.phase === 'rise') {
    comeUp(shadow);
  } else {
    shadow.phase = 'follow';
    shadow.cooldown = COOLDOWN_SECONDS;
  }
}

function follow(shadow: DeepShadow, deltaSeconds: number) {
  const { hero } = state;
  const distance = hypot(hero.x - shadow.x, hero.y - shadow.y);
  const step = Math.min(distance, FOLLOW_SPEED * deltaSeconds);
  if (distance > 1) {
    shadow.x += ((hero.x - shadow.x) / distance) * step;
    shadow.y += ((hero.y - shadow.y) / distance) * step;
  }
  if (hypot(hero.x - shadow.anchorX, hero.y - shadow.anchorY) > STILL_RADIUS) {
    shadow.anchorX = hero.x;
    shadow.anchorY = hero.y;
    shadow.stillSeconds = 0;
    return;
  }
  shadow.stillSeconds += deltaSeconds;
  if (shadow.stillSeconds > PATIENCE_SECONDS && shadow.cooldown <= 0) {
    beginToRise(shadow);
  }
}

function beginToRise(shadow: DeepShadow) {
  const { hero } = state;
  Object.assign(shadow, { x: hero.x, y: hero.y, phase: 'rise', secondsLeft: RISE_SECONDS });
  shadow.stillSeconds = 0;
  addToTally(state.enemyAttacks, 'the deep');
  sounds.crack();
  sounds.rumble();
  shakeScreen(6);
  if (!state.explained.has('deep')) {
    state.explained.add('deep');
    showMessage('There is something under the ice', 'It comes up where you stay for too long');
  }
}

function comeUp(shadow: DeepShadow) {
  const { x, y } = shadow;
  const { hero } = state;
  shadow.phase = 'burst';
  shadow.secondsLeft = BURST_SECONDS;
  sounds.burst();
  sounds.splash();
  shakeScreen(18);
  emitRing(x, y, RISE_RADIUS * 1.3, 0.5, WATER_COLOR, true);
  emitParticles(x, y, WATER_COLOR, 40);
  swallowMonsters(shadow);
  breakOpen({ x, y }, HOLE_RADIUS, HOLE_SECONDS);
  if (hypot(hero.x - x, hero.y - y) < RISE_RADIUS) {
    throwHero(shadow);
  }
}

/** It hurts once, and throws the player clear of the water. */
function throwHero({ x, y }: DeepShadow) {
  const { hero } = state;
  if (!damageHero(DAMAGE * enemyDamageScale(), 'the deep') || state.isOver) {
    return;
  }
  const angle = Math.atan2(hero.y - y, hero.x - x);
  hero.x = x + Math.cos(angle) * (HOLE_RADIUS + 45);
  hero.y = y + Math.sin(angle) * (HOLE_RADIUS + 45);
  hero.slideX = Math.cos(angle) * THROW_SPEED;
  hero.slideY = Math.sin(angle) * THROW_SPEED;
}

function swallowMonsters({ x, y }: DeepShadow) {
  for (const enemy of state.enemies) {
    const isThere = hypot(enemy.x - x, enemy.y - y) < RISE_RADIUS;
    if (!isThere || enemy.isDead || enemy.isBoss) {
      continue;
    }
    if (enemy.elite) {
      damageEnemy(enemy, enemy.maxHealth * ELITE_SHARE, {
        isRaw: true,
        ignoresBonuses: true,
        source: 'the deep',
      });
    } else {
      killEnemy(enemy, { source: 'the deep' });
    }
  }
}
