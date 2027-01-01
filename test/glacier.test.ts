/** The glacier of the frozen sea: choosing a way, thawing what is in it, and the rewards. */
import { kill, passTime, repeat, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { keysOf } from '../src/core/utils.ts';
import { ENCOUNTERS, REWARDS } from '../src/data/encounters.ts';
import { crackIce, isOnIce, isWater, waterAt } from '../src/world/ice.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { damageEnemy } from '../src/game/combat.ts';
import { startGlacierTrial } from '../src/game/practice.ts';
import { freezeSolid } from '../src/game/thawing.ts';
import { input } from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { TUNING } from '../src/tuning.ts';
import type { EliteEnemy, EncounterId, Glacier, RewardId, RunState } from '../src/types/index.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');

/** All but the one behind the rare gate. */
const ORDINARY_REWARDS = keysOf(REWARDS).filter((id) => id !== 'vanshee');

let run: RunState;
let glacier: Glacier;

beforeEach(() => {
  startTestRun();
  withSeed(3, () => startGlacierTrial('ringer'));
  run = game.state;
  glacier = run.glacier!;
  Object.assign(run, { dialogActions: null, startingPicks: 0, powers: {}, items: {} });
  input.x = 0;
  input.y = 0;
});

function moveHero(place: { x: number; y: number }) {
  Object.assign(run.hero, { x: place.x, y: place.y, slideX: 0, slideY: 0, lastGround: undefined });
}

/** Goes through a gate, with this behind it, and stands in the next chamber. */
function enterChamber(encounter: EncounterId, reward: RewardId = 'gold') {
  const [gate] = glacier.gates;
  Object.assign(gate, { encounter, reward });
  moveHero(gate);
  passTime(1.2);
  assert.equal(glacier.phase, 'digging');
  moveHero(glacier.chambers[glacier.number + 1]);
  passTime(TICK_SECONDS);
  assert.equal(glacier.phase, 'fighting');
}

/** Ends the fight at once. */
function clearChamber() {
  glacier.monstersLeft = 0;
  run.enemies = [];
  passTime(TICK_SECONDS);
}

test('the glacier begins from nothing, and gets harder with every chamber', () => {
  startGlacierTrial('ringer');
  const { state } = game;
  assert.equal(state.level, 1);
  assert.deepEqual(state.evolutions, {});
  assert.ok(state.startingPicks > 0);
  const strengths = [1, 3, 6].map((number) => {
    state.glacier!.number = number;
    return [game.enemyHealthScale(), game.enemyDamageScale()];
  });
  assert.ok(strengths[0][0] < strengths[1][0] && strengths[1][0] < strengths[2][0]);
  assert.ok(strengths[0][1] < strengths[1][1] && strengths[1][1] < strengths[2][1]);
});

test('elites come along, and worse ones deeper in', () => {
  const countElites = (number: number) => {
    startGlacierTrial('ringer');
    run = game.state;
    glacier = run.glacier!;
    Object.assign(run, { dialogActions: null, startingPicks: 0 });
    glacier.number = number;
    glacier.phase = 'choosing';
    enterChamber('grudge');
    return run.enemies.filter(({ elite }) => elite === 'yellow').length;
  };
  assert.equal(countElites(0), 1);
  assert.equal(countElites(3), 2);
});

