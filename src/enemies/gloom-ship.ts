/**
 * The last phase of Gloom: the ship has broken loose, and plows through the ice with its captain
 * aboard. One of its sides is lit, and what it sees gets shelled. The other one is dark, and there
 * the player can run along and melt the ice, until Gloom feels it and the light changes sides.
 */
import type {
  BossEnemy,
  BossFight,
  Enemy,
  GloomFight,
  GloomShip,
  Position,
} from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, clamp, hypot, random, randomBetween } from '../core/utils.ts';
import { GLOOM } from '../data/boss.ts';
import { canBeHit, damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { ICE_COLOR } from '../game/thawing.ts';
import { showMessage } from '../ui/hud.ts';
import { createOpenIceMap } from '../world/deck-map.ts';
import { updatePathfinding } from '../world/paths.ts';
import { clampToArena, getArena } from './arena.ts';
import { setBossState, startWalking } from './boss-moves.ts';
import { lastSeenPlace } from './gloom-anchor.ts';
import { hitCrew } from './gloom-crew.ts';
import { angleToHero, SHIP_SIGHT_HALF_ANGLE } from './gloom-eye.ts';

/** Its keel is this long to both sides of Gloom, and it is this wide around that. */
export const KEEL_HALF_LENGTH = 150;
export const HULL_RADIUS = 76;
/** The bow points to the right on screen when it breaks loose. */
const FIRST_HEADING = -Math.PI / 4;
const ACCELERATION = 120;
const BRAKING = 900;
/** Closer to the edge of the ice than this, it turns back. */
const TURNING_MARGIN = 400;
/** Always enough that the player fits between the hull and the edge. */
const HULL_MARGIN = 205;
const ARRIVAL_DISTANCE = 190;

/** At this share of the thaw Gloom feels it. */
const FELT_AT = 0.5;
/** The light goes out for this long before the other side is lit. */
const SWITCH_SECONDS = 0.9;
/** And it also does that by surprise. */
export const SECONDS_BETWEEN_SURPRISES: [min: number, max: number] = [6, 11];

export const RAM_WINDUP = 1.1;
export const RAM_LENGTH = 760;
const RAM_SECONDS = 1.15;
/** After that it is stuck in the ice, and the player can catch up. */
const GROUNDED_SECONDS = 2.2;
/** It only rams someone who is about this straight ahead, in radians. */
const RAM_AIM = 0.5;
/** Whoever is farther forward than this on its side is in front of the bow. */
const BOW_SHARE = 0.75;
/** How far from the hull someone lands who was hit by the bow. */
const THROWN_ASIDE = 45;

/** The side slam: how long it is marked, how far the ship lurches, and how fast. */
export const SLAM_WINDUP = 1;
export const SLAM_REACH = 135;
const SLAM_SPEED = 460;

const SHELL_RADIUS = 72;
const SHELL_SECONDS = 1;
/** While the eye sees the player, and while it does not. */
const SECONDS_BETWEEN_SHELLS = 0.4;
const SECONDS_BETWEEN_STRAY_SHELLS = 0.75;

/** Gloom looks smaller up there, next to the masts. */
const SCALE_ABOARD = 1.4;

const THROWN_DISTANCE = 340;
const THROWN_SPEED = 620;
const WAKE_SECONDS = 3;
const SECONDS_BETWEEN_WAKES = 0.12;

/** The direction of the lit side. */
export function litAngle({ heading, side }: GloomShip) {
  return heading + (side * Math.PI) / 2;
}

/** The ship tears out of the ice, and everyone aboard goes flying. The crew does not get up again. */
export function breakLoose(boss: BossEnemy, gloom: GloomFight) {
  const { hero } = state;
  for (const enemy of state.enemies) {
    if (enemy !== boss && !enemy.isDead) {
      enemy.isDead = true;
      emitParticles(enemy.x, enemy.y, ICE_COLOR, 4);
    }
  }
  const angle = angleToHero(boss);
  Object.assign(boss, { x: 0, y: 0, scale: SCALE_ABOARD });
  state.map = createOpenIceMap();
  state.route = { tile: 'lake' };
  hero.lastGround = undefined;
  gloom.ship = {
    heading: FIRST_HEADING,
    speed: 0,
    // the player lands on the dark side
    side: angleDifference(angle, FIRST_HEADING) > 0 ? -1 : 1,
    switchSeconds: 0,
    surpriseSeconds: randomBetween(...SECONDS_BETWEEN_SURPRISES),
    shellCooldown: 1,
    ram: null,
    slam: null,
    wake: [],
    wakeCooldown: 0,
  };
  gloom.thrownTo = {
    x: Math.cos(angle) * THROWN_DISTANCE,
    y: Math.sin(angle) * THROWN_DISTANCE,
  };
  for (const radius of [200, 420, 640]) {
    emitRing(0, 0, radius, 0.7, ICE_COLOR, true);
  }
  state.screenShake = 22;
  sounds.blast();
  sounds.shatter();
  updatePathfinding();
}

/** Carries the player through the air until they land on the ice. */
function throwHero(gloom: GloomFight, deltaSeconds: number) {
  const { hero } = state;
  const { thrownTo } = gloom;
  if (!thrownTo) {
    return;
  }
  const distance = hypot(thrownTo.x - hero.x, thrownTo.y - hero.y) || 1;
  const step = Math.min(distance, THROWN_SPEED * deltaSeconds);
  hero.x += ((thrownTo.x - hero.x) / distance) * step;
  hero.y += ((thrownTo.y - hero.y) / distance) * step;
  hero.invulnerableSeconds = Math.max(hero.invulnerableSeconds, 0.5);
  if (distance - step < 1) {
    gloom.thrownTo = null;
    emitRing(hero.x, hero.y, 60, 0.3, ICE_COLOR, true);
    sounds.slam();
  }
}

// ---------- sailing ----------

/** Everything the ship does in every tick, whatever Gloom is up to. */
export function updateShip(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const gloom = fight.gloom!;
  const ship = gloom.ship!;
  throwHero(gloom, deltaSeconds);
  const isStopped = ['crash', 'call', 'stuck'].includes(fight.state);
  sail(boss, gloom, ship, isStopped ? 0 : GLOOM.shipSpeed, deltaSeconds);
  leaveWake(boss, ship, deltaSeconds);
  if (fight.state !== 'crash' && fight.state !== 'call') {
    bombard(boss, fight, deltaSeconds);
  }
  for (const enemy of state.enemies) {
    if (enemy !== boss && !enemy.isDead) {
      pushCrew(boss, ship, enemy);
    }
  }
  if (!gloom.thrownTo) {
    pushHero(boss, ship);
  }
}

function sail(
  boss: BossEnemy,
  gloom: GloomFight,
  ship: GloomShip,
  wantedSpeed: number,
  deltaSeconds: number,
) {
  const isRamming = ship.ram !== null && ship.ram.secondsLeft <= 0;
  const speed = isRamming ? GLOOM.ramSpeed : wantedSpeed;
  const change = isRamming
    ? Infinity
    : (speed < ship.speed ? BRAKING : ACCELERATION) * deltaSeconds;
  ship.speed += clamp(speed - ship.speed, -change, change);
  if (!ship.ram && !ship.slam) {
    steer(boss, gloom, ship, deltaSeconds);
  }
  const sideways = isSlamming(ship) ? SLAM_SPEED : 0;
  const dark = litAngle(ship) + Math.PI;
  boss.x += (Math.cos(ship.heading) * ship.speed + Math.cos(dark) * sideways) * deltaSeconds;
  boss.y += (Math.sin(ship.heading) * ship.speed + Math.sin(dark) * sideways) * deltaSeconds;
  const hasHitEdge = clampToArena(boss, getArena().radius - HULL_MARGIN);
  if (hasHitEdge && isRamming) {
    endRam(ship);
  }
}

/** It turns slowly: back from the edge, or to where it last saw the player. */
function steer(boss: BossEnemy, gloom: GloomFight, ship: GloomShip, deltaSeconds: number) {
  const arena = getArena();
  const distance = hypot(boss.x - arena.x, boss.y - arena.y);
  const inwards = Math.atan2(arena.y - boss.y, arena.x - boss.x);
  const isLeaving = Math.cos(ship.heading - inwards) < 0.3;
  const { lastSeen } = gloom;
  let wanted = ship.heading + 0.5 * gloom.eyeSpin;
  let turn = GLOOM.shipTurn;
  if (distance > arena.radius - TURNING_MARGIN && isLeaving) {
    wanted = inwards;
    turn *= 1.9;
  } else if (lastSeen) {
    wanted = Math.atan2(lastSeen.y - boss.y, lastSeen.x - boss.x);
    if (hypot(lastSeen.x - boss.x, lastSeen.y - boss.y) < ARRIVAL_DISTANCE) {
      gloom.lastSeen = gloom.seesHero ? lastSeen : null;
    }
  }
  const most = ship.speed > 30 ? turn * deltaSeconds : 0;
  ship.heading += clamp(angleDifference(wanted, ship.heading), -most, most);
}

/** Broken ice behind the stern, which closes again. It looks worse than it is. */
function leaveWake(boss: BossEnemy, ship: GloomShip, deltaSeconds: number) {
  for (const floe of ship.wake) {
    floe.secondsLeft -= deltaSeconds;
  }
  ship.wake = ship.wake.filter(({ secondsLeft }) => secondsLeft > 0);
  ship.wakeCooldown -= deltaSeconds;
  if (ship.wakeCooldown <= 0 && ship.speed > 20) {
    ship.wakeCooldown = SECONDS_BETWEEN_WAKES;
    ship.wake.push({
      x: boss.x - Math.cos(ship.heading) * KEEL_HALF_LENGTH,
      y: boss.y - Math.sin(ship.heading) * KEEL_HALF_LENGTH,
      secondsLeft: WAKE_SECONDS,
    });
  }
}

// ---------- its hull ----------

/** Where something is, seen from the ship: how far forward, and how far off the keel. */
function seenFromShip(boss: BossEnemy, { heading }: GloomShip, { x, y }: Position) {
  const dx = x - boss.x;
  const dy = y - boss.y;
  const along = dx * Math.cos(heading) + dy * Math.sin(heading);
  const nearest = clamp(along, -KEEL_HALF_LENGTH, KEEL_HALF_LENGTH);
  const awayX = dx - Math.cos(heading) * nearest;
  const awayY = dy - Math.sin(heading) * nearest;
  return { along, awayX, awayY, distance: hypot(awayX, awayY) };
}

/** How far something is from the hull. Less than 0 is inside of it. */
export function distanceToHull(boss: BossEnemy, ship: GloomShip, place: Position) {
  return seenFromShip(boss, ship, place).distance - HULL_RADIUS;
}

/** Whether the ship lurches sideways right now. */
function isSlamming({ slam }: GloomShip) {
  return slam !== null && slam.secondsLeft <= 0;
}

/** Moves something out of the hull. Returns whether the ship has run into it. */
function pushOut(boss: BossEnemy, ship: GloomShip, body: Position, radius: number) {
  const { along, awayX, awayY, distance } = seenFromShip(boss, ship, body);
  const depth = HULL_RADIUS + radius - distance;
  if (depth <= 0) {
    return false;
  }
  const length = distance || 1;
  body.x += (awayX / length || -Math.sin(ship.heading)) * depth;
  body.y += (awayY / length || Math.cos(ship.heading)) * depth;
  const dark = litAngle(ship) + Math.PI;
  if (isSlamming(ship) && awayX * Math.cos(dark) + awayY * Math.sin(dark) > 0) {
    return true;
  }
  const isRamming = ship.ram !== null && ship.ram.secondsLeft <= 0;
  return ship.speed > 60 && along > KEEL_HALF_LENGTH * (isRamming ? 0 : BOW_SHARE);
}

/** Whoever is hit by the bow is thrown aside. Pushed along in front of it, they would be hit again. */
function throwAside(boss: BossEnemy, ship: GloomShip) {
  const { hero } = state;
  const acrossX = -Math.sin(ship.heading);
  const acrossY = Math.cos(ship.heading);
  const across = (hero.x - boss.x) * acrossX + (hero.y - boss.y) * acrossY;
  const missing = (across < 0 ? -1 : 1) * (HULL_RADIUS + THROWN_ASIDE) - across;
  hero.x += acrossX * missing;
  hero.y += acrossY * missing;
  emitRing(hero.x, hero.y, 60, 0.3, ICE_COLOR, true);
}

function pushHero(boss: BossEnemy, ship: GloomShip) {
  const { hero } = state;
  if (pushOut(boss, ship, hero, 14)) {
    if (!isSlamming(ship)) {
      throwAside(boss, ship);
    }
    const source = isSlamming(ship) ? 'side slam' : 'run over';
    damageHero(GLOOM.ramDamage * enemyDamageScale(), source, boss);
  }
}

function pushCrew(boss: BossEnemy, ship: GloomShip, enemy: Enemy) {
  if (pushOut(boss, ship, enemy, enemy.radius) && canBeHit(enemy)) {
    hitCrew(enemy, 'run over', Math.cos(ship.heading), Math.sin(ship.heading));
  }
}

// ---------- the light ----------

/** When Gloom feels the warmth, the light changes sides, and now and then just like that. */
function isLightRestless(
  { ice }: BossEnemy,
  gloom: GloomFight,
  ship: GloomShip,
  deltaSeconds: number,
) {
  ship.surpriseSeconds -= deltaSeconds;
  if (ship.slam || gloom.seesHero) {
    return false; // one thing at a time, and never in favor of the player
  }
  if (ice && gloom.feltCount === 0 && ice.thaw >= FELT_AT) {
    gloom.feltCount++;
    return true;
  }
  return ship.surpriseSeconds <= 0;
}

/** The eye lights one side of the ship. When Gloom feels the warmth on the other, it goes there. */
export function updateShipLight(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const gloom = fight.gloom!;
  const ship = gloom.ship!;
  const wasSeen = gloom.seesHero;
  if (ship.switchSeconds > 0) {
    ship.switchSeconds -= deltaSeconds;
    if (ship.switchSeconds <= 0) {
      ship.side *= -1;
      sounds.toll();
    }
  } else if (isLightRestless(boss, gloom, ship, deltaSeconds)) {
    ship.switchSeconds = SWITCH_SECONDS;
    ship.surpriseSeconds = randomBetween(...SECONDS_BETWEEN_SURPRISES);
    emitRing(boss.x, boss.y, 130, SWITCH_SECONDS, '#ffb04a');
    sounds.cast();
    if (!state.explained.has('ship')) {
      state.explained.add('ship');
      showMessage('The light changes sides', 'Get around the ship');
    }
  }
  gloom.eyeAngle = litAngle(ship);
  const offset = angleDifference(angleToHero(boss), gloom.eyeAngle);
  gloom.seesHero = ship.switchSeconds <= 0 && Math.abs(offset) < SHIP_SIGHT_HALF_ANGLE;
  if (gloom.seesHero) {
    gloom.lastSeen = { x: state.hero.x, y: state.hero.y };
    if (!wasSeen) {
      ship.shellCooldown = 0; // found them
    }
  }
}

// ---------- shells ----------

/**
 * The cannons never rest on the lit side. Whoever the eye has found is shelled for as long as it
 * sees them, a little ahead of where they run. Until then the shells fall anywhere in the light.
 */
function bombard(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const gloom = fight.gloom!;
  const ship = gloom.ship!;
  ship.shellCooldown -= deltaSeconds;
  if (ship.shellCooldown > 0 || ship.switchSeconds > 0) {
    return;
  }
  ship.shellCooldown = gloom.seesHero ? SECONDS_BETWEEN_SHELLS : SECONDS_BETWEEN_STRAY_SHELLS;
  const lit = litAngle(ship);
  const angle = lit + randomBetween(-1, 1);
  const reach = randomBetween(190, 560);
  const place = gloom.seesHero
    ? aimShell()
    : { x: boss.x + Math.cos(angle) * reach, y: boss.y + Math.sin(angle) * reach };
  clampToArena(place, getArena().radius - 40);
  fight.hazards.push({
    ...place,
    radius: SHELL_RADIUS,
    secondsLeft: SHELL_SECONDS,
    totalSeconds: SHELL_SECONDS,
    damage: GLOOM.shellDamage,
    name: 'shell',
    kind: 'shell',
  });
  const porthole = randomBetween(-KEEL_HALF_LENGTH, KEEL_HALF_LENGTH) * 0.8;
  emitParticles(
    boss.x + Math.cos(ship.heading) * porthole + Math.cos(lit) * HULL_RADIUS,
    boss.y + Math.sin(ship.heading) * porthole + Math.sin(lit) * HULL_RADIUS,
    '#ffb04a',
    7,
  );
  addToTally(state.enemyAttacks, 'shell');
  sounds.keg();
}

/** Every other shell leads the player, so that neither running on nor standing still is safe. */
function aimShell(): Position {
  const { hero } = state;
  const lead = random() < 0.6 ? SHELL_SECONDS * randomBetween(0.6, 1) : 0;
  return {
    x: hero.x + hero.velocityX * lead + randomBetween(-25, 25),
    y: hero.y + hero.velocityY * lead + randomBetween(-25, 25),
  };
}

// ---------- ramming ----------

/** Full speed ahead. Without anybody in front of the bow, it slams its side instead. */
export function startRam(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  const ship = gloom.ship!;
  const target = lastSeenPlace(boss, gloom);
  const aim = Math.atan2(target.y - boss.y, target.x - boss.x);
  const arena = getArena();
  const aheadX = boss.x + Math.cos(ship.heading) * 350;
  const aheadY = boss.y + Math.sin(ship.heading) * 350;
  const hasRoom = hypot(aheadX - arena.x, aheadY - arena.y) < arena.radius;
  if (!hasRoom || (gloom.lastSeen && Math.abs(angleDifference(aim, ship.heading)) > RAM_AIM)) {
    startSideSlam(boss, fight);
    return;
  }
  ship.ram = { secondsLeft: RAM_WINDUP };
  setBossState(fight, 'ram', RAM_WINDUP + RAM_SECONDS);
  addToTally(state.enemyAttacks, 'run over');
  sounds.yellow();
}

export function updateRam(_boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const ship = fight.gloom!.ship!;
  if (!ship.ram || fight.stateSeconds <= 0) {
    endRam(ship);
    setBossState(fight, 'stuck', GROUNDED_SECONDS);
    return;
  }
  const wasWaiting = ship.ram.secondsLeft > 0;
  ship.ram.secondsLeft -= deltaSeconds;
  if (ship.ram.secondsLeft > 0) {
    return;
  }
  if (wasWaiting) {
    sounds.dash();
  }
  shakeScreen(5);
}

function endRam(ship: GloomShip) {
  if (ship.ram && ship.ram.secondsLeft <= 0) {
    state.screenShake = 12;
    sounds.slam();
  }
  ship.ram = null;
}

/** Gloom cannot see the dark side, but knows that this is where the player has to be. */
export function startSideSlam(_boss: BossEnemy, fight: BossFight) {
  const ship = fight.gloom!.ship!;
  if (ship.switchSeconds > 0) {
    startWalking(fight); // which side is dark is about to change
    return;
  }
  ship.slam = { secondsLeft: SLAM_WINDUP };
  setBossState(fight, 'sideSlam', SLAM_WINDUP + SLAM_REACH / SLAM_SPEED);
  addToTally(state.enemyAttacks, 'side slam');
  sounds.crouch();
}

export function updateSideSlam(_boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const ship = fight.gloom!.ship!;
  if (!ship.slam || fight.stateSeconds <= 0) {
    ship.slam = null;
    state.screenShake = 11;
    sounds.slam();
    startWalking(fight);
    return;
  }
  const wasWaiting = ship.slam.secondsLeft > 0;
  ship.slam.secondsLeft -= deltaSeconds;
  if (wasWaiting && ship.slam.secondsLeft <= 0) {
    sounds.dash();
  }
}
