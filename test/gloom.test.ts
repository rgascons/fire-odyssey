/** 'One Eye' Gloom: the ice, the eye, the anchor and the cannons, at the wheel, off it, and the whole ship. */
import { hitExactly, kill, repeat, startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { GLOOM } from '../src/data/boss.ts';
import { SWING_REACH } from '../src/enemies/gloom-anchor.ts';
import { SIGHT_HALF_ANGLE } from '../src/enemies/gloom-eye.ts';
import { distanceToHull, HULL_RADIUS, litAngle } from '../src/enemies/gloom-ship.ts';
import { GLOOM_ATTACKS } from '../src/enemies/gloom.ts';
import { spawnEnemy } from '../src/enemies/spawn.ts';
import { canBeHit } from '../src/game/combat.ts';
import { startDeckTrial } from '../src/game/practice.ts';
import { boardShip, finishRun, startFullRun } from '../src/game/run.ts';
import { input } from '../src/game/state.ts';
import { recalculateTotals } from '../src/game/totals.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { BossEnemy, BossFight, GloomFight, GloomShip, RunState } from '../src/types/index.ts';
import { dialogElement } from '../src/ui/dialog.ts';
import { alongDeck, placeOnDeck } from '../src/world/deck-map.ts';
import { distanceToGround } from '../src/world/geometry.ts';
import { playRun } from '../tools/bot/index.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');
const { createEmptyBank, replaceBank } = bankModule;

const NEAR = 120;

let run: RunState;
let fight: BossFight;
let boss: BossEnemy;
let gloom: GloomFight;

/** Puts the player at a distance from Gloom, this far beside where the eye looks. */
function standAt(distance: number, besideEye: number) {
  const angle = gloom.eyeAngle + besideEye;
  const x = boss.x + Math.cos(angle) * distance;
  const y = boss.y + Math.sin(angle) * distance;
  Object.assign(run.hero, { x, y, slideX: 0, slideY: 0, lastGround: undefined });
}

interface TickOptions {
  seconds?: number;
  /** Keeps the player there, compared to the eye. */
  besideEye?: number;
  distance?: number;
  /** Keeps Gloom from starting an attack. */
  isQuiet?: boolean;
}

function tick({ seconds = TICK_SECONDS, besideEye, distance, isQuiet }: TickOptions = {}) {
  for (let time = 0; time < seconds - 1e-6; time += TICK_SECONDS) {
    Object.assign(run, { dialogActions: null, pendingLevelUps: 0, bonusPicks: 0 });
    run.hero.health = run.totals.maxHealth;
    if (besideEye !== undefined) {
      standAt(distance ?? NEAR, besideEye);
    }
    if (isQuiet && fight.state === 'walk') {
      fight.stateSeconds = 9;
    }
    fight.reinforcementCooldown = 9;
    updateGame(TICK_SECONDS);
  }
}

function boardShipInPhase(phase: number) {
  startTestRun();
  startDeckTrial('ringer', phase);
  run = game.state;
  Object.assign(run, { powers: {}, items: {}, dialogActions: null, startingPicks: 0 });
  recalculateTotals(); // without the items, some of which block a hit
  fight = run.bossFight!;
  boss = fight.boss!;
  gloom = fight.gloom!;
  tick({ seconds: 2.7 });
}

beforeEach(() => {
  replaceBank(createEmptyBank());
  input.x = 0;
  input.y = 0;
  boardShipInPhase(0);
});

describe('the deck', () => {
  test('is shut in by its rail, with Gloom at the wheel in the middle', () => {
    assert.equal(fight.state, 'walk');
    assert.deepEqual([boss.x, boss.y], [0, 0]);
    assert.ok(distanceToGround(run.map.ground, run.hero.x, run.hero.y) < -20);
    Object.assign(run.hero, { ...placeOnDeck(0, 700), lastGround: undefined });
    tick();
    assert.ok(distanceToGround(run.map.ground, run.hero.x, run.hero.y) < 0);
  });

  test('has room for the crew, who never stand outside of it', () => {
    fight.reinforcementCooldown = 0;
    Object.assign(run, { dialogActions: null });
    updateGame(TICK_SECONDS);
    const crew = run.enemies.filter((enemy) => enemy !== boss);
    assert.ok(crew.length >= GLOOM.reinforcementGroups[0]);
    assert.ok(crew.every(({ x, y }) => distanceToGround(run.map.ground, x, y) <= 0));
  });
});

