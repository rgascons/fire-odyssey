/** The settings of the bot. */
import type { ClassId, Keepsakes, Powers, Upgrades } from '../../src/types/index.ts';

/** How the bot starts, and how well it plays. Everything is optional. */
export interface BotOptions {
  classId?: ClassId;
  /** Act 1 unless this is given. */
  act?: number;
  /** Start at the boss, or at the camp, with a sample build. */
  startsAtBoss?: boolean;
  startsAtCamp?: boolean;
  /** Go through the glacier instead. */
  triesGlacier?: boolean;
  /** Ride the last train instead of crossing an act. */
  ridesTrain?: boolean;
  /** Begin that ride at one of its stations, counted from 1, with a sample build. */
  startsAtStation?: number;
  /** Fight the boss with the busted build. */
  isBusted?: boolean;
  /** Permanent upgrades, and powers to start with. */
  upgrades?: Upgrades;
  powers?: Powers;
  /** Starts on the frozen lake. */
  startsOnLake?: boolean;
  /** Starts on the deck of Gloom's ship. */
  startsOnDeck?: boolean;
  /** In this phase of the fight there, counted from 0. */
  startsInPhase?: number;
  /** Melts the ice around Gloom without caring whether the eye is on it. */
  ignoresEye?: boolean;
  /** Goes straight for the ship, instead of visiting the islands on the way. */
  rushesShip?: boolean;
  /** Ends the run as soon as the bot gets to this stage, to only look at what comes before. */
  stopsAtStage?: number;
  /** Starts act 3 right after the glacier. */
  startsAfterGlacier?: 'graveyard' | 'lighthouses';
  /** Goes straight to the Vanshee in the glacier. */
  meetsVanshee?: boolean;
  /** Keepsakes to bring, with their ranks. */
  keepsakes?: Keepsakes;
  /** Set to false to play like someone who has not beaten the first boss yet. */
  canEvolve?: boolean;

  /** Share of all damage that is given back, from 0 to 1. Makes up for what the bot cannot do. */
  damageForgiven?: number;
  /** Chance to dodge an attack in time. */
  dodgeChance?: number;
  /** Chance in every tick to duck under a beam that is about to hit. */
  duckChance?: number;
  /** Chance to notice each of the boss's warnings at all. */
  noticeChance?: number;
  /** Take next to no damage from the first boss's orbs. People dodge them far better than the bot. */
  avoidsOrbs?: boolean;
  /** Fight up close. */
  staysClose?: boolean;
  /** Always heal when a level-up offers it. */
  alwaysHeals?: boolean;
  /** Powers and stats to pick whenever they are offered, best first. */
  favorites?: string[];
}
