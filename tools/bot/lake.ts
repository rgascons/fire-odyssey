/** How the bot crosses the frozen lake: by the islands, and then around the way aboard. */
import { RISE_RADIUS } from '../../src/enemies/deep-shadow.ts';
import { state } from '../../src/game/state.ts';
import type { Lake } from '../../src/types/index.ts';
import type { BotOptions } from './options.ts';
import { distanceToHero } from './steering.ts';
import { type Goal, nearestDrop } from './travel.ts';

/** Guards this close to where they slept still belong to an island. */
const ISLAND_REACH = 500;
const MAX_DETOUR = 1300;

/** The guards of the nearest island that has any, if it is not too far or behind the bot. */
function nextIsland() {
  const guards = state.enemies.filter(({ pack }) => pack?.alwaysDropsItem);
  return state.map.islands
    .filter((island) =>
      guards.some(({ x, y }) => Math.hypot(x - island.x, y - island.y) < ISLAND_REACH),
    )
    .filter((island) => distanceToHero(island) < MAX_DETOUR)
    .sort((first, second) => distanceToHero(first) - distanceToHero(second))[0];
}

export function chooseGoalOnLake({ shadow, ladder }: Lake, options: BotOptions): Goal {
  if (shadow.phase === 'rise') {
    // straight out of the ring
    const { hero } = state;
    const away = Math.atan2(hero.y - shadow.y, hero.x - shadow.x || 1);
    const reach = RISE_RADIUS * 2;
    return { x: shadow.x + Math.cos(away) * reach, y: shadow.y + Math.sin(away) * reach };
  }
  const drop = nearestDrop();
  if (drop && ladder.thaw === 0) {
    return drop;
  }
  const island = options.rushesShip ? undefined : nextIsland();
  if (island && ladder.thaw === 0) {
    return { ...island.guards, keepDistance: 150 };
  }
  if (ladder.thaw < 1 && distanceToHero(ladder) < 320) {
    const angle = state.time * 1.1;
    return { x: ladder.x + Math.cos(angle) * 105, y: ladder.y + Math.sin(angle) * 105 };
  }
  return ladder;
}
