/**
 * Whispers, the power of the Vanshee: a stream of tiny shots that hardly ever stops. Together with
 * the frost pulse it becomes the Keening, in which frozen monsters sing as well.
 */
import type { Enemy, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { random, randomBetween, TAU } from '../core/utils.ts';
import { emitParticles } from './effects.ts';
import { freezeEnemy } from './evolutions.ts';
import { findNearestEnemies, rechargeFactor } from './powers.ts';
import { state } from './state.ts';

export const WHISPER_COLOR = '#b79cff';
const RANGE = 370;
const SPEED = 470;
const LIFE_SECONDS = 0.85;
/** The stream sways this far to both sides, in radians. */
const SWAY = 0.13;
/** Tiny shots hardly move anyone, or a stream of them would hold a crowd in place. */
const PUSH = 0.025;

const SONG_SECONDS = 1.6;
const SONG_INTERVAL = 0.11;
/** How far a singer turns between two whispers, so that they leave in a spiral. */
const SONG_TURN = 2.4;
/** How much stronger the whispers of a singer are. */
const SONG_STRENGTH = 1.9;
const MAX_SINGERS = 12;
/** Nobody adds to the song while this many whispers are in the air. */
const MAX_WHISPERS = 170;

function whisperDamage(rank: number) {
  return 3.4 + 1.05 * rank;
}

function whisper({ x, y }: Position, angle: number, rank: number, singer?: Enemy) {
  state.shots.push({
    x,
    y,
    velocityX: Math.cos(angle) * SPEED,
    velocityY: Math.sin(angle) * SPEED,
    secondsLeft: singer ? LIFE_SECONDS * 0.6 : LIFE_SECONDS,
    damage: whisperDamage(rank) * (singer ? SONG_STRENGTH : 1),
    pierceLeft: singer ? 1 : 0,
    alreadyHit: new Set(singer ? [singer] : []),
    push: PUSH,
    isWhisper: true,
    source: singer ? 'keening' : 'whispers',
  });
}

/** One moment of the stream, towards the nearest monsters. Higher ranks have more streams. */
export function castWhispers(rank: number, from: Position) {
  const count = 1 + Math.floor(rank / 4);
  const targets = findNearestEnemies(from.x, from.y, RANGE, count);
  if (targets.length === 0) {
    return false;
  }
  for (let index = 0; index < count; index++) {
    const target = targets[index % targets.length];
    const sway = Math.sin(state.time * 8 + index * 2) * SWAY + randomBetween(-0.05, 0.05);
    whisper(from, Math.atan2(target.y - from.y, target.x - from.x) + sway, rank);
  }
  sounds.whisper();
  return true;
}

// ---------- the Keening ----------

/** Keening: whoever the frost pulse catches freezes, and begins to sing. */
export function startSinging(enemies: Enemy[]) {
  for (const enemy of enemies.slice(0, MAX_SINGERS)) {
    freezeEnemy(enemy);
    enemy.song = { secondsLeft: SONG_SECONDS, angle: random() * TAU, cooldown: random() * 0.1 };
  }
  sounds.sing();
}

/** Keening: singers pour whispers at everyone around them. */
export function updateSingers(deltaSeconds: number) {
  const rank = state.powers.whispers ?? 1;
  let count = state.shots.filter(({ isWhisper }) => isWhisper).length;
  for (const enemy of state.enemies) {
    const { song } = enemy;
    if (!song || enemy.isDead) {
      continue;
    }
    song.secondsLeft -= deltaSeconds;
    song.cooldown -= deltaSeconds;
    if (song.secondsLeft <= 0) {
      enemy.song = undefined;
    } else if (song.cooldown <= 0 && count < MAX_WHISPERS) {
      song.cooldown = SONG_INTERVAL * rechargeFactor();
      song.angle += SONG_TURN;
      whisper(enemy, song.angle, rank, enemy);
      count++;
      if (random() < 0.15) {
        emitParticles(enemy.x, enemy.y, WHISPER_COLOR, 1);
      }
    }
  }
}
