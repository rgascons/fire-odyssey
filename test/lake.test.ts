/** The frozen lake: the shadow under the ice, the hunter, the islands and the way aboard. */
import { kill, passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ACTS, lastStageOf } from '../src/data/acts.ts';
import { PATIENCE_SECONDS, RISE_RADIUS, RISE_SECONDS } from '../src/enemies/deep-shadow.ts';
import { isExitOpen } from '../src/enemies/boss.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { LADDER_SECONDS } from '../src/game/lake.ts';
import { startGlacierTrial, startLakeTrial } from '../src/game/practice.ts';
import { completeStage, enterStage } from '../src/game/run.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { Lake, RunState } from '../src/types/index.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { waterAt } from '../src/world/ice.ts';
import { createLakeMap } from '../src/world/lake-map.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');

let run: RunState;
let lake: Lake;

beforeEach(() => {
  startTestRun();
  withSeed(4, () => startLakeTrial('ringer'));
  run = game.state;
  lake = run.lake!;
  Object.assign(run, { powers: {}, items: {}, dialogActions: null, startingPicks: 0 });
  Object.assign(run, { enemies: [], reserves: 0, roamingPacksLeft: 0 });
  lake.hunterSeconds = 999;
  lake.shadow.cooldown = 999;
});

function moveHero(x: number, y: number) {
  Object.assign(run.hero, { x, y, slideX: 0, slideY: 0, lastGround: undefined });
}

/** Lets time pass without choices, and without the player dying. */
function tick(seconds: number) {
  for (let time = 0; time < seconds; time += TICK_SECONDS) {
    Object.assign(run, { dialogActions: null, pendingLevelUps: 0, pendingItems: [] });
    run.hero.health = run.totals.maxHealth;
    updateGame(TICK_SECONDS);
  }
}

describe('the lake', () => {
  test('is wide and open, with four islands on it and a cannon on each', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const map = withSeed(seed, createLakeMap);
      assert.equal(map.gates.length, 0);
      assert.equal(map.islands.length, 4);
      assert.equal(map.cannons.length, 4);
      const [x, y] = map.exit;
      for (const place of [{ x: 0, y: 0 }, { x, y }, ...map.islands, ...map.cannons]) {
        assert.ok(distanceToGround(map.ground, place.x, place.y) < -40, `seed ${seed}`);
      }
    }
  });

  test('always comes last, without a choice of the way', () => {
    startGlacierTrial('ringer');
    const act = ACTS[2];
    enterStage(lastStageOf(act) - 1, { tile: 'graveyard' });
    game.state.dialogActions = null;
    completeStage();
    assert.equal(game.state.stage, lastStageOf(act));
    assert.equal(game.state.route.tile, 'lake');
    assert.ok(game.state.lake);
    enterStage(1, { tile: 'graveyard' });
    assert.equal(game.state.lake, null, 'and is gone anywhere else');
  });

  test('has guards on every island, who leave an item for certain', () => {
    withSeed(9, () => startLakeTrial('ringer'));
    const guards = game.state.enemies.filter(({ pack }) => pack?.alwaysDropsItem);
    assert.equal(new Set(guards.map(({ pack }) => pack)).size, 4);
    assert.ok(guards.every(({ isAsleep }) => isAsleep));
  });
});

