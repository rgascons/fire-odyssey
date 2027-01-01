/** The lighthouse road: lights that the flame brings back, and the night around them. */
import { passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { TILESETS } from '../src/data/tiles.ts';
import { collectLights } from '../src/draw/darkness.ts';
import { isDrinking } from '../src/enemies/snuffers.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { startAfterGlacier } from '../src/game/practice.ts';
import { isWarm } from '../src/game/thawing.ts';
import type { Lighthouse, RunState } from '../src/types/index.ts';
import { openRouteChoice } from '../src/ui/routes.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { LIGHT_RADIUS } from '../src/world/lighthouses.ts';
import { generateMap } from '../src/world/map.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');

let run: RunState;
let house: Lighthouse;

beforeEach(() => {
  startTestRun();
  withSeed(6, () => startAfterGlacier('ringer', 'lighthouses'));
  run = game.state;
  Object.assign(run, { powers: {}, items: {}, dialogActions: null, startingPicks: 0 });
  Object.assign(run, { enemies: [], reserves: 0, roamingPacksLeft: 0 });
  [house] = run.map.lighthouses;
});

function moveHero(x: number, y: number) {
  Object.assign(run.hero, { x, y, lastGround: undefined });
}

/** Lights it without anybody coming, and keeps its beams from turning. */
function lightQuietly() {
  house.isLit = true;
  house.beamAngle = Math.PI / 2;
}

describe('the lighthouse road', () => {
  test('has a dead lighthouse beside every stretch but the first and those with gates', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const map = withSeed(seed, () => generateMap(false, TILESETS.lighthouses));
      assert.equal(map.lighthouses.length, 7);
      for (const { x, y, isLit } of map.lighthouses) {
        assert.equal(isLit, false);
        assert.ok(distanceToGround(map.ground, x, y) < 0, `seed ${seed}`);
        assert.ok(Math.hypot(x, y) > 700, 'not where the player arrives');
      }
    }
    assert.equal(generateMap(false, TILESETS.graveyard).lighthouses.length, 0);
  });

  test('lights one for good as the player passes it', () => {
    passTime(0.1);
    assert.equal(house.isLit, false);
    moveHero(house.x + 200, house.y);
    passTime(1 / 60);
    assert.equal(house.isLit, true);
    moveHero(0, 0);
    passTime(2);
    assert.equal(house.isLit, true);
  });

  test('draws a crowd to every new light, and wakes those who sleep near it', () => {
    const sleeper = spawnEnemy('grunt', house.x + 500, house.y, { isAsleep: true });
    moveHero(house.x + 200, house.y);
    passTime(1 / 60);
    assert.equal(sleeper.isAsleep, false);
    for (let second = 0; second < 6; second++) {
      run.hero.health = run.totals.maxHealth;
      passTime(1);
    }
    assert.ok(run.enemies.length + run.kills >= 20, `${run.enemies.length}`);
  });

  test('never offers the curse of the night, which is there already', () => {
    for (let seed = 1; seed <= 60; seed++) {
      withSeed(seed, () => openRouteChoice(1));
      for (const { tile, curse } of run.routeOffers!) {
        assert.ok(tile !== 'lighthouses' || curse !== 'night', `seed ${seed}`);
      }
    }
  });
});

describe('the light of a lighthouse', () => {
  test('is as warm as the flame', () => {
    const place = { x: house.x + LIGHT_RADIUS - 20, y: house.y };
    assert.equal(isWarm(place), false);
    lightQuietly();
    assert.equal(isWarm(place), true);
    run.snowHeaps = [{ ...place, snow: 2, risingSeconds: 0 }];
    passTime(1);
    assert.equal(run.snowHeaps.length, 0);
  });

  test('keeps Snuffers from the flame', () => {
    moveHero(house.x + 250, house.y);
    const snuffer = spawnEnemy('snuffer', house.x + 420, house.y, { speed: 0 });
    assert.equal(isDrinking(snuffer), true);
    lightQuietly();
    assert.equal(isDrinking(snuffer), false);
  });

  test('burns monsters where its beams are, now and then, and never the player', () => {
    lightQuietly();
    const strong = { speed: 0, health: 1e5, maxHealth: 1e5 };
    const inBeam = spawnEnemy('grunt', house.x, house.y + 300, strong);
    const behind = spawnEnemy('grunt', house.x, house.y - 300, strong);
    const beside = spawnEnemy('grunt', house.x + 300, house.y, strong);
    moveHero(house.x, house.y + 260);
    Object.assign(run.hero, { health: 50 });
    [inBeam, behind, beside].forEach((enemy) => (enemy.contactCooldown = 99));
    passTime(0.1);
    assert.ok(inBeam.health < 1e5);
    assert.ok(behind.health < 1e5, 'there are two of them');
    assert.equal(beside.health, 1e5);
    assert.ok(run.hero.health >= 50);
  });
});

test('no attack hides in the dark', () => {
  const isLit = (x: number, y: number) =>
    collectLights(null).some((light) => Math.hypot(light.x - x, light.y - y) < light.radius * 0.8);
  const { x, y } = run.map.gates[1];
  assert.equal(isLit(x + 400, y), false);
  const icebreaker = spawnEnemy('grunt', x, y);
  icebreaker.charge = {
    phase: 'aim',
    secondsLeft: 0.9,
    directionX: 1,
    directionY: 0,
    distanceLeft: 720,
    chargesLeft: 0,
    alreadyHit: new Set(),
  };
  assert.equal(isLit(x + 400, y), true, 'the lane of an Icebreaker');
  run.snowHeaps = [{ x: x - 500, y, snow: 8, risingSeconds: 0.5 }];
  assert.equal(isLit(x - 500, y), true, 'a giant that is about to get up');
});

test('bots get along the road, and never get stuck', () => {
  const strong = { damage: 5, health: 5, cooldown: 5, secondWind: 1 };
  const { isFinished } = withSeed(3, () =>
    playRun({
      startsAfterGlacier: 'lighthouses',
      stopsAtStage: 2,
      damageForgiven: 1,
      upgrades: strong,
    }),
  );
  assert.ok(isFinished);
});
