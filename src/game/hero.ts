/** The player's own movement, and how far along the map it has brought them. */
import type { Position } from '../types/index.ts';
import { hypot } from '../core/utils.ts';
import { TUNING } from '../tuning.ts';
import { isOnIce, waterAt } from '../world/ice.ts';
import { keepOnGround, progressAt, updatePathfinding } from '../world/paths.ts';
import { MIN_INPUT, moveDodgingHero, rechargeDodges, screenToGround } from './dodge.ts';
import { restoreHealth } from './healing.ts';
import { input, state } from './state.ts';

const HERO_RADIUS = 15;
/** Seconds between updates of the monsters' way to the player. */
const PATHFINDING_INTERVAL = 0.22;

/** Moves the player, and counts down everything that wears off. */
export function updateHero(deltaSeconds: number) {
  const { hero } = state;
  hero.invulnerableSeconds -= deltaSeconds;
  hero.slowSeconds -= deltaSeconds;
  restoreHealth(state.totals.regeneration * deltaSeconds, 'regeneration');

  walk(deltaSeconds);
  // monsters use this to aim ahead; it is measured before dodging and before walls
  hero.velocityX = (hero.x - (hero.previousX ?? hero.x)) / deltaSeconds;
  hero.velocityY = (hero.y - (hero.previousY ?? hero.y)) / deltaSeconds;
  rechargeDodges(deltaSeconds);
  moveDodgingHero(deltaSeconds);
  keepOnGround(hero, HERO_RADIUS, hero.dashSeconds > 0);
  hero.previousX = hero.x;
  hero.previousY = hero.y;

  state.progress = progressAt();
  state.bestProgress = Math.max(state.bestProgress, state.progress);
  state.pathfindingCooldown -= deltaSeconds;
  if (state.pathfindingCooldown <= 0) {
    state.pathfindingCooldown = PATHFINDING_INTERVAL;
    updatePathfinding();
  }
}

/** The velocity that the player asks for, on the ground. Zero when they press nothing. */
function wantedVelocity(): Position {
  if (hypot(input.x, input.y) <= MIN_INPUT) {
    return { x: 0, y: 0 };
  }
  const direction = screenToGround(input);
  const length = hypot(direction.x, direction.y);
  const slowdown = state.hero.slowSeconds > 0 ? 0.5 : 1;
  const speed = TUNING.playerSpeed * state.totals.speed * slowdown;
  return { x: (direction.x / length) * speed, y: (direction.y / length) * speed };
}

/** On ice the player is faster, but only gets there little by little, and glides on afterwards. */
function slide(wanted: Position, deltaSeconds: number) {
  const { hero } = state;
  const isPushing = wanted.x !== 0 || wanted.y !== 0;
  const grip = isPushing ? TUNING.iceGrip : TUNING.iceFriction;
  const share = 1 - Math.exp(-grip * deltaSeconds);
  hero.slideX += (wanted.x * TUNING.iceSpeed - hero.slideX) * share;
  hero.slideY += (wanted.y * TUNING.iceSpeed - hero.slideY) * share;
}

function walk(deltaSeconds: number) {
  const { hero } = state;
  const wanted = wantedVelocity();
  if (isOnIce(hero) && !waterAt(hero)) {
    slide(wanted, deltaSeconds);
  } else {
    hero.slideX = wanted.x;
    hero.slideY = wanted.y;
  }
  hero.x += hero.slideX * deltaSeconds;
  hero.y += hero.slideY * deltaSeconds;
  const speed = hypot(hero.slideX, hero.slideY);
  state.distanceSinceFire += speed * deltaSeconds;
  state.distanceSinceStride += speed * deltaSeconds;

  if (hypot(input.x, input.y) <= MIN_INPUT) {
    hero.walkCycle = 0;
    return;
  }
  hero.walkCycle += deltaSeconds * 11;
  hero.lastInputX = input.x;
  hero.lastInputY = input.y;
  if (Math.abs(input.x) > 0.1) {
    hero.facing = input.x > 0 ? 1 : -1;
  }
}
