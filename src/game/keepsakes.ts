/**
 * What the player's keepsakes do in a run. Those that only change a number do so where that number
 * is used, and ask `keepsakeStrength` for it. The Stowaway has a file of its own.
 */
import type { ClassId, KeepsakeId, Keepsakes } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot } from '../core/utils.ts';
import { CLASSES } from '../data/classes.ts';
import { KEEPSAKES } from '../data/keepsakes.ts';
import { STATION_NAMES } from '../data/waves.ts';
import { updateBoss } from '../enemies/boss.ts';
import { updateEnemies } from '../enemies/enemies.ts';
import { bank, recordStation } from '../save/bank.ts';
import { showMessage, updateLoadoutBar } from '../ui/hud.ts';
import { updateTelegraphs } from '../world/hazards.ts';
import { canBeHit, damageEnemy } from './combat.ts';
import { emitParticles, emitRing } from './effects.ts';
import { updateOrbs } from './projectiles.ts';
import { enemyHealthScale, isPracticeRun, keepsakeStrength, state } from './state.ts';
import { boardStowaway } from './stowaway.ts';
import { recalculateTotals } from './totals.ts';

/** Red whistle: what every kill adds, and how long the player has for the next. */
const FRENZY_PER_KILL = 0.01;
const FRENZY_SECONDS = 2;
/** Hourglass: from which share of health it works, for how long, and how slow monsters get. */
const HOURGLASS_HEALTH = 0.4;
export const HOURGLASS_SECONDS = 3;
const HOURGLASS_SPEED = 0.15;
const RAM_RADIUS = 48;
const RAM_FORCE = 520;
const RAM_STUN_SECONDS = 0.8;
const MAX_PURSE_BONUS = 0.75;

/** The keepsakes chosen for practice, where every one of them is free. Forgotten with the page. */
export const practiceBag: KeepsakeId[] = [];

/** What the player brings into the next run, with the rank of each. */
export function packedKeepsakes(isPractice: boolean): Keepsakes {
  const ids = isPractice ? practiceBag : bank.packedKeepsakes;
  return Object.fromEntries(ids.map((id) => [id, bank.keepsakes[id] ?? 1]));
}

/** Gives a run that is just beginning its keepsakes. */
export function bringKeepsakes(keepsakes: Keepsakes) {
  state.keepsakes = keepsakes;
  state.record.keepsakes = keepsakes;
  recalculateTotals();
  state.hero.health = state.totals.maxHealth;
  if (keepsakes.stowaway) {
    boardStowaway();
  }
  updateLoadoutBar(); // there may be room for more powers
}

/** Lets everything wear off that lasts only a while. */
export function updateKeepsakes(deltaSeconds: number) {
  state.hourglassSeconds = Math.max(0, state.hourglassSeconds - deltaSeconds);
  state.frenzySeconds -= deltaSeconds;
  if (state.frenzySeconds <= 0) {
    state.frenzy = 0;
  }
}

// ---------- tickets ----------

const ORDINALS = ['first', 'second', 'third'];

/** Gives the player the ticket of a station, and returns what to tell them about it. */
export function collectTicket(stationName: string) {
  if (isPracticeRun()) {
    return 'Practice earns no tickets.';
  }
  const station = STATION_NAMES.indexOf(stationName) + 1;
  const { name } = CLASSES[state.classId as ClassId];
  if (!recordStation(state.classId, station)) {
    return `The ${name} already has the ticket from ${stationName}.`;
  }
  state.ticketsEarned++;
  sounds.item();
  return `<b class="gold">A ticket!</b> It is the ${name}’s ${ORDINALS[station - 1]}, and unlocks a keepsake after this run.`;
}

// ---------- single keepsakes ----------

/** Red whistle: every kill makes the powers recharge a little faster. */
export function feedFrenzy() {
  const most = keepsakeStrength('redWhistle');
  if (most) {
    state.frenzy = Math.min(most, state.frenzy + FRENZY_PER_KILL);
    state.frenzySeconds = FRENZY_SECONDS;
  }
}

