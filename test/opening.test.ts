/** The opening of act 1, where the last flame comes down to the player. */
import { startTestRun } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { startDodge } from '../src/game/dodge.ts';
import { startWithOpening } from '../src/game/practice.ts';
import { startFullRun } from '../src/game/run.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openHelpScreen } from '../src/ui/help.ts';

const bankModule = await import('../src/save/bank.ts');
const game = await import('../src/game/state.ts');

/** Lets the opening play, and returns how many seconds that took. */
function watchOpening() {
  let seconds = 0;
  while (game.state.opening && seconds < 20) {
    updateGame(TICK_SECONDS);
    seconds += TICK_SECONDS;
  }
  return seconds;
}

beforeEach(() => {
  startTestRun();
  bankModule.replaceBank(bankModule.createEmptyBank());
});

describe('the opening', () => {
  test('comes first, and then says what the flame is for', () => {
    startFullRun('lamplighter', 1);
    updateGame(TICK_SECONDS);
    assert.equal(game.state.dialogActions, null, 'no power is offered before the flame is there');
    assert.ok(watchOpening() > 3);
    assert.equal(game.state.time, 0, 'the run has not begun yet');
    assert.match(dialogElement.innerHTML, /You carry the last flame/);
    assert.match(dialogElement.innerHTML, /Lamplighter’s Tomb/);

    acceptInputAfter(-1);
    chooseAction('g');
    updateGame(TICK_SECONDS);
    assert.match(dialogElement.innerHTML, /Choose a power to start with/);
  });

  test('is short and without words from the second run on', () => {
    startFullRun('lamplighter', 1);
    watchOpening();
    assert.equal(bankModule.bank.hasSeenOpening, true);
    startFullRun('lamplighter', 1);
    const seconds = watchOpening();
    assert.ok(seconds > 2 && seconds < 3.2, 'shorter, but not rushed');
    updateGame(TICK_SECONDS);
    assert.match(dialogElement.innerHTML, /Choose a power to start with/);
  });

  test('only belongs to act 1', () => {
    startFullRun('lamplighter', 2);
    assert.equal(game.state.opening, null);
  });

  test('can be skipped with a dodge, which does not use one up', () => {
    startFullRun('lamplighter', 1);
    updateGame(TICK_SECONDS);
    assert.equal(startDodge(), false);
    assert.ok(watchOpening() < 1);
    assert.equal(game.state.dodgeCount, 0);
    assert.match(dialogElement.innerHTML, /You carry the last flame/, 'the words still come');
  });

  test('always has its words in practice, which does not count as having seen it', () => {
    for (let count = 0; count < 2; count++) {
      startWithOpening('ringer');
      assert.ok(watchOpening() > 3);
      assert.match(dialogElement.innerHTML, /You carry the last flame/);
    }
    assert.equal(bankModule.bank.hasSeenOpening, false);
    assert.equal(game.isPracticeRun(), true);
  });

  test('puts the flame into How to play', () => {
    const readHelp = () => {
      openHelpScreen(() => {});
      return dialogElement.innerHTML;
    };
    assert.doesNotMatch(readHelp(), /Mount Galleon/, 'not before the player has seen it');
    startFullRun('lamplighter', 1);
    watchOpening();
    assert.match(readHelp(), /Mount Galleon/);
  });
});
