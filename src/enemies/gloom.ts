/**
 * 'One Eye' Gloom, the boss of act 3. First Gloom is frozen to the wheel, and can turn
 * but not walk. Then it tears loose and comes after the player, with Snuffers at its back. At last
 * the whole ship does: see gloom-ship.ts. Nothing gets through the ice, and only the player's flame melts it, so they
 * have to stay close. But the eye freezes it again while it sees them, and every attack goes to where
 * it last did.
 */
import type { BossAttackId, BossEnemy, BossFight, GloomFight, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, random, randomBetween } from '../core/utils.ts';
import { GLOOM } from '../data/boss.ts';
import { canBeHit, damageHero } from '../game/combat.ts';
import { emitParticles, emitRing, shakeScreen } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { ICE_COLOR, isWarm } from '../game/thawing.ts';
import { showMessage } from '../ui/hud.ts';
import { alongDeck, DECK_HALF_LENGTH, DECK_HALF_WIDTH, placeOnDeck } from '../world/deck-map.ts';
import { refreshWalkable } from '../world/map.ts';
import { keepOnGround } from '../world/paths.ts';
import {
  type BossAttack,
  type BossBehavior,
  FOOT_RADIUS,
  pickNextAttack,
  setBossState,
  startWalking,
} from './boss-moves.ts';
import {
  dragAnchor,
  dropAnchor,
  lastSeenPlace,
  startSwing,
  startThrow,
  updateHaul,
  updateSwing,
  updateThrow,
} from './gloom-anchor.ts';
import { hitCrew, pickSailor, updateGuards } from './gloom-crew.ts';
import {
  angleToHero,
  DARKNESS_COLOR,
  SECONDS_BETWEEN_TURNS,
  startWhirl,
  updateEye,
  updateWhirl,
} from './gloom-eye.ts';
import { letDarknessOut } from './gloom-fall.ts';
import {
  breakLoose,
  startRam,
  startSideSlam,
  updateRam,
  updateShip,
  updateShipLight,
  updateSideSlam,
} from './gloom-ship.ts';

const IRON_COLOR = '#8a8f98';
/** Gloom wakes up when the player comes this close, or after this long. */
const WAKE_DISTANCE = 330;
const SLEEP_SECONDS = 2.5;

/** This close to where it was going, Gloom has arrived. */
const ARRIVAL_DISTANCE = 75;
/** How much slower it walks while it has nobody to go after. */
const SEARCHING_SPEED = 0.55;
const FIRST_GUARDS_SECONDS = 1.5;
/** How much darker it gets with every burst, and how fast. */
const DARKNESS_PER_BURST = 0.15;
const DARKENING = 0.5;

export const DECK_LANE_HALF_WIDTH = 54;
export const LANE_BLAST_SECONDS = 0.35;
const LANE_WARNING_SECONDS = 1.15;
const LANE_SPACING = 216;
const SECONDS_BETWEEN_VOLLEYS = 0.85;
type GloomAttack = 'swing' | 'broadside' | 'throw' | 'whirl' | 'ram' | 'sideSlam';

const SHIP_PHASE = 2;

/** What Gloom can do in each phase. */
const ATTACKS_BY_PHASE: BossAttackId[][] = [
  ['swing', 'broadside'],
  ['swing', 'broadside', 'throw', 'whirl'],
  ['ram', 'sideSlam', 'throw'],
];

export const GLOOM_ATTACKS: Record<GloomAttack, BossAttack> = {
  swing: startSwing,
  broadside: startBroadside,
  throw: startThrow,
  whirl: startWhirl,
  ram: startRam,
  sideSlam: startSideSlam,
};

export function createGloomFight(): GloomFight {
  return {
    eyeAngle: 0,
    eyeSpin: 1,
    pauseSeconds: 0,
    turnsInSeconds: randomBetween(...SECONDS_BETWEEN_TURNS),
    feelSeconds: 0,
    feltCount: 0,
    seesHero: false,
    lastSeen: null,
    openings: 0,
    darkness: 0,
    swing: null,
    lanes: [],
    anchor: null,
    flight: null,
    haul: null,
    whirl: null,
    guardSeconds: FIRST_GUARDS_SECONDS,
    ship: null,
    thrownTo: null,
  };
}

// ---------- waking up, and waiting at the wheel ----------

function sleep(boss: BossEnemy, fight: BossFight) {
  const { hero } = state;
  const isClose = hypot(hero.x - boss.x, hero.y - boss.y) < WAKE_DISTANCE;
  if (!isClose && state.time - fight.startedAt < SLEEP_SECONDS) {
    return;
  }
  fight.gloom!.eyeAngle = angleToHero(boss);
  setBossState(fight, 'walk', 1.6);
  emitRing(boss.x, boss.y, 260, 0.6, ICE_COLOR);
  sounds.toll();
  showMessage(GLOOM.name, GLOOM.hint);
}

