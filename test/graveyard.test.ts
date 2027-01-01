/** The ship graveyard, and act 3 as an act: what comes after the glacier. */
import { kill, passTime, startTestRun, withSeed } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ACTS, OPEN_ACTS } from '../src/data/acts.ts';
import { TILESETS } from '../src/data/tiles.ts';
import { JUMP_SECONDS } from '../src/enemies/ship-crews.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { startGlacierTrial, startAfterGlacier } from '../src/game/practice.ts';
import { completeStage, enterStage, startRun } from '../src/game/run.ts';
import { isWarm } from '../src/game/thawing.ts';
import type { FrozenCannon, RunState } from '../src/types/index.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { HULL_RADIUS } from '../src/world/graveyard.ts';
import { generateMap } from '../src/world/map.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');

const FROZEN_SEA = 3;

let run: RunState;

function choose(action: string) {
  acceptInputAfter(-1);
  chooseAction(action);
}

beforeEach(() => {
  startTestRun();
  withSeed(5, () => startAfterGlacier('ringer', 'graveyard'));
  run = game.state;
  Object.assign(run, { powers: {}, items: {}, dialogActions: null, startingPicks: 0 });
});

describe('the ship graveyard', () => {
  test('has ships in two halves, with a way between them', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const map = withSeed(seed, () => generateMap(false, TILESETS.graveyard));
      const bows = map.obstacles.filter(({ kind }) => kind === 'bow');
      const sterns = map.obstacles.filter(({ kind }) => kind === 'stern');
      assert.equal(bows.length, 8);
      assert.equal(sterns.length, 8);
      bows.forEach((bow, index) => {
        const gap = Math.hypot(bow.x - sterns[index].x, bow.y - sterns[index].y) - HULL_RADIUS * 2;
        assert.ok(gap > 150 && gap < 260, `seed ${seed}: ${gap}`);
      });
    }
  });

  test('has cannons on the ground that point along the path', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const map = withSeed(seed, () => generateMap(false, TILESETS.graveyard));
      assert.ok(map.cannons.length >= 6 && map.cannons.length <= 8);
      for (const { x, y, directionX, directionY } of map.cannons) {
        assert.ok(distanceToGround(map.ground, x, y) < -30, `seed ${seed}`);
        const ahead = distanceToGround(map.ground, x + directionX * 300, y + directionY * 300);
        assert.ok(ahead < 0, `seed ${seed}: it fires over the edge`);
      }
    }
    assert.equal(generateMap(false, TILESETS.mine).cannons.length, 0);
  });

  test('has groups that are locked in ice until the flame comes near', () => {
    const frozen = run.enemies.filter(({ ice }) => ice);
    assert.ok(frozen.length > 0);
    assert.ok(run.enemies.some(({ ice, isAsleep }) => !ice && isAsleep));
    const [enemy] = frozen;
    Object.assign(run.hero, { x: enemy.x - 60, y: enemy.y, lastGround: undefined });
    assert.ok(isWarm(enemy));
    passTime(1.4);
    assert.equal(enemy.ice, undefined);
  });

  /** Somebody right in the lane of a cannon, and nobody else. */
  function placeInLane(cannon: FrozenCannon, along = 220) {
    Object.assign(run, { enemies: [], reserves: 0, roamingPacksLeft: 0 });
    run.map.ships = [];
    const x = cannon.x + cannon.directionX * along;
    const y = cannon.y + cannon.directionY * along;
    return { x, y };
  }

  test('fires a cannon while the player runs past, without stopping', () => {
    const [cannon] = run.map.cannons;
    const { x, y } = placeInLane(cannon);
    const target = spawnEnemy('grunt', x, y, { speed: 0 });
    Object.assign(run.hero, { x: cannon.x, y: cannon.y, lastGround: undefined });
    passTime(0.25);
    assert.ok(cannon.fuseSeconds > 0);
    Object.assign(run.hero, { x: cannon.x - 400 * cannon.directionX, y: cannon.y });
    passTime(1);
    assert.equal(target.isDead, true, 'it does not matter where they are by then');
  });

  test('does not waste a shot when there is nobody to hit', () => {
    const [cannon] = run.map.cannons;
    placeInLane(cannon);
    Object.assign(run.hero, { x: cannon.x, y: cannon.y, lastGround: undefined });
    passTime(1);
    assert.equal(cannon.fuseSeconds, 0);
    assert.equal(cannon.restSeconds, 0);
  });

  test('takes half of what an elite has left, and stuns it', () => {
    const [cannon] = run.map.cannons;
    const { x, y } = placeInLane(cannon);
    spawnPack('yellow', x, y, { yellowKind: 'brute' });
    const elite = run.enemies.find((enemy) => enemy.elite)!;
    run.enemies = [elite];
    Object.assign(elite, { x, y, speed: 0, abilityCooldown: 99, modifiers: [] });
    const { health } = elite;
    Object.assign(run.hero, { x: cannon.x, y: cannon.y, lastGround: undefined });
    passTime(1.25);
    assert.ok(Math.abs(elite.health - health / 2) < 1);
    assert.ok(elite.stunSeconds > 1.5);
  });

  test('has crews who jump down on both sides, once, after a warning', () => {
    const [, ship] = run.map.ships;
    Object.assign(ship, { hasCrew: true, jumpSeconds: 0 });
    run.map.ships = [ship];
    run.enemies = [];
    run.reserves = 0;
    Object.assign(run.hero, { x: ship.x, y: ship.y, lastGround: undefined });
    passTime(JUMP_SECONDS * 0.7);
    assert.ok(ship.jumpSeconds > 0);
    assert.equal(run.enemies.length, 0);
    passTime(JUMP_SECONDS * 0.5);
    // whatever the player wears may have struck back at some of them already
    assert.ok(run.enemies.length + run.kills >= 14);
    assert.equal(ship.hasCrew, false);
    run.enemies = [];
    passTime(1);
    assert.ok(run.enemies.length < 14, 'nobody is left aboard');
  });

  test('has nobody aboard the first ship, where the player arrives', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { ships } = withSeed(seed, () => generateMap(false, TILESETS.graveyard));
      assert.equal(ships.length, 8);
      assert.equal(ships[0].hasCrew, false);
    }
  });

  test('has snow, gold and items like any other map', () => {
    run.enemies = [];
    kill(spawnEnemy('drift', run.hero.x + 300, run.hero.y));
    assert.equal(run.snowHeaps.length, 1);
    Object.assign(run.snowHeaps[0], { x: run.hero.x + 2000 });
    passTime(0.1);
    assert.equal(run.snowHeaps.length, 0, 'snow that is far behind is gone');
    assert.equal(run.glacier, null);
  });
});