describe('the ice', () => {
  test('lets nothing through', () => {
    const { health } = boss;
    hitExactly(boss, 500);
    assert.equal(canBeHit(boss), false);
    assert.equal(boss.health, health);
  });

  test('melts near the flame, out of sight, and then bursts', () => {
    tick({ seconds: 2, besideEye: Math.PI, isQuiet: true });
    const thaw = boss.ice!.thaw;
    assert.ok(thaw > 0.35 && thaw < 0.55, `${thaw}`);
    tick({ seconds: GLOOM.iceSeconds[0] - 1.9, besideEye: Math.PI, isQuiet: true });
    assert.equal(fight.state, 'crash');
    assert.equal(boss.ice, undefined);
    assert.equal(gloom.openings, 1);
    hitExactly(boss, 500);
    assert.equal(boss.health, boss.maxHealth - 500);
  });

  test('stays as it is when the player steps away', () => {
    tick({ seconds: 2, besideEye: Math.PI, isQuiet: true });
    const { thaw } = boss.ice!;
    tick({ seconds: 2, besideEye: Math.PI, distance: 300, isQuiet: true });
    assert.equal(boss.ice!.thaw, thaw);
  });

  test('grows back while the eye is on the player, however close they are', () => {
    boss.ice!.thaw = 0.5;
    tick({ seconds: 2, besideEye: 0, isQuiet: true });
    assert.ok(boss.ice!.thaw < 0.5 - 1.8 / GLOOM.refreezeSeconds);
    assert.ok(run.warmth < 0.7, 'and the flame is weak in its light');
  });

  test('is back after a while, and it gets darker each time', () => {
    for (const openings of [1, 2]) {
      boss.ice!.thaw = 0.999;
      gloom.feltCount = 2;
      tick({ seconds: 0.1, besideEye: Math.PI, isQuiet: true });
      assert.equal(gloom.openings, openings);
      const { darkness } = gloom;
      tick({ seconds: GLOOM.openSeconds + 0.1, besideEye: Math.PI, distance: 300, isQuiet: true });
      assert.ok(gloom.darkness > darkness);
      assert.ok(boss.ice);
      assert.equal(canBeHit(boss), false);
    }
  });
});

describe('the eye', () => {
  test('sees whoever is in front of it, and remembers where they were', () => {
    tick({ besideEye: SIGHT_HALF_ANGLE - 0.1, isQuiet: true });
    assert.equal(gloom.seesHero, true);
    const { lastSeen } = gloom;
    tick({ seconds: 0.5, besideEye: Math.PI, isQuiet: true });
    assert.equal(gloom.seesHero, false);
    assert.deepEqual(gloom.lastSeen, lastSeen);
  });

  test('can be outrun up close, but not from far away', () => {
    const walkingSpeed = 190;
    assert.ok(walkingSpeed / NEAR > GLOOM.trackTurn * 1.3);
    assert.ok(walkingSpeed / 350 < GLOOM.trackTurn);
  });

  test('turns to where the ice gets warm', () => {
    Object.assign(gloom, { turnsInSeconds: 99, lastSeen: null });
    const { x, y } = placeOnDeck(-NEAR, 0);
    gloom.eyeAngle = Math.atan2(y, x) + Math.PI;
    boss.ice!.thaw = 0.34;
    for (let time = 0; time < 2; time += TICK_SECONDS) {
      Object.assign(run.hero, { x, y });
      tick({ isQuiet: true });
      if (gloom.seesHero) {
        break;
      }
    }
    assert.equal(gloom.feltCount, 1);
    assert.equal(gloom.seesHero, true);
  });
});