/** At the wheel Gloom only waits for the next attack. */
function walk(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  stalk(boss, fight, deltaSeconds);
  if (fight.stateSeconds <= 0) {
    const attack = pickNextAttack(fight, [...ATTACKS_BY_PHASE[fight.phase]]);
    GLOOM_ATTACKS[attack as GloomAttack](boss, fight);
  }
}

/** Goes after the player, or to where they were last seen, or wherever the eye looks. */
function stalk(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  if (fight.phase !== 1) {
    return;
  }
  const gloom = fight.gloom!;
  const target = lastSeenPlace(boss, gloom);
  const distance = hypot(target.x - boss.x, target.y - boss.y) || 1;
  if (distance < ARRIVAL_DISTANCE) {
    gloom.lastSeen = gloom.seesHero ? gloom.lastSeen : null; // nobody here any more
    return;
  }
  const speed = GLOOM.speed * (gloom.lastSeen ? 1 : SEARCHING_SPEED);
  boss.x += ((target.x - boss.x) / distance) * speed * deltaSeconds;
  boss.y += ((target.y - boss.y) / distance) * speed * deltaSeconds;
  boss.walkCycle += deltaSeconds * speed * 0.05;
  keepOnGround(boss, FOOT_RADIUS);
}

/** Gloom tears loose and the wheel breaks, and after that the ship does. */
function startPhase(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  breakHelm();
  dropAnchor(boss, fight);
  Object.assign(gloom, { lanes: [], whirl: null, anchor: { x: boss.x + 60, y: boss.y + 60 } });
  if (fight.phase === SHIP_PHASE) {
    breakLoose(boss, gloom);
  }
  freezeOver(boss, gloom);
}

function breakHelm() {
  const { map } = state;
  const helm = map.obstacles.find(({ kind }) => kind === 'helm');
  if (helm) {
    map.obstacles = map.obstacles.filter((obstacle) => obstacle !== helm);
    refreshWalkable(map, helm, 110);
    state.pathfindingCooldown = 0;
    emitParticles(helm.x, helm.y, '#8a6a4c', 26);
    sounds.blast();
  }
}

// ---------- the ice ----------

/**
 * Only the flame melts it, and only while the eye is not on the player: in its cold light the ice
 * grows back. Whoever steps away loses nothing.
 */
function meltIce(boss: BossEnemy, fight: BossFight, gloom: GloomFight, deltaSeconds: number) {
  const { ice } = boss;
  if (!ice) {
    return;
  }
  if (gloom.seesHero) {
    ice.thaw = Math.max(0, ice.thaw - deltaSeconds / GLOOM.refreezeSeconds);
  } else if (isWarm(boss)) {
    ice.thaw += deltaSeconds / GLOOM.iceSeconds[fight.phase];
  }
  if (ice.thaw >= 1) {
    burstIce(boss, fight, gloom);
  }
}

/** The flame has melted it. Now everything hurts Gloom, for a while. */
function burstIce(boss: BossEnemy, fight: BossFight, gloom: GloomFight) {
  boss.ice = undefined;
  gloom.openings++;
  gloom.seesHero = false;
  gloom.whirl = null;
  if (gloom.ship) {
    Object.assign(gloom.ship, { ram: null, slam: null, switchSeconds: 0 });
  }
  dropAnchor(boss, fight);
  setBossState(fight, 'crash', GLOOM.openSeconds);
  state.bossCrashes++;
  state.screenShake = 14;
  emitRing(boss.x, boss.y, 190, 0.45, ICE_COLOR, true);
  emitRing(boss.x, boss.y, 420, 0.8, DARKNESS_COLOR, true);
  emitParticles(boss.x, boss.y, ICE_COLOR, 30);
  emitParticles(boss.x, boss.y, DARKNESS_COLOR, 24);
  sounds.shieldBreak();
  sounds.slam();
  showMessage('The ice bursts! Hit Gloom now');
}

function updateOpening(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  freezeOver(boss, fight.gloom!);
  startWalking(fight);
}

/** The ice is back, and the player has to start over. */
function freezeOver(boss: BossEnemy, gloom: GloomFight) {
  boss.ice = { thaw: 0, isThick: true };
  boss.burnSeconds = 0;
  gloom.feltCount = 0;
  gloom.lastSeen = null;
  gloom.turnsInSeconds = randomBetween(...SECONDS_BETWEEN_TURNS);
  emitRing(boss.x, boss.y, 150, 0.4, ICE_COLOR, true);
  emitParticles(boss.x, boss.y, ICE_COLOR, 16);
  sounds.freezing();
}

// ---------- the cannons ----------

