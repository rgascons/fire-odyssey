/**
 * The opening of act 1: in the dark, the last flame comes down to the player. The first time it
 * also says what to do with it.
 */
import { sounds } from '../core/sound.ts';
import { bank, rememberOpening } from '../save/bank.ts';
import { openStoryDialog } from '../ui/story.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { announceStage } from './run.ts';
import { isPracticeRun, state } from './state.ts';

/** How long the flame takes to come down: the first time, and on every later run. */
const LONG_FALL_SECONDS = 3.2;
const SHORT_FALL_SECONDS = 2.2;
/** How long it takes to get light after that. */
export const LANDING_SECONDS = 0.7;

/** Begins the opening. With `hasWords`, the player also reads what the flame is for. */
export function playOpening(hasWords = !bank.hasSeenOpening) {
  const fallSeconds = hasWords ? LONG_FALL_SECONDS : SHORT_FALL_SECONDS;
  state.opening = { fallSeconds, age: 0, hasWords };
}

/** Lets the flame come down. Nothing else happens in the meantime. */
export function updateOpening(deltaSeconds: number) {
  const { opening } = state;
  if (!opening) {
    return;
  }
  const wasFalling = opening.age < opening.fallSeconds;
  opening.age += deltaSeconds;
  if (wasFalling && opening.age >= opening.fallSeconds) {
    catchFlame();
  }
  if (opening.age >= opening.fallSeconds + LANDING_SECONDS) {
    finishOpening(opening.hasWords);
  }
}

function catchFlame() {
  const { x, y } = state.hero;
  for (const [index, radius] of [90, 190, 320].entries()) {
    emitRing(x, y, radius, 0.4 + index * 0.15, '#ffd23f');
  }
  emitParticles(x, y, '#ffd23f', 22);
  emitParticles(x, y, '#ff8a2e', 16);
  shakeScreen(6);
  sounds.evolve();
}

function finishOpening(hasWords: boolean) {
  state.opening = null;
  announceStage();
  if (!hasWords) {
    return;
  }
  if (!isPracticeRun()) {
    rememberOpening();
  }
  openStoryDialog();
}

/** For those who are in a hurry: the flame is there at once. */
export function skipOpening() {
  const { opening } = state;
  if (opening) {
    opening.age = Math.max(opening.age, opening.fallSeconds - 0.01);
  }
}