describe('the gates', () => {
  test('offer different encounters for different rewards', () => {
    const offers = repeat(40, () => {
      startGlacierTrial('ringer');
      return game.state.glacier!.gates;
    });
    for (const gates of offers) {
      assert.equal(gates.length, 2);
      assert.equal(new Set(gates.map(({ encounter }) => encounter)).size, gates.length);
      assert.equal(new Set(gates.map(({ reward }) => reward)).size, gates.length);
    }
    const seen = new Set(offers.flat().map(({ encounter }) => encounter));
    assert.deepEqual([...seen].sort(), ['broadside', 'chest', 'crew', 'grudge']);
    const rewards = new Set(offers.flat().map(({ reward }) => reward));
    assert.deepEqual([...rewards].sort(), ['gold', 'item', 'level', 'power']);
  });

  test('melt only near the flame, and the others are gone after that', () => {
    passTime(2);
    assert.equal(glacier.gates.length, 2);
    assert.ok(glacier.gates.every(({ thaw }) => thaw === 0));
    const [gate] = glacier.gates;
    moveHero(gate);
    passTime(0.5);
    assert.ok(gate.thaw > 0.3);
    assert.equal(glacier.gates[1].thaw, 0);
    passTime(0.8);
    assert.equal(glacier.gates.length, 0);
    assert.equal(glacier.phase, 'digging');
    assert.equal(glacier.reward, gate.reward);
  });

  test('lead to three choices later, and to the Icebreaker at the end', () => {
    const counts: number[] = [];
    while (glacier.number < glacier.chambers.length - 1) {
      counts.push(glacier.gates.length);
      if (glacier.number === glacier.chambers.length - 2) {
        assert.equal(glacier.gates[0].encounter, 'icebreaker');
      }
      const { encounter } = glacier.gates[0];
      enterChamber(encounter === 'vanshee' ? 'crew' : encounter, 'gold');
      if (glacier.encounter === 'chest') {
        glacier.chest!.thaw = 1;
        passTime(TICK_SECONDS);
      }
      clearChamber();
      assert.equal(glacier.phase, 'resting');
      passTime(1.5);
    }
    assert.deepEqual(counts, [2, 3, 3, 3, 3, 1]);
    assert.equal(run.isOver, false, 'the act goes on');
    assert.match(dialogElement.innerHTML, /Choose the way to map 2/);
  });
});

test('healing is only offered in the last three chambers', () => {
  const offersHealing = (number: number) =>
    repeat(60, () => {
      startGlacierTrial('ringer');
      Object.assign(game.state, { dialogActions: null, startingPicks: 0 });
      Object.assign(game.state.glacier!, { number, phase: 'resting', restSeconds: 0 });
      game.state.hero.health = 5; // not even for someone who needs it
      updateGame(TICK_SECONDS);
      return game.state.glacier!.gates.some(({ reward }) => reward === 'heal');
    }).some(Boolean);
  assert.deepEqual([0, 1, 2, 3, 4].map(offersHealing), [false, false, false, true, true]);
});

test('the last chamber always gives back a quarter of health, and the others do not', () => {
  const healedIn = (number: number) => {
    startGlacierTrial('ringer');
    run = game.state;
    glacier = run.glacier!;
    const { maxHealth } = run.totals;
    Object.assign(run, { dialogActions: null, startingPicks: 0, enemies: [] });
    Object.assign(glacier, { number, phase: 'fighting', encounter: 'crew', reward: 'item' });
    Object.assign(glacier, { monstersLeft: 0, gates: [] });
    run.hero.health = maxHealth * 0.3;
    updateGame(TICK_SECONDS);
    assert.equal(glacier.phase, 'resting');
    return run.hero.health / maxHealth - 0.3;
  };
  assert.ok(healedIn(3) < 0.01);
  assert.ok(Math.abs(healedIn(6) - 0.25) < 0.01);
});

test('the tunnel melts in front of the player, and closes behind them', () => {
  const [gate] = glacier.gates;
  moveHero(gate);
  passTime(1.1);
  const { tunnel } = glacier;
  assert.ok(tunnel);
  const dugAtFirst = tunnel.dug;
  assert.ok(dugAtFirst < tunnel.length * 0.5);
  passTime(3);
  assert.ok(tunnel.dug < tunnel.length, 'it waits for the player');
  assert.ok(run.map.ground.length > 1);
  moveHero(glacier.chambers[1]);
  passTime(TICK_SECONDS);
  assert.equal(run.map.ground.length, 1);
  assert.equal(glacier.number, 1);
});

