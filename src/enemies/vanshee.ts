/**
 * The Vanshee, a secret boss in the glacier. The player's flame wakes her, and she fights alone:
 * with a stream of whispers that turns after the player, rings of frost, a dash that leaves whispers
 * hanging in the air, and by vanishing among echoes of herself. Only one of them is silent.
 */
import type { BossAttackId, BossEnemy, BossFight, Echo, Position } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { angleDifference, clamp, hypot, random, randomBetween, TAU } from '../core/utils.ts';
import { VANSHEE } from '../data/boss.ts';
import { emitParticles, emitRing } from '../game/effects.ts';
import { addToTally, enemyDamageScale, state } from '../game/state.ts';
import { showMessage } from '../ui/hud.ts';
import { keepOnGround } from '../world/paths.ts';
import { clampToArena, getArena } from './arena.ts';
import {
  type BossAttack,
  type BossBehavior,
  endCharge,
  FOOT_RADIUS,
  getStuck,
  pickNextAttack,
  rushAlongLine,
  setBossState,
  startWalking,
  updateAim,
} from './boss-moves.ts';
import { pickGapAngle, updateShockwaves } from './shockwaves.ts';

const [PALE, DARK] = VANSHEE.colors;
/** She circles the player about this far away. */
const DRIFT_DISTANCE = 230;

const STREAM_WINDUP = 0.45;
/** The stream begins this far beside the player, in radians, so that there is time to move. */
const STREAM_OFFSET = 1.15;
const STREAM_INTERVAL = 0.075;
/** In the last phase it has several arms, which turn all the way around her. */
const WHEEL_ARMS = 3;
const WHEEL_INTERVAL = 0.12;
const WHEEL_TURN = 0.62;
const WHISPER_SPEED = 235;

const PULSE_WINDUP = 0.75;
const RING_SPEED = 255;
const SECONDS_BETWEEN_RINGS = 0.75;

/** The flame has to be this close to an echo, for this long, to find out whether it is her. */
export const ECHO_REACH = 118;
const ECHO_THAW_SECONDS = 0.45;
const ECHO_SPREAD = 0.55;
const VOLLEY_ANGLES = [-0.22, 0, 0.22];

const HAUNT_SPEED = 780;
const TRAIL_SPACING = 46;
/** The whispers she leaves behind hang there for this long, and then all fly at the player. */
const HANGING_SECONDS = 1.05;

type VansheeAttack = 'stream' | 'pulse' | 'vanish' | 'haunt';

export const VANSHEE_ATTACKS: Record<VansheeAttack, BossAttack> = {
  stream: startStream,
  pulse: startPulse,
  vanish: startVanishing,
  haunt: startHaunt,
};

function startNextAttack(boss: BossEnemy, fight: BossFight) {
  const attacks: BossAttackId[] = ['stream', 'pulse', 'vanish'];
  if (fight.phase > 0) {
    attacks.push('haunt');
  }
  VANSHEE_ATTACKS[pickNextAttack(fight, attacks) as VansheeAttack](boss, fight);
}

function angleToHero({ x, y }: Position) {
  return Math.atan2(state.hero.y - y, state.hero.x - x);
}

function sendWhisper(boss: BossEnemy, from: Position, angle: number, speed = WHISPER_SPEED) {
  state.orbs.push({
    x: from.x + Math.cos(angle) * 24,
    y: from.y + Math.sin(angle) * 24,
    velocityX: Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    secondsLeft: 3.6,
    damage: VANSHEE.whisperDamage * enemyDamageScale(),
    name: 'dark whisper',
    shooter: boss,
    isWhisper: true,
  });
}

// ---------- waking up, and floating around ----------

/** Nothing happens until the flame has melted the ice around her. */
function sleep(boss: BossEnemy, fight: BossFight) {
  if (boss.ice) {
    return;
  }
  setBossState(fight, 'call', 1.3);
  sounds.sing();
  state.screenShake = 9;
  for (const radius of [120, 220, 330]) {
    emitRing(boss.x, boss.y, radius, 0.5, PALE);
  }
  emitParticles(boss.x, boss.y, PALE, 26);
  showMessage(VANSHEE.name, VANSHEE.hint);
}

function drift(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  const distance = hypot(hero.x - boss.x, hero.y - boss.y) || 1;
  const towards = angleToHero(boss);
  const inwards = clamp((distance - DRIFT_DISTANCE) / 80, -1, 1);
  const speed = VANSHEE.speed * (1 + 0.12 * fight.phase) * (boss.slowSeconds > 0 ? 0.75 : 1);
  boss.x += (Math.cos(towards) * inwards - Math.sin(towards) * 0.7) * speed * deltaSeconds;
  boss.y += (Math.sin(towards) * inwards + Math.cos(towards) * 0.7) * speed * deltaSeconds;
  keepOnGround(boss, FOOT_RADIUS);
  clampToArena(boss, getArena().radius - 60);
  if (fight.stateSeconds <= 0) {
    startNextAttack(boss, fight);
  }
}

