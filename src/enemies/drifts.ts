/**
 * Drifts are small and die from almost anything, but leave a heap of snow where they fell. Heaps
 * that lie close together slide into one, and once there is enough snow in one place, a giant gets
 * up. Only the player's flame melts them.
 */
import type { Enemy, Position, SnowHeap } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { hasXpLeft } from '../game/glacier.ts';
import { addToTally, state } from '../game/state.ts';
import { isWarm } from '../game/thawing.ts';
import { showMessage } from '../ui/hud.ts';
import { keepOnGround } from '../world/paths.ts';
import { spawnEnemy } from './spawn.ts';

const SNOW_COLOR = '#f4fbff';
/** Drifts that make a giant. */
export const GIANT_SNOW = 7;
/** Heaps this close to each other slide together, this fast. */
const PULL_DISTANCE = 190;
const PULL_SPEED = 46;
const TOUCH_DISTANCE = 26;
/** Drifts that melt in a second near the flame. */
const MELT_SPEED = 3.2;
/** The heap shakes for this long before the giant gets up. Melting it still helps. */
export const RISING_SECONDS = 1.5;
const MAX_HEAPS = 40;
/** Snow that the player has left this far behind is gone. */
const FORGET_DISTANCE = 1000;
const MAX_GIANTS = 2;
/** The share of its health that a giant loses in a second near the flame. */
const GIANT_MELT_SHARE = 0.07;
/** A giant is this large on screen when it gets up, and this much smaller at its end. */
const GIANT_SCALE = 1.75;
const GIANT_SHRINKAGE = 0.75;
const GIANT_RADIUS = 30;

/** How far a heap reaches from its middle. */
export function heapRadius({ snow }: SnowHeap) {
  return 11 + 7 * Math.sqrt(snow);
}

/** What is left of a Drift. */
export function leaveSnow({ x, y }: Position) {
  const { snowHeaps } = state;
  const near = snowHeaps.find((heap) => hypot(heap.x - x, heap.y - y) < heapRadius(heap));
  if (near) {
    near.snow++;
  } else if (snowHeaps.length < MAX_HEAPS) {
    snowHeaps.push({ x, y, snow: 1, risingSeconds: 0 });
  }
  emitParticles(x, y, SNOW_COLOR, 6);
}

/** Lets the snow melt, slide together and get up, and giants shrink near the flame. */
export function updateSnow(deltaSeconds: number) {
  meltHeaps(deltaSeconds);
  gatherHeaps(deltaSeconds);
  for (const heap of state.snowHeaps) {
    updateRising(heap, deltaSeconds);
  }
  const { hero } = state;
  state.snowHeaps = state.snowHeaps.filter(
    ({ x, y, snow }) => snow > 0 && hypot(x - hero.x, y - hero.y) < FORGET_DISTANCE,
  );
  meltGiants(deltaSeconds);
}

function meltHeaps(deltaSeconds: number) {
  for (const heap of state.snowHeaps) {
    if (!isWarm(heap)) {
      continue;
    }
    heap.snow -= MELT_SPEED * deltaSeconds;
    if (heap.snow <= 0) {
      emitParticles(heap.x, heap.y, '#9fd8f0', 4);
    }
  }
}

/** Every heap slides towards the nearest one that is at least as large, and becomes part of it. */
function gatherHeaps(deltaSeconds: number) {
  const heaps = [...state.snowHeaps].sort((first, second) => first.snow - second.snow);
  heaps.forEach((heap, index) => {
    const larger = heaps.slice(index + 1).filter(({ snow }) => snow > 0);
    const [target] = larger
      .map((other) => ({ other, distance: hypot(other.x - heap.x, other.y - heap.y) }))
      .filter(({ distance }) => distance < PULL_DISTANCE)
      .sort((first, second) => first.distance - second.distance);
    if (heap.snow <= 0 || !target) {
      return;
    }
    const { other, distance } = target;
    if (distance < TOUCH_DISTANCE) {
      other.snow += heap.snow;
      heap.snow = 0;
      return;
    }
    heap.x += ((other.x - heap.x) / distance) * PULL_SPEED * deltaSeconds;
    heap.y += ((other.y - heap.y) / distance) * PULL_SPEED * deltaSeconds;
  });
}

function updateRising(heap: SnowHeap, deltaSeconds: number) {
  const giantCount = state.enemies.filter(({ kind }) => kind === 'snowGiant').length;
  if (heap.snow < GIANT_SNOW || giantCount >= MAX_GIANTS) {
    heap.risingSeconds = 0;
    return;
  }
  if (heap.risingSeconds === 0) {
    sounds.dig();
  }
  heap.risingSeconds += deltaSeconds;
  if (heap.risingSeconds >= RISING_SECONDS) {
    heap.snow = 0;
    raiseGiant(heap);
  }
}

function raiseGiant({ x, y }: Position) {
  const { glacier } = state;
  const isWorthXp = !glacier || hasXpLeft(glacier);
  const giant = spawnEnemy('snowGiant', x, y, {
    scale: GIANT_SCALE,
    ...(!isWorthXp && { xp: 0 }),
  });
  keepOnGround(giant, GIANT_RADIUS);
  emitParticles(x, y, SNOW_COLOR, 26);
  emitRing(x, y, 120, 0.4, SNOW_COLOR, true);
  shakeScreen(9);
  sounds.burst();
  addToTally(state.enemyAttacks, 'snow giant');
  if (!state.explained.has('snowGiant')) {
    state.explained.add('snowGiant');
    showMessage('The snow gets up', 'Your flame melts it, before and after');
  }
}

/** Its size shows how much of it is left. */
function meltGiants(deltaSeconds: number) {
  for (const enemy of state.enemies) {
    if (enemy.kind !== 'snowGiant' || enemy.isDead || enemy.ice) {
      continue;
    }
    if (isWarm(enemy)) {
      // never the last of it, so that something the player does is what finishes it
      const melted = enemy.health - enemy.maxHealth * GIANT_MELT_SHARE * deltaSeconds;
      enemy.health = Math.max(1, melted);
    }
    enemy.scale = giantScale(enemy);
  }
}

function giantScale({ health, maxHealth }: Enemy) {
  return GIANT_SCALE - GIANT_SHRINKAGE * (1 - Math.max(0, health) / maxHealth);
}
