/** The names of everything the game has a fixed set of, and a few basic shapes. */

export type PowerId =
  | 'bolt'
  | 'scythes'
  | 'frost'
  | 'chain'
  | 'bells'
  | 'burningWake'
  | 'smoke'
  | 'kegs'
  | 'pickaxes'
  | 'lantern'
  | 'whispers';
/** Powers that can evolve. An evolution goes by the name of the power it came from. */
export type EvolutionId =
  'bolt' | 'scythes' | 'frost' | 'bells' | 'burningWake' | 'chain' | 'smoke' | 'whispers';

/** Who the player is on a run. */
export type ClassId =
  'lamplighter' | 'reaper' | 'ringer' | 'winterling' | 'sapper' | 'delver' | 'canary' | 'vanshee';

export type SlotId = 'weapon' | 'armor' | 'ring' | 'amulet';
/**
 * The one effect every item has. See data/items.ts for what each does. A kept item is stored with
 * these names, and with those of slots and bonuses, so they can never change.
 */
export type SpecialId =
  | 'fork'
  | 'ignite'
  | 'volatile'
  | 'echo'
  | 'brittle'
  | 'stride'
  | 'spite'
  | 'grit'
  | 'toll'
  | 'reap'
  | 'pall'
  | 'fleet'
  | 'harvest'
  | 'ruthless'
  | 'blastproof'
  | 'collapsing'
  | 'gilded'
  | 'plated';

/** Bonuses an item can have. */
export type AffixId =
  'damage' | 'cooldown' | 'area' | 'speed' | 'health' | 'critical' | 'armor' | 'gold';
/** Bonuses offered on odd levels. */
export type StatId =
  'damage' | 'cooldown' | 'area' | 'health' | 'speed' | 'critical' | 'armor' | 'dodge';
/** Permanent upgrades, bought between runs. */
export type UpgradeId =
  | 'damage'
  | 'health'
  | 'cooldown'
  | 'area'
  | 'speed'
  | 'regeneration'
  | 'gold'
  | 'xp'
  | 'headStart'
  | 'secondWind';
/** Permanent passives, unlocked with tickets. See data/keepsakes.ts. */
export type KeepsakeId =
  | 'stowaway'
  | 'loadedDice'
  | 'perfectTiming'
  | 'sixthFinger'
  | 'crackedBell'
  | 'lodestone'
  | 'redWhistle'
  | 'hourglass'
  | 'ramsHorn'
  | 'fatPurse'
  | 'wantedPoster'
  | 'woolBlanket';
/** Everything that adds to the player's totals, wherever it comes from. */
export type BonusId = AffixId | 'regeneration' | 'xp' | 'dodge';

export type ModifierId = 'burning' | 'freezing' | 'blinking' | 'leeching';
export type CurseId = 'swift' | 'tough' | 'frail' | 'wither' | 'night' | 'zeal' | 'heavy' | 'choir';
export type BoonId =
  'wrath' | 'tempo' | 'vast' | 'wings' | 'gilt' | 'wise' | 'balm' | 'luck' | 'light';

export type MapTileId =
  | 'causeway'
  | 'church'
  | 'foundry'
  | 'salt'
  | 'orchard'
  | 'mine'
  | 'shaft'
  | 'cavern'
  | 'smelter'
  | 'graveyard'
  | 'lighthouses';
/** The camp, the train, the end of its line and the glacier are not places that a map can have. */
export type TileId = MapTileId | 'camp' | 'train' | 'summit' | 'glacier' | 'lake' | 'deck';

export type HordeKind =
  | 'grunt'
  | 'runner'
  | 'acolyte'
  | 'digger'
  | 'shieldbearer'
  | 'lampkeeper'
  | 'powderCarrier'
  | 'drift'
  | 'snowGiant'
  | 'snuffer'
  | YellowKind;
/** What a yellow elite can be. Except for brutes, these only exist as elites. */
export type YellowKind = 'brute' | 'hauler' | 'twin' | 'icebreaker';
/** Which monsters an act has. See enemies/horde-mixes.ts. */
export type HordeMixId = 'drowned' | 'miners' | 'boarders' | 'frozen';
export type MonsterKind = HordeKind | 'boss';
export type EliteKind = 'blue' | 'yellow';
export type BossId = 'bellringer' | 'foreman' | 'vanshee' | 'gloom';
export type BossAttackId =
  | 'slam'
  | 'charge'
  | 'bells'
  | 'orbs'
  | 'frost'
  | 'burrow'
  | 'rocks'
  | 'stream'
  | 'pulse'
  | 'vanish'
  | 'haunt'
  | 'swing'
  | 'broadside'
  | 'throw'
  | 'whirl'
  | 'ram'
  | 'sideSlam';

export type Point = [x: number, y: number];
export type Range = [min: number, max: number];
/** A count or an amount for each of a set of names. */
export type Tally = Record<string, number>;

export interface Position {
  x: number;
  y: number;
}

export interface Circle extends Position {
  radius: number;
}
