/** Moves every monster except the boss, and lets it attack. */
import type { EliteEnemy, Enemy, HordeEnemy, Point } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, randomBetween } from '../core/utils.ts';
import { MODIFIERS } from '../data/modifiers.ts';
import { damageEnemy, damageHero } from '../game/combat.ts';
import { emitRing } from '../game/effects.ts';
import { hasRouteEffect, state } from '../game/state.ts';
import { isOnIce } from '../world/ice.ts';
import { directionToHero, keepOnGround } from '../world/paths.ts';
import { type Movement, updateAcolyte } from './acolyte.ts';
import { throwUpDirt, tryDigIn, TUNNEL_SPEED } from './digger.ts';
import { isUsingCord, updateCord } from './cord.ts';
import { tryThrowHook, updateHook } from './hauler.ts';
import { tryStartCharge, updateCharge } from './icebreaker.ts';
import { lampkeeperMovement, updateLamplight } from './lamplight.ts';
import { tryStartLeap, updateLeap } from './leaps.ts';
import { updateModifiers } from './modifiers.ts';
import { turnShield } from './shield.ts';
import { snufferMovement } from './snuffers.ts';
import { findSpawnPoint } from './spawn.ts';
import { flankingDirection } from './twins.ts';

/** Sleeping monsters wake when the player is this near. */
const WAKE_DISTANCE = 430;
/** Monsters farther away than this are taken off the map, and may come back later. */
const FORGET_DISTANCE = 1350;
/** Closer than this, monsters walk straight at the player instead of following the path. */
const DIRECT_WALK_DISTANCE = 150;
/** A guard this close to its post stays there. */
const ARRIVAL_DISTANCE = 12;
const BURN_TICK_SECONDS = 0.5;
const CONTACT_COOLDOWN = 0.7;
/** The share of a push that is left after every tick. On ice, monsters slide much farther. */
const KNOCKBACK_LEFT = 0.86;
const KNOCKBACK_LEFT_ON_ICE = 0.955;
/** Big monsters are allowed this close to the edge of the path. */
const MAX_EDGE_RADIUS = 20;

/** Those who keep their distance, and need others to hide behind. */
const COWARDS = new Set<Enemy['kind']>(['acolyte', 'snuffer']);
/** With fewer others than this they come out, or a fight in the glacier might never end. */
const MIN_COMPANY = 3;
let areCowardsAlone = false;

function hasNobodyToHideBehind() {
  const { glacier, enemies } = state;
  const others = enemies.filter(({ kind }) => !COWARDS.has(kind));
  return glacier?.monstersLeft === 0 && others.length < MIN_COMPANY;
}

/** Moves every monster except the boss, lets it attack, and removes the dead. */
export function updateEnemies(deltaSeconds: number) {
  state.leapCooldown -= deltaSeconds;
  updateLamplight();
  areCowardsAlone = hasNobodyToHideBehind();
  const crowd = new CrowdGrid(state.enemies);
  // elites call for help while this runs; the newcomers act in the same tick
  for (const enemy of state.enemies) {
    if (enemy.isDead) {
      continue;
    }
    countDownTimers(enemy, deltaSeconds);
    burn(enemy, deltaSeconds);
    if (enemy.isDead || enemy.isBoss) {
      continue;
    }
    updateEnemy(enemy, crowd, deltaSeconds);
    if (state.isOver) {
      return;
    }
  }
  state.enemies = state.enemies.filter((enemy) => !enemy.isDead);
}

function countDownTimers(enemy: Enemy, deltaSeconds: number) {
  enemy.flashSeconds -= deltaSeconds;
  enemy.slowSeconds -= deltaSeconds;
  enemy.contactCooldown -= deltaSeconds;
}

function burn(enemy: Enemy, deltaSeconds: number) {
  if (enemy.burnSeconds <= 0) {
    return;
  }
  enemy.burnSeconds -= deltaSeconds;
  enemy.burnTickCooldown -= deltaSeconds;
  if (enemy.burnTickCooldown <= 0) {
    enemy.burnTickCooldown = BURN_TICK_SECONDS;
    damageEnemy(enemy, enemy.burnDamage, { isRaw: true, ignoresBonuses: true, source: 'burn' });
  }
}

function updateEnemy(enemy: HordeEnemy | EliteEnemy, crowd: CrowdGrid, deltaSeconds: number) {
  const { hero } = state;
  if (enemy.ice) {
    return; // see thawing.ts
  }
  const distance = hypot(hero.x - enemy.x, hero.y - enemy.y) || 1;
  if (enemy.isAsleep && distance >= WAKE_DISTANCE) {
    return;
  }
  enemy.isAsleep = false;
  if (distance > FORGET_DISTANCE && forgetEnemy(enemy)) {
    return;
  }

  prepareAttack(enemy, distance, deltaSeconds);
  if (!continueAttack(enemy, deltaSeconds)) {
    walk(enemy, distance, deltaSeconds);
    crowd.separate(enemy);
    keepOnGround(enemy, edgeRadius(enemy));
    hitOnContact(enemy, distance);
    if (enemy.elite) {
      enemy.pack.startedAt ??= state.time;
    }
  }
  if (enemy.elite && !state.isOver) {
    updateModifiers(enemy, distance, deltaSeconds);
  }
}

