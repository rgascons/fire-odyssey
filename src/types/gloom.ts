/** What only the fight against 'One Eye' Gloom has. */
import type { Enemy } from './entities.ts';
import type { Position } from './ids.ts';

/** A cannon that fires straight across the deck. */
export interface DeckLane {
  /** How far along the ship it stands, from the middle. */
  along: number;
  /** The rail it stands at: -1 is the far one. */
  side: number;
  /** Until it fires. It is not shown while more than `totalSeconds` are left. */
  secondsLeft: number;
  totalSeconds: number;
  /** How long its blast can still be seen. */
  blastSeconds: number;
}

/** The anchor on its chain, which sweeps half of the deck. */
export interface AnchorSwing {
  phase: 'windUp' | 'swing';
  secondsLeft: number;
  /** The middle of the sweep, and which way it goes, 1 or -1. */
  middle: number;
  spin: number;
  hasHit: boolean;
  /** Everyone of the crew who was in the way. */
  alreadyHit: Set<Enemy>;
}

/** The anchor on its way back to Gloom, and past it. */
export interface AnchorHaul {
  /** The lane it flies along. */
  from: Position;
  to: Position;
  directionX: number;
  directionY: number;
  /** Until it comes loose. */
  secondsLeft: number;
  hasHit: boolean;
  alreadyHit: Set<Enemy>;
}

/** The ship, once it has broken loose. Gloom is in its middle, and moves with it. */
export interface GloomShip {
  heading: number;
  speed: number;
  /** Which of its sides is lit, 1 or -1. */
  side: number;
  /** While the light is out, because it changes sides. */
  switchSeconds: number;
  /** Until it does that by surprise. */
  surpriseSeconds: number;
  shellCooldown: number;
  /** Before it goes full speed ahead. Less than 0 while it does. */
  ram: { secondsLeft: number } | null;
  /** The same before it slams its dark side into whoever runs there. */
  slam: { secondsLeft: number } | null;
  wake: (Position & { secondsLeft: number })[];
  wakeCooldown: number;
}

export interface GloomFight {
  /** Where the eye looks, and which way it turns, 1 or -1. */
  eyeAngle: number;
  eyeSpin: number;
  /** It stands still until then, as a warning before it turns the other way. */
  pauseSeconds: number;
  /** Until it turns the other way, as long as it finds nobody. */
  turnsInSeconds: number;
  /** While it turns to where the ice gets warm, and how often it has since it froze. */
  feelSeconds: number;
  feltCount: number;
  seesHero: boolean;
  /** Where it last saw the player. Every attack goes there. */
  lastSeen: Position | null;
  /** How often the ice has burst. Each time, more darkness gets out. */
  openings: number;
  /** How dark it is, from 0 to 1. */
  darkness: number;
  swing: AnchorSwing | null;
  lanes: DeckLane[];
  /** Where the anchor lies once Gloom has left the wheel. */
  anchor: Position | null;
  /** While it is thrown, and while it is hauled back. */
  flight: { from: Position; to: Position } | null;
  haul: AnchorHaul | null;
  /** While the eye goes all the way around, and whether it has hit the player on the way. */
  whirl: { hasHit: boolean } | null;
  /** Until new guards come, if there are none. */
  guardSeconds: number;
  /** Only in the last phase, and where the player lands who was thrown off it. */
  ship: GloomShip | null;
  thrownTo: Position | null;
}
