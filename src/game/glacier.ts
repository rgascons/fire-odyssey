/**
 * The way through the glacier. In every chamber the player chooses one of a few frozen gates, each
 * with an encounter behind it and a reward for it. The others disappear. Then they melt a tunnel to
 * the next chamber, fight, and choose again.
 *
 * Monsters here leave nothing but XP, because everything else is a reward.
 */
import type {
  Circle,
  EncounterId,
  FrozenGate,
  Glacier,
  GlacierPack,
  HordeKind,
  IceTunnel,
  Position,
  RewardId,
  YellowKind,
} from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { hypot, keysOf, random, randomBetween, takeRandom, TAU } from '../core/utils.ts';
import { ENCOUNTERS, REWARDS } from '../data/encounters.ts';
import { startFrozenBossFight } from '../enemies/boss.ts';
import { HORDE_MIXES } from '../enemies/horde-mixes.ts';
import { spawnNear, spawnPack } from '../enemies/spawn.ts';
import { freeClass, isClassUnlocked } from '../save/bank.ts';
import { logEvent } from '../save/log.ts';
import { showMessage, updateProgressBar } from '../ui/hud.ts';
import {
  createGlacierMap,
  FORWARD,
  melt,
  openChamber,
  planChambers,
  startTunnel,
} from '../world/glacier-map.ts';
import { updatePathfinding } from '../world/paths.ts';
import { emitParticles, emitRing, shakeScreen } from './effects.ts';
import { healWithText } from './healing.ts';
import { makeItem } from './items.ts';
import { gainLevel } from './levels.ts';
import { spawnDrop } from './loot.ts';
import { completeStage } from './run.ts';
import { isPracticeRun, runProgress, state } from './state.ts';
import { freezeSolid, ICE_COLOR, thawChest } from './thawing.ts';

/** How many encounters there are, the last of which is always the Icebreaker. */
const ENCOUNTER_COUNT = 6;
/** How often the Vanshee turns up on the whole way through the glacier. */
const VANSHEE_CHANCE = 1 / 8;
/** She is not behind the first gates, and the last one belongs to the Icebreaker. */
const VANSHEE_CHOICES = ENCOUNTER_COUNT - 2;
/** The same as a chance for each choice of a gate, which is about 3.3%. */
const VANSHEE_CHANCE_PER_CHOICE = 1 - (1 - VANSHEE_CHANCE) ** (1 / VANSHEE_CHOICES);
/** Seconds between the end of her song and the reward. */
const SILENCE_SECONDS = 1.5;
const GATE_SECONDS = 1;
/** How close to a gate the player has to be, and how far apart the gates stand on the wall. */
export const GATE_REACH = 150;
const GATE_DISTANCE = 345;
/** The tunnel melts this far ahead of the player, and this fast at most. */
const TUNNEL_LEAD = 190;
const TUNNEL_SPEED = 420;
/**
 * Where along the way to the middle of the next chamber some of the crew are frozen into the walls,
 * and how many at a time. The tunnel ends at a bit less than half of it.
 */
const CREW_IN_TUNNEL = [0.25, 0.4];
const CREW_IN_WALL: [min: number, max: number] = [4, 8];
const REST_SECONDS = 1.1;

const SPAWN_INTERVAL = 0.45;
const GROUP_SIZE: [min: number, max: number] = [4, 9];
/** Nobody comes out of the wall closer to the player than this. */
const MIN_SPAWN_DISTANCE = 260;
/** The most of these in one group. */
const MAX_IN_GROUP: Partial<Record<HordeKind, number>> = {
  brute: 1,
  acolyte: 1,
  shieldbearer: 2,
  snuffer: 1,
};
const FROZEN_GROUP_SIZE = 8;
/** From this far through the glacier on, its later elites come. */
const LATE_DEPTH = 0.4;

const HEAL_SHARE = 0.45;
/** The share of health that comes back with the last reward, for the map after the glacier. */
const HEAL_SHARE_AT_END = 0.25;
/** Healing is only on offer for this many chambers, the last ones. */
const CHAMBERS_WITH_HEALING = 3;
const LEVELS_PER_REWARD = 2;
const GOLD_PER_PROGRESS = 110;