describe('something frozen', () => {
  test('cannot be hurt or do harm until the flame is near, and then wakes up', () => {
    enterChamber('broadside');
    run.enemies = [];
    glacier.monstersLeft = 0;
    run.map.cannons = [];
    const { x, y } = run.hero;
    const far = spawnEnemy('grunt', x + 330, y);
    const near = spawnEnemy('grunt', x + 120, y);
    [far, near].forEach(freezeSolid);
    passTime(0.6);
    assert.ok(near.ice && near.ice.thaw > 0.3);
    [far, near].forEach((enemy) => damageEnemy(enemy, 1e6, {}));
    assert.ok(!far.isDead && !near.isDead, 'not even while it thaws');
    assert.equal(near.x, x + 120, 'it does not move');
    passTime(0.8);
    assert.equal(near.ice, undefined);
    assert.equal(far.ice!.thaw, 0);
    assert.ok(near.x < x + 120, 'and comes for the player');
    damageEnemy(near, 1e6, {});
    assert.equal(near.isDead, true);
  });
});

test('a cannon fires along its lane once it has thawed, and freezes again', () => {
  enterChamber('broadside');
  run.enemies = [];
  glacier.monstersLeft = 1;
  glacier.spawnCooldown = 1e6;
  const [cannon] = run.map.cannons;
  const at = (along: number, across = 0) => ({
    x: cannon.x + cannon.directionX * along - cannon.directionY * across,
    y: cannon.y + cannon.directionY * along + cannon.directionX * across,
  });
  const spawnAt = (place: { x: number; y: number }) =>
    spawnEnemy('grunt', place.x, place.y, { speed: 0 });
  const inLane = spawnAt(at(300));
  const beside = spawnAt(at(300, 200));
  run.map.cannons = [cannon];
  moveHero(at(-20));
  passTime(1);
  assert.ok(cannon.fuseSeconds > 0);
  assert.ok(!inLane.isDead, 'not without a warning');
  passTime(1);
  assert.equal(inLane.isDead, true);
  assert.ok(!beside.isDead);
  assert.ok(cannon.restSeconds > 3);
});

test('the chest only melts near the flame, and everyone who came for it stays', () => {
  enterChamber('chest', 'heal');
  const chest = glacier.chest!;
  moveHero({ x: chest.x + 320, y: chest.y });
  passTime(1);
  assert.equal(chest.thaw, 0);
  moveHero(chest);
  passTime(5);
  assert.ok(chest.thaw > 0.3 && chest.thaw < 0.6);
  assert.ok(run.enemies.length > 10);
  const enemyCount = run.enemies.length;
  chest.thaw = 0.999;
  passTime(0.1);
  assert.equal(glacier.chest, null);
  assert.equal(glacier.phase, 'fighting');
  assert.ok(run.enemies.length >= enemyCount - 2);
  passTime(2);
  assert.ok(run.enemies.length <= enemyCount, 'nobody new comes');
  run.enemies = [];
  passTime(TICK_SECONDS);
  assert.equal(glacier.phase, 'resting');
});

test('a chest that stays shut is no farm: after enough of them, monsters give no XP', () => {
  enterChamber('chest', 'gold');
  const [most] = ENCOUNTERS.chest.xpCount!;
  let xpCount = 0;
  let count = 0;
  for (let second = 0; second < 60; second++) {
    moveHero({ x: glacier.chest!.x + 330, y: glacier.chest!.y });
    passTime(1);
    run.enemies
      .filter(({ elite, ice }) => !elite && !ice)
      .forEach((enemy) => {
        count++;
        xpCount += enemy.xp;
        kill(enemy);
      });
    run.drops = [];
    run.snowHeaps = [];
  }
  assert.ok(count > most * 2, `${count} came, and they do not stop`);
  // the last group may go a little over, and some are worth more than 1
  assert.ok(xpCount < most * 3 && xpCount > most * 0.9, `${xpCount}`);
  const sent = glacier.monstersSent;
  passTime(1);
  assert.ok(glacier.monstersSent > sent);
  assert.ok(run.enemies.filter(({ elite, ice }) => !elite && !ice).every(({ xp }) => xp === 0));
});

