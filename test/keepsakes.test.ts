/** Keepsakes: how tickets unlock them, and what each of them changes in a run. */
import {
  hitExactly,
  kill,
  passTime,
  repeat,
  setAddress,
  startTestRun,
  withFixedRandom,
} from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { KeepsakeId, Keepsakes } from '../src/types/index.ts';
import { keysOf } from '../src/core/utils.ts';
import { CLASSES } from '../src/data/classes.ts';
import { describeKeepsake, KEEPSAKES, keepsakeRankPrice } from '../src/data/keepsakes.ts';
import { POWERS } from '../src/data/powers.ts';
import { STATION_NAMES } from '../src/data/waves.ts';
import { spawnEnemy, spawnPack } from '../src/enemies/spawn.ts';
import { damageHero } from '../src/game/combat.ts';
import { startDodge } from '../src/game/dodge.ts';
import { neededRank, readyEvolutions } from '../src/game/evolutions.ts';
import { healWithText } from '../src/game/healing.ts';
import {
  bringKeepsakes,
  collectTicket,
  practiceBag,
  purseMultiplier,
} from '../src/game/keepsakes.ts';
import { spawnDrop } from '../src/game/loot.ts';
import { freePowerSlots } from '../src/game/power-pool.ts';
import { rechargeFactor } from '../src/game/powers.ts';
import { createBustedBuild, createSampleBuild, startPractice } from '../src/game/practice.ts';
import { startRide } from '../src/game/ride.ts';
import { finishRun, startFullRun } from '../src/game/run.ts';
import { boardStowaway, stowawayRank } from '../src/game/stowaway.ts';
import { recalculateTotals } from '../src/game/totals.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openClassChoice } from '../src/ui/classes.ts';
import { openHelpScreen } from '../src/ui/help.ts';
import { openKeepsakeScreen } from '../src/ui/keepsakes.ts';
import { openLevelUp } from '../src/ui/levelup.ts';
import { openPauseScreen } from '../src/ui/pause.ts';
import { openStartScreen } from '../src/ui/start.ts';

const bankModule = await import('../src/save/bank.ts');
const game = await import('../src/game/state.ts');
const { createEmptyBank, replaceBank, ticketsLeft, unlockKeepsake } = bankModule;

const ALL_IDS = keysOf(KEEPSAKES);

function startWith(keepsakes: Keepsakes, act = 1) {
  const run = startTestRun({ act });
  bringKeepsakes(keepsakes);
  run.powers = {};
  return run;
}

function choose(action: string) {
  acceptInputAfter(-1);
  chooseAction(action);
}

beforeEach(() => {
  practiceBag.length = 0;
  replaceBank(createEmptyBank());
});

describe('every keepsake', () => {
  test('says something else at each rank', () => {
    for (const id of ALL_IDS) {
      const texts = [1, 2, 3].map((rank) => describeKeepsake(id, rank));
      assert.equal(new Set(texts).size, 3, id);
    }
  });

  test('works in a whole run together with any others', () => {
    for (const id of ALL_IDS) {
      const run = startWith({ [id]: 3 }, 2);
      run.powers = { bolt: 3, scythes: 2 };
      spawnPack('yellow', 150, 0);
      passTime(4);
      assert.equal(run.isOver, false, id);
    }
  });
});

describe('tickets', () => {
  test('are found once per class and station', () => {
    const run = startTestRun();
    run.classId = 'ringer';
    assert.match(collectTicket(STATION_NAMES[0]), /A ticket!/);
    assert.match(collectTicket(STATION_NAMES[0]), /already has the ticket/);
    assert.equal(ticketsLeft(), 1);
    assert.match(collectTicket(STATION_NAMES[1]), /second/);
    run.classId = 'delver';
    assert.match(collectTicket(STATION_NAMES[0]), /A ticket!/);
    assert.equal(ticketsLeft(), 3);
    assert.equal(run.ticketsEarned, 3);
  });

  test('are not found in practice, where every ride still is', () => {
    startRide('ringer');
    assert.match(collectTicket(STATION_NAMES[0]), /Practice earns no tickets/);
    assert.equal(ticketsLeft(), 0);
  });

  test('from four classes are enough for all twelve', () => {
    assert.equal(ALL_IDS.length, 12);
    assert.ok(STATION_NAMES.length * 4 >= ALL_IDS.length);
    assert.ok(keysOf(CLASSES).length > 4, 'so nobody needs every class');
  });

  test('unlock a keepsake for good, and the first three come along', () => {
    const { bank } = bankModule;
    unlockKeepsake('loadedDice');
    assert.deepEqual(bank.keepsakes, {}, 'not without a ticket');
    bank.stationsReached = { ringer: 3, delver: 1 };
    for (const id of ['loadedDice', 'hourglass', 'ramsHorn', 'fatPurse'] as const) {
      unlockKeepsake(id);
    }
    assert.equal(ticketsLeft(), 0);
    assert.equal(bank.keepsakes.fatPurse, 1);
    assert.deepEqual(bank.packedKeepsakes, ['loadedDice', 'hourglass', 'ramsHorn']);
  });

  test('are announced at the end of the run', () => {
    startTestRun();
    collectTicket(STATION_NAMES[0]);
    finishRun('died');
    assert.match(dialogElement.innerHTML, /You found a ticket/);
    choose('k');
    assert.match(dialogElement.innerHTML, /1 ticket, /);
    choose('g');
    assert.match(dialogElement.innerHTML, /The flame leaves you/);
  });
});