/** Carries on with an attack that takes the place of walking. Returns whether there is one. */
function continueAttack(enemy: HordeEnemy | EliteEnemy, deltaSeconds: number) {
  if (enemy.leap) {
    updateLeap(enemy, enemy.leap, deltaSeconds);
    if (!enemy.isDead) {
      keepOnGround(enemy, edgeRadius(enemy)); // a powder carrier does not survive its leap
    }
    return true;
  }
  if (!enemy.elite) {
    return false;
  }
  if (enemy.hook) {
    updateHook(enemy, enemy.hook, deltaSeconds);
    return true;
  }
  if (enemy.charge) {
    updateCharge(enemy, enemy.charge, deltaSeconds);
    return true;
  }
  return isUsingCord(enemy);
}

/** What a monster does before it moves. It may begin an attack that takes the place of walking. */
function prepareAttack(enemy: HordeEnemy | EliteEnemy, distance: number, deltaSeconds: number) {
  // the first attack comes after a random wait, so a group does not leap all at once
  const longestWait = enemy.kind === 'powderCarrier' ? 1.2 : 3;
  enemy.abilityCooldown = (enemy.abilityCooldown ?? randomBetween(0.5, longestWait)) - deltaSeconds;
  if (enemy.kind === 'digger') {
    tryDigIn(enemy, distance);
  }
  if (enemy.isBuried) {
    throwUpDirt(enemy, deltaSeconds);
  }
  turnShield(enemy, deltaSeconds);
  if (enemy.elite && enemy.kind === 'hauler' && !enemy.hook) {
    tryThrowHook(enemy, distance);
  }
  if (enemy.elite && enemy.kind === 'icebreaker') {
    tryStartCharge(enemy, distance);
  }
  if (enemy.elite && enemy.cord?.owner === enemy) {
    updateCord(enemy.cord, deltaSeconds);
  }
  tryStartLeap(enemy, distance);
}

function edgeRadius(enemy: Enemy) {
  return Math.min(enemy.radius, MAX_EDGE_RADIUS);
}

/**
 * Deals with a monster the player has left far behind. Ordinary ones go back into the reserve and
 * roaming elites turn up nearby again. Returns false for those who simply carry on: gate guards,
 * and everyone on the train.
 */
function forgetEnemy(enemy: HordeEnemy | EliteEnemy) {
  if (state.ride || state.glacier) {
    return false;
  }
  if (!enemy.elite) {
    enemy.isDead = true;
    if (!enemy.isDrowned) {
      state.reserves++;
    }
    return true;
  }
  if (enemy.pack.gate) {
    return false;
  }
  const spawnPoint = findSpawnPoint();
  if (spawnPoint) {
    [enemy.x, enemy.y] = spawnPoint;
  }
  return true;
}

function directionFor(enemy: Enemy, distance: number): Point {
  const { hero } = state;
  const straight: Point = [(hero.x - enemy.x) / distance, (hero.y - enemy.y) / distance];
  if (distance <= DIRECT_WALK_DISTANCE) {
    return straight;
  }
  return directionToHero(enemy) ?? straight;
}

/** Most monsters walk at the player. Acolytes, lampkeepers and Snuffers keep their distance. */
function chooseMovement(
  enemy: HordeEnemy | EliteEnemy,
  distance: number,
  deltaSeconds: number,
): Movement {
  const hasCompany = !areCowardsAlone;
  switch (enemy.kind) {
    case 'acolyte': {
      const movement = updateAcolyte(enemy, distance, deltaSeconds);
      return hasCompany ? movement : 'approach';
    }
    case 'lampkeeper':
      return lampkeeperMovement(distance);
    case 'snuffer':
      return hasCompany ? snufferMovement(enemy, distance) : 'approach';
    default:
      return 'approach';
  }
}

/** The way for those who do not simply go after the player: twins, and guards. */
function placeToBe(enemy: HordeEnemy | EliteEnemy): Point | null {
  if (enemy.post) {
    const dx = enemy.post.x - enemy.x;
    const dy = enemy.post.y - enemy.y;
    const distance = hypot(dx, dy);
    return distance < ARRIVAL_DISTANCE ? [0, 0] : [dx / distance, dy / distance];
  }
  return enemy.elite && enemy.kind === 'twin' ? flankingDirection(enemy) : null;
}