/** Puts the player into the first chamber of a new glacier. */
export function enterGlacier() {
  const chambers = planChambers(ENCOUNTER_COUNT);
  state.route = { tile: 'glacier' };
  state.map = createGlacierMap(chambers);
  state.enemies = [];
  state.reserves = 0;
  state.roamingPacksLeft = 0;
  state.glacier = {
    phase: 'choosing',
    number: 0,
    chambers,
    gates: [],
    chest: null,
    tunnel: null,
    encounter: null,
    reward: null,
    monstersLeft: 0,
    monstersSent: 0,
    spawnCooldown: 0,
    restSeconds: 0,
    hasExplainedGates: false,
  };
  offerGates(state.glacier);
  updatePathfinding();
  updateProgressBar();
}

/** For practice: right in front of the gate to the Vanshee, as if on the way through. */
export function skipToVanshee(number: number) {
  const { hero, map } = state;
  const glacier = state.glacier!;
  const { x, y } = glacier.chambers[number];
  glacier.number = number;
  openChamber(map, glacier.chambers[number]);
  Object.assign(hero, { x, y, previousX: x, previousY: y, lastGround: undefined });
  offerGates(glacier);
  glacier.gates = [{ ...glacier.gates[1], encounter: 'vanshee', reward: 'vanshee' }];
  updatePathfinding();
  updateProgressBar();
}

/** How much of the glacier is behind the player, from 0 to 1. */
export function glacierProgress({ number, chambers, phase }: Glacier) {
  const cleared = phase === 'choosing' || phase === 'resting' ? number : number - 0.5;
  return Math.max(0, cleared) / (chambers.length - 1);
}

/** Monsters that are left in this chamber, or 0 while they come without end for a chest. */
export function countChamberEnemies({ monstersLeft, chest }: Glacier) {
  return chest ? 0 : monstersLeft + state.enemies.length;
}

/** Everything that only happens in the glacier. Replaces zones, gates and the exit of a map. */
export function updateGlacier(deltaSeconds: number) {
  const { glacier } = state;
  if (!glacier) {
    return;
  }
  switch (glacier.phase) {
    case 'choosing':
      thawGates(glacier, deltaSeconds);
      break;
    case 'digging':
      digTunnel(glacier, deltaSeconds);
      break;
    case 'fighting':
      fight(glacier, deltaSeconds);
      break;
    case 'resting':
      rest(glacier, deltaSeconds);
      break;
  }
}

// ---------- choosing ----------

/** She leaves with the first player who beats her. In practice she always is. */
function isVansheeHere() {
  return isPracticeRun() || !isClassUnlocked('vanshee');
}

/** Different encounters with different rewards. */
function pickOffers(glacier: Glacier): Pick<FrozenGate, 'encounter' | 'reward'>[] {
  const nextNumber = glacier.number + 1;
  if (nextNumber === glacier.chambers.length - 1) {
    return [{ encounter: 'icebreaker', reward: 'item' }];
  }
  const encounters: EncounterId[] = ['crew', 'broadside', 'grudge', 'chest'];
  const isLate = nextNumber >= glacier.chambers.length - CHAMBERS_WITH_HEALING;
  const rewards = keysOf(REWARDS).filter((id) => id !== 'vanshee' && (id !== 'heal' || isLate));
  const count = nextNumber === 1 ? 2 : 3;
  const offers = Array.from({ length: count }, (): Pick<FrozenGate, 'encounter' | 'reward'> => ({
    encounter: takeRandom(encounters),
    reward: takeRandom(rewards),
  }));
  if (nextNumber > 1 && random() < VANSHEE_CHANCE_PER_CHOICE && isVansheeHere()) {
    offers[Math.floor(random() * count)] = { encounter: 'vanshee', reward: 'vanshee' };
  }
  return offers;
}