// ---------- the stream: run around it, and not away from it ----------

function startStream(boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'stream', STREAM_WINDUP + VANSHEE.streamSeconds[fight.phase]);
  fight.spin = random() < 0.5 ? -1 : 1;
  fight.orbAngle = angleToHero(boss) - fight.spin * STREAM_OFFSET;
  fight.streamCooldown = STREAM_WINDUP;
  emitRing(boss.x, boss.y, 70, STREAM_WINDUP, DARK);
  addToTally(state.enemyAttacks, 'dark whisper');
  sounds.sing();
}

function updateStream(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const isWheel = fight.phase === 2;
  if (isWheel) {
    fight.orbAngle += fight.spin * WHEEL_TURN * deltaSeconds;
  } else {
    const most = VANSHEE.streamTurn[fight.phase] * deltaSeconds;
    fight.orbAngle += clamp(angleDifference(angleToHero(boss), fight.orbAngle), -most, most);
  }
  fight.streamCooldown -= deltaSeconds;
  if (fight.streamCooldown <= 0) {
    const armCount = isWheel ? WHEEL_ARMS : 1;
    fight.streamCooldown += isWheel ? WHEEL_INTERVAL : STREAM_INTERVAL;
    for (let arm = 0; arm < armCount; arm++) {
      const sway = isWheel ? 0 : randomBetween(-0.07, 0.07);
      sendWhisper(boss, boss, fight.orbAngle + (arm * TAU) / armCount + sway);
    }
    sounds.whisper();
  }
  if (fight.stateSeconds <= 0) {
    getStuck(fight);
  }
}

// ---------- the pulse: a burst around her, and rings that run on ----------

function startPulse(boss: BossEnemy, fight: BossFight) {
  setBossState(fight, 'pulse', PULSE_WINDUP);
  state.telegraphs.push({
    kind: 'frost',
    enemy: boss,
    x: boss.x,
    y: boss.y,
    radius: 135,
    secondsLeft: PULSE_WINDUP,
    totalSeconds: PULSE_WINDUP,
  });
  sounds.freezing();
}

function updatePulse(boss: BossEnemy, fight: BossFight) {
  if (fight.stateSeconds > 0) {
    return;
  }
  sendRings(boss, fight, VANSHEE.ringCounts[fight.phase]);
  getStuck(fight);
}

function sendRings({ x, y }: Position, fight: BossFight, count: number) {
  let gapAngle = pickGapAngle(x, y, angleToHero({ x, y }), randomBetween(0.3, 0.8));
  for (let index = 0; index < count; index++) {
    fight.shockwaves.push({
      x,
      y,
      radius: 70,
      speed: RING_SPEED,
      delaySeconds: index * SECONDS_BETWEEN_RINGS,
      gapAngle,
      gapHalfWidth: VANSHEE.ringGap,
    });
    gapAngle = pickGapAngle(x, y, gapAngle, 0.75);
  }
  addToTally(state.enemyAttacks, 'frost ring', count);
}

// ---------- vanishing: several of her, and only the real one is silent ----------

function startVanishing(boss: BossEnemy, fight: BossFight) {
  const arena = getArena();
  const count = VANSHEE.echoCounts[fight.phase];
  const firstAngle = random() * TAU;
  const realIndex = Math.floor(random() * count);
  emitParticles(boss.x, boss.y, PALE, 22);
  emitRing(boss.x, boss.y, 110, 0.35, PALE, true);
  fight.echoes = Array.from({ length: count }, (_, index) => {
    const angle = firstAngle + (index * TAU) / count;
    return {
      x: arena.x + Math.cos(angle) * arena.radius * ECHO_SPREAD,
      y: arena.y + Math.sin(angle) * arena.radius * ECHO_SPREAD,
      isReal: index === realIndex,
      thaw: 0,
      cooldown: 0.7 + index * 0.16,
    };
  });
  const { x, y } = fight.echoes[realIndex];
  Object.assign(boss, { x, y, isBuried: true });
  setBossState(fight, 'vanish', VANSHEE.vanishSeconds);
  addToTally(state.enemyAttacks, 'echo');
  sounds.blinking();
  showMessage('Which one is she?', 'Bring your flame to the one who is silent');
}