describe('the shelf', () => {
  test('stays a secret until the first ticket', () => {
    startTestRun();
    replaceBank({ ...createEmptyBank(), gold: 10 });
    openStartScreen();
    assert.doesNotMatch(dialogElement.innerHTML, /Keepsakes/);
    openClassChoice(() => {});
    assert.doesNotMatch(dialogElement.innerHTML, /Keepsakes/);

    bankModule.bank.stationsReached = { ringer: 1 };
    openStartScreen();
    assert.match(dialogElement.innerHTML, /Keepsakes, 1 ticket to use/);
  });

  test('is explained under How to play, but not before the first ticket', (context) => {
    startTestRun();
    replaceBank(createEmptyBank());
    const openHelp = () => {
      openHelpScreen(openStartScreen);
      return dialogElement.innerHTML;
    };
    assert.doesNotMatch(openHelp(), /Keepsakes/);
    bankModule.bank.stationsReached = { ringer: 1 };
    assert.match(openHelp(), /<dt>Keepsakes/);
    replaceBank(createEmptyBank());
    setAddress(context, '?practice');
    assert.match(openHelp(), /<dt>Keepsakes/, 'in practice they are all there to try');
  });

  test('unlocks, improves and packs, and a fourth has to wait', () => {
    startTestRun();
    const { bank } = bankModule;
    bank.stationsReached = { ringer: 3, delver: 1 };
    bank.gold = keepsakeRankPrice(2) + 5;
    openKeepsakeScreen(openStartScreen);
    for (const id of ['stowaway', 'lodestone', 'hourglass', 'fatPurse']) {
      choose(`unlock:${id}`);
    }
    choose('improve:stowaway');
    assert.equal(bank.keepsakes.stowaway, 2);
    assert.equal(bank.gold, 5);
    choose('improve:stowaway');
    assert.equal(bank.keepsakes.stowaway, 2, 'not without the gold');

    choose('pack:fatPurse');
    assert.ok(!bank.packedKeepsakes.includes('fatPurse'));
    choose('pack:hourglass');
    choose('pack:fatPurse');
    assert.deepEqual(bank.packedKeepsakes, ['stowaway', 'lodestone', 'fatPurse']);
  });

  test('can be opened for practice from the cheats', (context) => {
    startTestRun();
    setAddress(context, '?practice');
    openStartScreen();
    choose('c');
    choose('keepsakes');
    assert.match(dialogElement.innerHTML, /In practice they are all free/);
    choose('pack:stowaway');
    choose('g');
    assert.match(dialogElement.innerHTML, /<h2>Cheats/, 'and back again');
    assert.deepEqual(practiceBag, ['stowaway']);
  });

  test('is free in practice, and changes nothing outside of it', () => {
    startTestRun();
    openClassChoice(() => {}, { isPractice: true });
    choose('k');
    assert.match(dialogElement.innerHTML, /In practice they are all free/);
    choose('pack:crackedBell');
    choose('g');
    assert.match(dialogElement.innerHTML, /Cracked bell/);
    assert.deepEqual(bankModule.bank.packedKeepsakes, []);

    startRide('ringer');
    assert.deepEqual(game.state.keepsakes, { crackedBell: 1 });
    startFullRun('lamplighter', 1);
    assert.deepEqual(game.state.keepsakes, {});
  });

  test('lets a full run begin with what was packed, and the pause screen shows it', () => {
    const { bank } = bankModule;
    bank.keepsakes = { crackedBell: 2, lodestone: 1 };
    bank.packedKeepsakes = ['crackedBell'];
    startFullRun('lamplighter', 1);
    const { state } = game;
    assert.deepEqual(state.keepsakes, { crackedBell: 2 });
    assert.deepEqual(state.record.keepsakes, { crackedBell: 2 });
    assert.equal(state.hero.health, 50);
    openPauseScreen();
    assert.match(dialogElement.innerHTML, /90% more damage/);
  });

  test('costs no more for a rank than one good run brings back', () => {
    assert.ok(keepsakeRankPrice(2) < keepsakeRankPrice(3));
    assert.ok(keepsakeRankPrice(3) <= 4000);
  });
});

