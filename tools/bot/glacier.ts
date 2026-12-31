/** How the bot goes through the glacier: to a gate, along the tunnel, and around the chamber. */
import { state } from '../../src/game/state.ts';
import { isInLane } from '../../src/game/thawing.ts';
import type { FrozenGate, Glacier } from '../../src/types/index.ts';
import type { BotOptions } from './options.ts';
import { distanceToHero } from './steering.ts';
import { type Goal, moveTowards, nearestDrop } from './travel.ts';

/** The gate it has decided on, by the chamber it stands in. */
const choices = new WeakMap<Glacier, { number: number; gate: FrozenGate }>();

function chooseGate(glacier: Glacier): FrozenGate {
  const choice = choices.get(glacier);
  if (choice?.number === glacier.number && glacier.gates.includes(choice.gate)) {
    return choice.gate;
  }
  const gate = glacier.gates[Math.floor(Math.random() * glacier.gates.length)];
  choices.set(glacier, { number: glacier.number, gate });
  return gate;
}

/** A cannon that is worth a visit, because it would hit more than this many monsters. */
export function findLoadedCannon(monsterCount: number, maxDistance = Infinity) {
  const awake = state.enemies.filter(({ ice, isAsleep }) => !ice && !isAsleep);
  return state.map.cannons.find(
    (cannon) =>
      cannon.restSeconds === 0 &&
      cannon.fuseSeconds <= 0 &&
      distanceToHero(cannon) < maxDistance &&
      awake
        .filter((enemy) => isInLane(cannon, enemy))
        .reduce((worth, { elite }) => worth + (elite === 'yellow' ? monsterCount : 1), 0) >
        monsterCount,
  );
}

/** Where to go during a fight: to the chest, to those who are frozen, or around in circles. */
function pickPlace(glacier: Glacier): Goal {
  const { chest, chambers, number } = glacier;
  const chamber = chambers[number];
  if (chest) {
    const angle = state.time / 1.6;
    return { x: chest.x + Math.cos(angle) * 95, y: chest.y + Math.sin(angle) * 95 };
  }
  const drop = nearestDrop();
  if (drop) {
    return drop;
  }
  // a heap that is about to become a giant is worth melting
  const [heap] = state.snowHeaps
    .filter(({ snow }) => snow > 3)
    .sort((first, second) => distanceToHero(first) - distanceToHero(second));
  if (heap && distanceToHero(heap) < 330) {
    return heap;
  }
  const awake = state.enemies.filter(({ ice }) => !ice);
  const [frozen] = state.enemies
    .filter(({ ice }) => ice)
    .sort((first, second) => distanceToHero(first) - distanceToHero(second));
  if (!frozen && glacier.monstersLeft === 0 && awake.length > 0 && awake.length < 4) {
    return awake.sort((first, second) => distanceToHero(first) - distanceToHero(second))[0];
  }
  if (frozen && awake.length < 9) {
    return frozen;
  }
  const loaded = findLoadedCannon(7);
  if (loaded) {
    return loaded;
  }
  const angle = state.time / 2.6;
  const reach = chamber.radius * 0.55;
  return { x: chamber.x + Math.cos(angle) * reach, y: chamber.y + Math.sin(angle) * reach };
}

/**
 * A point a little ahead on the middle of the tunnel. The next chamber itself would not do: from
 * beside the tunnel, the straight way there leads into the wall.
 */
function wayThroughTunnel({ tunnel }: Glacier): Goal {
  const { start, end } = tunnel!;
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const directionX = (end.x - start.x) / length;
  const directionY = (end.y - start.y) / length;
  const { hero } = state;
  const along = (hero.x - start.x) * directionX + (hero.y - start.y) * directionY;
  const ahead = Math.min(length, Math.max(0, along) + 70);
  return { x: start.x + directionX * ahead, y: start.y + directionY * ahead };
}

export function crossGlacier(options: BotOptions) {
  const glacier = state.glacier!;
  if (glacier.phase === 'choosing') {
    moveTowards(chooseGate(glacier), options, 2);
  } else if (glacier.phase === 'digging') {
    moveTowards(wayThroughTunnel(glacier), options, 2);
  } else {
    moveTowards(pickPlace(glacier), options, glacier.chest ? 1.6 : 1);
  }
}