describe('act 3', () => {
  test('begins with the glacier, and only picks powers once', () => {
    startGlacierTrial('ringer');
    const { state } = game;
    assert.equal(state.act, FROZEN_SEA);
    assert.ok(state.glacier);
    assert.ok(state.startingPicks > 0);
    Object.assign(state, { startingPicks: 0, dialogActions: null });
    completeStage();
    assert.match(dialogElement.innerHTML, /Choose the way to map 2/);
    choose('1');
    assert.equal(game.state.stage, 1);
    assert.equal(game.state.glacier, null);
    assert.equal(game.state.startingPicks, 0);
    assert.ok(game.state.map.gates.length > 0);
  });

  test('goes on to a camp, another map and then the lake', () => {
    enterStage(1, { tile: 'graveyard' });
    completeStage();
    assert.equal(run.map.isCamp, true);
    enterStage(3, { tile: 'graveyard' });
    assert.equal(run.map.arena, undefined);
    completeStage();
    assert.equal(run.isOver, false);
    assert.ok(run.lake);
  });

  test('gets harder after the glacier, and hits hard everywhere', () => {
    startRun('ringer', FROZEN_SEA);
    const { state } = game;
    state.glacier!.number = 1;
    const atFirst = game.enemyHealthScale();
    state.glacier!.number = 6;
    const atTheEnd = game.enemyHealthScale();
    enterStage(1, { tile: 'graveyard' });
    assert.ok(atFirst < atTheEnd && atTheEnd < game.enemyHealthScale());
  });

  test('opens once the last train has reached the end of its line', () => {
    assert.equal(OPEN_ACTS.length, ACTS.length);
    for (const hasFinishedRide of [false, true]) {
      bankModule.replaceBank({ ...bankModule.createEmptyBank(), actsBeaten: 2, hasFinishedRide });
      assert.equal(bankModule.isActUnlocked(3), hasFinishedRide);
      openNewRun();
      const { innerHTML } = dialogElement;
      assert.match(innerHTML, /The Frozen Sea/);
      assert.equal(/Ride the last train to the end/.test(innerHTML), !hasFinishedRide);
    }
    bankModule.replaceBank({
      ...bankModule.createEmptyBank(),
      actsBeaten: 1,
      hasFinishedRide: true,
    });
    assert.equal(bankModule.isActUnlocked(3), false, 'the Foreman comes first');
  });

  test('can be crossed by bots, who never get stuck', () => {
    const strong = { damage: 5, health: 5, cooldown: 5, secondWind: 1 };
    const { isFinished, stage } = withSeed(2, () =>
      playRun({ startsAfterGlacier: 'graveyard', damageForgiven: 1, upgrades: strong }),
    );
    assert.ok(isFinished);
    assert.ok(stage >= 1);
  });
});
