/** The bosses' numbers. What they do is in enemies/, in a file for each. */
import type { Boss, BossId, LeapType } from '../types/index.ts';

export const BELLRINGER = {
  name: 'The Drowned Bellringer',
  /** For the middle of a sentence. */
  nameInText: 'the Drowned Bellringer',
  sprite: 'boss' as const,
  health: 38000,
  radius: 44,
  /** Size on screen. */
  scale: 1.75,
  speed: 125,
  arenaRadius: 516,
  /** How far from the middle its four columns stand. */
  columnDistance: 306,

  // damage, before it is scaled to the point in the run
  contactDamage: 16,
  arrival: { name: 'boss slam', radius: 135, damage: 24 },
  slamDamage: 24,
  shockwaveDamage: 13,
  chargeDamage: 27,
  bellDamage: 17,
  orbDamage: 10,

  /** Half the width of the safe gap in a shockwave, in radians. */
  shockwaveGap: 0.6,

  // by phase
  /** Seconds he walks between two attacks. */
  walkSeconds: [0.5, 0.4, 0.25],
  /** Seconds he is stuck after an attack. */
  stuckSeconds: [0.65, 0.5, 0.4],
  /** How many slams and charges follow each other. */
  slamCounts: [2, 2, 3],
  chargeCounts: [1, 2, 3],
  /** Shockwaves from the last slam of a chain. The ones before it send one each. */
  lastSlamShockwaves: [1, 2, 2],
  bellCounts: [8, 11, 14],
  orbRingCounts: [2, 3, 3],
  /** How many of the drowned may be in the arena before he stops calling for more. */
  maxReinforcements: [24, 30, 36],
  /** How many climb out together. */
  reinforcementGroups: [8, 11, 14],
  reinforcementInterval: 4,

  /** Seconds he is stunned after running into a column, and the damage he takes meanwhile. */
  crashSeconds: 2.2,
  crashDamageMultiplier: 1.5,

  colors: ['#7fd6c8', '#2f7f78'] as [string, string],
  hint: 'Lure his charge into a column to stun him',
  phaseTexts: ['He rings for the drowned', 'The last toll'] as [string, string],
  farewell: 'The bell falls silent',
};

export const BELLRINGER_SLAM: LeapType = {
  name: 'boss slam',
  windUpSeconds: 0.75,
  airSeconds: 0.42,
  landingRadius: 135,
  height: 170,
};

export const FOREMAN = {
  name: 'The Foreman',
  nameInText: 'the Foreman',
  sprite: 'foreman' as const,
  health: 12000,
  radius: 44,
  scale: 1.75,
  speed: 118,
  arenaRadius: 540,
  hasLamp: true,

  // damage, before it is scaled to the point in the run
  contactDamage: 16,
  arrival: { name: 'drill burst', radius: 135, damage: 24 },
  burstDamage: 26,
  chargeDamage: 29,
  rockDamage: 19,
  collapseDamage: 24,

  // by phase
  walkSeconds: [0.45, 0.35, 0.25],
  stuckSeconds: [0.65, 0.5, 0.4],
  /** How many bursts and charges follow each other. */
  burstCounts: [2, 3, 3],
  chargeCounts: [1, 2, 2],
  rockCounts: [10, 13, 16],
  /** The arena is this large once the floor has collapsed. */
  arenaRadii: [540, 455, 375],
  maxReinforcements: [20, 26, 30],
  reinforcementGroups: [7, 9, 11],
  reinforcementInterval: 4.5,

  /** Seconds he is stunned after falling into a hole, and the damage he takes meanwhile. */
  crashSeconds: 2.4,
  crashDamageMultiplier: 1.5,
  /** Seconds his lamp stays out after a blast of powder, and after falling into a hole. */
  lampOffAfterBlast: 8,
  lampOffAfterFall: 7,

  colors: ['#ffb04a', '#8a735c'] as [string, string],
  hint: 'His lamp casts darkness. Let ironclads blow up in it to put it out',
  phaseTexts: ['The floor gives way', 'The last shift'] as [string, string],
  farewell: 'The dark lamp goes out',
};

/** Out of the ground, where a hole stays behind. */
export const FOREMAN_BURST: LeapType = {
  name: 'drill burst',
  windUpSeconds: 0.85,
  airSeconds: 0,
  landingRadius: 115,
  height: 0,
};