function offerGates(glacier: Glacier) {
  const chamber = glacier.chambers[glacier.number];
  const next = glacier.chambers[glacier.number + 1];
  const onward = Math.atan2(next.y - chamber.y, next.x - chamber.x);
  const offers = pickOffers(glacier);
  glacier.phase = 'choosing';
  glacier.gates = offers.map((offer, index) => {
    const angle = onward + (index - (offers.length - 1) / 2) * (GATE_DISTANCE / chamber.radius);
    return {
      ...offer,
      x: chamber.x + Math.cos(angle) * (chamber.radius - 8),
      y: chamber.y + Math.sin(angle) * (chamber.radius - 8),
      thaw: 0,
    };
  });
  for (const { x, y } of glacier.gates) {
    emitParticles(x, y, ICE_COLOR, 12);
  }
  if (!glacier.hasExplainedGates) {
    glacier.hasExplainedGates = true;
    showMessage('Choose your way', 'Hold your flame to the ice');
  }
}

/** The gate nearest to the flame melts, and once it has, the others are gone. */
function thawGates(glacier: Glacier, deltaSeconds: number) {
  const { hero } = state;
  const distanceOf = ({ x, y }: FrozenGate) => hypot(x - hero.x, y - hero.y);
  const [nearest] = [...glacier.gates].sort(
    (first, second) => distanceOf(first) - distanceOf(second),
  );
  for (const gate of glacier.gates) {
    const isMelting = gate === nearest && distanceOf(gate) < GATE_REACH;
    if (isMelting && gate.thaw === 0) {
      const { name, description } = ENCOUNTERS[gate.encounter];
      showMessage(name, description);
    }
    const change = isMelting ? deltaSeconds / GATE_SECONDS : -deltaSeconds;
    gate.thaw = Math.min(1, Math.max(0, gate.thaw + change));
    if (gate.thaw >= 1) {
      takeWay(glacier, gate);
      return;
    }
  }
}

function takeWay(glacier: Glacier, gate: FrozenGate) {
  const chamber = glacier.chambers[glacier.number];
  const next = glacier.chambers[glacier.number + 1];
  logEvent('encounter', {
    picked: gate.encounter,
    reward: gate.reward,
    offered: glacier.gates.map(({ encounter, reward }) => `${encounter}: ${reward}`),
    health: Math.round(state.hero.health),
  });
  for (const other of glacier.gates) {
    emitParticles(other.x, other.y, ICE_COLOR, other === gate ? 26 : 12);
  }
  emitRing(gate.x, gate.y, 150, 0.4, ICE_COLOR, true);
  sounds.gate();
  shakeScreen(8);
  glacier.gates = [];
  glacier.encounter = gate.encounter;
  glacier.reward = gate.reward;
  glacier.tunnel = startTunnel(state.map, gate, chamber, next);
  glacier.phase = 'digging';
  glacier.tunnel.crewAt = glacier.number > 0 ? [...CREW_IN_TUNNEL] : [];
  furnishChamber(glacier, next);
  state.pathfindingCooldown = 0;
}

// ---------- the tunnel ----------

/** The ice gives way in front of the player, until they stand in the next chamber. */
function digTunnel(glacier: Glacier, deltaSeconds: number) {
  const { hero, map } = state;
  const tunnel = glacier.tunnel!;
  const next = glacier.chambers[glacier.number + 1];
  const reached = hypot(hero.x - tunnel.start.x, hero.y - tunnel.start.y) + TUNNEL_LEAD;
  if (tunnel.dug < tunnel.length && tunnel.dug < reached) {
    const tip = melt(tunnel, Math.min(reached, tunnel.dug + TUNNEL_SPEED * deltaSeconds));
    if (random() < 0.4) {
      emitParticles(tip.x, tip.y, random() < 0.3 ? '#ffb04a' : ICE_COLOR, 3);
      sounds.crack();
    }
    wakeCrewInWall(tunnel, tip);
  }
  if (hypot(hero.x - next.x, hero.y - next.y) < next.radius - 50) {
    glacier.number++;
    glacier.tunnel = null;
    glacier.phase = 'fighting';
    bringCrewAlong(tunnel, next);
    openChamber(map, next);
    hero.lastGround = undefined;
    for (const drop of state.drops) {
      drop.isPulled = true;
    }
    updatePathfinding();
    beginFight(glacier);
  }
}

