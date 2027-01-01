/**
 * One tick of the game. This is the best place to start reading: it runs 60 times a second and
 * calls everything else, in an order that matters.
 */
import { updateBoss } from '../enemies/boss.ts';
import { updateDirector } from '../enemies/director.ts';
import { updateSnow } from '../enemies/drifts.ts';
import { updateEnemies } from '../enemies/enemies.ts';
import { updateHordeSpawns } from '../enemies/horde.ts';
import { updateShipCrews } from '../enemies/ship-crews.ts';
import { updateSnuffers } from '../enemies/snuffers.ts';
import { recordSample } from '../save/log.ts';
import { openItemChoice } from '../ui/item-choice.ts';
import { openBonusPick, openLevelUp, openStartingPick } from '../ui/levelup.ts';
import { updateCamp } from '../world/camp.ts';
import { updateGoals } from '../world/goals.ts';
import { updateFirePatches, updateTelegraphs } from '../world/hazards.ts';
import { updateIce } from '../world/ice.ts';
import { updateLighthouses } from '../world/lighthouses.ts';
import { updateStreams } from '../world/streams.ts';
import { updateGlacier } from './glacier.ts';
import { updateLake } from './lake.ts';
import { updateHero } from './hero.ts';
import { timeShareFor, updateKeepsakes } from './keepsakes.ts';
import { updateDrops } from './loot.ts';
import { updateOpening } from './opening.ts';
import { updatePowers } from './powers.ts';
import { updateOrbs, updateShots } from './projectiles.ts';
import { updateRide } from './ride.ts';
import { isInTheCold, state } from './state.ts';
import { thawMonsters, updateCannons } from './thawing.ts';

/** Seconds of game time in one tick. */
export const TICK_SECONDS = 1 / 60;

/** Every stage of a tick on a map. Any of them may end the run, and then the rest is skipped. */
const MAP_UPDATES: ((deltaSeconds: number) => void)[] = [
  updateHordeSpawns,
  updateDirector,
  updatePowers,
  updateBoss,
  runDelayedActions,
  updateEnemies,
  updateTelegraphs,
  updateShots,
  updateOrbs,
  updateFirePatches,
  updateStreams,
  updateDrops,
  updateGoals,
];

/** What only happens on the frozen sea, on top of everything else. */
const FROZEN_UPDATES: typeof MAP_UPDATES = [
  thawMonsters,
  updateCannons,
  updateIce,
  updateSnuffers,
  updateSnow,
  updateShipCrews,
  updateLighthouses,
];

const FROZEN_MAP_UPDATES: typeof MAP_UPDATES = [...MAP_UPDATES, ...FROZEN_UPDATES, updateLake];

/** The same on the train, which has no zones, gates or roaming packs, but waves. */
const RIDE_UPDATES: typeof MAP_UPDATES = [
  updatePowers,
  runDelayedActions,
  updateEnemies,
  updateTelegraphs,
  updateShots,
  updateOrbs,
  updateFirePatches,
  updateDrops,
  updateRide,
  updateBoss, // only at the end of the line
];

/** And in the glacier, where the player melts their own way. */
const GLACIER_UPDATES: typeof MAP_UPDATES = [
  updatePowers,
  runDelayedActions,
  updateEnemies,
  updateTelegraphs,
  updateShots,
  updateOrbs,
  updateFirePatches,
  updateDrops,
  updateBoss,
  ...FROZEN_UPDATES,
  updateGlacier,
];

/** What has to be updated depends on where the player is. */
function currentUpdates() {
  if (state.glacier) {
    return GLACIER_UPDATES;
  }
  if (state.ride) {
    return RIDE_UPDATES;
  }
  return isInTheCold() ? FROZEN_MAP_UPDATES : MAP_UPDATES;
}

/** Opens the next choice that is waiting for the player. Returns whether there was one. */
function openPendingChoice() {
  if (state.ride?.magnet) {
    return false; // let them enjoy the moment first
  }
  if (state.startingPicks > 0) {
    state.startingPicks--;
    openStartingPick();
    return true;
  }
  if (state.bonusPicks > 0) {
    state.bonusPicks--;
    openBonusPick();
    return true;
  }
  if (state.pendingLevelUps > 0) {
    openLevelUp();
    return true;
  }
  const item = state.pendingItems.shift();
  if (item) {
    openItemChoice(item);
    return true;
  }
  return false;
}

/** Does what was set to happen a moment from now, such as a bell landing. */
function runDelayedActions(deltaSeconds: number) {
  for (const action of state.delayedActions) {
    action.secondsLeft -= deltaSeconds;
  }
  const dueActions = state.delayedActions.filter((action) => action.secondsLeft <= 0);
  state.delayedActions = state.delayedActions.filter((action) => action.secondsLeft > 0);
  for (const action of dueActions) {
    action.run();
  }
}

/** Moves the game one tick ahead. Does nothing while a dialog is open or after the run. */
export function updateGame(deltaSeconds: number) {
  if (state.isOver || state.dialogActions) {
    return;
  }
  if (state.opening) {
    updateOpening(deltaSeconds);
    return;
  }
  if (openPendingChoice()) {
    return;
  }
  state.time += deltaSeconds;
  recordSample(deltaSeconds);
  updateHero(deltaSeconds);
  updateKeepsakes(deltaSeconds);
  if (state.map.isCamp) {
    updateCamp();
    return;
  }
  for (const update of currentUpdates()) {
    update(deltaSeconds * timeShareFor(update));
    if (state.isOver) {
      return;
    }
  }
}
