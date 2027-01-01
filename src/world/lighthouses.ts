/**
 * The lighthouse road. It is night, and every lighthouse is dead until the player's flame passes it.
 * From then on it burns for good: its light melts snow and keeps Snuffers from the flame, and its
 * beams burn every monster they touch. But it also draws everyone who is near.
 */
import type { Enemy, GameMap, Lighthouse, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { HORDE_MIXES } from '../enemies/horde-mixes.ts';
import { findSpawnPoint, spawnNear, spawnPack } from '../enemies/spawn.ts';
import { canBeHit, damageEnemy } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { enemyHealthScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { placeIce, placeOn } from './graveyard.ts';
import { SEGMENTS_PER_GATE } from './map.ts';

export const LIGHTHOUSE_RADIUS = 36;
const LIGHTHOUSE_INSET = 48;
/** The flame lights one from this far away, without having to stop. */
const LIGHTING_DISTANCE = 215;
/** How far its light reaches, and how far its beams do. */
export const LIGHT_RADIUS = 350;
export const BEAM_LENGTH = 560;
/** Half the width of a beam, in radians. There are two, on opposite sides. */
export const BEAM_HALF_WIDTH = 0.15;
const BEAM_SPEED = 0.85;
/** What a beam does to everyone it passes, before the health scale. A grunt survives the first. */
const BEAM_DAMAGE = 8;
const SECONDS_BETWEEN_HITS = 0.8;

/** Everyone asleep this close wakes up when a light goes on, except for the guards of a gate. */
const WAKE_DISTANCE = 820;
/** And these come out of the dark, in groups. */
const GROUP_SECONDS = [0.7, 1.7, 2.9, 4.3];
const GROUP_SIZE = 9;
/** How often elites have seen it as well, and when they arrive. */
const PACK_CHANCE = 0.85;
const PACK_SECONDS = 2.2;
const YELLOW_CHANCE = 0.5;

/** Puts a lighthouse beside every stretch of the road without a gate, except for the first. */
export function placeLighthouses(map: GameMap, halfWidth: number, hasBoss: boolean) {
  const segmentCount = map.corners.length - 1;
  for (let segment = 1; segment < segmentCount; segment++) {
    const hasGate = segment % SEGMENTS_PER_GATE === SEGMENTS_PER_GATE - 1;
    if (hasGate || (hasBoss && segment === segmentCount - 1)) {
      continue;
    }
    const { at, length } = placeOn(map, segment);
    const side = random() < 0.5 ? 1 : -1;
    const place = at(length * randomBetween(0.42, 0.58), side * (halfWidth - LIGHTHOUSE_INSET));
    map.obstacles = map.obstacles.filter(
      ({ x, y }) => hypot(x - place.x, y - place.y) > LIGHTHOUSE_RADIUS * 3,
    );
    map.obstacles.push({ ...place, radius: LIGHTHOUSE_RADIUS, kind: 'lighthouse' });
    map.lighthouses.push({ ...place, isLit: false, beamAngle: random() * TAU });
    if (random() < 0.6) {
      placeIce(map, segment, halfWidth);
    }
  }
}

/** Whether a lighthouse shines on a place. Everything that the flame does happens there as well. */
export function isInLight({ x, y }: Position) {
  return state.map.lighthouses.some(
    (house) => house.isLit && hypot(house.x - x, house.y - y) < LIGHT_RADIUS,
  );
}

/** Lights the ones that the player passes, and turns the beams of the others. */
export function updateLighthouses(deltaSeconds: number) {
  const { hero, map } = state;
  for (const house of map.lighthouses) {
    if (house.isLit) {
      house.beamAngle += BEAM_SPEED * deltaSeconds;
      burnInBeams(house);
    } else if (hypot(house.x - hero.x, house.y - hero.y) < LIGHTING_DISTANCE) {
      light(house);
    }
  }
}

function light(house: Lighthouse) {
  const { x, y } = house;
  house.isLit = true;
  sounds.ignite();
  shakeScreen(7);
  emitRing(x, y, LIGHT_RADIUS, 0.7, '#ffd98a', true);
  emitParticles(x, y, '#ffb04a', 30);
  if (!state.explained.has('lighthouse')) {
    state.explained.add('lighthouse');
    showMessage('The light burns again', 'It is on your side, but everyone can see it');
  }
  for (const enemy of state.enemies) {
    const isGuard = enemy.elite && enemy.pack.gate;
    if (!isGuard && !enemy.ice && hypot(enemy.x - x, enemy.y - y) < WAKE_DISTANCE) {
      enemy.isAsleep = false;
    }
  }
  for (const secondsLeft of GROUP_SECONDS) {
    state.delayedActions.push({ secondsLeft, run: sendFromTheDark });
  }
  if (random() < PACK_CHANCE) {
    state.delayedActions.push({ secondsLeft: PACK_SECONDS, run: sendElites });
  }
}

/** A group that has seen the light from far away. */
function sendFromTheDark() {
  const spawnPoint = findSpawnPoint(28, random() < 0.6 ? 1 : -1);
  if (!spawnPoint) {
    return;
  }
  const kind = HORDE_MIXES.frozen.pickAmbush(random(), true);
  const specialCount = kind === 'drift' || kind === 'runner' || kind === 'grunt' ? GROUP_SIZE : 1;
  for (let index = 0; index < GROUP_SIZE; index++) {
    spawnNear(index < specialCount ? kind : 'grunt', ...spawnPoint, 50);
  }
}

function sendElites() {
  const spawnPoint = findSpawnPoint(28, 1);
  if (spawnPoint) {
    spawnPack(random() < YELLOW_CHANCE ? 'yellow' : 'blue', ...spawnPoint, { modifierCount: 2 });
  }
}

/** Whether one of both beams is on somebody right now. */
function isInBeam({ x, y, beamAngle }: Lighthouse, enemy: Enemy) {
  const dx = enemy.x - x;
  const dy = enemy.y - y;
  if (hypot(dx, dy) > BEAM_LENGTH) {
    return false;
  }
  const angle = Math.abs(angleDifference(Math.atan2(dy, dx), beamAngle));
  return Math.min(angle, Math.PI - angle) < BEAM_HALF_WIDTH;
}

function burnInBeams(house: Lighthouse) {
  for (const enemy of state.enemies) {
    const isDue = (enemy.nextLightHitAt ?? 0) < state.time;
    if (!isDue || enemy.isAsleep || !canBeHit(enemy) || !isInBeam(house, enemy)) {
      continue;
    }
    enemy.nextLightHitAt = state.time + SECONDS_BETWEEN_HITS;
    emitParticles(enemy.x, enemy.y, '#ffe9a8', 3);
    damageEnemy(enemy, BEAM_DAMAGE * enemyHealthScale(), {
      isRaw: true,
      ignoresBonuses: true,
      source: 'lighthouse',
    });
  }
}
