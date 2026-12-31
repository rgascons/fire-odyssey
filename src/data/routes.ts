/** The curses and boons a route can carry. */
import type { Boon, BoonId, Curse, CurseId } from '../types/index.ts';

export const CURSES: Record<CurseId, Curse> = {
  swift: { name: 'Restless dead', description: 'Monsters move 20% faster' },
  tough: { name: 'Grave clothes', description: 'Monsters have 30% more health' },
  frail: { name: 'Open wounds', description: 'You take 25% more damage' },
  wither: { name: 'Bad air', description: 'All healing is halved' },
  night: { name: 'Low flame', description: 'You only see what is close to you' },
  zeal: { name: 'Old grudges', description: 'Every elite has one more modifier' },
  heavy: { name: 'Leaden feet', description: 'Your dodge takes 60% longer to recharge' },
  choir: { name: 'Dark choir', description: 'Far more acolytes, casting twice as often' },
};

export const BOONS: Record<BoonId, Boon> = {
  wrath: { name: 'Bright flame', description: '+30% damage', bonuses: { damage: 30 } },
  tempo: {
    name: 'Dry kindling',
    description: 'Powers recharge 25% faster',
    bonuses: { cooldown: 25 },
  },
  vast: { name: 'Long shadows', description: '+35% power size', bonuses: { area: 35 } },
  wings: { name: 'Tailwind', description: '+15% move speed', bonuses: { speed: 15 } },
  gilt: { name: 'Open graves', description: 'Double gold', bonuses: { gold: 100 } },
  wise: { name: 'Old stories', description: '+50% XP', bonuses: { xp: 50 } },
  balm: {
    name: 'Warm hands',
    description: 'Recover 1.5 health per second',
    bonuses: { regeneration: 1.5 },
  },
  luck: { name: 'Heavy pockets', description: 'Elites drop items twice as often' },
  light: { name: 'Light steps', description: 'Your dodge recharges twice as fast' },
};

/** Boons that would simply cancel a curse, and are never offered together with it. */
export const CONFLICTING_BOONS: Partial<Record<CurseId, BoonId[]>> = {
  heavy: ['light'],
  wither: ['balm'],
  frail: ['balm'],
  swift: ['wings'],
};