describe('rewards', () => {
  test('are the only thing there is besides XP', () => {
    enterChamber('grudge');
    run.drops = [];
    run.totals.gilded = 1;
    spawnPack('yellow', run.hero.x + 200, run.hero.y, { alwaysDropsItem: true });
    [...run.enemies].forEach((enemy) => {
      enemy.ice = undefined;
      kill(enemy);
    });
    assert.ok(run.drops.length > 0);
    assert.ok(run.drops.every(({ kind }) => kind === 'xp'));
  });

  for (const reward of ORDINARY_REWARDS) {
    test(`${REWARDS[reward].name} is given once the chamber is clear`, () => {
      enterChamber('broadside', reward);
      run.gold = 0;
      const { level } = run;
      run.hero.health = 40;
      glacier.monstersLeft = 0;
      run.enemies = [];
      run.pendingLevelUps = 0;
      updateGame(TICK_SECONDS);
      const kinds = run.drops.map(({ kind }) => kind);
      const isGiven: Record<Exclude<RewardId, 'vanshee'>, boolean> = {
        item: kinds.includes('item'),
        gold: kinds.includes('gold'),
        power: run.bonusPicks === 1,
        level: run.level === level + 2,
        heal: run.hero.health > 80,
      };
      for (const id of keysOf(isGiven)) {
        assert.equal(isGiven[id], id === reward, id);
      }
    });
  }
});

describe('the Icebreaker', () => {
  /** One of them on a line with the player, about to charge. */
  function startCharge() {
    enterChamber('icebreaker');
    const { x, y } = glacier.chambers[1];
    run.enemies = [];
    glacier.monstersLeft = 1;
    glacier.spawnCooldown = 1e6;
    run.map.cannons = [];
    moveHero({ x: x - 260, y });
    const pack = spawnPack('yellow', x + 120, y, { yellowKind: 'icebreaker' });
    const icebreaker = run.enemies.find((enemy) => enemy.pack === pack) as EliteEnemy;
    Object.assign(icebreaker, { x: x + 120, y, abilityCooldown: 0, modifiers: [] });
    run.enemies = [icebreaker];
    return { icebreaker, x, y };
  }

  test('charges after a warning, and leaves open water behind', () => {
    const { icebreaker, x, y } = startCharge();
    passTime(0.5);
    assert.equal(icebreaker.charge?.phase, 'aim');
    assert.equal(run.map.iceSpots.length, 0);
    moveHero({ x: x - 200, y: y - 230 });
    icebreaker.charge!.secondsLeft = 0.3;
    icebreaker.charge!.directionX = -1;
    icebreaker.charge!.directionY = 0;
    passTime(1.4);
    assert.ok(run.map.iceSpots.filter(isWater).length >= 3);
    assert.equal(run.hitsTaken['icebreaker charge'], undefined);
  });

  test('crushes its own side as well as the player', () => {
    const { icebreaker, x, y } = startCharge();
    const grunt = spawnEnemy('grunt', x, y, { speed: 0 });
    for (let count = 0; count < 200 && !run.hitsTaken['icebreaker charge']; count++) {
      passTime(TICK_SECONDS);
    }
    assert.equal(run.hitsTaken['icebreaker charge'], 1);
    assert.equal(grunt.isDead, true);
    assert.ok(icebreaker.health > 0);
  });
});

