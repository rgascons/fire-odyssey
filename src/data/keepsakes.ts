/**
 * Keepsakes: permanent passives that change a rule instead of raising a number. The player brings
 * one into every run. The ticket from the last train unlocks one, and gold improves it twice.
 *
 * What they do is in game/keepsakes.ts, or where the rule is that they change. They are offered in
 * this order.
 */
import type { Keepsake, KeepsakeId } from '../types/index.ts';
import { makeIcon } from './powers.ts';

/** How many the player can bring into a run. */
export const KEEPSAKES_PER_RUN = 1;
export const MAX_KEEPSAKE_RANK = 3;
/** Gold for the second and the third rank, which only act 3 can pay. The first costs a ticket. */
const RANK_PRICES = [4000, 12000];

function toPercent(share: number) {
  return `${Math.round(share * 100)}%`;
}

/** "once", "twice", "3 times" */
function formatCount(count: number) {
  return { 1: 'once', 2: 'twice' }[count] ?? `${count} times`;
}

export const KEEPSAKES: Record<KeepsakeId, Keepsake> = {
  stowaway: {
    name: 'Stowaway',
    icon: makeIcon(
      '<path d="M5 22V10a7 7 0 0 1 14 0v12l-3.5-3-3.5 3-3.5-3z" fill="#bfe3e6"/><circle cx="9.5" cy="10" r="1.8" fill="#123"/><circle cx="14.5" cy="10" r="1.8" fill="#123"/>',
    ),
    strengths: [6, 4, 3],
    describeRank: (levels) => `a rank every ${levels} levels`,
    describe: (levels) =>
      `The ghost of another class follows you and fights with its own power, which gains a rank every ${levels} levels`,
  },
  loadedDice: {
    name: 'Loaded dice',
    icon: makeIcon(
      '<rect x="3" y="3" width="18" height="18" rx="4" fill="#f3ead8"/><g fill="#a5303a"><circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="8" cy="16" r="2"/><circle cx="16" cy="16" r="2"/></g>',
    ),
    strengths: [1, 2, 3],
    describeRank: formatCount,
    describe: (count) =>
      `Every time you choose a power or a stat, you can ask for other choices ${formatCount(count)}`,
  },
  perfectTiming: {
    name: 'Perfect timing',
    icon: makeIcon(
      '<circle cx="12" cy="13" r="9" fill="#e9b04f"/><circle cx="12" cy="13" r="6.5" fill="#fff3e0"/><path d="M12 8v5l3.5 2" fill="none" stroke="#5b3a22" stroke-width="2" stroke-linecap="round"/><path d="M10 1h4v3h-4z" fill="#e9b04f"/>',
    ),
    strengths: [6, 4, 2],
    describeRank: (seconds) => `every ${seconds} seconds`,
    describe: (seconds) =>
      `Dodge through an attack, and all your powers are ready again at once. Works every ${seconds} seconds`,
  },
  sixthFinger: {
    name: 'Sixth finger',
    icon: makeIcon(
      '<path d="M5 22v-7L2 11l2-1 3 3V4h2v7h1V2h2v9h1V3h2v8h1V5h2v8l3-3 1 2-4 5v5z" fill="#d9b48f"/>',
    ),
    strengths: [1, 1, 2],
    describeRank: (_, rank) => (rank === 2 ? 'powers evolve at rank 5 again' : 'two more powers'),
    describe: (count, rank) => {
      const powers = count === 1 ? 'one more power' : 'two more powers';
      const price = rank === 1 ? ', but powers only evolve at rank 6' : '';
      return `From act 2 on, you can carry ${powers}${price}`;
    },
  },
  crackedBell: {
    name: 'Cracked bell',
    icon: makeIcon(
      '<path d="M12 2c5 0 6 5 6 9l3 7H3l3-7c0-4 1-9 6-9z" fill="#b98a3a"/><path d="m13 3-3 5 4 3-3 7" fill="none" stroke="#1b1208" stroke-width="1.8"/><circle cx="12" cy="20.5" r="2" fill="#ffd98a"/>',
    ),
    strengths: [0.75, 0.9, 1.1],
    describeRank: (share) => `${toPercent(share)} more damage`,
    describe: (share) => `You deal ${toPercent(share)} more damage, but have half the health`,
  },
  lodestone: {
    name: 'Lodestone',
    icon: makeIcon(
      '<path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0z" fill="#c8434b"/><path d="M4 3h5v4H4zM15 3h5v4h-5z" fill="#e8efe9"/>',
    ),
    strengths: [1.1, 1.25, 1.4],
    describeRank: (factor) => `${toPercent(factor - 1)} more XP`,
    describe: (factor) =>
      `When the last of an elite pack falls, everything on the ground flies to you, and its XP is worth ${toPercent(factor - 1)} more`,
  },
  redWhistle: {
    name: 'Red whistle',
    icon: makeIcon(
      '<path d="M2 8h12v4a6 6 0 1 1-10 3l-2-3z" fill="#d8404a"/><circle cx="9" cy="15" r="2.5" fill="#3a0d10"/><path d="M16 5l3-3M17 9h4M16 13l3 2" stroke="#ffd98a" stroke-width="2" stroke-linecap="round"/>',
    ),
    strengths: [0.25, 0.35, 0.45],
    describeRank: (most) => `up to ${toPercent(most)}`,
    describe: (most) =>
      `Every kill makes your powers recharge 1% faster, up to ${toPercent(most)}. It stops when you kill nothing for 2 seconds`,
  },
  hourglass: {
    name: 'Hourglass',
    icon: makeIcon(
      '<path d="M5 2h14v3H5zM5 19h14v3H5z" fill="#a8683a"/><path d="M7 5h10c0 4-3 5-3 7s3 3 3 7H7c0-4 3-5 3-7S7 9 7 5z" fill="#cfe9f5"/><path d="M9 19c0-3 2-3 3-5 1 2 3 2 3 5zM9.5 8h5L12 11z" fill="#ffd23f"/>',
    ),
    strengths: [40, 30, 20],
    describeRank: (seconds) => `every ${seconds} seconds`,
    describe: (seconds) =>
      `When a hit leaves you below 40% health, monsters almost stand still for 3 seconds. Works every ${seconds} seconds`,
  },
  ramsHorn: {
    name: 'Ram’s horn',
    icon: makeIcon(
      '<path d="M21 13a9 9 0 1 0-9 9c3 0 5-2 5-5a4 4 0 0 0-8 0" fill="none" stroke="#d9c7a0" stroke-width="4.5" stroke-linecap="round"/>',
    ),
    strengths: [24, 36, 52],
    describeRank: (damage) => `${damage} damage`,
    describe: (damage) =>
      `Your dodge rams everyone in its way: they are thrown aside, stunned, and take ${damage} damage, which grows as monsters get tougher`,
  },
  fatPurse: {
    name: 'Fat purse',
    icon: makeIcon(
      '<path d="M8 6 6 2h12l-2 4c4 3 6 7 6 10 0 4-3 6-10 6S2 20 2 16c0-3 2-7 6-10z" fill="#8a5a34"/><path d="M7 6h10" stroke="#ffd98a" stroke-width="2"/><circle cx="12" cy="14.5" r="4" fill="#ffd23f"/>',
    ),
    strengths: [80, 60, 40],
    describeRank: (gold) => `1% for every ${gold} gold`,
    describe: (gold) =>
      `You deal 1% more damage for every ${gold} gold you carry, up to 75%. Spending it at the camp makes you weaker`,
  },
  wantedPoster: {
    name: 'Wanted poster',
    icon: makeIcon(
      '<path d="M4 2h16v20l-3-2-3 2-2-2-2 2-3-2-3 2z" fill="#e8d5a8"/><path d="M7 5h10M7 18h10" stroke="#5b3a22" stroke-width="2"/><circle cx="12" cy="11.5" r="3.5" fill="#5b3a22"/>',
    ),
    strengths: [2.5, 3, 4],
    describeRank: (factor) => `${factor} times as many items`,
    describe: (factor) =>
      `Every elite pack has one more modifier, but drops items ${formatCount(factor)} as often, and only yellow ones`,
  },
  woolBlanket: {
    name: 'Wool blanket',
    icon: makeIcon(
      '<path d="M3 5h15a3 3 0 0 1 3 3v12H6a3 3 0 0 1-3-3z" fill="#5f86b8"/><path d="M3 9h18M3 14h18" stroke="#cfe0f5" stroke-width="1.8"/><path d="M7 20v2M11 20v2M15 20v2M19 20v2" stroke="#5f86b8" stroke-width="1.8"/>',
    ),
    strengths: [0.2, 0.3, 0.4],
    describeRank: (share) => `up to ${toPercent(share)} of your health`,
    describe: (share) =>
      `Healing you do not need is not lost. It becomes a shield of up to ${toPercent(share)} of your health`,
  },
};

/** What a keepsake does at a rank, counting from 1. */
export function describeKeepsake(id: KeepsakeId, rank: number) {
  const { describe, strengths } = KEEPSAKES[id];
  return describe(strengths[rank - 1], rank);
}

/** What a rank changes, in a few words. */
export function describeKeepsakeRank(id: KeepsakeId, rank: number) {
  const { describeRank, strengths } = KEEPSAKES[id];
  return describeRank(strengths[rank - 1], rank);
}

/** The gold it takes to bring a keepsake to a rank. */
export function keepsakeRankPrice(rank: number) {
  return RANK_PRICES[rank - 2];
}
