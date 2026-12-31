import type { BotRun } from '../bot/index.ts';
import type { BotOptions } from '../bot/options.ts';
import type { Measurement } from './measurement.ts';
import { KEEPSAKES } from '../../src/data/keepsakes.ts';
import { MANY_UPGRADES } from '../bot/players.ts';
import { playSetups } from '../bot/pool.ts';
import { average, formatTable, shareOf } from '../report.ts';

/** Without any help, so that rides without a keepsake are won about one time in three. */
const RIDE: BotOptions = {
  ridesTrain: true,
  dodgeChance: 0.7,
  upgrades: { ...MANY_UPGRADES, speed: 3, xp: 2, headStart: 1 },
};

function describeKeepsake(name: string, runs: BotRun[]) {
  return {
    keepsake: name,
    rides: runs.length,
    won: shareOf(runs, ({ isWon }) => isWon),
    'waves cleared': average(runs.map(({ stage, isWon }) => stage + Number(isWon))).toFixed(1),
    level: Math.round(average(runs.map(({ level }) => level))),
  };
}

export const keepsakes: Measurement = {
  description: 'How far a ride gets with each keepsake alone. Give it 300 seconds or more',
  async measure(seconds) {
    const setups: Record<string, BotOptions> = { none: RIDE };
    for (const id of Object.keys(KEEPSAKES)) {
      setups[id] = { ...RIDE, keepsakes: { [id]: 1 } };
    }
    const results = await playSetups('playRun', setups, seconds);
    return formatTable(Object.entries(results).map(([id, runs]) => describeKeepsake(id, runs)));
  },
};
