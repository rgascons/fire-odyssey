/**
 * The fall of Gloom. The ice held the darkness back, and now all of it gets out: first in every
 * direction, and then back along the way the player came.
 */
import type { BossEnemy } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { emitParticles, emitRing, SECOND_WIND_SECONDS } from '../game/effects.ts';
import { state } from '../game/state.ts';
import { ICE_COLOR } from '../game/thawing.ts';
import { DARKNESS_COLOR } from './gloom-eye.ts';

/** Seconds after the fall until the darkness has found its way, and until it is gone. */
export const RACE_BEGINS = 0.9;
export const DARKNESS_SECONDS = 6;
const SHAKE_SECONDS = 4.2;
const SECONDS_BETWEEN_SHAKES = 0.08;
const HARDEST_SHAKE = 26;

function later(secondsLeft: number, run: () => void) {
  state.delayedActions.push({ secondsLeft, run });
}

/** Everything shakes, hard at first, and then less and less while the darkness runs away. */
function shakeForLong() {
  for (let time = 0; time < SHAKE_SECONDS; time += SECONDS_BETWEEN_SHAKES) {
    const strength = HARDEST_SHAKE * (1 - time / SHAKE_SECONDS) ** 1.4;
    later(time, () => {
      state.screenShake = Math.max(state.screenShake, strength);
    });
  }
}

export function letDarknessOut({ x, y }: BossEnemy) {
  state.slowMotionSeconds = SECOND_WIND_SECONDS;
  sounds.darknessBreaksOut();
  sounds.shatter();
  shakeForLong();
  emitParticles(x, y, ICE_COLOR, 40);
  for (const [index, radius] of [260, 520, 860].entries()) {
    later(index * 0.12, () => {
      emitRing(x, y, radius, 0.7 + index * 0.2, DARKNESS_COLOR, true);
      emitParticles(x, y, DARKNESS_COLOR, 26);
    });
  }
  later(RACE_BEGINS, sounds.darknessRaces);
}
