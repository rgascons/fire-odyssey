/** The crew of Gloom's ship: how the captain's own attacks hit them, and who guards the blind side. */
import type { BossEnemy, GloomFight } from '../types/index.ts';
import { random } from '../core/utils.ts';
import { damageEnemy } from '../game/combat.ts';
import { enemyHealthScale, state } from '../game/state.ts';
import { callHelpers } from './arena.ts';
import type { BossBehavior } from './boss-moves.ts';

/** Nobody ordinary survives the anchor or a cannon. */
const CREW_DAMAGE = 75;

const GUARD_COUNT = 2;
const SECONDS_WITHOUT_GUARDS = 6;
/** Faster than others of their kind, because the blind side moves. */
const GUARD_SPEED = 165;
const GUARD_TOUGHNESS = 2.5;
/** How far from Gloom they stand, and how far to both sides of the blind spot, in radians. */
const GUARD_DISTANCE = 165;
const GUARD_SPREAD = 0.5;

/** Gloom does not spare them. */
export function hitCrew(
  enemy: (typeof state.enemies)[number],
  source: string,
  directionX: number,
  directionY: number,
) {
  damageEnemy(enemy, CREW_DAMAGE * enemyHealthScale(), {
    isRaw: true,
    ignoresBonuses: true,
    source,
    knockbackX: directionX * 420,
    knockbackY: directionY * 420,
  });
}

function findGuards() {
  return state.enemies.filter(({ post, isDead }) => post && !isDead);
}

/** Two Snuffers stand where the eye cannot see. New ones come a while after the last has fallen. */
export function updateGuards(boss: BossEnemy, gloom: GloomFight, deltaSeconds: number) {
  const guards = findGuards();
  const behind = gloom.eyeAngle + Math.PI;
  guards.forEach((guard, index) => {
    const angle = behind + (index % 2 ? GUARD_SPREAD : -GUARD_SPREAD);
    guard.post = {
      x: boss.x + Math.cos(angle) * GUARD_DISTANCE,
      y: boss.y + Math.sin(angle) * GUARD_DISTANCE,
    };
  });
  if (guards.length > 0) {
    gloom.guardSeconds = SECONDS_WITHOUT_GUARDS;
    return;
  }
  gloom.guardSeconds -= deltaSeconds;
  if (gloom.guardSeconds <= 0) {
    gloom.guardSeconds = SECONDS_WITHOUT_GUARDS;
    callHelpers(GUARD_COUNT, () => ({ kind: 'snuffer', post: { x: 0, y: 0 } }), behind);
    for (const guard of findGuards()) {
      guard.speed = GUARD_SPEED;
      guard.health *= GUARD_TOUGHNESS;
      guard.maxHealth *= GUARD_TOUGHNESS;
    }
  }
}

export const pickSailor: BossBehavior['pickHelper'] = () => {
  const roll = random();
  if (roll < 0.15) {
    return { kind: 'drift' };
  }
  return { kind: roll < 0.4 ? 'runner' : 'grunt' };
};