describe('attacks', () => {
  /** Starts an attack at a place, and returns what the player is hit by where they stand. */
  function attack(id: 'swing' | 'broadside', seconds: number) {
    Object.assign(run, { damageTaken: {}, hitsTaken: {} });
    run.hero.invulnerableSeconds = 0;
    gloom.lastSeen = { x: run.hero.x, y: run.hero.y };
    GLOOM_ATTACKS[id](boss, fight);
    return (besideEye: number, distance = 200) => {
      tick({ seconds, besideEye, distance, isQuiet: true });
      return run.hitsTaken;
    };
  }

  test('the anchor hits once where the player was last seen', () => {
    gloom.turnsInSeconds = 99;
    standAt(200, 0);
    assert.equal(attack('swing', 1.5)(0).anchor, 1);
  });

  test('and misses who has slipped behind Gloom, or is out of reach', () => {
    for (const [besideEye, distance] of [
      [Math.PI, 200],
      [0, SWING_REACH + 30],
    ]) {
      gloom.turnsInSeconds = 99;
      standAt(200, 0);
      assert.equal(attack('swing', 1.5)(besideEye, distance).anchor, undefined);
    }
  });

  test('the second volley fires where there was room during the first', () => {
    standAt(200, 0);
    attack('broadside', 0);
    const middle = alongDeck(run.hero);
    const offsets = gloom.lanes.map(({ along }) => Math.round(along - middle));
    assert.ok(offsets.includes(0));
    assert.ok(offsets.some((offset) => Math.abs(offset) === 108));
    const [first, later] = [gloom.lanes[0], gloom.lanes.at(-1)!];
    assert.ok(later.secondsLeft > first.secondsLeft + 0.5);
  });

  test('the cannons do not spare the crew', () => {
    const place = placeOnDeck(0, 250);
    Object.assign(run.hero, placeOnDeck(-380, 0));
    gloom.lastSeen = place;
    const sailor = spawnEnemy('grunt', place.x, place.y, { speed: 0 });
    GLOOM_ATTACKS.broadside(boss, fight);
    tick({ seconds: 1.3, isQuiet: true });
    assert.equal(sailor.isDead, true);
  });

  test('never take 100 health at once', () => {
    const { anchorDamage, cannonDamage, contactDamage } = GLOOM;
    const { throwDamage, haulDamage, whirlDamage, ramDamage, shellDamage } = GLOOM;
    const worst = Math.max(
      ...[
        anchorDamage,
        cannonDamage,
        contactDamage,
        throwDamage,
        haulDamage,
        whirlDamage,
        ramDamage,
        shellDamage,
      ],
    );
    assert.ok(worst * game.enemyDamageScale() < 95);
  });
});

