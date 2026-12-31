/** The crews of the frozen sea: Drifts with their snow, and Snuffers. */
import { kill, passTime, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { GIANT_SNOW, RISING_SECONDS } from '../src/enemies/drifts.ts';
import { SNUFF_SECONDS } from '../src/enemies/snuffers.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { canBeHit } from '../src/game/combat.ts';
import { rechargeFactor } from '../src/game/powers.ts';
import { startGlacierTrial } from '../src/game/practice.ts';
import { WARMTH_RADIUS, warmthRadius } from '../src/game/thawing.ts';
import type { HordeKind, RunState } from '../src/types/index.ts';

const game = await import('../src/game/state.ts');

let run: RunState;

/** In the first chamber, with nothing in it and nobody on the way. */
beforeEach(() => {
  startTestRun();
  startGlacierTrial('ringer');
  run = game.state;
  Object.assign(run, { powers: {}, items: {}, startingPicks: 0, dialogActions: null, enemies: [] });
  run.glacier!.gates = [];
  Object.assign(run.hero, { x: -210, y: 0 });
});

function place(kind: HordeKind, x: number, y = 0, details = {}) {
  return spawnEnemy(kind, x, y, { speed: 0, ...details });
}

function dropDrifts(count: number, x = 120) {
  for (let index = 0; index < count; index++) {
    kill(place('drift', x + (index % 3) * 34, Math.floor(index / 3) * 34 - 40));
  }
  run.enemies = [];
}

const giants = () => run.enemies.filter(({ kind }) => kind === 'snowGiant');
const snow = () => run.snowHeaps.reduce((sum, heap) => sum + heap.snow, 0);

describe('Drifts', () => {
  test('leave snow where they fall, and nobody else does', () => {
    kill(place('grunt', 100));
    assert.equal(run.snowHeaps.length, 0);
    kill(place('drift', 100));
    assert.equal(snow(), 1);
  });

  test('become a giant if there are enough of them in one place', () => {
    dropDrifts(GIANT_SNOW);
    assert.equal(giants().length, 0);
    passTime(4);
    assert.equal(giants().length, 1);
    assert.equal(run.snowHeaps.length, 0, 'all of it got up');
  });

  test('stay snow if there are too few, or if they are far apart', () => {
    dropDrifts(GIANT_SNOW - 1);
    passTime(8);
    assert.equal(giants().length, 0);
    run.snowHeaps = [
      { x: 200, y: 0, snow: 4, risingSeconds: 0 },
      { x: -20, y: 200, snow: 4, risingSeconds: 0 },
    ];
    passTime(4);
    assert.equal(run.snowHeaps.length, 2);
  });

  test('melt near the flame, even while a giant is about to get up', () => {
    run.snowHeaps = [{ x: 150, y: 0, snow: GIANT_SNOW, risingSeconds: 0 }];
    passTime(RISING_SECONDS * 0.5);
    assert.ok(run.snowHeaps[0].risingSeconds > 0);
    Object.assign(run.hero, { x: 60, y: 0 });
    passTime(3);
    assert.equal(giants().length, 0);
    assert.equal(run.snowHeaps.length, 0);
  });
});

describe('a snow giant', () => {
  test('shrinks near the flame, but does not die from that alone', () => {
    const giant = place('snowGiant', 100, 0, { abilityCooldown: 99 });
    passTime(1);
    assert.equal(giant.health, giant.maxHealth);
    const { scale } = giant;
    for (let seconds = 0; seconds < 20; seconds++) {
      Object.assign(run.hero, { x: 0, y: 0, health: 1e6 });
      Object.assign(giant, { x: 100, y: 0, leap: null, abilityCooldown: 99 });
      passTime(1);
    }
    assert.equal(giant.health, 1);
    assert.ok(giant.scale < scale * 0.7);
  });

  test('leaves no snow', () => {
    kill(place('snowGiant', 100));
    assert.equal(run.snowHeaps.length, 0);
  });
});

describe('Snuffers', () => {
  test('dim the flame while they are near, and only then', () => {
    const snuffer = place('snuffer', 60);
    passTime(1);
    assert.ok(warmthRadius() < WARMTH_RADIUS * 0.7);
    kill(snuffer);
    passTime(1);
    assert.equal(warmthRadius(), WARMTH_RADIUS);
  });

  test('slow down powers while they drink from the flame, and give it back at once', () => {
    const usual = rechargeFactor();
    const snuffer = place('snuffer', 60);
    passTime(1);
    assert.ok(rechargeFactor() > usual * 1.35);
    assert.ok(run.explained.has('snuffer'), 'and the first of a run is explained');
    kill(snuffer);
    assert.equal(rechargeFactor(), usual);

    const second = place('snuffer', 60);
    const third = place('snuffer', 60, 40);
    passTime(1);
    kill(second);
    assert.ok(rechargeFactor() > usual, 'not while another one is still at it');
    kill(third);
    assert.equal(rechargeFactor(), usual);
  });

  test('do not wait long before they begin', () => {
    const wounded = place('brute', 160, 60);
    wounded.health *= 0.5;
    const snuffer = place('snuffer', 130);
    passTime(1.4);
    assert.ok(snuffer.snuffSeconds);
  });

  test('freeze the wounded again after a warning, but each of them only once', () => {
    const wounded = place('brute', 160, 60);
    wounded.health *= 0.5;
    const healthy = place('brute', 160, -60);
    const snuffer = place('snuffer', 130, 0, { abilityCooldown: 0 });
    passTime(SNUFF_SECONDS * 0.6);
    assert.ok(snuffer.snuffSeconds);
    assert.equal(canBeHit(wounded), true, 'not without a warning');
    passTime(SNUFF_SECONDS * 0.6);
    assert.equal(canBeHit(wounded), false);
    assert.equal(canBeHit(healthy), true);

    wounded.ice = undefined;
    snuffer.abilityCooldown = 0;
    passTime(SNUFF_SECONDS + 0.5);
    assert.equal(canBeHit(wounded), true);
  });

  test('lose hold of everyone they froze when they die', () => {
    const wounded = place('brute', 160, 60);
    wounded.health *= 0.5;
    const snuffer = place('snuffer', 130, 0, { abilityCooldown: 0 });
    passTime(SNUFF_SECONDS + 0.3);
    assert.ok(wounded.ice);
    kill(snuffer);
    assert.equal(wounded.ice, undefined);
  });

  test('have to begin again if the flame reaches them in time', () => {
    const wounded = place('brute', 160, 60);
    wounded.health *= 0.5;
    const snuffer = place('snuffer', 130, 0, { abilityCooldown: 0 });
    passTime(0.6);
    assert.ok(snuffer.snuffSeconds);
    Object.assign(run.hero, { x: 60, y: 0 });
    passTime(1.2);
    assert.equal(snuffer.snuffSeconds, undefined);
    assert.equal(wounded.ice, undefined);
  });

  test('come out once there is nobody left to hide behind', () => {
    Object.assign(run.glacier!, { monstersLeft: 0 });
    const snuffer = place('snuffer', 30, 0, { speed: 90, abilityCooldown: 99 });
    passTime(1);
    assert.ok(snuffer.x < 0, 'it walks at the player');

    const other = place('snuffer', 30, 100, { speed: 90, abilityCooldown: 99 });
    [0, 1, 2].forEach((index) => place('grunt', 200, index * 50 - 50));
    Object.assign(run.hero, { x: -100, y: 100 });
    passTime(1);
    assert.ok(other.x > 30, 'with company it keeps its distance');
  });
});
