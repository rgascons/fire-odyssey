/**
 * What each power does. Some fire now and then (see POWER_CASTS); the scythes, the smoke, the
 * burning wake and the lantern work all the time. The powers of act 2 are in kegs.ts, pickaxes.ts
 * and lantern.ts, and the one of the Vanshee is in whispers.ts.
 */
import type { Enemy, Point, Position, PowerId } from '../types/index.ts';
import { playTone } from '../core/sound.ts';
import { hypot, keysOf, pickRandom, random, randomBetween, TAU } from '../core/utils.ts';
import { dimmedRechargeFactor } from '../enemies/snuffers.ts';
import { canBeHit, damageEnemy, explode } from './combat.ts';
import { emitParticles, emitRing } from './effects.ts';
import { castStormBell, freezeEnemy, pullIntoSmoke } from './evolutions.ts';
import { dropKegs, updateKegs } from './kegs.ts';
import { updateLantern, updateWisps } from './lantern.ts';
import { throwPickaxes, updatePickaxes } from './pickaxes.ts';
import { state } from './state.ts';
import { updateStowaway } from './stowaway.ts';
import { castWhispers, startSinging, updateSingers } from './whispers.ts';

/** Map units per second. */
export const BOLT_SPEED = 560;
const BOLT_RANGE = 470;
const BELL_RANGE = 420;
const CHAIN_FIRST_REACH = 360;
/** A power with nothing to aim at tries again after this many seconds. */
const RETRY_SECONDS = 0.12;
/** Below this share of health, Desperate items make powers recharge faster. */
const DESPERATE_HEALTH = 0.4;

interface PowerCast {
  /** Seconds between casts at the given rank. */
  cooldown: (rank: number) => number;
  /** Fires the power from a place. Returns false if there was nothing to aim at. */
  cast: (rank: number, from: Position) => boolean;
}

const POWER_CASTS: Partial<Record<PowerId, PowerCast>> = {
  bolt: { cooldown: (rank) => 0.66 - 0.025 * rank, cast: castBolts },
  frost: { cooldown: (rank) => 2.9 - 0.1 * rank, cast: castFrostPulse },
  chain: { cooldown: (rank) => 2.1 - 0.11 * rank, cast: castChainLightning },
  bells: { cooldown: (rank) => 2.8 - 0.16 * rank, cast: castBells },
  kegs: { cooldown: (rank) => 2.1 - 0.09 * rank, cast: dropKegs },
  pickaxes: { cooldown: (rank) => 1.9 - 0.08 * rank, cast: throwPickaxes },
  whispers: { cooldown: (rank) => 0.125 - 0.004 * rank, cast: castWhispers },
};

/** The enemies that can be hit within reach of a point, nearest first. */
export function findNearestEnemies(
  x: number,
  y: number,
  radius: number,
  limit = Infinity,
  ignored?: ReadonlySet<Enemy>,
): Enemy[] {
  const found: { enemy: Enemy; distance: number }[] = [];
  for (const enemy of state.enemies) {
    if (!canBeHit(enemy) || ignored?.has(enemy)) {
      continue;
    }
    const distance = hypot(enemy.x - x, enemy.y - y);
    if (distance < radius) {
      found.push({ enemy, distance });
    }
  }
  found.sort((first, second) => first.distance - second.distance);
  return found.slice(0, limit).map(({ enemy }) => enemy);
}

// ---------- powers that fire now and then ----------

function castBolts(rank: number, from: Position) {
  const count = 1 + Math.floor(rank / 3);
  const targets = findNearestEnemies(from.x, from.y, BOLT_RANGE, count);
  if (targets.length === 0) {
    return false;
  }
  for (let index = 0; index < count; index++) {
    const target = targets[index % targets.length];
    // with fewer enemies than bolts, the extra ones spread out a little
    const spread = index >= targets.length ? randomBetween(-0.3, 0.3) : 0;
    const angle = Math.atan2(target.y - from.y, target.x - from.x) + spread;
    state.shots.push({
      x: from.x,
      y: from.y,
      velocityX: Math.cos(angle) * BOLT_SPEED,
      velocityY: Math.sin(angle) * BOLT_SPEED,
      secondsLeft: 1,
      damage: 14 + 3 * rank,
      pierceLeft: Math.floor(rank / 4),
      alreadyHit: new Set(),
      forkDamage: state.totals.fork,
      distanceSinceFire: state.evolutions.bolt ? 0 : undefined,
    });
  }
  return true;
}

