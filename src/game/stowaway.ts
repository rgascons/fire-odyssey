/** The Stowaway: the ghost of another class, who follows the player and fights with its power. */
import type { ClassId, PowerId } from '../types/index.ts';
import { hypot, keysOf, pickRandom } from '../core/utils.ts';
import { CLASSES } from '../data/classes.ts';
import { MAX_POWER_RANK } from '../data/powers.ts';
import { powersOfAct } from './power-pool.ts';
import { castPower, updateScythes } from './powers.ts';
import { keepsakeStrength, state } from './state.ts';

/** It stays about this far behind the player. */
const FOLLOW_DISTANCE = 62;
/** The higher, the faster it catches up. */
const FOLLOW_EAGERNESS = 5;

/** The light of the lantern belongs to the player alone, so the Canary never comes along. */
function possibleGhosts(): ClassId[] {
  const powers = powersOfAct(state.act);
  const others = keysOf(CLASSES).filter(
    (id) => id !== state.classId && id !== 'canary' && powers.includes(CLASSES[id].startingPower),
  );
  const withNewPowers = others.filter((id) => !state.powers[CLASSES[id].startingPower]);
  // the busted build has every power there is
  return withNewPowers.length > 0 ? withNewPowers : others;
}

/** Someone the player did not choose climbs aboard. */
export function boardStowaway() {
  const { x, y } = state.hero;
  state.stowaway = { classId: pickRandom(possibleGhosts()), x, y, facing: 1, cooldown: 0 };
}

/** The rank of the ghost's own power, which grows with the player's level. */
export function stowawayRank() {
  const levelsPerRank = keepsakeStrength('stowaway');
  return Math.min(MAX_POWER_RANK, 1 + Math.floor((state.level - 1) / levelsPerRank));
}

/** The best rank of a power that anyone fights with, or 0. The ghost may have one of its own. */
export function strongestRank(id: PowerId) {
  const { stowaway, powers } = state;
  const isGhostPower = stowaway && CLASSES[stowaway.classId].startingPower === id;
  return Math.max(powers[id] ?? 0, isGhostPower ? stowawayRank() : 0);
}

/** Lets the ghost float after the player, and use its power. */
export function updateStowaway(deltaSeconds: number) {
  const { stowaway, hero } = state;
  if (!stowaway) {
    return;
  }
  const dx = hero.x - stowaway.x;
  const dy = hero.y - stowaway.y;
  const distance = hypot(dx, dy) || 1;
  if (distance > FOLLOW_DISTANCE) {
    const step = Math.min(1, FOLLOW_EAGERNESS * deltaSeconds) * (distance - FOLLOW_DISTANCE);
    stowaway.x += (dx / distance) * step;
    stowaway.y += (dy / distance) * step;
    stowaway.facing = hero.facing;
  }
  const { startingPower } = CLASSES[stowaway.classId];
  if (startingPower === 'scythes') {
    updateScythes(stowawayRank(), stowaway);
    return;
  }
  stowaway.cooldown -= deltaSeconds;
  if (stowaway.cooldown <= 0) {
    stowaway.cooldown = castPower(startingPower, stowawayRank(), stowaway);
  }
}
