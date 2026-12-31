/**
 * The crews of the ship graveyard. Somebody is still aboard most of the broken ships, and jumps down
 * on both sides once the player walks through between the halves.
 */
import type { HordeKind, Position, Ship } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { spawnNear, spawnPack } from './spawn.ts';

/** They hear the player from this far away, and are down a moment later. */
const HEARING_DISTANCE = 235;
export const JUMP_SECONDS = 0.7;
const CREW_PER_SIDE = 7;
/** One in so many crews has a blue pack with it. */
const BLUE_CHANCE = 0.3;
const SNOW_COLOR = '#f4fbff';

/** Wakes a ship when the player comes near, and lets its crew jump down after a warning. */
export function updateShipCrews(deltaSeconds: number) {
  const { hero, map } = state;
  for (const ship of map.ships) {
    if (!ship.hasCrew) {
      continue;
    }
    if (ship.jumpSeconds === 0) {
      if (hypot(ship.x - hero.x, ship.y - hero.y) < HEARING_DISTANCE) {
        wakeCrew(ship);
      }
      continue;
    }
    ship.jumpSeconds -= deltaSeconds;
    if (ship.jumpSeconds <= 0) {
      ship.hasCrew = false;
      jumpDown(ship);
    }
  }
}

function wakeCrew(ship: Ship) {
  ship.jumpSeconds = JUMP_SECONDS;
  sounds.crack();
  sounds.dig();
  shakeScreen(5);
  for (const half of [ship.bow, ship.stern]) {
    emitParticles(half.x, half.y, SNOW_COLOR, 14);
  }
  if (!state.explained.has('shipCrew')) {
    state.explained.add('shipCrew');
    showMessage('Somebody is still aboard', 'Get out from between the halves');
  }
}

function pickCrewKind(index: number): HordeKind {
  if (index === 0) {
    return random() < 0.5 ? 'brute' : 'snuffer';
  }
  return index % 3 === 0 ? 'runner' : 'grunt';
}

function jumpDown({ x, y, bow, stern }: Ship) {
  for (const half of [bow, stern]) {
    // beside the hull, and on the side where the way is
    const side = (share: number): Position => ({
      x: half.x + (x - half.x) * share,
      y: half.y + (y - half.y) * share,
    });
    const landing = side(0.55);
    for (let index = 0; index < CREW_PER_SIDE; index++) {
      spawnNear(pickCrewKind(index), landing.x, landing.y, randomBetween(30, 75));
    }
    emitParticles(landing.x, landing.y, SNOW_COLOR, 16);
    emitRing(landing.x, landing.y, 90, 0.3, SNOW_COLOR, true);
  }
  if (random() < BLUE_CHANCE) {
    spawnPack('blue', stern.x + (x - stern.x) * 0.6, stern.y + (y - stern.y) * 0.6);
  }
  sounds.slam();
}