describe('the ice', () => {
  test('is slippery, but holds without an Icebreaker', () => {
    enterChamber('broadside');
    run.enemies = [];
    moveHero(glacier.chambers[1]);
    assert.ok(isOnIce(run.hero));
    passTime(3);
    assert.equal(run.map.iceSpots.length, 0);
    input.x = 1;
    passTime(0.6);
    input.x = 0;
    passTime(0.1);
    assert.ok(Math.hypot(run.hero.slideX, run.hero.slideY) > 90, 'the player glides on');
  });

  test('swallows ordinary monsters where it is broken, and freezes over again', () => {
    enterChamber('broadside');
    run.enemies = [];
    glacier.spawnCooldown = 1e6;
    const { x, y } = glacier.chambers[1];
    moveHero({ x: x + 200, y });
    crackIce({ x, y });
    const grunt = spawnEnemy('grunt', x, y, { speed: 0 });
    passTime(1);
    assert.equal(grunt.isDead, true);
    assert.ok(waterAt({ x, y }));
    passTime(9);
    assert.equal(waterAt({ x, y }), undefined);
  });
});

test('bots never get stuck, and get through with enough upgrades', () => {
  const strong = { damage: 5, health: 5, cooldown: 5, secondWind: 1 };
  const runs = withSeed(4, () =>
    [1, 2, 3].map(() =>
      playRun({ triesGlacier: true, stopsAtStage: 1, damageForgiven: 1, upgrades: strong }),
    ),
  );
  assert.ok(runs.every(({ isFinished }) => isFinished));
  assert.ok(runs.some(({ stage }) => stage === 1));
  assert.ok(runs.every(({ goldKept }) => goldKept === 0));
});

test('every encounter says what it is', () => {
  for (const { name, description } of Object.values(ENCOUNTERS)) {
    assert.ok(name && description.length < 80);
  }
});

describe('the crew in the walls of a tunnel', () => {
  /** Melts the gate of a chamber, and runs through the tunnel without leaving it. */
  function runThroughTunnel(number: number) {
    glacier.number = number;
    glacier.phase = 'choosing';
    Object.assign(glacier.gates[0], { encounter: 'grudge', reward: 'gold', thaw: 0 });
    moveHero(glacier.gates[0]);
    passTime(1.1);
    const tunnel = glacier.tunnel!;
    const inside = new Set<unknown>();
    const chamber = glacier.chambers[number + 1];
    const isOutside = ({ x, y }: { x: number; y: number }) =>
      Math.hypot(x - chamber.x, y - chamber.y) > chamber.radius;
    const isDigging = () => glacier.phase === 'digging';
    for (let along = 60; isDigging(); along += 190 * TICK_SECONDS) {
      const share = along / tunnel.length;
      moveHero({
        x: tunnel.start.x + (tunnel.end.x - tunnel.start.x) * share,
        y: tunnel.start.y + (tunnel.end.y - tunnel.start.y) * share,
      });
      passTime(TICK_SECONDS);
      if (isDigging()) {
        run.enemies.filter(isOutside).forEach((enemy) => inside.add(enemy));
      }
    }
    return { count: inside.size, isOutside };
  }

  test('is not in the first one, so that there is time to learn', () => {
    assert.equal(runThroughTunnel(0).count, 0);
  });

  test('wakes up as the player runs past, and nobody is left behind', () => {
    startGlacierTrial('ringer');
    run = game.state;
    glacier = run.glacier!;
    Object.assign(run, { dialogActions: null, startingPicks: 0, powers: {}, items: {} });
    const { count, isOutside } = withSeed(5, () => runThroughTunnel(2));
    assert.ok(count >= 8 && count <= 14, `${count}`);
    passTime(0.2); // newcomers may begin a step too far out
    assert.equal(run.enemies.filter(isOutside).length, 0, 'or the fight could never end');
    clearChamber();
    assert.equal(glacier.phase, 'resting');
  });
});

test('everything hits harder in the cold, except for fire', () => {
  const inTheCold = game.enemyDamageScale() / game.fireDamageScale();
  assert.ok(Math.abs(inTheCold - TUNING.coldDamage) < 1e-9);
  startTestRun();
  assert.equal(game.enemyDamageScale(), game.fireDamageScale());
});
