/**
 * Snuffers put things out. They keep their distance and drink from the player's flame, so that it
 * warms less and powers recharge slower. They also freeze wounded monsters again, where nothing can
 * hurt them until they have thawed. Once they die, everyone they froze is free, and so is the flame.
 */
import type { EliteEnemy, Enemy, HordeEnemy } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, randomBetween } from '../core/utils.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { addToTally, state } from '../game/state.ts';
import { freezeSolid, ICE_COLOR, isWarm, WARMTH_RADIUS } from '../game/thawing.ts';
import { showMessage } from '../ui/hud.ts';
import { isInLight } from '../world/lighthouses.ts';

const RETREAT_DISTANCE = 190;
const STAND_DISTANCE = 270;
/** They drink from the flame from this far away, down to this share of its reach. */
const DIMMING_DISTANCE = 340;
const DIMMED_SHARE = 0.62;
/** The flame takes about this long to dim, and to come back. */
const DIMMING_SECONDS = 0.5;
/** How much longer powers take to recharge while the flame is as dim as it gets. */
const SLOWEST_RECHARGE = 1.4;
/** The first time comes soon after they have joined the fight. */
const FIRST_SNUFF_SECONDS = 1.2;

/** How long the snuffer is raised before it comes down, and how far that reaches. */
export const SNUFF_SECONDS = 1.4;
export const SNUFF_RADIUS = 215;
const SNUFF_COOLDOWN: [min: number, max: number] = [4, 6];
const MAX_REFROZEN = 4;
/** Someone who has lost less than this is not worth it. */
const WOUNDED_SHARE = 0.9;

export function isAwakeSnuffer(enemy: Enemy) {
  return enemy.kind === 'snuffer' && !enemy.isDead && !enemy.ice && !enemy.isAsleep;
}

/** Whether this one is near enough to drink from the flame. None can in the light of a lighthouse. */
export function isDrinking(enemy: Enemy) {
  const { hero } = state;
  const isNear = hypot(enemy.x - hero.x, enemy.y - hero.y) < DIMMING_DISTANCE;
  return isNear && isAwakeSnuffer(enemy) && !isInLight(hero);
}

/** What the time between two casts of a power is multiplied by while the flame is dim. */
export function dimmedRechargeFactor() {
  return 1 + (SLOWEST_RECHARGE - 1) * ((1 - state.warmth) / (1 - DIMMED_SHARE));
}

/** How a Snuffer moves at this distance from the player. It stands still while it works. */
export function snufferMovement({ snuffSeconds }: Enemy, distance: number) {
  if (snuffSeconds) {
    return 'stand';
  }
  if (distance < RETREAT_DISTANCE) {
    return 'retreat';
  }
  return distance < STAND_DISTANCE ? 'stand' : 'approach';
}

/** Dims the flame while a Snuffer is near or Gloom's eye is on the player, and lets them work. */
export function updateSnuffers(deltaSeconds: number) {
  const snuffers = state.enemies.filter(isAwakeSnuffer) as HordeEnemy[];
  const isDrunkFrom = snuffers.some(isDrinking);
  const isDimmed = isDrunkFrom || Boolean(state.bossFight?.gloom?.seesHero);
  if (isDrunkFrom && state.warmth === 1) {
    sounds.snuff();
    explainOnce();
  }
  const change = ((1 - DIMMED_SHARE) / DIMMING_SECONDS) * deltaSeconds;
  state.warmth = isDimmed
    ? Math.max(DIMMED_SHARE, state.warmth - change)
    : Math.min(1, state.warmth + change);
  for (const snuffer of snuffers) {
    updateSnuffer(snuffer, deltaSeconds);
  }
}

/** The first of a run says what is going on. */
function explainOnce() {
  if (!state.explained.has('snuffer')) {
    state.explained.add('snuffer');
    showMessage('A Snuffer drinks from your flame', 'Your powers slow down until you kill it');
  }
}

function updateSnuffer(snuffer: HordeEnemy, deltaSeconds: number) {
  if (!snuffer.hasJoined) {
    snuffer.hasJoined = true;
    snuffer.abilityCooldown = Math.min(snuffer.abilityCooldown ?? 9, FIRST_SNUFF_SECONDS);
  }
  if (!snuffer.snuffSeconds) {
    const isReady = (snuffer.abilityCooldown ?? 1) <= 0 && snuffer.stunSeconds <= 0;
    if (isReady && !isWarm(snuffer) && findWounded(snuffer).length > 0) {
      snuffer.snuffSeconds = SNUFF_SECONDS;
      sounds.cast();
    }
    return;
  }
  // the flame, or a good knock, and it has to begin again
  if (isWarm(snuffer) || snuffer.stunSeconds > 0) {
    lowerSnuffer(snuffer);
    emitParticles(snuffer.x, snuffer.y, '#ffb04a', 8);
    return;
  }
  snuffer.snuffSeconds -= deltaSeconds;
  if (snuffer.snuffSeconds <= 0) {
    refreeze(snuffer);
    lowerSnuffer(snuffer);
  }
}

function lowerSnuffer(snuffer: HordeEnemy) {
  snuffer.snuffSeconds = undefined;
  snuffer.abilityCooldown = randomBetween(...SNUFF_COOLDOWN);
}

function isBusy(enemy: HordeEnemy | EliteEnemy) {
  return Boolean(enemy.leap ?? enemy.hook ?? enemy.charge ?? enemy.isBuried);
}

/** Who can be frozen again, the strongest first. Nobody is twice. */
function findWounded(snuffer: HordeEnemy) {
  return state.enemies
    .filter((enemy): enemy is HordeEnemy | EliteEnemy => !enemy.isBoss)
    .filter(
      (enemy) =>
        !enemy.isDead &&
        !enemy.ice &&
        !enemy.hasBeenRefrozen &&
        enemy.kind !== 'snuffer' &&
        !isBusy(enemy) &&
        enemy.health < enemy.maxHealth * WOUNDED_SHARE &&
        hypot(enemy.x - snuffer.x, enemy.y - snuffer.y) < SNUFF_RADIUS,
    )
    .sort((first, second) => second.maxHealth - first.maxHealth)
    .slice(0, MAX_REFROZEN);
}

function refreeze(snuffer: HordeEnemy) {
  for (const enemy of findWounded(snuffer)) {
    freezeSolid(enemy);
    enemy.hasBeenRefrozen = true;
    enemy.frozenBy = snuffer;
    emitParticles(enemy.x, enemy.y, ICE_COLOR, 10);
  }
  emitRing(snuffer.x, snuffer.y, SNUFF_RADIUS, 0.35, ICE_COLOR, true);
  sounds.freezing();
  addToTally(state.enemyAttacks, 'refreeze');
}

/** Frees everyone a Snuffer has frozen, and the light it drank. Called when it dies. */
export function giveBackWhatItTook(snuffer: Enemy) {
  if (state.warmth < 1 && !state.enemies.some(isDrinking)) {
    const { hero } = state;
    state.warmth = 1;
    emitRing(hero.x, hero.y, WARMTH_RADIUS, 0.45, '#ffb04a', true);
    emitParticles(snuffer.x, snuffer.y, '#ffb04a', 18);
    sounds.item();
  }
  for (const enemy of state.enemies) {
    if (enemy.ice && enemy.frozenBy === snuffer) {
      enemy.ice = undefined;
      enemy.isAsleep = false;
      emitParticles(enemy.x, enemy.y, ICE_COLOR, 8);
      sounds.shieldBreak();
    }
  }
}