describe('off the wheel', () => {
  beforeEach(() => boardShipInPhase(1));

  /** Nobody else is there, and nothing is going on. */
  function calmDown() {
    run.enemies = [boss];
    fight.hazards = [];
    Object.assign(gloom, { lanes: [], swing: null, flight: null, haul: null, whirl: null });
    Object.assign(gloom, { guardSeconds: 99, turnsInSeconds: 99 });
    Object.assign(run, { hitsTaken: {}, damageTaken: {} });
    run.hero.invulnerableSeconds = 0;
  }

  test('the wheel breaks as the second phase begins, and the ice is whole again', () => {
    boardShipInPhase(0);
    boss.ice = undefined;
    fight.state = 'crash';
    fight.stateSeconds = 5;
    hitExactly(boss, boss.maxHealth);
    assert.ok(boss.health > 0, 'no hit skips a phase');
    tick();
    assert.equal(fight.phase, 1);
    assert.equal(boss.ice!.thaw, 0);
    assert.ok(run.map.obstacles.every(({ kind }) => kind !== 'helm'));
  });

  test('Gloom comes after the player, but cannot outrun them', () => {
    calmDown();
    Object.assign(fight, { state: 'walk', stateSeconds: 9 });
    Object.assign(boss, placeOnDeck(-300, 0));
    Object.assign(run.hero, { ...placeOnDeck(200, 0), lastGround: undefined });
    gloom.eyeAngle = -Math.PI / 4;
    const before = alongDeck(boss);
    tick({ seconds: 1, isQuiet: true });
    assert.ok(alongDeck(boss) > before + GLOOM.speed * 0.8);
    assert.ok(GLOOM.speed < 190 * 0.7);
  });

  test('two Snuffers stand where the eye cannot see, and new ones come after them', () => {
    calmDown();
    gloom.guardSeconds = 0;
    tick({ isQuiet: true });
    const guards = run.enemies.filter(({ post }) => post);
    assert.deepEqual(
      guards.map(({ kind }) => kind),
      ['snuffer', 'snuffer'],
    );
    tick({ seconds: 5, besideEye: 0.2, distance: 300, isQuiet: true });
    for (const guard of guards) {
      const angle = Math.atan2(guard.y - boss.y, guard.x - boss.x);
      assert.ok(Math.cos(angle - gloom.eyeAngle) < -0.5, 'behind Gloom');
    }
    guards.forEach(kill);
    tick({ seconds: 1, besideEye: 0.2, distance: 300, isQuiet: true });
    assert.equal(run.enemies.filter(({ post }) => post).length, 0);
    tick({ seconds: 6, besideEye: 0.2, distance: 300, isQuiet: true });
    assert.equal(run.enemies.filter(({ post }) => post).length, 2);
  });

  test('the anchor lands where the player was last seen, and comes back past Gloom', () => {
    calmDown();
    Object.assign(boss, { x: 0, y: 0 });
    gloom.lastSeen = placeOnDeck(200, 0);
    GLOOM_ATTACKS.throw(boss, fight);
    assert.equal(fight.hazards.length, 1);
    const hideBehind = () => Object.assign(run.hero, { ...placeOnDeck(-150, 0), slideX: 0 });
    for (let time = 0; time < 1.1; time += TICK_SECONDS) {
      hideBehind();
      tick({ isQuiet: true });
    }
    assert.equal(run.hitsTaken['thrown anchor'], undefined, 'it does not land behind Gloom');
    assert.ok(gloom.haul, 'and then the lane is marked');
    for (let time = 0; time < 1.6; time += TICK_SECONDS) {
      hideBehind();
      tick({ isQuiet: true });
    }
    assert.equal(run.hitsTaken['hauled anchor'], 1);
    assert.equal(gloom.haul, null);
  });

  test('the eye finds everyone as it goes around, once, and a dodge gets through', () => {
    for (const dodges of [false, true]) {
      calmDown();
      boss.ice = { thaw: 0.6, isThick: true };
      const place = { x: boss.x - 250 * Math.cos(gloom.eyeAngle), y: boss.y };
      place.y -= 250 * Math.sin(gloom.eyeAngle);
      GLOOM_ATTACKS.whirl(boss, fight);
      for (let time = 0; time < 2.4; time += TICK_SECONDS) {
        Object.assign(run.hero, place);
        run.hero.dashSeconds = dodges ? 0.1 : 0;
        tick({ isQuiet: true });
      }
      assert.equal(run.hitsTaken['cold eye'], dodges ? undefined : 1);
      assert.equal(boss.ice.thaw < 0.45, !dodges);
      assert.equal(gloom.whirl, null);
    }
  });
});