describe('the Stowaway', () => {
  test('is another class, whose power the player does not have', () => {
    const run = startTestRun({ act: 2 });
    bringKeepsakes({ stowaway: 1 });
    const ghosts = repeat(60, () => {
      boardStowaway();
      const { startingPower } = CLASSES[run.stowaway!.classId];
      assert.ok(!run.powers[startingPower]);
      return run.stowaway!.classId;
    });
    assert.ok(new Set(ghosts).size > 3);
    assert.ok(!ghosts.includes('canary'));
  });

  test('fits a practice build, even one that has every power', () => {
    practiceBag.push('stowaway');
    repeat(12, () => {
      startPractice(createSampleBuild(true, 'ringer', 2), true, 2);
      const { state } = game;
      assert.ok(!state.powers[CLASSES[state.stowaway!.classId].startingPower]);
    });
    startPractice(createBustedBuild('ringer', 2), true, 2);
    assert.notEqual(game.state.stowaway!.classId, 'ringer');
    passTime(0.5);
  });

  test('only brings powers of the act', () => {
    const run = startWith({ stowaway: 1 });
    const ghosts = repeat(60, () => {
      boardStowaway();
      return run.stowaway!.classId;
    });
    assert.ok(ghosts.every((id) => (POWERS[CLASSES[id].startingPower].firstAct ?? 1) === 1));
  });

  test('fights with every power it can have, and follows the player', () => {
    for (const classId of ['lamplighter', 'reaper', 'winterling', 'ringer', 'sapper', 'delver']) {
      const run = startWith({ stowaway: 1 }, 2);
      run.stowaway!.classId = classId as 'reaper';
      const enemy = spawnEnemy('brute', 70, 0, { speed: 0, health: 1e6, maxHealth: 1e6 });
      for (let count = 0; count < 5; count++) {
        // kegs only go off when somebody touches them, and scythes circle farther out
        run.stowaway!.x = enemy.x - (classId === 'reaper' ? 83 : 25);
        run.stowaway!.y = enemy.y;
        passTime(1);
      }
      assert.ok(enemy.health < 1e6, classId);
    }
    const run = startWith({ stowaway: 1 });
    run.hero.x = 150;
    run.stowaway!.x = -400;
    passTime(3);
    assert.ok(Math.abs(run.stowaway!.x - run.hero.x) < 90);
  });

  test('gets better with the level of the player', () => {
    const run = startWith({ stowaway: 1 });
    assert.equal(stowawayRank(), 1);
    run.level = 13;
    assert.equal(stowawayRank(), 3);
    run.level = 99;
    assert.equal(stowawayRank(), 8);
  });
});

describe('Loaded dice', () => {
  test('exchange a choice of powers, as often as their rank', () => {
    const run = startWith({ loadedDice: 2 });
    run.level = 2;
    run.pendingLevelUps = 1;
    openLevelUp();
    const first = run.choices!;
    choose('r');
    const second = run.choices!;
    assert.equal(second.length, 3);
    assert.ok(second.every((id) => !first.includes(id)));
    choose('r');
    assert.equal(run.rerollsLeft, 0);
    assert.doesNotMatch(dialogElement.innerHTML, /Roll the dice/);
    const last = run.choices!;
    choose('r');
    assert.equal(run.choices, last, 'no more');
    choose('1');
    assert.equal(keysOf(run.powers).length, 1);
  });

  test('exchange stats too, and are there again on the next level', () => {
    const run = startWith({ loadedDice: 1 });
    run.level = 3;
    run.pendingLevelUps = 1;
    withFixedRandom(0.5, openLevelUp);
    const first = run.choices!;
    withFixedRandom(0.5, () => choose('r'));
    assert.ok(run.choices!.every((id) => !first.includes(id)));
    choose('1');
    run.pendingLevelUps = 1;
    openLevelUp();
    assert.equal(run.rerollsLeft, 1);
  });

  test('still offer something when there is nothing else', () => {
    const run = startWith({ loadedDice: 1 }, 2);
    run.powers = { bolt: 1, scythes: 1, frost: 1, chain: 8, kegs: 8 };
    run.level = 2;
    run.pendingLevelUps = 1;
    openLevelUp();
    choose('r');
    assert.deepEqual([...run.choices!].sort(), ['bolt', 'frost', 'scythes']);
  });
});

