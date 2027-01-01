/**
 * The ice of the frozen sea. It is slippery, but it holds: only an Icebreaker can break it. Where
 * one has charged there is open water for a while, which hurts the player and swallows ordinary
 * monsters.
 */
import type { Enemy, IceSpot, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { damageEnemy, damageHero, killEnemy } from '../game/combat.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { enemyDamageScale, state } from '../game/state.ts';
import { TUNING } from '../tuning.ts';
import { distanceToGround } from './geometry.ts';
import { refreshWalkable } from './map.ts';

export const WATER_RADIUS = 62;
/** Seconds that water stays open, and for how many of them it is already freezing over. */
const WATER_SECONDS = 9;
/** On the lake it stays open for longer, so that there are more and more holes. */
const WATER_SECONDS_ON_LAKE = 15;
export const FREEZING_SECONDS = 1.6;
/** With this much water, the oldest freezes over before more ice breaks. */
const MAX_WATER = 18;
const MAX_WATER_ON_LAKE = 36;
/** Breaks closer together than this are one. */
const SPOT_DISTANCE = 50;
/** Between cracking and breaking, so that it never comes without a warning. */
const BREAKING_SECONDS = 0.5;

const WATER_DAMAGE = 7;
/** Elites do not sink, but they lose this share of their health with every hit of the cold. */
const ELITE_DAMAGE_SHARE = 0.03;
const SECONDS_BETWEEN_COLDS = 0.5;
const WATER_COLOR = '#bfe6f5';

/** Whether there is ice at a place, broken or not. */
export function isOnIce({ x, y }: Position) {
  const { ice } = state.map;
  return ice.length > 0 && distanceToGround(ice, x, y) < 0;
}

export function isWater(spot: IceSpot) {
  return spot.waterSeconds > 0;
}

/** How wide the water still is. It closes from its edge. */
export function waterRadius({ radius, waterSeconds }: IceSpot) {
  return radius * Math.min(1, waterSeconds / FREEZING_SECONDS);
}

/** The open water at a place, if there is any. */
export function waterAt({ x, y }: Position) {
  return state.map.iceSpots.find(
    (spot) => isWater(spot) && hypot(spot.x - x, spot.y - y) < waterRadius(spot),
  );
}

/** Cracks the ice at a place all the way through. It breaks a moment later. */
export function crackIce({ x, y }: Position) {
  const { iceSpots } = state.map;
  const isNew = iceSpots.every((other) => hypot(other.x - x, other.y - y) >= SPOT_DISTANCE);
  if (!isNew || !isOnIce({ x, y })) {
    return;
  }
  iceSpots.push({
    x,
    y,
    radius: WATER_RADIUS,
    breakingSeconds: BREAKING_SECONDS,
    waterSeconds: 0,
    coldCooldown: 0,
  });
  sounds.crack();
}

/** Opens the ice at a place at once, without a warning. Whoever calls this has given one. */
export function breakOpen({ x, y }: Position, radius: number, seconds: number) {
  if (!isOnIce({ x, y })) {
    return;
  }
  const spot: IceSpot = {
    x,
    y,
    radius,
    breakingSeconds: 0,
    waterSeconds: 0,
    coldCooldown: 0,
  };
  state.map.iceSpots.push(spot);
  breakIce(spot);
  spot.waterSeconds = seconds;
}

function breakIce(spot: IceSpot) {
  const water = state.map.iceSpots.filter(isWater);
  if (water.length >= (state.lake ? MAX_WATER_ON_LAKE : MAX_WATER)) {
    freezeOver(water[0]);
  }
  spot.waterSeconds = state.lake ? WATER_SECONDS_ON_LAKE : WATER_SECONDS;
  sounds.splash();
  emitRing(spot.x, spot.y, spot.radius, 0.3, WATER_COLOR);
  emitParticles(spot.x, spot.y, WATER_COLOR, 10);
  refreshAround(spot);
}

function freezeOver(spot: IceSpot) {
  spot.waterSeconds = 0;
  spot.isGone = true;
  refreshAround(spot);
}

/** Monsters walk around open water, unless they are close enough to go straight for the player. */
function refreshAround(spot: IceSpot) {
  refreshWalkable(state.map, spot, spot.radius + 60);
  state.pathfindingCooldown = 0;
}

/** Breaks and freezes the ice, and lets the water hurt whoever is in it. */
export function updateIce(deltaSeconds: number) {
  const { map } = state;
  for (const spot of map.iceSpots) {
    updateSpot(spot, deltaSeconds);
    if (state.isOver) {
      return;
    }
  }
  map.iceSpots = map.iceSpots.filter((spot) => !spot.isGone);
}

function updateSpot(spot: IceSpot, deltaSeconds: number) {
  if (!isWater(spot)) {
    spot.breakingSeconds -= deltaSeconds;
    if (spot.breakingSeconds <= 0) {
      breakIce(spot);
    }
    return;
  }
  spot.waterSeconds -= deltaSeconds;
  if (spot.waterSeconds <= 0) {
    freezeOver(spot);
    return;
  }
  chillMonsters(spot, deltaSeconds);
  chillHero(spot);
}

function chillHero(spot: IceSpot) {
  const { hero } = state;
  if (hero.dashSeconds > 0 || hypot(hero.x - spot.x, hero.y - spot.y) > waterRadius(spot)) {
    return;
  }
  hero.slowSeconds = Math.max(hero.slowSeconds, 0.15);
  if (state.time <= hero.nextFireHitAt) {
    return;
  }
  if (damageHero(WATER_DAMAGE * enemyDamageScale(), 'cold water')) {
    hero.nextFireHitAt = state.time + TUNING.burnInterval;
  }
}

/** Whether a monster touches the ground, and so the water. The Icebreaker does not mind it. */
function isDown(enemy: Enemy) {
  const isInTheAir = enemy.leap?.phase === 'air';
  return !enemy.isDead && !enemy.isBuried && !isInTheAir && enemy.kind !== 'icebreaker';
}

/** Ordinary monsters sink, and leave their XP. Elites are slowed and hurt by the cold. */
function chillMonsters(spot: IceSpot, deltaSeconds: number) {
  const radius = waterRadius(spot) - 8;
  spot.coldCooldown -= deltaSeconds;
  const isBiting = spot.coldCooldown <= 0;
  if (isBiting) {
    spot.coldCooldown = SECONDS_BETWEEN_COLDS;
  }
  for (const enemy of state.enemies) {
    // most are far away, and there can be many holes
    const isFar = Math.abs(enemy.x - spot.x) > radius;
    if (isFar || hypot(enemy.x - spot.x, enemy.y - spot.y) > radius || !isDown(enemy)) {
      continue;
    }
    if (!enemy.elite && !enemy.isBoss) {
      emitParticles(enemy.x, enemy.y, WATER_COLOR, 5);
      sounds.splash();
      killEnemy(enemy, { source: 'cold water' });
      continue;
    }
    enemy.slowSeconds = Math.max(enemy.slowSeconds, 0.3);
    if (isBiting && !enemy.isBoss) {
      damageEnemy(enemy, enemy.maxHealth * ELITE_DAMAGE_SHARE, {
        isRaw: true,
        ignoresBonuses: true,
        source: 'cold water',
      });
    }
  }
}