/** Two volleys: the second one fires where there was room during the first. */
function startBroadside(boss: BossEnemy, fight: BossFight) {
  const gloom = fight.gloom!;
  const middle = alongDeck(lastSeenPlace(boss, gloom));
  const side = random() < 0.5 ? -1 : 1;
  const volleys = [
    [-LANE_SPACING, 0, LANE_SPACING],
    [-LANE_SPACING / 2, LANE_SPACING / 2],
  ];
  volleys.forEach((offsets, volley) => {
    for (const offset of offsets) {
      const along = middle + offset;
      if (Math.abs(along) < DECK_HALF_LENGTH + DECK_HALF_WIDTH * 0.85) {
        gloom.lanes.push({
          along,
          side: volley % 2 ? -side : side,
          secondsLeft: LANE_WARNING_SECONDS + volley * SECONDS_BETWEEN_VOLLEYS,
          totalSeconds: LANE_WARNING_SECONDS,
          blastSeconds: 0,
        });
        addToTally(state.enemyAttacks, 'broadside');
      }
    }
  });
  setBossState(fight, 'broadside', LANE_WARNING_SECONDS);
  sounds.fuse();
}

/** Gloom does not wait for the second volley. */
function updateBroadside(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  stalk(boss, fight, deltaSeconds);
  if (fight.stateSeconds <= 0) {
    startWalking(fight);
  }
}

/** Whether something stands in the way of a cannon. */
export function isInDeckLane({ along }: { along: number }, place: Position, margin = 0) {
  return Math.abs(alongDeck(place) - along) < DECK_LANE_HALF_WIDTH + margin;
}

function updateLanes(gloom: GloomFight, deltaSeconds: number) {
  for (const lane of gloom.lanes) {
    if (lane.blastSeconds > 0) {
      lane.blastSeconds -= deltaSeconds;
      continue;
    }
    lane.secondsLeft -= deltaSeconds;
    if (lane.secondsLeft <= 0) {
      fireAcross(lane);
      if (state.isOver) {
        return;
      }
    }
  }
  gloom.lanes = gloom.lanes.filter(
    ({ secondsLeft, blastSeconds }) => secondsLeft > 0 || blastSeconds > 0,
  );
}

function fireAcross(lane: GloomFight['lanes'][number]) {
  lane.blastSeconds = LANE_BLAST_SECONDS;
  sounds.cannon();
  shakeScreen(9);
  for (const across of [-240, -80, 80, 240]) {
    const { x, y } = placeOnDeck(lane.along, across);
    emitParticles(x, y, across > 0 ? '#ffb04a' : IRON_COLOR, 4);
  }
  const away = placeOnDeck(0, -lane.side);
  for (const enemy of state.enemies) {
    if (!enemy.isBoss && canBeHit(enemy) && isInDeckLane(lane, enemy, enemy.radius)) {
      hitCrew(enemy, 'broadside', away.x, away.y);
    }
  }
  if (isInDeckLane(lane, state.hero, 6)) {
    damageHero(GLOOM.cannonDamage * enemyDamageScale(), 'broadside');
  }
}

// ---------- all together ----------

function updateSurroundings(fight: BossFight, deltaSeconds: number) {
  const { boss, gloom } = fight;
  if (!boss || !gloom || fight.state === 'sleep') {
    return;
  }
  const wanted = Math.min(1, gloom.openings * DARKNESS_PER_BURST);
  gloom.darkness = Math.min(wanted, gloom.darkness + DARKENING * deltaSeconds);
  if (fight.state !== 'crash') {
    if (gloom.ship) {
      updateShipLight(boss, fight, deltaSeconds);
    } else if (!gloom.whirl) {
      updateEye(boss, gloom, deltaSeconds);
    }
    meltIce(boss, fight, gloom, deltaSeconds);
  }
  if (gloom.ship) {
    updateShip(boss, fight, deltaSeconds);
  } else if (fight.phase > 0) {
    updateGuards(boss, gloom, deltaSeconds);
  }
  dragAnchor(boss, gloom, deltaSeconds);
  updateLanes(gloom, deltaSeconds);
}

export const GLOOM_BEHAVIOR: BossBehavior = {
  states: {
    sleep,
    walk,
    swing: updateSwing,
    broadside: updateBroadside,
    throw: updateThrow,
    haul: updateHaul,
    whirl: updateWhirl,
    ram: updateRam,
    sideSlam: updateSideSlam,
    crash: updateOpening,
  },
  touchableStates: ['walk', 'stuck', 'swing', 'broadside', 'throw', 'haul', 'whirl'],
  updateSurroundings,
  startPhase,
  finish: (fight) => {
    letDarknessOut(fight.boss!);
    dropAnchor(fight.boss!, fight);
    Object.assign(fight.gloom!, { lanes: [], whirl: null, seesHero: false, thrownTo: null });
  },
  pickHelper: pickSailor,
};