test('Perfect timing makes every power ready, but not all the time', () => {
  const run = startWith({ perfectTiming: 1 });
  const dodgeThrough = () => {
    run.powerCooldowns = { bells: 2 };
    run.hero.dashSeconds = 0.1;
    run.hero.hasDodgedHit = false;
    damageHero(5, 'test');
    return run.powerCooldowns.bells;
  };
  assert.equal(dodgeThrough(), undefined);
  assert.equal(dodgeThrough(), 2);
  run.time += 7;
  assert.equal(dodgeThrough(), undefined);
});

describe('Sixth finger', () => {
  const powers = { bells: 5, chain: 1, bolt: 1, frost: 1, smoke: 1 };

  test('makes room for more powers in the mines, for a price at first', () => {
    for (const [rank, slots, evolvesAt] of [
      [1, 1, 6],
      [2, 1, 5],
      [3, 2, 5],
    ]) {
      const run = startWith({ sixthFinger: rank }, 2);
      run.powers = { ...powers };
      assert.equal(freePowerSlots(), slots);
      assert.equal(neededRank(), evolvesAt);
      assert.equal(readyEvolutions().includes('bells'), evolvesAt === 5);
    }
  });

  test('has no price where there never was a limit', () => {
    startWith({ sixthFinger: 1 });
    assert.equal(neededRank(), 5);
  });
});

test('Cracked bell gives damage and takes half of all health', () => {
  const run = startTestRun({ upgrades: { health: 2, damage: 1 } });
  const { damage, maxHealth } = run.totals;
  bringKeepsakes({ crackedBell: 1 });
  assert.equal(run.totals.maxHealth, maxHealth / 2);
  assert.ok(Math.abs(run.totals.damage - damage * 1.75) < 1e-9);
  assert.equal(run.hero.health, maxHealth / 2);
});

test('Lodestone pulls everything in when a pack falls, and makes its XP worth more', () => {
  const run = startWith({ lodestone: 2 });
  spawnDrop({ kind: 'xp', amount: 100 }, 900, 0);
  spawnDrop({ kind: 'gold', amount: 100 }, 900, 0);
  const pack = spawnPack('blue', 300, 0);
  const members = run.enemies.filter((enemy) => enemy.pack === pack);
  members.slice(1).forEach(kill);
  assert.ok(!run.drops[0].isPulled);
  kill(members[0]);
  assert.ok(run.drops.every(({ isPulled }) => isPulled));
  const [xp, gold] = run.drops;
  assert.deepEqual(
    [xp, gold].map((drop) => 'amount' in drop && drop.amount),
    [125, 100],
  );
});

test('Red whistle speeds powers up with every kill, until there are none', () => {
  const run = startWith({ redWhistle: 1 });
  const usual = rechargeFactor();
  for (let count = 0; count < 5; count++) {
    kill(spawnEnemy('grunt', 400, 0));
  }
  assert.ok(Math.abs(rechargeFactor() - usual / 1.05) < 1e-9);
  for (let count = 0; count < 50; count++) {
    kill(spawnEnemy('grunt', 400, 0));
  }
  assert.ok(Math.abs(rechargeFactor() - usual / 1.25) < 1e-9);
  run.enemies = [];
  passTime(2.2);
  assert.equal(rechargeFactor(), usual);
});

test('Hourglass almost stops monsters after a bad hit, but not the player', () => {
  const run = startWith({ hourglass: 1 });
  const enemy = spawnEnemy('grunt', 400, 0, { speed: 100 });
  const measureStep = () => {
    const before = enemy.x;
    const { time } = run;
    for (let tick = 0; tick < 30; tick++) {
      updateGame(TICK_SECONDS);
    }
    assert.ok(run.time - time > 0.45);
    return Math.abs(before - enemy.x);
  };
  const usual = measureStep();
  run.hero.health = 45;
  run.hero.invulnerableSeconds = 0;
  damageHero(10, 'test');
  assert.ok(run.hourglassSeconds > 0);
  assert.ok(measureStep() < usual * 0.3);

  run.hourglassSeconds = 0;
  run.hero.invulnerableSeconds = 0;
  damageHero(1, 'test');
  assert.equal(run.hourglassSeconds, 0, 'it takes a while to turn again');
});