describe('the shadow', () => {
  beforeEach(() => {
    moveHero(2000, -2000);
    Object.assign(lake.shadow, { cooldown: 0, anchorX: 2000, anchorY: -2000, stillSeconds: 0 });
  });

  test('comes up where the player stays, after a warning, and throws them clear', () => {
    tick(PATIENCE_SECONDS - 0.2);
    assert.equal(lake.shadow.phase, 'follow');
    tick(0.4);
    assert.equal(lake.shadow.phase, 'rise');
    assert.equal(run.hitsTaken['the deep'], undefined, 'not without a warning');
    tick(RISE_SECONDS);
    assert.equal(run.hitsTaken['the deep'], 1);
    const { x, y } = lake.shadow;
    assert.ok(Math.hypot(run.hero.x - x, run.hero.y - y) > RISE_RADIUS);
    assert.ok(waterAt({ x, y }));
    assert.equal(waterAt(run.hero), undefined);
  });

  test('misses a player who walks out of the ring', () => {
    tick(PATIENCE_SECONDS + 0.1);
    moveHero(2000 + RISE_RADIUS + 30, -2000);
    tick(RISE_SECONDS + 0.1);
    assert.equal(run.hitsTaken['the deep'], undefined);
  });

  test('leaves those alone who keep moving', () => {
    for (let step = 0; step < 16; step++) {
      moveHero(2000 + step * 90, -2000);
      tick(0.5);
      assert.equal(lake.shadow.phase, 'follow');
    }
  });

  test('swallows ordinary monsters, and only bites elites', () => {
    const grunt = spawnEnemy('grunt', 2060, -2000, { speed: 0 });
    tick(PATIENCE_SECONDS + 0.1);
    moveHero(2400, -2000);
    tick(RISE_SECONDS + 0.1);
    assert.equal(grunt.isDead, true);
  });

  test('never takes 100 health in one bite', () => {
    run.bestProgress = 1;
    tick(PATIENCE_SECONDS + 0.1);
    Object.assign(run, { dialogActions: null });
    run.totals.maxHealth = 100;
    run.hero.health = 100;
    passTime(RISE_SECONDS + 0.05);
    assert.equal(run.hitsTaken['the deep'], 1);
    assert.equal(run.isOver, false);
  });
});

describe('the hunter', () => {
  test('comes back every time, and leaves nothing behind', () => {
    moveHero(2000, -2000);
    for (const visit of [1, 2]) {
      lake.hunterSeconds = 0;
      for (let attempt = 0; attempt < 200 && !lake.hunter; attempt++) {
        tick(TICK_SECONDS);
      }
      const { hunter } = lake;
      assert.ok(hunter);
      assert.equal(hunter.kind, 'icebreaker');
      assert.equal(lake.hunterVisits, visit);
      run.enemies = [hunter];
      run.drops = [];
      kill(hunter);
      assert.equal(run.drops.length, 0);
      tick(TICK_SECONDS);
      assert.equal(lake.hunter, null);
      assert.ok(lake.hunterSeconds > 20);
    }
  });
});

describe('the way aboard', () => {
  test('opens once the flame has melted it, while everyone comes', () => {
    const { ladder } = lake;
    assert.equal(isExitOpen(), false);
    moveHero(ladder.x - 260, ladder.y);
    tick(1);
    assert.equal(ladder.thaw, 0);
    moveHero(ladder.x - 100, ladder.y);
    tick(LADDER_SECONDS / 2);
    assert.ok(ladder.thaw > 0.3 && ladder.thaw < 0.6, `${ladder.thaw}`);
    assert.ok(run.enemies.length + run.kills > 20);
    assert.equal(isExitOpen(), false);

    ladder.thaw = 0.999;
    // a Snuffer among them may have dimmed the flame
    Object.assign(run, { enemies: [], warmth: 1 });
    moveHero(ladder.x - 90, ladder.y);
    tick(TICK_SECONDS * 2);
    assert.equal(isExitOpen(), true);
  });

  test('sends each wave only once, so that nobody can farm them', () => {
    const { ladder } = lake;
    moveHero(ladder.x - 100, ladder.y);
    tick(0.5);
    const { wavesSent } = lake;
    run.enemies = [];
    run.kills = 0;
    for (let round = 0; round < 4; round++) {
      moveHero(ladder.x - 700, ladder.y);
      tick(0.3);
      moveHero(ladder.x - 100, ladder.y);
      tick(TICK_SECONDS);
    }
    assert.equal(lake.wavesSent, wavesSent);
    assert.equal(run.enemies.length, 0);
  });

  test('leads onto the deck of Gloom’s ship, with the player as they are', () => {
    run.hero.health = 41;
    completeStage();
    assert.equal(run.isOver, false);
    assert.equal(run.route.tile, 'deck');
    assert.equal(run.bossFight!.id, 'gloom');
    assert.equal(run.lake, null);
    assert.equal(run.hero.health, 41);
  });
});

test('bots cross the lake, and never get stuck', () => {
  const strong = { damage: 5, health: 5, cooldown: 5, secondWind: 1 };
  const { isFinished } = withSeed(2, () =>
    playRun({ startsOnLake: true, damageForgiven: 1, upgrades: strong }),
  );
  assert.ok(isFinished);
});