/** Some of the crew froze into the walls. The flame wakes them as the player runs past. */
function wakeCrewInWall(tunnel: IceTunnel, tip: Position) {
  const [share] = tunnel.crewAt;
  if (share === undefined || tunnel.dug < tunnel.length * share) {
    return;
  }
  tunnel.crewAt.shift();
  const size = Math.floor(randomBetween(...CREW_IN_WALL));
  for (let index = 0; index < size; index++) {
    freezeSolid(spawnNear(random() < 0.3 ? 'runner' : 'grunt', tip.x, tip.y, 55));
  }
  emitParticles(tip.x, tip.y, ICE_COLOR, 14);
}

/**
 * The tunnel freezes shut behind the player. Whoever was awake makes it into the chamber, and the
 * others stay in the ice, because otherwise the fight there could never end.
 */
function bringCrewAlong({ end, start }: IceTunnel, chamber: Circle) {
  const wayBack = Math.atan2(start.y - end.y, start.x - end.x);
  for (const enemy of state.enemies) {
    if (hypot(enemy.x - chamber.x, enemy.y - chamber.y) < chamber.radius) {
      continue;
    }
    if (enemy.ice) {
      enemy.isDead = true;
    } else {
      enemy.x = chamber.x + Math.cos(wayBack) * (chamber.radius - 30);
      enemy.y = chamber.y + Math.sin(wayBack) * (chamber.radius - 30);
      enemy.lastGround = undefined;
    }
  }
  state.enemies = state.enemies.filter(({ isDead }) => !isDead);
}

// ---------- the encounter ----------

/** How far through the glacier this chamber is, from 0 to 1. */
function depthOf({ chambers }: Glacier, number: number) {
  return (number - 1) / Math.max(1, chambers.length - 2);
}

/** A number that grows from the first chamber to the last. */
function growWithDepth(glacier: Glacier, [first, last]: [first: number, last: number]) {
  return Math.round(first + (last - first) * depthOf(glacier, glacier.number));
}

/** Puts everything into a chamber that is there before the player is. */
function furnishChamber(glacier: Glacier, chamber: Circle) {
  const { frozenGroups, cannonCount } = ENCOUNTERS[glacier.encounter!];
  const firstAngle = random() * TAU;
  for (let group = 0; group < frozenGroups; group++) {
    const angle = firstAngle + (group * TAU) / frozenGroups;
    const distance = chamber.radius * randomBetween(0.42, 0.62);
    freezeGroup(
      chamber.x + Math.cos(angle) * distance,
      chamber.y + Math.sin(angle) * distance,
      FROZEN_GROUP_SIZE,
    );
  }
  state.map.cannons = Array.from({ length: cannonCount }, (_, index) => {
    // on both sides, so that their lanes cross in the middle
    const side =
      FORWARD + (index % 2 ? 0 : Math.PI) + (index - 1) * 0.55 + randomBetween(-0.2, 0.2);
    const aim = side + Math.PI + randomBetween(-0.16, 0.16);
    return {
      x: chamber.x + Math.cos(side) * chamber.radius * 0.84,
      y: chamber.y + Math.sin(side) * chamber.radius * 0.84,
      directionX: Math.cos(aim),
      directionY: Math.sin(aim),
      thaw: 0,
      fuseSeconds: 0,
      restSeconds: 0,
      blastSeconds: 0,
    };
  });
  glacier.chest = glacier.encounter === 'chest' ? { x: chamber.x, y: chamber.y, thaw: 0 } : null;
}

/** Only runners and grunts at first, like at the beginning of every act. */
function pickKind({ number }: Glacier) {
  return HORDE_MIXES.frozen.pickAmbush(random(), number > 1);
}

function freezeGroup(x: number, y: number, size: number) {
  const kind = pickKind(state.glacier!);
  const specialCount = Math.min(size, MAX_IN_GROUP[kind] ?? size);
  for (let index = 0; index < size; index++) {
    freezeSolid(spawnNear(index < specialCount ? kind : 'grunt', x, y, 62));
  }
}

