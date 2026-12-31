/** Which powers and evolutions a run can have. That depends on its act. */
import type { ClassId, EvolutionId, PowerId } from '../types/index.ts';
import { keysOf, random, takeRandom } from '../core/utils.ts';
import { EVOLUTIONS } from '../data/evolutions.ts';
import { MAX_POWER_RANK, POWERS } from '../data/powers.ts';
import { currentAct, keepsakeStrength, state } from './state.ts';

/** All powers of an act. Some only appear from a later act on, or only for one class. */
export function powersOfAct(act: number, classId?: ClassId): PowerId[] {
  return keysOf(POWERS).filter((id) => {
    const { firstAct = 1, onlyFor } = POWERS[id];
    return firstAct <= act && (!onlyFor || onlyFor === classId);
  });
}

/** The evolutions of an act: those with both ingredients in it. */
export function evolutionsOfAct(act: number, classId?: ClassId): EvolutionId[] {
  const powers = powersOfAct(act, classId);
  return keysOf(EVOLUTIONS).filter(
    (id) => powers.includes(id) && powers.includes(EVOLUTIONS[id].partner),
  );
}

/** The evolutions that can happen in this run. */
export function possibleEvolutions() {
  return evolutionsOfAct(state.act, state.classId);
}

/** How many powers the player can carry. Any number in acts without a limit. */
export function powerLimit() {
  const { powerLimit: limit = Infinity } = currentAct();
  return limit + keepsakeStrength('sixthFinger');
}

/** How many more powers the player can carry. */
export function freePowerSlots() {
  return Math.max(0, powerLimit() - keysOf(state.powers).length);
}

/**
 * The powers that can be offered: any that still has ranks to gain. Once the player carries as
 * many as they can, only those.
 */
export function offerablePowers(): PowerId[] {
  const candidates =
    freePowerSlots() > 0 ? powersOfAct(state.act, state.classId) : keysOf(state.powers);
  return candidates.filter((id) => (state.powers[id] ?? 0) < MAX_POWER_RANK);
}

/**
 * The powers that would make a pair with one the player has, so that it could evolve. Empty once
 * they have any pair that has not evolved yet.
 */
function matchingPowers(): PowerId[] {
  const { powers, evolutions } = state;
  const matches: PowerId[] = [];
  for (const id of possibleEvolutions()) {
    const { partner } = EVOLUTIONS[id];
    if (evolutions[id]) {
      continue;
    }
    if (powers[id] && powers[partner]) {
      return [];
    }
    if (powers[id]) {
      matches.push(partner);
    } else if (powers[partner]) {
      matches.push(id);
    }
  }
  return matches;
}

/**
 * Picks powers to offer. Where players can only carry a few, one that makes a pair is always among
 * them until they have one: otherwise bad luck could fill their slots and rule out any evolution.
 * Those to avoid only come if there are not enough others.
 */
export function pickPowersToOffer(count: number, avoided: PowerId[] = []): PowerId[] {
  const everything = offerablePowers();
  const available = everything.filter((id) => !avoided.includes(id));
  const leftovers = everything.filter((id) => avoided.includes(id));
  const picks: PowerId[] = [];
  const allMatches = matchingPowers().filter((id) => everything.includes(id));
  const newMatches = allMatches.filter((id) => available.includes(id));
  const matches = newMatches.length > 0 ? newMatches : allMatches;
  if (currentAct().powerLimit && matches.length > 0) {
    const match = takeRandom(matches);
    for (const list of [available, leftovers]) {
      if (list.includes(match)) {
        list.splice(list.indexOf(match), 1);
      }
    }
    picks.push(match);
  }
  while (picks.length < count && available.length + leftovers.length > 0) {
    picks.push(takeRandom(available.length > 0 ? available : leftovers));
  }
  // so that the matching one is not always the first card
  return picks.sort(() => random() - 0.5);
}
