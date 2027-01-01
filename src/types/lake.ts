/** The frozen lake, the last map before the ship of 'One Eye' Gloom. */
import type { EliteEnemy } from './entities.ts';
import type { Position } from './ids.ts';

/** Something enormous under the ice. It comes up where the player stays for too long. */
export interface DeepShadow extends Position {
  phase: 'follow' | 'rise' | 'burst';
  /** Until it has come up, or is gone again. */
  secondsLeft: number;
  /** Until it may come up again. */
  cooldown: number;
  /** Where the player has been for a while, and for how long. */
  anchorX: number;
  anchorY: number;
  stillSeconds: number;
}

export interface Lake {
  shadow: DeepShadow;
  /** The Icebreaker that always comes back, while it is there. */
  hunter: EliteEnemy | null;
  /** Until it comes, or comes back. */
  hunterSeconds: number;
  hunterVisits: number;
  /** The frozen way aboard the ship. At 1 it has thawed. */
  ladder: Position & { thaw: number };
  /** How many waves have come for the player while it thawed. */
  wavesSent: number;
}