function castFrostPulse(rank: number, from: Position) {
  const radius = (125 + 14 * rank) * state.totals.area;
  const targets = findNearestEnemies(from.x, from.y, radius);
  if (targets.length === 0) {
    return false;
  }
  emitRing(from.x, from.y, radius, 0.4, '#9be8ff');
  if (state.evolutions.whispers) {
    startSinging(targets);
  }
  for (const target of targets) {
    target.slowSeconds = 2.2;
    if (state.evolutions.frost) {
      freezeEnemy(target);
    }
    // at rank 1 this is enough to kill any grunt early on the first map
    damageEnemy(target, 16 + 3.2 * rank, { source: 'frost', origin: from });
  }
  return true;
}

function castChainLightning(rank: number, from: Position) {
  const struck = new Set<Enemy>();
  const points: Point[] = [[from.x, from.y]];
  let reach = CHAIN_FIRST_REACH;
  for (let jump = 0; jump < 2 + rank; jump++) {
    const [x, y] = points.at(-1)!;
    const [target] = findNearestEnemies(x, y, reach, 1, struck);
    if (!target) {
      break;
    }
    struck.add(target);
    points.push([target.x, target.y]);
    reach = 190 * state.totals.area;
    damageEnemy(target, 13 + 3 * rank, { source: 'chain', origin: { x, y } });
  }
  if (struck.size === 0) {
    return false;
  }
  state.effects.push({ kind: 'arc', points, secondsLeft: 0.18, totalSeconds: 0.18 });
  return true;
}

function castBells(rank: number, from: Position) {
  const targets = findNearestEnemies(from.x, from.y, BELL_RANGE, 40);
  if (targets.length === 0) {
    return false;
  }
  const count = 1 + Math.floor(rank / 3);
  for (let index = 0; index < count; index++) {
    const target = pickRandom(targets);
    const x = target.x + randomBetween(-20, 20);
    const y = target.y + randomBetween(-20, 20);
    dropBell(x, y, rank, 0.5 + index * 0.12);
  }
  return true;
}

function dropBell(x: number, y: number, rank: number, fallSeconds: number) {
  const radius = (70 + 4 * rank) * state.totals.area;
  state.effects.push({
    kind: 'bell',
    x,
    y,
    radius,
    secondsLeft: fallSeconds,
    totalSeconds: fallSeconds,
  });
  state.delayedActions.push({
    secondsLeft: fallSeconds,
    run: () => {
      explode(x, y, radius, 24 + 6 * rank, '#ffd98a', {
        source: 'bells',
        stunSeconds: state.totals.toll,
      });
      playTone(160, 0.25, 'triangle', 0.06, 90, 'bell', 0.1);
      if (state.evolutions.bells) {
        castStormBell(x, y);
      }
    },
  });
}

/** How much faster Desperate items make powers recharge: 1 is no difference. */
function desperateFactor() {
  const { grit, maxHealth } = state.totals;
  const isDesperate = state.hero.health < maxHealth * DESPERATE_HEALTH;
  return grit && isDesperate ? 1 / (1 + grit) : 1;
}

/** What the pauses between casts are multiplied by: the shorter, the faster the powers. */
export function rechargeFactor() {
  return (state.totals.cooldown * dimmedRechargeFactor()) / (1 + state.frenzy);
}

/**
 * Fires a power that fires now and then, for anyone standing at the given place. Returns the
 * seconds until the next time.
 */
export function castPower(id: PowerId, rank: number, from: Position) {
  const power = POWER_CASTS[id]!;
  return power.cast(rank, from) ? power.cooldown(rank) * rechargeFactor() : RETRY_SECONDS;
}

function castReadyPowers(deltaSeconds: number) {
  for (const id of keysOf(POWER_CASTS)) {
    const rank = state.powers[id];
    const power = POWER_CASTS[id];
    if (!rank || !power) {
      continue;
    }
    const cooldown = (state.powerCooldowns[id] ?? 0) - deltaSeconds;
    state.powerCooldowns[id] = cooldown;
    if (cooldown > 0) {
      continue;
    }
    if (!power.cast(rank, state.hero)) {
      state.powerCooldowns[id] = RETRY_SECONDS;
      continue;
    }
    state.powerCooldowns[id] = power.cooldown(rank) * rechargeFactor() * desperateFactor();
    if (state.totals.echo && random() < state.totals.echo) {
      state.delayedActions.push({ secondsLeft: 0.2, run: () => power.cast(rank, state.hero) });
    }
  }
}

// ---------- powers that are always there ----------