/** Fat purse: what damage is multiplied by because of the gold the player carries. */
export function purseMultiplier() {
  const goldPerPercent = keepsakeStrength('fatPurse');
  return goldPerPercent ? 1 + Math.min(MAX_PURSE_BONUS, state.gold / goldPerPercent / 100) : 1;
}

/** Perfect timing: a dodge through an attack makes every power ready at once. */
export function rewardPerfectDodge() {
  const pause = keepsakeStrength('perfectTiming');
  if (!pause || state.time < state.perfectTimingReadyAt) {
    return;
  }
  state.perfectTimingReadyAt = state.time + pause;
  state.powerCooldowns = {};
  state.smokeCooldown = 0;
  state.rodCooldown = 0;
  if (state.stowaway) {
    state.stowaway.cooldown = 0;
  }
  const { x, y } = state.hero;
  emitRing(x, y, 90, 0.35, '#ffd98a');
  sounds.gem(1.6);
}

/** Lodestone: everything on the ground flies to the player. */
export function pullAllDrops() {
  const xpFactor = keepsakeStrength('lodestone');
  if (!xpFactor) {
    return;
  }
  for (const drop of state.drops) {
    if (drop.kind === 'xp' && !drop.isPulled) {
      drop.amount *= xpFactor;
    }
    drop.isPulled = true;
  }
  sounds.magnet();
}

/** Hourglass: turns over when a hit leaves the player with little health. */
export function turnHourglass() {
  const { hero, totals } = state;
  const pause = keepsakeStrength('hourglass');
  const isInDanger = hero.health > 0 && hero.health < totals.maxHealth * HOURGLASS_HEALTH;
  if (!pause || !isInDanger || state.time < state.hourglassReadyAt) {
    return;
  }
  state.hourglassReadyAt = state.time + pause;
  state.hourglassSeconds = HOURGLASS_SECONDS;
  emitRing(hero.x, hero.y, 420, 0.7, '#9be8ff');
  sounds.freezing();
  showMessage('Time stands still');
}

/** What the Hourglass slows down: monsters and everything they have set in motion. */
const SLOWED_UPDATES = new Set([updateEnemies, updateBoss, updateTelegraphs, updateOrbs]);

/** How fast time passes for a part of the game, where 1 is as usual. */
export function timeShareFor(update: (deltaSeconds: number) => void) {
  return state.hourglassSeconds > 0 && SLOWED_UPDATES.has(update) ? HOURGLASS_SPEED : 1;
}

/** Ram's horn: hits everyone the player dashes into, once per dodge. */
export function ramEnemies() {
  const strength = keepsakeStrength('ramsHorn');
  if (!strength) {
    return;
  }
  const { hero } = state;
  for (const enemy of state.enemies) {
    const dx = enemy.x - hero.x;
    const dy = enemy.y - hero.y;
    const distance = hypot(dx, dy);
    const isInTheWay = distance < RAM_RADIUS + enemy.radius;
    if (!isInTheWay || !canBeHit(enemy) || state.rammedEnemies.has(enemy)) {
      continue;
    }
    state.rammedEnemies.add(enemy);
    if (!enemy.isBoss) {
      enemy.stunSeconds = Math.max(enemy.stunSeconds, RAM_STUN_SECONDS);
    }
    emitParticles(enemy.x, enemy.y, '#d9c7a0', 4);
    damageEnemy(enemy, strength * enemyHealthScale(), {
      source: 'horn',
      isRaw: true,
      origin: hero,
      knockbackX: (dx / (distance || 1)) * RAM_FORCE,
      knockbackY: (dy / (distance || 1)) * RAM_FORCE,
    });
  }
}

/** The most the Wool blanket can hold. */
export function maxShield() {
  return Math.round(state.totals.maxHealth * keepsakeStrength('woolBlanket'));
}

/** Everything the player brought, for the pause screen. */
export function broughtKeepsakes() {
  return (Object.keys(KEEPSAKES) as KeepsakeId[]).filter((id) => state.keepsakes[id]);
}