/** From there he jumps clear of the hole. This hurts nobody. */
export const FOREMAN_HOP: LeapType = {
  name: 'hop',
  windUpSeconds: 0,
  airSeconds: 0.36,
  landingRadius: 0,
  height: 90,
};

/** A secret. She waits behind a rare gate in the glacier, and whoever beats her can play her. */
export const VANSHEE = {
  name: 'The Vanshee',
  nameInText: 'the Vanshee',
  sprite: 'vanshee' as const,
  isAlone: true,
  health: 2600,
  radius: 34,
  scale: 1.75,
  speed: 120,
  /** Not used: her arena is a chamber of the glacier. */
  arenaRadius: 430,

  // damage, before it is scaled to the point in the run
  contactDamage: 18,
  arrival: { name: 'frost ring', radius: 0, damage: 0 },
  whisperDamage: 13,
  ringDamage: 25,
  hauntDamage: 29,

  /** Half the width of the safe gap in a ring, in radians. */
  ringGap: 0.55,

  // by phase
  walkSeconds: [0.6, 0.45, 0.3],
  stuckSeconds: [0.7, 0.55, 0.45],
  streamSeconds: [2.8, 3.2, 4],
  /** Radians per second that her stream can turn. Someone close to her is faster than that. */
  streamTurn: [0.82, 1, 0],
  ringCounts: [2, 3, 3],
  echoCounts: [3, 4, 5],
  /** Seconds between two volleys of an echo. */
  volleySeconds: [1.3, 1.15, 1],
  hauntCounts: [1, 1, 2],
  vanishSeconds: 7,
  maxReinforcements: [0, 0, 0],
  reinforcementGroups: [0, 0, 0],
  reinforcementInterval: 99,

  /** Seconds she is stunned after the flame has found her, and the damage she takes meanwhile. */
  crashSeconds: 2,
  crashDamageMultiplier: 1.5,

  colors: ['#cfe9ff', '#8f6fe0'] as [string, string],
  hint: 'You cannot outrun her song. Run around it',
  phaseTexts: ['She has more than one voice', 'The last verse'] as [string, string],
  farewell: 'The song is over',
};

/** The captain of the frozen ship, which fights along in the last phase. */
export const GLOOM = {
  name: '‘One Eye’ Gloom',
  nameInText: '‘One Eye’ Gloom',
  sprite: 'gloom' as const,
  health: 24000,
  radius: 44,
  scale: 1.75,
  /** Once it has left the wheel. */
  speed: 120,
  /** Not used: the deck has a shape of its own. */
  arenaRadius: 630,

  // damage, before it is scaled to the point in the run
  contactDamage: 12,
  arrival: { name: 'anchor', radius: 0, damage: 0 },
  anchorDamage: 20,
  cannonDamage: 17,
  throwDamage: 20,
  haulDamage: 17,
  whirlDamage: 14,
  ramDamage: 22,
  shellDamage: 14,

  /** How fast the ship is, and turns, in radians per second. The player can just keep up. */
  shipSpeed: 108,
  shipTurn: 0.34,
  ramSpeed: 600,

  /** Radians per second that the eye turns: looking around, after someone, and towards warmth. */
  searchTurn: 0.8,
  trackTurn: 1,
  feelTurn: 2.5,

  // by phase
  /** Seconds of warmth until the ice bursts, if nothing interrupts it. */
  iceSeconds: [4.5, 5.5, 4.5],
  walkSeconds: [1.3, 0.8, 1],
  stuckSeconds: [0.5, 0.5, 0.6],
  maxReinforcements: [30, 28, 44],
  reinforcementGroups: [11, 10, 16],
  reinforcementInterval: 3.5,

  /** Seconds in sight of the eye until melted ice is whole again. */
  refreezeSeconds: 9,
  /** Seconds until the ice is back after it has burst. */
  openSeconds: 6,
  crashDamageMultiplier: 1,

  colors: ['#9fd8ee', '#5a3f8a'] as [string, string],
  hint: 'Melt the ice, but stay out of its sight',
  phaseTexts: ['Gloom tears loose from the wheel', 'The ship breaks loose'] as [string, string],
  farewell: 'The darkness gets out',
};

export const BOSSES: Record<BossId, Boss> = {
  bellringer: BELLRINGER,
  foreman: FOREMAN,
  vanshee: VANSHEE,
  gloom: GLOOM,
};