/** Scythes circle whoever has them, and cut enemies and orbs in their way. */
export function updateScythes(rank: number, center: Position) {
  const { totals } = state;
  const isEvolved = state.evolutions.scythes;
  const count = 1 + Math.floor((rank + 1) / 2);
  const radius = (78 + 5 * rank) * totals.area * (isEvolved ? 1.25 : 1);
  const hitDistance = isEvolved ? 40 : 24;
  const damage = (9 + 5 * rank) * (isEvolved ? 1.4 : 1);

  for (let index = 0; index < count; index++) {
    const angle = state.scytheAngle + (index * TAU) / count;
    const x = center.x + Math.cos(angle) * radius;
    const y = center.y + Math.sin(angle) * radius;
    state.scythes.push([x, y, angle]);
    cutOrbs(x, y, hitDistance + 10);
    for (const enemy of state.enemies) {
      const isDue = canBeHit(enemy) && enemy.nextScytheHitAt < state.time;
      if (isDue && hypot(enemy.x - x, enemy.y - y) < enemy.radius + hitDistance) {
        enemy.nextScytheHitAt = state.time + 0.42 * rechargeFactor();
        damageEnemy(enemy, damage, {
          source: 'scythes',
          origin: { x, y },
          knockbackX: Math.cos(angle) * 120,
          knockbackY: Math.sin(angle) * 120,
        });
      }
    }
  }
}

function cutOrbs(x: number, y: number, distance: number) {
  for (const orb of state.orbs) {
    if (orb.secondsLeft > 0 && hypot(orb.x - x, orb.y - y) < distance) {
      orb.secondsLeft = 0;
      emitParticles(orb.x, orb.y, '#ff7ad9', 6);
      state.orbsCut++;
    }
  }
}

/** The radius of the player's censer smoke. */
export function smokeRadius() {
  return (98 + 10 * (state.powers.smoke ?? 0)) * state.totals.area;
}

/** The smoke hurts everything in it a few times a second, and weakens its hits. */
function updateSmoke(rank: number, deltaSeconds: number) {
  state.smokeCooldown -= deltaSeconds;
  if (state.smokeCooldown > 0) {
    return;
  }
  const { hero } = state;
  const damage = 4 + (rank + Math.floor(rank / 2)) * 2.3;
  state.smokeCooldown = 0.4 * rechargeFactor();
  state.enemiesInSmoke = 0;
  for (const enemy of state.enemies) {
    const distance = hypot(enemy.x - hero.x, enemy.y - hero.y);
    if (canBeHit(enemy) && distance < smokeRadius() + enemy.radius * 0.6) {
      state.enemiesInSmoke++;
      enemy.weakenedUntil = state.time + 0.7;
      damageEnemy(enemy, damage, { source: 'smoke' });
    }
  }
}

/** Walking leaves fire behind. */
function updateBurningWake(rank: number) {
  if (state.distanceSinceFire <= 52) {
    return;
  }
  state.distanceSinceFire = 0;
  state.firePatches.push({
    x: state.hero.x,
    y: state.hero.y,
    radius: (32 + 2 * rank) * state.totals.area,
    secondsLeft: 2.3 + 0.2 * rank,
    damage: 15 + 4 * rank,
    isFriendly: true,
  });
}

/** Thundering items: a shockwave after every stretch of running. */
function updateStride(damage: number) {
  if (state.distanceSinceStride <= 650) {
    return;
  }
  state.distanceSinceStride = 0;
  explode(state.hero.x, state.hero.y, 140 * state.totals.area, damage, '#ffe9b0', {
    isRaw: true,
    source: 'stride',
    pushForce: 260,
  });
}

/** Runs all of the player's powers for one tick. */
export function updatePowers(deltaSeconds: number) {
  const { powers, evolutions, totals, hero } = state;
  castReadyPowers(deltaSeconds);
  state.scytheAngle += deltaSeconds * 2.7;
  state.scythes = [];
  if (powers.scythes) {
    updateScythes(powers.scythes, hero);
  }
  updateStowaway(deltaSeconds);
  if (powers.smoke) {
    updateSmoke(powers.smoke, deltaSeconds);
  }
  if (evolutions.scythes && powers.smoke) {
    pullIntoSmoke(deltaSeconds);
  }
  if (totals.stride) {
    updateStride(totals.stride);
  }
  if (powers.burningWake) {
    updateBurningWake(powers.burningWake);
  }
  updateKegs(deltaSeconds);
  updatePickaxes(deltaSeconds);
  if (powers.lantern) {
    updateLantern(powers.lantern, deltaSeconds);
  }
  if (evolutions.smoke) {
    updateWisps(deltaSeconds);
  }
  if (evolutions.whispers) {
    updateSingers(deltaSeconds);
  }
}
