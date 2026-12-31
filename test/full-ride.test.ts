/** The last train as a part of the game: when it leaves, and what a ride brings. */
import { kill, passTime, startTestRun, withFixedRandom } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { RIDE_UNLOCK_ACT, STATION_NAMES, WAVES } from '../src/data/waves.ts';
import { spawnPack } from '../src/enemies/spawn.ts';
import { keepableItems } from '../src/game/keeping.ts';
import { makeItem } from '../src/game/items.ts';
import { startFullRide, startRide } from '../src/game/ride.ts';
import { finishRun, startRun } from '../src/game/run.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openHelpScreen } from '../src/ui/help.ts';

const bankModule = await import('../src/save/bank.ts');
const game = await import('../src/game/state.ts');

function choose(action: string) {
  acceptInputAfter(-1);
  chooseAction(action);
}

function ownNothing(actsBeaten = RIDE_UNLOCK_ACT) {
  bankModule.replaceBank({ ...bankModule.createEmptyBank(), actsBeaten });
}

/** A ride that counts, with nothing waiting for an answer. */
function startQuietRide() {
  startFullRide('ringer');
  const { state } = game;
  state.startingPicks = 0;
  state.dialogActions = null;
  return state;
}

/** Lets the train stop at a station, right after the wave before it. */
function stopAtStation(station: number) {
  const run = startQuietRide();
  run.ride!.station = { phase: 'waiting', name: STATION_NAMES[station - 1], y: 0 };
  updateGame(TICK_SECONDS);
  return dialogElement.innerHTML;
}

beforeEach(() => {
  startTestRun();
  ownNothing();
});

describe('the last train', () => {
  test('only leaves once the Foreman has fallen', () => {
    ownNothing(1);
    openNewRun();
    assert.match(dialogElement.innerHTML, /Beat act 2 to catch it/);
    choose('3');
    assert.match(dialogElement.innerHTML, /Where to/, 'choosing it does nothing yet');

    ownNothing(2);
    openNewRun();
    assert.doesNotMatch(dialogElement.innerHTML, /Beat act/);
    choose('3');
    assert.match(dialogElement.innerHTML, /Who carries it this time/);
    choose('1');
    assert.ok(game.state.ride);
    assert.equal(game.isPracticeRun(), false);
    assert.equal(game.state.record.isRide, true);
  });

  test('begins like every run that counts: with what was kept, but without old gold', () => {
    const { bank } = bankModule;
    bank.gold = 700;
    bank.keptItem = makeItem(true, 'ring', 2);
    bank.keepsakes = { crackedBell: 1 };
    bank.packedKeepsakes = ['crackedBell'];
    const run = startQuietRide();
    assert.equal(bank.gold, 0);
    assert.ok(run.items.ring);
    assert.equal(bank.keptItem, undefined);
    assert.deepEqual(run.keepsakes, { crackedBell: 1 });
  });

  test('gives every class one ticket per station, and practice none', () => {
    assert.match(stopAtStation(1), /A ticket!/);
    assert.equal(bankModule.ticketsLeft(), 1);
    assert.match(stopAtStation(1), /already has the ticket/);
    assert.match(stopAtStation(2), /A ticket!/);
    assert.equal(bankModule.ticketsLeft(), 2);
    finishRun('died');
    assert.match(dialogElement.innerHTML, /You found a ticket/);
    assert.equal(bankModule.ticketsLeft(), 2, 'they are safe, even if the ride is lost');

    startRide('delver');
    const { state } = game;
    state.startingPicks = 0;
    state.ride!.station = { phase: 'waiting', name: STATION_NAMES[0], y: 0 };
    updateGame(TICK_SECONDS);
    assert.equal(bankModule.ticketsLeft(), 2);
  });

  test('pays all of its gold for a win and half for a loss, and a lost ride keeps an item', () => {
    const run = startQuietRide();
    run.gold = 1000;
    run.items.armor = makeItem(true, 'armor', 2);
    finishRun('died');
    assert.equal(bankModule.bank.gold, 500);
    assert.equal(keepableItems().length, 1);

    ownNothing();
    startQuietRide().gold = 1000;
    finishRun('won');
    assert.equal(bankModule.bank.gold, 1000);
  });

  test('has elites with less gold on them, because there are so many', () => {
    const countGold = () => {
      const { state } = game;
      state.drops = [];
      state.enemies = [];
      const pack = spawnPack('blue', 100, 0);
      state.enemies.filter((enemy) => enemy.pack === pack).forEach(kill);
      const scale = 1 + game.runProgress();
      return state.drops.reduce(
        (sum, drop) => sum + (drop.kind === 'gold' ? drop.amount / scale : 0),
        0,
      );
    };
    startRun('ringer', 2);
    const inTheMines = withFixedRandom(0.5, countGold);
    startQuietRide();
    const aboard = withFixedRandom(0.5, countGold);
    assert.ok(aboard < inTheMines * 0.75 && aboard > inTheMines * 0.5);
  });

  test('remembers that it reached the end of the line, and says what comes next', () => {
    const finishRide = () => {
      const run = startQuietRide();
      run.stage = WAVES.length - 1;
      run.ride!.magnet = { age: 0, dropCount: 0, restSeconds: 0 };
      for (let tick = 0; tick < 300 && !run.isOver; tick++) {
        passTime(TICK_SECONDS);
      }
      assert.equal(run.record.result, 'won');
      return dialogElement.innerHTML;
    };
    assert.match(finishRide(), /the sea is frozen/);
    assert.equal(bankModule.bank.hasFinishedRide, true);
    assert.equal(bankModule.bank.actsBeaten, 2, 'it is not an act');
    assert.doesNotMatch(finishRide(), /the sea is frozen/, 'only the first time');
  });

  test('is explained under How to play from then on', () => {
    const readHelp = () => {
      openHelpScreen(() => {});
      return dialogElement.innerHTML;
    };
    assert.match(readHelp(), /<dt>The last train/);
    ownNothing(1);
    assert.doesNotMatch(readHelp(), /<dt>The last train/);
  });
});
