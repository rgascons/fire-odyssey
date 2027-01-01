/**
 * The frozen lake, the last map of act 3 before Gloom's ship. There is no path and there are no
 * gates: the player can go straight for the ship, or look for the islands and what is guarded there.
 * An Icebreaker hunts them all the way, and something follows under the ice. The way aboard is
 * frozen, and while the player's flame melts it, everyone comes at once.
 */
import type { EliteEnemy, Lake } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { random } from '../core/utils.ts';
import { createShadow, updateShadow } from '../enemies/deep-shadow.ts';
import { HORDE_MIXES } from '../enemies/horde-mixes.ts';
import { findSpawnPoint, spawnNear, spawnPack } from '../enemies/spawn.ts';
import { logEvent } from '../save/log.ts';
import { showMessage } from '../ui/hud.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { state } from './state.ts';
import { ICE_COLOR, isWarm } from './thawing.ts';

const FIRST_HUNT_SECONDS = 15;
/** How long the hunter licks its wounds. */
const RECOVERY_SECONDS = 38;

export const LADDER_SECONDS = 11;
/** At these shares of the thaw, a wave comes. Elites are with the third. */
const WAVES_AT = [0.01, 0.22, 0.45, 0.7];
const ELITE_WAVE = 2;
const GROUPS_PER_WAVE = 3;
const GROUP_SIZE = 9;

/** Gets everything ready that is special about the lake, once its map is there. */
export function beginLake() {
  const { map } = state;
  const [x, y] = map.exit;
  state.lake = {
    shadow: createShadow({ x: 0, y: 0 }),
    hunter: null,
    hunterSeconds: FIRST_HUNT_SECONDS,
    hunterVisits: 0,
    ladder: { x, y, thaw: 0 },
    wavesSent: 0,
  };
  for (const { guards } of map.islands) {
    spawnPack('yellow', guards.x, guards.y, {
      modifierCount: 3,
      isAsleep: true,
      alwaysDropsItem: true,
      goldMultiplier: 2,
    });
  }
}

/** Everything that only happens on the lake. */
export function updateLake(deltaSeconds: number) {
  const { lake } = state;
  if (!lake) {
    return;
  }
  updateShadow(lake.shadow, deltaSeconds);
  if (state.isOver) {
    return;
  }
  updateHunter(lake, deltaSeconds);
  meltLadder(lake, deltaSeconds);
}

// ---------- the hunter ----------

/** It can be beaten, but it always comes back. That is why it is worth nothing. */
function updateHunter(lake: Lake, deltaSeconds: number) {
  if (lake.hunter?.isDead) {
    lake.hunter = null;
    lake.hunterSeconds = RECOVERY_SECONDS;
    showMessage('The hunter limps away', 'It will be back');
    logEvent('hunter', { beaten: lake.hunterVisits });
  }
  if (lake.hunter) {
    return;
  }
  lake.hunterSeconds -= deltaSeconds;
  const spawnPoint = lake.hunterSeconds <= 0 ? findSpawnPoint(30, 1) : null;
  if (!spawnPoint) {
    return;
  }
  const pack = spawnPack('yellow', ...spawnPoint, { yellowKind: 'icebreaker', modifierCount: 2 });
  pack.isHunter = true;
  lake.hunter = state.enemies.find((enemy) => enemy.pack === pack) as EliteEnemy;
  lake.hunter.xp = 0;
  lake.hunterVisits++;
  sounds.yellow();
  showMessage(
    lake.hunterVisits > 1 ? 'The hunter is back' : 'You are being hunted',
    lake.hunterVisits > 1 ? '' : 'The lake belongs to this Icebreaker',
  );
}

// ---------- the way aboard ----------

/** The last stand: the player has to stay close, but the shadow does not let them stand still. */
function meltLadder(lake: Lake, deltaSeconds: number) {
  const { ladder } = lake;
  if (ladder.thaw >= 1 || !isWarm(ladder)) {
    return;
  }
  if (ladder.thaw === 0) {
    showMessage('The way aboard is frozen', 'Stay close until it melts, but keep moving');
    sounds.gate();
  }
  ladder.thaw = Math.min(1, ladder.thaw + deltaSeconds / LADDER_SECONDS);
  const dueCount = WAVES_AT.filter((share) => ladder.thaw >= share).length;
  while (lake.wavesSent < dueCount) {
    sendWave(lake.wavesSent);
    lake.wavesSent++;
  }
  if (ladder.thaw >= 1) {
    emitRing(ladder.x, ladder.y, 260, 0.6, ICE_COLOR, true);
    emitParticles(ladder.x, ladder.y, ICE_COLOR, 30);
    sounds.evolve();
    shakeScreen(8);
    showMessage('The way is free', 'Get aboard');
  }
}

function sendWave(number: number) {
  for (let group = 0; group < GROUPS_PER_WAVE; group++) {
    const spawnPoint = findSpawnPoint(30, group % 2 ? 1 : -1);
    if (!spawnPoint) {
      continue;
    }
    const kind = HORDE_MIXES.frozen.pickAmbush(random(), true);
    const isCommon = kind === 'drift' || kind === 'runner' || kind === 'grunt';
    for (let index = 0; index < GROUP_SIZE; index++) {
      spawnNear(isCommon || index === 0 ? kind : 'grunt', ...spawnPoint, 55);
    }
    if (number === ELITE_WAVE && group < 2) {
      spawnPack(group === 0 ? 'blue' : 'yellow', ...spawnPoint, { modifierCount: 2 });
    }
  }
}