function beginFight(glacier: Glacier) {
  const { name, description, monsterCount } = ENCOUNTERS[glacier.encounter!];
  glacier.monstersLeft = growWithDepth(glacier, monsterCount);
  glacier.monstersSent = 0;
  glacier.spawnCooldown = 0.6;
  showMessage(name, description);
  sounds.gate();
  sendElites(glacier);
  if (glacier.encounter === 'vanshee') {
    startFrozenBossFight('vanshee', glacier.chambers[glacier.number]);
  }
}

function pickYellowKind(pack: GlacierPack, kinds: YellowKind[]) {
  if (pack === 'blue') {
    return undefined;
  }
  return pack === 'yellow' ? takeRandom(kinds) : pack;
}

/** The deeper the chamber, the worse the company. */
function sendElites(glacier: Glacier) {
  const isLate = depthOf(glacier, glacier.number) > LATE_DEPTH;
  const [early, late] = ENCOUNTERS[glacier.encounter!].elites;
  const yellowKinds: YellowKind[] = ['brute', 'hauler', ...(isLate ? ['icebreaker' as const] : [])];
  for (const pack of isLate ? late : early) {
    const { x, y } = pickSpawnPlace(glacier);
    spawnPack(pack === 'blue' ? 'blue' : 'yellow', x, y, {
      modifierCount: pack === 'icebreaker' ? 1 : 2,
      yellowKind: pickYellowKind(pack, yellowKinds),
    });
    emitParticles(x, y, ICE_COLOR, 18);
  }
}

/** Somewhere along the wall, but not right beside the player. */
function pickSpawnPlace({ chambers, number }: Glacier) {
  const { hero } = state;
  const chamber = chambers[number];
  const place = { x: chamber.x, y: chamber.y };
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = random() * TAU;
    place.x = chamber.x + Math.cos(angle) * (chamber.radius - 40);
    place.y = chamber.y + Math.sin(angle) * (chamber.radius - 40);
    if (hypot(place.x - hero.x, place.y - hero.y) > MIN_SPAWN_DISTANCE) {
      break;
    }
  }
  return place;
}

/** Whether monsters who come now still give XP. Otherwise a chest that stays shut would be a farm. */
export function hasXpLeft(glacier: Glacier) {
  const { xpCount } = ENCOUNTERS[glacier.encounter ?? 'crew'];
  return !xpCount || glacier.monstersSent < growWithDepth(glacier, xpCount);
}

function sendMonsters(glacier: Glacier, deltaSeconds: number) {
  glacier.spawnCooldown -= deltaSeconds;
  if (glacier.spawnCooldown > 0 || glacier.monstersLeft === 0) {
    return;
  }
  glacier.spawnCooldown = SPAWN_INTERVAL;
  const { crowdSize } = ENCOUNTERS[glacier.encounter!];
  const present = state.enemies.filter(({ ice, elite }) => !ice && !elite).length;
  const wanted = Math.min(
    glacier.monstersLeft,
    growWithDepth(glacier, crowdSize) - present,
    Math.floor(randomBetween(...GROUP_SIZE)),
  );
  if (wanted <= 0) {
    return;
  }
  const givesXp = hasXpLeft(glacier);
  glacier.monstersLeft -= wanted;
  glacier.monstersSent += wanted;
  if (givesXp && !hasXpLeft(glacier)) {
    showMessage('Nothing more to learn here', 'Those who still come give no XP');
  }
  const { x, y } = pickSpawnPlace(glacier);
  const kind = pickKind(glacier);
  const specialCount = Math.min(wanted, MAX_IN_GROUP[kind] ?? wanted);
  for (let index = 0; index < wanted; index++) {
    spawnNear(index < specialCount ? kind : 'grunt', x, y, 45, givesXp ? {} : { xp: 0 });
  }
  emitParticles(x, y, ICE_COLOR, 8);
}