test('Ram’s horn hits everyone in the way of a dodge once', () => {
  const run = startWith({ ramsHorn: 1 });
  run.hero.lastInputX = 1;
  run.hero.lastInputY = 0;
  startDodge();
  const { dashX, dashY } = run.hero;
  const enemy = spawnEnemy('brute', dashX * 60, dashY * 60, { speed: 0 });
  const behind = spawnEnemy('brute', -dashX * 200, -dashY * 200, { speed: 0 });
  passTime(0.25);
  const damage = enemy.maxHealth - enemy.health;
  assert.ok(damage > 21 && damage < 27, 'once, give or take a little luck');
  assert.ok(enemy.stunSeconds > 0);
  assert.equal(behind.health, behind.maxHealth);
});

test('Fat purse turns gold in hand into damage, up to a point', () => {
  const run = startWith({ fatPurse: 1 });
  assert.equal(purseMultiplier(), 1);
  run.gold = 800;
  assert.ok(Math.abs(purseMultiplier() - 1.1) < 1e-9);
  run.gold = 1e6;
  assert.equal(purseMultiplier(), 1.75);
});

test('Wanted poster brings worse packs and more items', () => {
  const countItems = (keepsakes: Keepsakes) => {
    const run = startWith(keepsakes);
    return repeat(200, () => {
      run.drops = [];
      run.enemies = [];
      const pack = spawnPack('blue', 300, 0);
      run.enemies.filter((enemy) => enemy.pack === pack).forEach(kill);
      return {
        modifiers: pack.modifiers.length,
        items: run.drops.filter(({ kind }) => kind === 'item'),
      };
    });
  };
  const usual = countItems({});
  const wanted = countItems({ wantedPoster: 1 });
  assert.ok(usual.every(({ modifiers }) => modifiers === 1));
  assert.ok(wanted.every(({ modifiers }) => modifiers === 2));
  const drops = wanted.flatMap(({ items }) => items);
  assert.ok(drops.every((drop) => drop.kind === 'item' && drop.item.isRare));
  const count = (runs: typeof usual) => runs.filter(({ items }) => items.length > 0).length;
  assert.ok(count(wanted) > count(usual) * 1.5);
});

describe('Wool blanket', () => {
  test('keeps healing that was not needed, and loses it before health', () => {
    const run = startWith({ woolBlanket: 1 });
    run.hero.health = 95;
    healWithText(15, 'test');
    assert.equal(run.hero.health, 100);
    assert.equal(run.shield, 10);
    healWithText(500, 'test');
    assert.equal(run.shield, 20);

    damageHero(5, 'test');
    assert.equal(run.hero.health, 100);
    assert.ok(run.shield < 20 && run.shield > 0);
  });

  test('is nothing without the keepsake', () => {
    const run = startWith({});
    healWithText(500, 'test');
    assert.equal(run.shield, 0);
  });
});

test('totals stay right when they are worked out again and again', () => {
  const run = startWith({ crackedBell: 1 });
  const before = { ...run.totals };
  recalculateTotals();
  recalculateTotals();
  assert.deepEqual(run.totals, before);
  hitExactly(spawnEnemy('grunt', 300, 0), 1);
});

/** Stored under their short names, which can never change. */
test('stored names are all different', async () => {
  const documents: Record<string, object> = {};
  const { setStore } = await import('../src/save/store.ts');
  setStore({
    kind: 'browser',
    doc: (path) => ({
      get: () => Promise.resolve({ exists: path in documents, data: () => documents[path] }),
      set: (data) => Promise.resolve((documents[path] = data)),
    }),
  });
  documents['save/bank'] = {
    gold: 5,
    up: {},
    got: '',
    tix: { ringer: 2, delver: 99, nobody: 4 },
    flame: true,
    rode: true,
    keep: { dice: 2, glass: 7, unknown: 3 },
    bag: ['dice', 'unknown', 'horn'],
  };
  await bankModule.loadBank();
  const { bank } = bankModule;
  assert.deepEqual(bank.stationsReached, { ringer: 2, delver: 3 }, 'no more than there are');
  assert.equal(bank.hasSeenOpening, true);
  assert.equal(bank.hasFinishedRide, true);
  assert.deepEqual(bank.keepsakes, { loadedDice: 2, hourglass: 3 });
  assert.deepEqual(bank.packedKeepsakes, ['loadedDice'], 'the horn is not theirs');

  const everything = Object.fromEntries(ALL_IDS.map((id) => [id, 1])) as Record<KeepsakeId, number>;
  replaceBank({ ...createEmptyBank(), keepsakes: everything, packedKeepsakes: ['ramsHorn'] });
  await bankModule.saveBank();
  const { keep, bag } = documents['save/bank'] as { keep: object; bag: string[] };
  assert.equal(Object.keys(keep).length, ALL_IDS.length);
  assert.deepEqual(bag, ['horn']);
});