function updateEchoes(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const { hero } = state;
  for (const echo of [...fight.echoes]) {
    const isLit = hypot(hero.x - echo.x, hero.y - echo.y) < ECHO_REACH;
    echo.thaw = Math.max(0, echo.thaw + (isLit ? deltaSeconds / ECHO_THAW_SECONDS : -deltaSeconds));
    if (echo.thaw >= 1) {
      if (echo.isReal) {
        findVanshee(boss, fight);
        return;
      }
      burstEcho(boss, fight, echo);
    } else if (!echo.isReal) {
      singAtHero(boss, fight, echo, deltaSeconds);
    }
  }
  if (fight.stateSeconds <= 0) {
    // nobody found her, so all of them let go at once
    for (const echo of fight.echoes.filter(({ isReal }) => !isReal)) {
      burstEcho(boss, fight, echo);
    }
    appear(boss, fight);
    startWalking(fight);
  }
}

function singAtHero(boss: BossEnemy, fight: BossFight, echo: Echo, deltaSeconds: number) {
  echo.cooldown -= deltaSeconds;
  if (echo.cooldown > 0) {
    return;
  }
  echo.cooldown = VANSHEE.volleySeconds[fight.phase];
  for (const turn of VOLLEY_ANGLES) {
    sendWhisper(boss, echo, angleToHero(echo) + turn);
  }
  emitRing(echo.x, echo.y, 44, 0.3, DARK);
  sounds.whisper();
}

/** An echo that was only an echo falls apart, and not quietly. */
function burstEcho(boss: BossEnemy, fight: BossFight, echo: Echo) {
  fight.echoes = fight.echoes.filter((other) => other !== echo);
  const count = 11;
  const firstAngle = angleToHero(echo) + Math.PI / count;
  for (let index = 0; index < count; index++) {
    sendWhisper(boss, echo, firstAngle + (index * TAU) / count, WHISPER_SPEED * 0.75);
  }
  emitParticles(echo.x, echo.y, PALE, 14);
  sounds.shatter();
}

function appear(boss: BossEnemy, fight: BossFight) {
  fight.echoes = [];
  boss.isBuried = false;
  emitRing(boss.x, boss.y, 120, 0.35, PALE, true);
  emitParticles(boss.x, boss.y, PALE, 20);
}

function findVanshee(boss: BossEnemy, fight: BossFight) {
  for (const { x, y } of fight.echoes) {
    emitParticles(x, y, PALE, 8);
  }
  appear(boss, fight);
  setBossState(fight, 'crash', VANSHEE.crashSeconds);
  state.bossCrashes++;
  state.screenShake = 12;
  state.orbs = state.orbs.filter(({ shooter }) => shooter !== boss);
  sounds.shieldBreak();
  showMessage('Found her: she takes 50% more damage');
}

// ---------- the haunting: a dash that leaves whispers in the air ----------

function startHaunt(_boss: BossEnemy, fight: BossFight) {
  fight.repeatsLeft = VANSHEE.hauntCounts[fight.phase];
  fight.streamCooldown = 0;
  setBossState(fight, 'aim', 0.95);
  addToTally(state.enemyAttacks, 'boss charge');
  sounds.crouch();
}

function updateHaunt(boss: BossEnemy, fight: BossFight, deltaSeconds: number) {
  const dash = { speed: HAUNT_SPEED, damage: VANSHEE.hauntDamage };
  rushAlongLine(boss, fight, dash, deltaSeconds);
  if (state.isOver) {
    return;
  }
  fight.streamCooldown -= HAUNT_SPEED * deltaSeconds;
  if (fight.streamCooldown <= 0) {
    fight.streamCooldown += TRAIL_SPACING;
    leaveWhisper(boss);
  }
  if (clampToArena(boss, getArena().radius - FOOT_RADIUS) || fight.stateSeconds <= 0) {
    endCharge(fight);
  }
}

function leaveWhisper(boss: BossEnemy) {
  sendWhisper(boss, boss, angleToHero(boss));
  Object.assign(state.orbs.at(-1)!, {
    x: boss.x,
    y: boss.y,
    velocityX: 0,
    velocityY: 0,
    waitSeconds: HANGING_SECONDS,
    secondsLeft: HANGING_SECONDS + 2.6,
  });
}

function comeToRest(fight: BossFight) {
  fight.echoes = [];
}

export const VANSHEE_BEHAVIOR: BossBehavior = {
  states: {
    sleep,
    walk: drift,
    stream: updateStream,
    pulse: updatePulse,
    vanish: updateEchoes,
    aim: updateAim,
    charge: updateHaunt,
  },
  touchableStates: ['walk', 'stream'],
  updateSurroundings: (fight, deltaSeconds) =>
    updateShockwaves(fight, { damage: VANSHEE.ringDamage, name: 'frost ring' }, deltaSeconds),
  startPhase: (_boss, fight) => comeToRest(fight),
  finish: comeToRest,
  // she never calls for anyone
  pickHelper: () => ({ kind: 'grunt' }),
};
