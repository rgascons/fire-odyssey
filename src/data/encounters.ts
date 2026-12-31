/** What the player can choose between on their way through the glacier, and what they get for it. */
import type { Encounter, EncounterId, Reward, RewardId } from '../types/index.ts';

export const ENCOUNTERS: Record<EncounterId, Encounter> = {
  crew: {
    name: 'Frozen crew',
    description: 'They break out when you come near. Choose who is first',
    monsterCount: [45, 90],
    crowdSize: [24, 46],
    frozenGroups: 6,
    cannonCount: 1,
    elites: [[], ['blue']],
  },
  broadside: {
    name: 'Broadside',
    description: 'Run past a cannon, and it fires. Lead them in front of it',
    monsterCount: [90, 190],
    crowdSize: [34, 62],
    frozenGroups: 0,
    cannonCount: 2,
    elites: [['blue'], ['blue', 'blue']],
  },
  grudge: {
    name: 'Old grudge',
    description: 'Elites who remember somebody like you',
    monsterCount: [45, 90],
    crowdSize: [22, 42],
    frozenGroups: 1,
    cannonCount: 1,
    elites: [
      ['yellow', 'blue'],
      ['yellow', 'yellow'],
    ],
  },
  chest: {
    name: 'Captain’s chest',
    description: 'Stay close until it melts. They will not wait for you',
    monsterCount: [900, 900],
    // about as many as come while someone opens it, so that waiting is not worth it
    xpCount: [130, 230],
    crowdSize: [28, 54],
    frozenGroups: 1,
    cannonCount: 1,
    elites: [['blue'], ['yellow']],
  },
  icebreaker: {
    name: 'The Icebreaker',
    description: 'It charges through anything. Even through the floor',
    monsterCount: [130, 130],
    crowdSize: [48, 48],
    frozenGroups: 2,
    cannonCount: 2,
    elites: [[], ['icebreaker', 'blue']],
  },
  /** Only behind a rare gate. The boss is in enemies/vanshee.ts. */
  vanshee: {
    name: 'Someone is singing',
    description: 'It comes from inside the ice. Your flame would wake her',
    monsterCount: [0, 0],
    crowdSize: [0, 0],
    frozenGroups: 0,
    cannonCount: 0,
    elites: [[], []],
  },
};

export const REWARDS: Record<RewardId, Reward> = {
  item: { name: 'Yellow item', color: '#ffd23f' },
  power: { name: 'Power', color: '#d7b6ff' },
  heal: { name: 'Healing', color: '#ff8f80' },
  level: { name: 'Two levels', color: '#7be0a3' },
  gold: { name: 'Gold', color: '#ffb04a' },
  vanshee: { name: '???', color: '#b79cff' },
};
