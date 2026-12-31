/** The Vanshee: the gate she waits behind, her fight, what beating her brings, and her power. */
import { kill, passTime, repeat, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { VANSHEE } from '../src/data/boss.ts';
import { MAX_POWER_RANK } from '../src/data/powers.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { VANSHEE_ATTACKS } from '../src/enemies/vanshee.ts';
import { canBeHit, damageEnemy, damageHero } from '../src/game/combat.ts';
import { startGlacierTrial, startVansheeTrial } from '../src/game/practice.ts';
import { finishRun, startRun } from '../src/game/run.ts';
import { input } from '../src/game/state.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { BossEnemy, BossFight, Glacier, RunState } from '../src/types/index.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');
const { createEmptyBank, isClassUnlocked, replaceBank } = bankModule;

let run: RunState;
let glacier: Glacier;
let fight: BossFight;
let boss: BossEnemy;

function moveHero({ x, y }: { x: number; y: number }) {
  Object.assign(run.hero, { x, y, slideX: 0, slideY: 0, lastGround: undefined });
}

function tick(seconds = TICK_SECONDS) {
  for (let time = 0; time < seconds; time += TICK_SECONDS) {
    Object.assign(run, { dialogActions: null, pendingLevelUps: 0, bonusPicks: 0 });
    run.hero.health = run.totals.maxHealth;
    updateGame(TICK_SECONDS);
  }
}

/** Goes through her gate, and stands far away from her. */
function enterHerChamber() {
  startTestRun();
  startVansheeTrial('ringer');
  run = game.state;
  Object.assign(run, { powers: {}, items: {}, dialogActions: null, startingPicks: 0 });
  glacier = run.glacier!;
  moveHero(glacier.gates[0]);
  tick(1.1);
  const { x, y, radius } = glacier.chambers[glacier.number + 1];
  moveHero({ x: x - radius + 60, y });
  tick();
  fight = run.bossFight!;
  boss = fight.boss!;
}

function wakeHer() {
  boss.ice = undefined;
  tick(1.4);
}

beforeEach(() => {
  replaceBank(createEmptyBank());
  input.x = 0;
  input.y = 0;
  enterHerChamber();
});

describe('her gate', () => {
  const countGates = (rounds: number) =>
    repeat(rounds, () => {
      startGlacierTrial('ringer');
      Object.assign(game.state, { dialogActions: null, startingPicks: 0 });
      Object.assign(game.state.glacier!, { number: 2, phase: 'resting', restSeconds: 0 });
      updateGame(TICK_SECONDS);
      return game.state.glacier!.gates.filter(({ encounter }) => encounter === 'vanshee').length;
    });

  test('is there for about one choice in thirty, and never twice', () => {
    const counts = countGates(1000);
    const share = counts.filter(Boolean).length / counts.length;
    assert.ok(share > 0.012 && share < 0.06, `${share}`);
    assert.ok(counts.every((count) => count <= 1));
  });
});

describe('her fight', () => {
  test('waits until the flame has woken her', () => {
    tick(3);
    assert.equal(fight.state, 'sleep');
    assert.equal(canBeHit(boss), false);
    assert.equal(run.orbs.length, 0);
    moveHero({ x: boss.x + 100, y: boss.y });
    tick(1.3);
    assert.equal(boss.ice, undefined);
    assert.equal(fight.state, 'call');
    assert.equal(canBeHit(boss), true);
  });

  test('is hers alone, through all three phases', () => {
    wakeHer();
    for (const phase of [1, 2]) {
      boss.isBuried = false;
      fight.echoes = [];
      Object.assign(fight, { state: 'stuck', stateSeconds: 1, chargeAngle: null });
      damageEnemy(boss, 1e9, { isRaw: true });
      tick();
      assert.equal(fight.phase, phase);
    }
    assert.ok(run.enemies.every((enemy) => enemy === boss));
  });

  test('has a stream that someone close to her can outrun', () => {
    wakeHer();
    const { x, y } = glacier.chambers[glacier.number];
    Object.assign(boss, { x, y });
    moveHero({ x: x + 120, y });
    VANSHEE_ATTACKS.stream(boss, fight);
    const spin = fight.spin;
    for (let time = 0; time < 2.5; time += TICK_SECONDS) {
      const angle = spin * (180 / 120) * time;
      moveHero({ x: x + Math.cos(angle) * 120, y: y + Math.sin(angle) * 120 });
      tick();
    }
    assert.ok(run.orbs.length > 10);
    assert.equal(run.hitsTaken['dark whisper'], undefined);
  });

  test('hides her among echoes, and only she is silent', () => {
    wakeHer();
    run.orbs = [];
    moveHero(glacier.chambers[glacier.number]);
    VANSHEE_ATTACKS.vanish(boss, fight);
    assert.equal(fight.echoes.length, VANSHEE.echoCounts[0]);
    assert.equal(fight.echoes.filter(({ isReal }) => isReal).length, 1);
    assert.equal(canBeHit(boss), false);
    const real = fight.echoes.find(({ isReal }) => isReal)!;
    tick(1.15);
    const isNearReal = run.orbs.some(({ x, y }) => Math.hypot(x - real.x, y - real.y) < 60);
    assert.ok(run.orbs.length >= 3);
    assert.equal(isNearReal, false);

    const wrong = fight.echoes.find(({ isReal }) => !isReal)!;
    moveHero(wrong);
    tick(0.6);
    assert.ok(!fight.echoes.includes(wrong));
    assert.equal(fight.state, 'vanish', 'the fight goes on');

    moveHero({ x: real.x + 70, y: real.y });
    tick(0.6);
    assert.equal(fight.state, 'crash');
    assert.equal(fight.echoes.length, 0);
    assert.equal(canBeHit(boss), true);
  });

  test('comes back by itself if nobody finds her', () => {
    wakeHer();
    moveHero(glacier.chambers[glacier.number]);
    VANSHEE_ATTACKS.vanish(boss, fight);
    fight.stateSeconds = 0.01;
    tick(0.1);
    assert.equal(fight.echoes.length, 0);
    assert.equal(boss.isBuried, false);
  });

  test('leaves whispers in the air that fly at the player a moment later', () => {
    wakeHer();
    run.orbs = [];
    fight.phase = 1;
    VANSHEE_ATTACKS.haunt(boss, fight);
    tick(1.3);
    const hanging = run.orbs.filter(({ waitSeconds }) => waitSeconds);
    assert.ok(hanging.length > 2);
    assert.ok(hanging.every(({ velocityX, velocityY }) => velocityX === 0 && velocityY === 0));
    tick(1.2);
    assert.ok(hanging.every(({ velocityX, velocityY }) => Math.hypot(velocityX, velocityY) > 200));
  });
});

test('nothing she does kills a healthy player in one hit', () => {
  const { whisperDamage, ringDamage, hauntDamage, contactDamage } = VANSHEE;
  glacier.number = 5; // the last chamber she can be in
  for (const damage of [whisperDamage, ringDamage, hauntDamage, contactDamage]) {
    Object.assign(run, { isOver: false });
    Object.assign(run.hero, { health: 100, invulnerableSeconds: 0 });
    run.totals.maxHealth = 100;
    damageHero(damage * game.enemyDamageScale(), 'test', boss);
    assert.ok(run.hero.health > 0, `${damage}`);
    passTime(0);
    run.time += 1;
  }
});

describe('beating her', () => {
  function beatHer() {
    wakeHer();
    fight.phase = 2;
    boss.isBuried = false;
    kill(boss);
    tick(1.7);
  }

  test('lets the player go on, with an item, but unlocks nothing in practice', () => {
    beatHer();
    assert.equal(run.bossFight, null);
    assert.equal(run.map.arena, undefined);
    assert.equal(glacier.phase, 'resting');
    assert.ok(run.drops.some(({ kind }) => kind === 'item') || run.pendingItems.length > 0);
    assert.equal(isClassUnlocked('vanshee'), false);
    tick(1.5);
    assert.equal(glacier.phase, 'choosing');
  });

  test('makes her a class for good in a real run, and closes her gate', () => {
    const { actsBeaten } = bankModule.bank;
    run.record.startedFrom = 'start';
    assert.equal(game.isPracticeRun(), false);
    beatHer();
    assert.equal(isClassUnlocked('vanshee'), true);
    assert.equal(bankModule.bank.actsBeaten, actsBeaten, 'she is not the boss of an act');
    finishRun('died');
    assert.match(dialogElement.innerHTML, /New: the Vanshee/);
  });

  test('takes a while even for bots, who never get stuck in there', () => {
    const strong = { damage: 3, health: 5, cooldown: 3, secondWind: 1 };
    const runs = repeat(3, () =>
      playRun({ meetsVanshee: true, stopsAtStage: 1, damageForgiven: 1, upgrades: strong }),
    );
    assert.ok(runs.every(({ isFinished }) => isFinished));
    assert.ok(runs.some(({ stage }) => stage === 1));
  });
});

describe('whispers', () => {
  function startSong(powers: RunState['powers']) {
    startTestRun();
    startRun('vanshee', 2);
    run = game.state;
    Object.assign(run, { powers, enemies: [], startingPicks: 0, items: {} });
  }

  test('never stop, are weak, and hardly push', () => {
    startSong({ whispers: 1 });
    const enemy = spawnEnemy('grunt', 160, 0, { speed: 0, health: 1e6, maxHealth: 1e6 });
    passTime(3);
    const hits = (run.damageDealt.whispers ?? 0) / 4.45;
    assert.ok(hits > 14, `${hits}`);
    assert.ok(enemy.x < 200);
  });

  test('come in more streams at higher ranks', () => {
    const countAt = (rank: number) => {
      startSong({ whispers: rank });
      spawnEnemy('grunt', 300, 0, { speed: 0 });
      passTime(TICK_SECONDS);
      return run.shots.length;
    };
    assert.deepEqual([1, 4, MAX_POWER_RANK].map(countAt), [1, 2, 3]);
  });

  test('pour out of frozen monsters once they have become the Keening', () => {
    startSong({ whispers: 5, frost: 1 });
    run.evolutions = { whispers: true };
    const strong = { speed: 0, health: 1e6, maxHealth: 1e6 };
    const singer = spawnEnemy('grunt', 90, 0, strong);
    const listeners = [0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
      const angle = (index * Math.PI) / 4;
      return spawnEnemy('grunt', 90 + Math.cos(angle) * 185, Math.sin(angle) * 185, strong);
    });
    const isFar = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y) > 190;
    passTime(0.5);
    assert.ok(singer.song);
    assert.ok(singer.stunSeconds > 0);
    assert.ok(
      listeners.filter(isFar).every(({ song }) => !song),
      'too far away for the pulse',
    );
    passTime(1);
    assert.ok(run.damageDealt.keening > 0);
  });
});

test('Glass winter shatters whoever dies frozen', () => {
  startTestRun();
  startRun('winterling', 2);
  run = game.state;
  Object.assign(run, { powers: { frost: 5 }, evolutions: { frost: true }, enemies: [] });
  run.startingPicks = 0;
  const strong = { speed: 0, health: 1e6, maxHealth: 1e6 };
  const enemy = spawnEnemy('grunt', 90, 0, strong);
  passTime(0.2);
  assert.ok(enemy.stunSeconds > 0 && enemy.slowSeconds > 0, 'frozen, and slowed as well');
  kill(enemy);
  assert.equal(run.shots.filter(({ isIceShard }) => isIceShard).length, 5);
});