function fight(glacier: Glacier, deltaSeconds: number) {
  if (glacier.encounter === 'vanshee') {
    listenForSilence(glacier);
    return;
  }
  sendMonsters(glacier, deltaSeconds);
  if (glacier.chest) {
    if (thawChest(glacier, deltaSeconds)) {
      openChest(glacier);
    }
  } else if (glacier.monstersLeft === 0 && state.enemies.length === 0) {
    clearChamber(glacier);
  }
}

/** Once the boss has fallen, the chamber is a chamber again. */
function listenForSilence(glacier: Glacier) {
  const { bossFight, map, time } = state;
  if (bossFight?.isWon && time > bossFight.endedAt + SILENCE_SECONDS) {
    map.arena = undefined;
    state.bossFight = null;
    clearChamber(glacier);
  }
}

/** Nobody new comes once the chest is open, but the player still has to deal with everyone else. */
function openChest(glacier: Glacier) {
  const { x, y } = glacier.chest!;
  logEvent('chestOpened', { monsters: glacier.monstersSent });
  glacier.chest = null;
  glacier.monstersLeft = 0;
  emitRing(x, y, 240, 0.5, '#ffd23f', true);
  emitParticles(x, y, '#ffd23f', 24);
  sounds.evolve();
  showMessage('The chest is open', 'Now get rid of the rest');
}

// ---------- the reward ----------

function clearChamber(glacier: Glacier) {
  glacier.phase = 'resting';
  glacier.restSeconds = REST_SECONDS;
  state.map.cannons = [];
  glacier.chest = null;
  state.snowHeaps = [];
  state.orbs = [];
  state.telegraphs = [];
  state.firePatches = state.firePatches.filter(({ isFriendly }) => isFriendly);
  for (const drop of state.drops) {
    drop.isPulled = true;
  }
  shakeScreen(5);
  giveReward(glacier.reward!);
  if (glacier.number === glacier.chambers.length - 1) {
    healWithText(state.totals.maxHealth * HEAL_SHARE_AT_END, 'end of the glacier');
    showMessage(REWARDS[glacier.reward!].name, 'Your reward, and some health');
  }
}

function giveReward(reward: RewardId) {
  const { hero, totals } = state;
  const { name, color } = REWARDS[reward];
  showMessage(name, 'Your reward');
  emitRing(hero.x, hero.y, 170, 0.5, color, true);
  emitParticles(hero.x, hero.y, color, 22);
  switch (reward) {
    case 'item':
      spawnDrop({ kind: 'item', item: makeItem(true) }, hero.x + 60, hero.y - 60);
      break;
    case 'power':
      state.bonusPicks++;
      break;
    case 'heal':
      healWithText(totals.maxHealth * HEAL_SHARE, 'reward');
      sounds.item();
      break;
    case 'level':
      for (let count = 0; count < LEVELS_PER_REWARD; count++) {
        gainLevel();
      }
      break;
    case 'vanshee':
      meetVanshee();
      break;
    case 'gold': {
      const amount = GOLD_PER_PROGRESS * (1 + runProgress()) * totals.gold;
      spawnDrop({ kind: 'gold', amount: Math.round(amount) }, hero.x + 60, hero.y - 60);
      break;
    }
  }
}

/** She comes along from the next run on. In practice she only leaves an item. */
function meetVanshee() {
  const { hero } = state;
  spawnDrop({ kind: 'item', item: makeItem(true) }, hero.x + 60, hero.y - 60);
  sounds.evolve();
  if (isPracticeRun()) {
    showMessage('The Vanshee nods at you', 'In a real run, she would join you now');
    return;
  }
  freeClass('vanshee');
  state.freedClass = 'vanshee';
  logEvent('freed', { classId: 'vanshee' });
  showMessage('The Vanshee joins you', 'You can play her from your next run on');
}

function rest(glacier: Glacier, deltaSeconds: number) {
  glacier.restSeconds -= deltaSeconds;
  if (glacier.restSeconds > 0) {
    return;
  }
  glacier.encounter = null;
  glacier.reward = null;
  if (glacier.number === glacier.chambers.length - 1) {
    completeStage();
    return;
  }
  offerGates(glacier);
}
