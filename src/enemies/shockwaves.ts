/** Rings that run outwards along the ground, each with a safe gap. */
import type { BossFight } from '../types/index.ts';
import { angleDifference, hypot, random } from '../core/utils.ts';
import { damageHero } from '../game/combat.ts';
import { enemyDamageScale, state } from '../game/state.ts';
import { getArena } from './arena.ts';

/** A gap counts as safe if its middle, this far from the center, is well inside the arena. */
const GAP_REACH = 230;
const GAP_EDGE_MARGIN = 45;
const GAP_SEARCH_STEP = 0.2;

/** Whether the player can stand in the middle of a gap, or would have to leave the arena for it. */
function isGapReachable(x: number, y: number, gapAngle: number) {
  const arena = getArena();
  const gapX = x + Math.cos(gapAngle) * GAP_REACH;
  const gapY = y + Math.sin(gapAngle) * GAP_REACH;
  return hypot(gapX - arena.x, gapY - arena.y) < arena.radius - GAP_EDGE_MARGIN;
}

/**
 * Picks a gap for a ring around the given spot, turned from an angle by about as much as asked. If
 * that is outside the arena it tries the other side, and then turns further until it is not.
 */
export function pickGapAngle(x: number, y: number, fromAngle: number, turn: number) {
  const side = random() < 0.5 ? 1 : -1;
  for (let angle = turn; angle < Math.PI; angle += GAP_SEARCH_STEP) {
    for (const gapAngle of [fromAngle + side * angle, fromAngle - side * angle]) {
      if (isGapReachable(x, y, gapAngle)) {
        return gapAngle;
      }
    }
  }
  return fromAngle + Math.PI;
}

/** Moves the rings on. Each hits the player at most once, and never inside its gap. */
export function updateShockwaves(
  fight: BossFight,
  { damage, name }: { damage: number; name: string },
  deltaSeconds: number,
) {
  const { hero } = state;
  for (const wave of fight.shockwaves) {
    wave.delaySeconds -= deltaSeconds;
    if (wave.delaySeconds > 0) {
      continue;
    }
    wave.radius += wave.speed * deltaSeconds;
    const dx = hero.x - wave.x;
    const dy = hero.y - wave.y;
    const isTouching = Math.abs(hypot(dx, dy) - wave.radius) < 21;
    const angleFromGap = Math.abs(angleDifference(Math.atan2(dy, dx), wave.gapAngle));
    if (isTouching && !wave.hasHit && angleFromGap > wave.gapHalfWidth) {
      wave.hasHit = damageHero(damage * enemyDamageScale(), name, fight.boss);
    }
    if (state.isOver) {
      return;
    }
  }
  const maxRadius = getArena().radius * 2;
  fight.shockwaves = fight.shockwaves.filter((wave) => wave.radius < maxRadius);
}
