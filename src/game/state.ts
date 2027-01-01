/**
 * The current run.
 *
 * Everything about it lives in one object, `state`. Any part of the game may read and change its
 * fields, but only `startRun` in run.ts replaces the object itself.
 */
import type {
  BoonId,
  Boss,
  BossFight,
  CurseId,
  HordeMixId,
  KeepsakeId,
  Position,
  RunState,
} from '../types/index.ts';
import { ACTS, mapIndexOf, stageName } from '../data/acts.ts';
import { BOSSES } from '../data/boss.ts';
import { RIDE_GOLD_WORTH } from '../data/waves.ts';
import { TILESETS } from '../data/tiles.ts';
import { KEEPSAKES } from '../data/keepsakes.ts';
import { TUNING } from '../tuning.ts';

export let state: RunState;

/** Replaces the whole run. Only for `startRun`. */
export function setState(newState: RunState) {
  state = newState;
}

/** The direction the player is pressing, in screen space. Zero when standing still. */
export const input: Position = { x: 0, y: 0 };

/** Whether the current map has this curse or boon. */
export function hasRouteEffect(id: CurseId | BoonId) {
  return state.route.curse === id || state.route.boon === id;
}

/** How strong a keepsake is in this run, or 0 if the player did not bring it. */
export function keepsakeStrength(id: KeepsakeId) {
  const rank = state.keepsakes[id];
  return rank ? KEEPSAKES[id].strengths[rank - 1] : 0;
}

/** Whether this run is only for practice, and so earns and unlocks nothing. */
export function isPracticeRun() {
  return state.record.startedFrom !== 'start';
}

/** The act this run crosses. */
export function currentAct() {
  return ACTS[state.act - 1];
}

/** Every boss fight of the moment, won or not. At the end of the last train there are two. */
export function bossFights(): BossFight[] {
  const { bossFight } = state;
  if (!bossFight) {
    return [];
  }
  return bossFight.partner ? [bossFight, bossFight.partner] : [bossFight];
}

/** The numbers of the boss in a fight. */
export function bossOf({ id }: BossFight): Boss {
  return BOSSES[id];
}

/** The boss of the act this run crosses, if it has one yet. */
export function currentBoss(): Boss | undefined {
  const { boss } = currentAct();
  return boss && BOSSES[boss];
}

/** Whether the player is on the frozen sea, where their flame thaws things. */
export function isInTheCold() {
  return Boolean(TILESETS[state.route.tile].isFrozen);
}

/** The ride while the player is on the train, and null at the end of the line or in other runs. */
export function rideOnTrain() {
  return state.ride && !state.map.arena ? state.ride : null;
}

/** Which monsters turn up where the player is. */
export function currentMonsters(): HordeMixId {
  return state.ride ? 'boarders' : currentAct().monsters;
}

/** What the player sees of where they are, such as "Map 4" or "Wave 2". */
export function currentStageName() {
  if (state.glacier) {
    return 'The glacier';
  }
  return state.ride ? `Wave ${state.stage + 1}` : stageName(currentAct(), state.stage);
}

/**
 * The current map, counting from 0 and leaving out the camp. On the train and in the glacier, how
 * many maps the way so far is worth, which need not be a whole number.
 */
export function currentMapIndex() {
  if (state.glacier) {
    return TUNING.glacierProgress(state.glacier.number);
  }
  if (state.ride) {
    return state.map?.arena ? TUNING.finaleProgress : TUNING.waveProgress(state.stage);
  }
  return mapIndexOf(currentAct(), state.stage);
}

/** How far into the act the player has come, in maps: 0 at the start, 4 at the end. */
export function runProgress() {
  return (state.ride || state.glacier ? 0 : state.bestProgress) + currentMapIndex();
}

/** How strong monsters are at the start of the act. The glacier begins softer than what follows. */
function startProgress() {
  return state.glacier ? TUNING.glacierStartProgress : currentAct().startProgress;
}

/** What the damage of fire is multiplied by at this point in the run. It is no hotter in the cold. */
export function fireDamageScale() {
  return TUNING.enemyDamageScale(runProgress() + startProgress());
}

/** The same for everything else that hurts the player. On the frozen sea that hits harder. */
export function enemyDamageScale() {
  return fireDamageScale() * (isInTheCold() ? TUNING.coldDamage : 1);
}

/** What enemy health is multiplied by at a given point in the act. */
export function healthScaleAt(progress: number) {
  const scale = TUNING.enemyHealthScale(progress + startProgress());
  return scale * (hasRouteEffect('tough') ? 1.3 : 1);
}

/** What enemy health is multiplied by at this point in the run. */
export function enemyHealthScale() {
  return healthScaleAt(runProgress());
}

/** What the gold of this run is worth at home, compared to gold from act 1. */
export function goldWorth() {
  return state.ride ? RIDE_GOLD_WORTH : currentAct().goldWorth;
}

/** Adds one to a named count, or more if asked. */
export function addToTally(tally: Record<string, number>, name: string, amount = 1) {
  tally[name] = (tally[name] ?? 0) + amount;
}
