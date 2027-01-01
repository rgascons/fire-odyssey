/** The eye of Gloom: what it sees, where it turns, and how it whirls around. */
import type { BossEnemy, BossFight, GloomFight, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, clamp, random, randomBetween, TAU } from '../core/utils.ts';
import { GLOOM } from '../data/boss.ts';
import { damageHero } from '../game/combat.ts';
import { emitRing } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { ICE_COLOR } from '../game/thawing.ts';
import { showMessage } from '../ui/hud.ts';
import { getStuck, setBossState } from './boss-moves.ts';

/** Everything that the ice around Gloom holds back. */
export const DARKNESS_COLOR = '#7a3fd0';
/** How far to both sides the eye sees, in radians, and how long it stops before it turns back. */
export const SIGHT_HALF_ANGLE = 0.58;
/** From the ship it lights nearly all of one side. */
export const SHIP_SIGHT_HALF_ANGLE = 1.25;
const PAUSE_SECONDS = 0.45;
export const SECONDS_BETWEEN_TURNS: [min: number, max: number] = [2.4, 4.6];
/** At these shares of the thaw Gloom feels where the warmth comes from, and looks there. */
const FELT_AT = [0.35, 0.75];
const FEEL_SECONDS = 1.2;

/** Before it whirls the eye narrows, and then it goes around once, this many radians per second. */
export const WHIRL_WINDUP = 0.95;
export const WHIRL_TURN = 5;
const WHIRL_HALF_ANGLE = 0.3;
export const WHIRL_SECONDS = (TAU - WHIRL_HALF_ANGLE) / WHIRL_TURN;
/** What it does to whoever does not dodge, besides the damage. */
const CHILLED_SECONDS = 1;
const THAW_LOST = 0.2;

export function angleToHero({ x, y }: Position) {
  return Math.atan2(state.hero.y - y, state.hero.x - x);
}

/** How far to both sides it sees right now: less while it whirls, and more from the ship. */
export function sightHalfAngle({ whirl, ship }: GloomFight) {
  if (ship) {
    return SHIP_SIGHT_HALF_ANGLE;
  }
  return whirl ? WHIRL_HALF_ANGLE : SIGHT_HALF_ANGLE;
}

/** Lets it look around, and notes whether it sees the player. */
export function updateEye(boss: BossEnemy, gloom: GloomFight, deltaSeconds: number) {
  feelWarmth(boss, gloom);
  if (gloom.pauseSeconds > 0) {
    gloom.pauseSeconds -= deltaSeconds;
  } else {
    turnEye(boss, gloom, deltaSeconds);
  }
  const wasSeen = gloom.seesHero;
  const offset = angleDifference(angleToHero(boss), gloom.eyeAngle);
  gloom.seesHero = Math.abs(offset) < sightHalfAngle(gloom);
  if (gloom.seesHero) {
    gloom.lastSeen = { x: state.hero.x, y: state.hero.y };
    gloom.feelSeconds = 0;
    if (!wasSeen) {
      sounds.crouch();
    }
  }
}

/** It follows whoever it sees, turns to where it feels warmth, and otherwise looks around. */
function turnEye(boss: BossEnemy, gloom: GloomFight, deltaSeconds: number) {
  const { searchTurn, trackTurn, feelTurn } = GLOOM;
  gloom.feelSeconds -= deltaSeconds;
  const feels = gloom.feelSeconds > 0;
  if (feels || gloom.seesHero) {
    const offset = angleDifference(angleToHero(boss), gloom.eyeAngle);
    const most = (feels ? feelTurn : trackTurn) * deltaSeconds;
    gloom.eyeAngle += clamp(offset, -most, most);
    gloom.eyeSpin = offset < 0 ? -1 : 1; // where it goes on looking once it has lost them
    return;
  }
  gloom.eyeAngle += gloom.eyeSpin * searchTurn * deltaSeconds;
  gloom.turnsInSeconds -= deltaSeconds;
  if (gloom.turnsInSeconds <= 0) {
    gloom.turnsInSeconds = randomBetween(...SECONDS_BETWEEN_TURNS);
    gloom.pauseSeconds = PAUSE_SECONDS;
    gloom.eyeSpin *= -1;
  }
}

/** Melting the ice from behind is safe until Gloom feels it. */
function feelWarmth({ x, y, ice }: BossEnemy, gloom: GloomFight) {
  if (!ice || gloom.feltCount >= FELT_AT.length || ice.thaw < FELT_AT[gloom.feltCount]) {
    return;
  }
  gloom.feltCount++;
  if (gloom.seesHero) {
    return;
  }
  gloom.pauseSeconds = PAUSE_SECONDS;
  gloom.feelSeconds = FEEL_SECONDS;
  emitRing(x, y, 95, PAUSE_SECONDS, '#ffb04a');
  sounds.cast();
  if (!state.explained.has('gloom')) {
    state.explained.add('gloom');
    showMessage('Gloom feels the warmth', 'Get out of its sight');
  }
}

// ---------- all the way around ----------

export function startWhirl(_boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  setBossState(fight, 'whirl', WHIRL_WINDUP + WHIRL_SECONDS);
  gloom.eyeSpin = random() < 0.5 ? -1 : 1;
  gloom.whirl = { hasHit: false };
  addToTally(state.enemyAttacks, 'cold eye');
  sounds.cast();
  if (!state.explained.has('whirl')) {
    state.explained.add('whirl');
    showMessage('The eye goes all the way around', 'Dodge through its light');
  }
}

/** Hides nobody: wherever the player stands, they have to dodge as the light comes past. */
export function updateWhirl(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const gloom = fight.gloom!;
  const { whirl } = gloom;
  const { hero } = state;
  if (!whirl || fight.stateSeconds <= 0) {
    gloom.whirl = null;
    getStuck(fight);
    return;
  }
  if (fight.stateSeconds < WHIRL_SECONDS) {
    gloom.eyeAngle += gloom.eyeSpin * WHIRL_TURN * deltaSeconds;
    sounds.whisper();
  }
  const offset = angleDifference(angleToHero(boss), gloom.eyeAngle);
  gloom.seesHero = Math.abs(offset) < WHIRL_HALF_ANGLE;
  if (!gloom.seesHero || whirl.hasHit || fight.stateSeconds >= WHIRL_SECONDS) {
    return;
  }
  gloom.lastSeen = { x: hero.x, y: hero.y };
  whirl.hasHit = damageHero(GLOOM.whirlDamage * enemyDamageScale(), 'cold eye', boss);
  if (whirl.hasHit) {
    hero.slowSeconds = Math.max(hero.slowSeconds, CHILLED_SECONDS);
    emitRing(hero.x, hero.y, 70, 0.3, ICE_COLOR);
    if (boss.ice) {
      boss.ice.thaw = Math.max(0, boss.ice.thaw - THAW_LOST);
    }
  }
}