function walk(enemy: HordeEnemy | EliteEnemy, distance: number, deltaSeconds: number) {
  const { hero } = state;
  const flank = placeToBe(enemy);
  let [directionX, directionY] = flank ?? directionFor(enemy, distance);
  let speed = enemy.speed;
  speed *= enemy.slowSeconds > 0 ? 0.5 : 1;
  speed *= hasRouteEffect('swift') ? 1.2 : 1;
  speed *= enemy.isBuried ? TUNNEL_SPEED : 1;

  const movement = flank && enemy.post ? 'approach' : chooseMovement(enemy, distance, deltaSeconds);
  if (movement === 'retreat') {
    directionX = -(hero.x - enemy.x) / distance;
    directionY = -(hero.y - enemy.y) / distance;
  } else if (movement === 'stand') {
    speed = 0;
  }
  if (enemy.stunSeconds > 0) {
    enemy.stunSeconds -= deltaSeconds;
    speed = 0;
  }
  if (!flank && distance < enemy.radius + 13) {
    speed = 0;
  }

  enemy.x += directionX * speed * deltaSeconds + enemy.knockbackX * deltaSeconds;
  enemy.y += directionY * speed * deltaSeconds + enemy.knockbackY * deltaSeconds;
  const isSliding = Math.abs(enemy.knockbackX) + Math.abs(enemy.knockbackY) > 8 && isOnIce(enemy);
  const grip = isSliding ? KNOCKBACK_LEFT_ON_ICE : KNOCKBACK_LEFT;
  enemy.knockbackX *= grip;
  enemy.knockbackY *= grip;
  enemy.walkCycle += deltaSeconds * speed * 0.09;
}

/** What the run log calls a hit by touching this monster, such as "blue grunt". */
function contactName(enemy: HordeEnemy | EliteEnemy) {
  if (enemy.elite) {
    return `${enemy.elite} ${enemy.kind}`;
  }
  return enemy.isDrowned ? `drowned ${enemy.kind}` : enemy.kind;
}

function hitOnContact(enemy: HordeEnemy | EliteEnemy, distance: number) {
  const canHit = enemy.contactCooldown <= 0 && enemy.stunSeconds <= 0 && !enemy.isBuried;
  if (!canHit || distance >= enemy.radius + 20) {
    return;
  }
  enemy.contactCooldown = CONTACT_COOLDOWN;
  const hasHurt = damageHero(enemy.damage, contactName(enemy), enemy);
  if (hasHurt && enemy.elite && enemy.modifiers.includes('leeching')) {
    leech(enemy);
  }
}

/** Leeching elites heal when they hurt the player. */
function leech(enemy: EliteEnemy) {
  const share = enemy.elite === 'yellow' ? 0.08 : 0.25;
  enemy.health = Math.min(enemy.maxHealth, enemy.health + enemy.maxHealth * share);
  sounds.leeching();
  emitRing(enemy.x, enemy.y, 60, 0.4, MODIFIERS.leeching.color);
  state.floatingTexts.push({
    x: enemy.x,
    y: enemy.y,
    height: 70,
    text: 'healed',
    secondsLeft: 0.8,
    isCritical: true,
  });
}

/** Monsters sorted into squares, so that each only has to look at its neighbours. */
class CrowdGrid {
  private static readonly SQUARE_SIZE = 44;
  /** A prime larger than any row, so that no two squares nearby share a key. */
  private static readonly ROW_STRIDE = 7919;

  private readonly squares = new Map<number, Enemy[]>();

  constructor(enemies: readonly Enemy[]) {
    for (const enemy of enemies) {
      const key = CrowdGrid.keyOf(...CrowdGrid.squareOf(enemy));
      const square = this.squares.get(key);
      if (square) {
        square.push(enemy);
      } else {
        this.squares.set(key, [enemy]);
      }
    }
  }

  private static squareOf(enemy: Enemy): Point {
    return [
      Math.trunc(enemy.x / CrowdGrid.SQUARE_SIZE),
      Math.trunc(enemy.y / CrowdGrid.SQUARE_SIZE),
    ];
  }

  private static keyOf(squareX: number, squareY: number) {
    return squareX * CrowdGrid.ROW_STRIDE + squareY;
  }

  /** Pushes a monster away from those it overlaps, so that they do not stack up. */
  separate(enemy: Enemy) {
    const [squareX, squareY] = CrowdGrid.squareOf(enemy);
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        const square = this.squares.get(CrowdGrid.keyOf(squareX + offsetX, squareY + offsetY));
        for (const other of square ?? []) {
          if (other !== enemy) {
            CrowdGrid.pushApart(enemy, other);
          }
        }
      }
    }
  }

  private static pushApart(enemy: Enemy, other: Enemy) {
    const dx = enemy.x - other.x;
    const dy = enemy.y - other.y;
    const minDistance = (enemy.radius + other.radius) * 0.85;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= minDistance * minDistance || distanceSquared <= 0.01) {
      return;
    }
    const distance = Math.sqrt(distanceSquared);
    // big monsters push small ones harder than the other way round
    const push = (minDistance - distance) * 0.25 * (other.radius > enemy.radius ? 1.4 : 0.6);
    enemy.x += (dx / distance) * push;
    enemy.y += (dy / distance) * push;
  }
}