describe('the ship', () => {
  let ship: GloomShip;

  beforeEach(() => {
    boardShipInPhase(2);
    ship = gloom.ship!;
  });

  /** Keeps the player beside the ship: so far forward, and so far towards its light. */
  function staySide(forward: number, towardsLight: number) {
    const lit = litAngle(ship);
    const x = boss.x + Math.cos(ship.heading) * forward + Math.cos(lit) * towardsLight;
    const y = boss.y + Math.sin(ship.heading) * forward + Math.sin(lit) * towardsLight;
    Object.assign(run.hero, { x, y, slideX: 0, slideY: 0, lastGround: undefined });
  }

  function passBeside(seconds: number, forward: number, towardsLight: number) {
    for (let time = 0; time < seconds; time += TICK_SECONDS) {
      staySide(forward, towardsLight);
      tick({ isQuiet: true });
    }
  }

  /** In the middle of the ice, with nobody else there and nothing going on. */
  function calmDown() {
    run.enemies = [boss];
    fight.hazards = [];
    Object.assign(boss, { x: 0, y: 0 });
    Object.assign(fight, { state: 'walk', stateSeconds: 9 });
    Object.assign(gloom, { swing: null, flight: null, haul: null, lastSeen: null, thrownTo: null });
    Object.assign(ship, { ram: null, slam: null, switchSeconds: 0, surpriseSeconds: 99 });
    Object.assign(run, { hitsTaken: {}, damageTaken: {} });
    run.hero.invulnerableSeconds = 0;
  }

  test('breaks loose, and everyone lands on the open ice', () => {
    assert.equal(fight.phase, 2);
    assert.equal(run.route.tile, 'lake');
    assert.ok(run.map.ice.length > 0);
    assert.ok(distanceToHull(boss, ship, run.hero) > 0, 'the player is not under it');
  });

  test('sails, turns back from the edge, and always leaves room to run past', () => {
    let covered = 0;
    for (let time = 0; time < 30; time += TICK_SECONDS) {
      const { x, y } = boss;
      tick();
      covered += Math.hypot(boss.x - x, boss.y - y);
      const room = run.map.arena!.radius - Math.hypot(boss.x, boss.y) - HULL_RADIUS;
      assert.ok(room > 100, `${room}`);
    }
    assert.ok(covered > 1200, `${covered}`);
    assert.ok(GLOOM.shipSpeed < 190 * 0.65, 'the player can keep up');
  });

  test('sees its lit side, and the ice only melts on the dark one', () => {
    calmDown();
    passBeside(1, 0, HULL_RADIUS + 45);
    assert.equal(gloom.seesHero, true);
    assert.equal(boss.ice!.thaw, 0);
    calmDown();
    passBeside(1, 0, -HULL_RADIUS - 45);
    assert.equal(gloom.seesHero, false);
    assert.ok(boss.ice!.thaw > 0.15);
  });

  test('shells the player for as long as it sees them', () => {
    const countShells = (towardsLight: number) => {
      calmDown();
      ship.shellCooldown = 0;
      let count = 0;
      let known = new Set<object>();
      for (let time = 0; time < 3; time += TICK_SECONDS) {
        staySide(0, towardsLight);
        tick({ isQuiet: true });
        const near = fight.hazards.filter(
          ({ x, y }) => Math.hypot(x - run.hero.x, y - run.hero.y) < 130,
        );
        count += near.filter((shell) => !known.has(shell)).length;
        known = new Set([...known, ...near]);
      }
      return count;
    };
    assert.ok(countShells(200) >= 6);
    assert.equal(countShells(-170), 0, 'and never on the dark side');
  });

  test('changes its lit side when Gloom feels the warmth, and by surprise', () => {
    for (const cause of ['warmth', 'surprise']) {
      calmDown();
      const { side } = ship;
      boss.ice!.thaw = cause === 'warmth' ? 0.55 : 0.1;
      gloom.feltCount = 0;
      ship.surpriseSeconds = cause === 'surprise' ? 0 : 99;
      passBeside(0.3, 0, -HULL_RADIUS - 60);
      assert.equal(ship.side, side, 'not without a warning');
      assert.ok(ship.switchSeconds > 0);
      tick({ seconds: 0.8, isQuiet: true });
      assert.equal(ship.side, -side);
      assert.equal(gloom.seesHero, true);
    }
  });

  test('slams its dark side into whoever runs there, and a dodge gets through', () => {
    for (const dodges of [false, true]) {
      calmDown();
      GLOOM_ATTACKS.sideSlam(boss, fight);
      assert.ok(ship.slam);
      staySide(20, -HULL_RADIUS - 50);
      const { x, y } = run.hero;
      for (let time = 0; time < 1.5; time += TICK_SECONDS) {
        if (ship.slam && ship.slam.secondsLeft > 0) {
          staySide(20, -HULL_RADIUS - 50);
        }
        run.hero.dashSeconds = dodges ? 0.1 : 0;
        tick({ isQuiet: true });
      }
      assert.equal(run.hitsTaken['side slam'], dodges ? undefined : 1);
      assert.ok(Math.hypot(run.hero.x - x, run.hero.y - y) > 40, 'and everyone is pushed away');
    }
  });

  test('rams straight ahead, runs over the crew too, and then is stuck for a while', () => {
    calmDown();
    staySide(300, 0);
    gloom.lastSeen = { x: run.hero.x, y: run.hero.y };
    GLOOM_ATTACKS.ram(boss, fight);
    assert.ok(ship.ram);
    const ahead = (distance: number) => ({
      x: boss.x + Math.cos(ship.heading) * distance,
      y: boss.y + Math.sin(ship.heading) * distance,
    });
    const { x, y } = ahead(330);
    const sailor = spawnEnemy('grunt', x, y, { speed: 0 });
    Object.assign(run.hero, { ...ahead(400), lastGround: undefined });
    for (let time = 0; time < 2.4 && fight.state === 'ram'; time += TICK_SECONDS) {
      tick();
    }
    assert.equal(run.hitsTaken['run over'], 1);
    assert.equal(sailor.isDead, true);
    assert.equal(fight.state, 'stuck');
    tick({ seconds: 1 });
    assert.ok(ship.speed < 30);
  });
});

describe('the end', () => {
  function beatGloom() {
    boardShipInPhase(2);
    boss.ice = undefined;
    kill(boss);
  }

  test('lets the player leave at the bow, and counts for nothing in practice', () => {
    beatGloom();
    assert.equal(fight.isWon, true);
    assert.ok(run.enemies.every((enemy) => enemy.isDead || enemy === boss));
    tick({ seconds: 1.8 });
    const [x, y] = run.map.exit;
    Object.assign(run.hero, { x, y });
    tick();
    assert.equal(run.isOver, true);
    assert.match(dialogElement.innerHTML, /Gloom fell/);
    assert.equal(bankModule.bank.actsBeaten, 1, 'as before');
    assert.equal(bankModule.bank.gold, 0);
  });

  test('counts in a real run, and pays twice the gold', () => {
    replaceBank({ ...createEmptyBank(), actsBeaten: 2, hasFinishedRide: true });
    startFullRun('ringer', 3);
    run = game.state;
    assert.equal(game.isPracticeRun(), false);
    assert.equal(run.glacier!.number, 0, 'it begins in the glacier');
    boardShip();
    Object.assign(run, { dialogActions: null, startingPicks: 0, powers: {} });
    fight = run.bossFight!;
    boss = fight.boss!;
    fight.phase = 2;
    boss.ice = undefined;
    kill(boss);
    assert.equal(bankModule.bank.actsBeaten, 3);
    assert.equal(run.isFirstActWin, true);
    run.gold = 1000;
    finishRun('won');
    assert.equal(bankModule.bank.gold, 2000);
    assert.match(dialogElement.innerHTML, /What the ice held back/);
    assert.match(dialogElement.innerHTML, /200% gold/);
  });

  test('shakes everything for a while, in slow motion at first', () => {
    beatGloom();
    assert.ok(run.slowMotionSeconds > 0.5);
    const shakeAfter = (seconds: number) => {
      tick({ seconds });
      const { screenShake } = run;
      run.screenShake = 0;
      return screenShake;
    };
    run.screenShake = 0;
    const [first, later] = [shakeAfter(0.2), shakeAfter(2.5)];
    assert.ok(first > 20, `${first}`);
    assert.ok(later > 1);
    shakeAfter(2);
    assert.equal(shakeAfter(0.5), 0);
  });

  test('is in reach for bots, who never get stuck in any phase', () => {
    const upgrades = { damage: 3, health: 5, cooldown: 3, secondWind: 1 };
    const runs = repeat(3, () => playRun({ startsOnDeck: true, damageForgiven: 1, upgrades }));
    assert.ok(runs.every(({ isFinished, bossFight }) => isFinished && bossFight!.isWon));
  });
});
