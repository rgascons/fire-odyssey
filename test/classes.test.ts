/** Classes, and choosing one before a run. */
import { setAddress } from './helpers.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, test, type TestContext } from 'node:test';
import { keysOf } from '../src/core/utils.ts';
import { CLASSES, startingPowersOf } from '../src/data/classes.ts';
import { findEvolutionWith } from '../src/data/evolutions.ts';
import { MAX_POWER_RANK } from '../src/data/powers.ts';
import { evolutionsOfAct, powersOfAct } from '../src/game/power-pool.ts';
import { finishRun, startRun } from '../src/game/run.ts';
import { createSampleBuild, startPractice } from '../src/game/practice.ts';
import { TICK_SECONDS, updateGame } from '../src/game/update.ts';
import type { ClassId } from '../src/types/index.ts';
import { openNewRun } from '../src/ui/acts.ts';
import { openClassChoice } from '../src/ui/classes.ts';
import { acceptInputAfter, chooseAction, dialogElement } from '../src/ui/dialog.ts';
import { openStartScreen } from '../src/ui/start.ts';

const game = await import('../src/game/state.ts');
const bankModule = await import('../src/save/bank.ts');
const { canUnlockClass, createEmptyBank, isClassUnlocked, replaceBank, unlockClass } = bankModule;

const PAID_CLASSES: ClassId[] = ['reaper', 'winterling', 'ringer'];
const MINE_CLASSES: ClassId[] = ['sapper', 'delver', 'canary'];

function ownNothing(gold = 0) {
  replaceBank({ ...createEmptyBank(), gold });
}

/** Opens the list of cheats from the start screen, which only has it in practice. */
function openCheats(context: TestContext) {
  setAddress(context, '?practice');
  openStartScreen();
  pressKey('c');
}

function pressKey(key: string) {
  acceptInputAfter(-1);
  chooseAction(key);
}

describe('classes', () => {
  test('each begin with a different power', () => {
    const powers = keysOf(CLASSES).map((id) => CLASSES[id].startingPower);
    assert.equal(new Set(powers).size, powers.length);
  });

  for (const id of keysOf(CLASSES)) {
    test(`${CLASSES[id].name} runs begin with nothing but what is its own, and can be played`, () => {
      startRun(id);
      const { state } = game;
      assert.equal(state.classId, id);
      assert.equal(state.record.classId, id);
      assert.deepEqual(
        state.powers,
        Object.fromEntries(startingPowersOf(id).map((power) => [power, 1])),
      );

      state.startingPicks = 0;
      for (let tick = 0; tick < 60; tick++) {
        updateGame(TICK_SECONDS);
      }
      assert.ok(state.time > 0.9);
    });

    test(`${CLASSES[id].name} practice builds include its power`, () => {
      startPractice(createSampleBuild(true, id), true);
      assert.equal(game.state.classId, id);
      assert.ok(startingPowersOf(id).every((power) => game.state.powers[power]));
    });
  }
});

describe('unlocking', () => {
  test('only the Lamplighter is free', () => {
    ownNothing();
    assert.deepEqual(keysOf(CLASSES).filter(isClassUnlocked), ['lamplighter']);
  });

  test('costs the price once, and never twice', () => {
    ownNothing(1000);
    unlockClass('reaper');
    assert.equal(bankModule.bank.gold, 350);
    assert.equal(isClassUnlocked('reaper'), true);
    unlockClass('reaper');
    assert.equal(bankModule.bank.gold, 350);
  });

  test('needs enough gold', () => {
    ownNothing(949);
    assert.equal(canUnlockClass('ringer'), false);
    unlockClass('ringer');
    assert.equal(isClassUnlocked('ringer'), false);
    assert.equal(bankModule.bank.gold, 949);
    ownNothing(950);
    assert.equal(canUnlockClass('ringer'), true);
  });
});

describe('the classes from the mines', () => {
  test('can only be bought once the mines are open', () => {
    ownNothing(5000);
    openClassChoice(() => {});
    assert.match(dialogElement.innerHTML, /once you defeat the Drowned Bellringer/);
    assert.equal(canUnlockClass('sapper'), false);

    bankModule.bank.actsBeaten = 1;
    openClassChoice(() => {}, { act: 2 });
    pressKey('6');
    assert.equal(isClassUnlocked('delver'), true);
    assert.equal(bankModule.bank.gold, 5000 - 1450);
  });

  test('only play the mines, while the others play everywhere', () => {
    replaceBank({
      ...createEmptyBank(),
      actsBeaten: 1,
      unlockedClasses: [...PAID_CLASSES, ...MINE_CLASSES],
    });
    const begun: ClassId[] = [];
    const namesIn = (act: number) => {
      openClassChoice((id) => begun.push(id), { act });
      return keysOf(CLASSES).filter((id) => dialogElement.innerHTML.includes(CLASSES[id].name));
    };
    assert.deepEqual(namesIn(1), ['lamplighter', ...PAID_CLASSES]);
    pressKey('5');
    assert.deepEqual(begun, []);

    assert.equal(namesIn(2).length, 7);
    pressKey('7');
    assert.deepEqual(begun, ['canary']);
    namesIn(1);
    pressKey('g');
    assert.deepEqual(begun, ['canary', 'lamplighter'], 'the Canary is not suggested up there');
  });

  test('say what their power is good for', () => {
    assert.deepEqual(findEvolutionWith('kegs'), { name: 'Chain blast', otherPower: 'burningWake' });
    assert.deepEqual(findEvolutionWith('bells'), { name: 'Storm bells', otherPower: 'chain' });
    for (const id of keysOf(CLASSES)) {
      assert.ok(findEvolutionWith(CLASSES[id].startingPower), id);
    }
  });
});

describe('the Vanshee', () => {
  const namesHer = () => /Vanshee/.test(dialogElement.innerHTML);

  test('is a secret until she joins the player, and can never be bought', () => {
    ownNothing(99999);
    bankModule.bank.actsBeaten = 2;
    openClassChoice(() => {}, { act: 2 });
    assert.equal(namesHer(), false);
    assert.equal(canUnlockClass('vanshee'), false);
    unlockClass('vanshee');
    assert.equal(isClassUnlocked('vanshee'), false);

    bankModule.freeClass('vanshee');
    bankModule.freeClass('vanshee');
    assert.deepEqual(bankModule.bank.unlockedClasses, ['vanshee']);
    openClassChoice(() => {});
    assert.equal(namesHer(), true, 'and goes to every act');
  });

  test('is there to try in practice', () => {
    ownNothing();
    openClassChoice(() => {}, { isPractice: true });
    assert.equal(namesHer(), true);
  });

  test('is the only one who finds whispers', () => {
    assert.ok(!powersOfAct(2, 'winterling').includes('whispers'));
    assert.ok(powersOfAct(1, 'vanshee').includes('whispers'));
    assert.ok(evolutionsOfAct(1, 'vanshee').includes('whispers'));
    assert.ok(!evolutionsOfAct(2).includes('whispers'));
  });
});

describe('the class choice', () => {
  beforeEach(() => {
    replaceBank({ ...createEmptyBank(), unlockedClasses: [...PAID_CLASSES] });
    openStartScreen();
  });

  test('offers the Lamplighter first, and those from the mines last', () => {
    assert.deepEqual(keysOf(CLASSES), ['lamplighter', ...PAID_CLASSES, ...MINE_CLASSES, 'vanshee']);
  });

  test('opens before a run, and suggests the class that was played last', () => {
    pressKey('g');
    pressKey('4');
    assert.equal(game.state.classId, 'ringer');

    openNewRun();
    pressKey('g');
    assert.equal(game.state.classId, 'ringer');
  });

  test('comes before practice too', (context) => {
    openCheats(context);
    pressKey('bellringer');
    pressKey('3');
    assert.equal(game.state.classId, 'winterling');
    assert.equal(game.state.record.startedFrom, 'boss');
  });

  test('can be left without starting anything', () => {
    const begun: ClassId[] = [];
    openClassChoice((id) => begun.push(id));
    pressKey('x');
    assert.deepEqual(begun, []);
    assert.equal(game.state.openScreen, 'start');
  });

  test('a locked class is bought with one key press and played with the next', () => {
    ownNothing(700);
    const begun: ClassId[] = [];
    openClassChoice((id) => begun.push(id));

    pressKey('4');
    assert.deepEqual(begun, [], 'the Ringer is too expensive');

    pressKey('2');
    assert.deepEqual(begun, [], 'buying does not begin a run');
    assert.equal(isClassUnlocked('reaper'), true);
    assert.equal(game.state.openScreen, 'classes');

    pressKey('g');
    assert.deepEqual(begun, ['reaper'], 'and suggests the new class');
  });
});

describe('practice', () => {
  test('has every class of the act for free, without unlocking any for real', (context) => {
    ownNothing();
    openCheats(context);
    pressKey('foreman');
    assert.doesNotMatch(dialogElement.innerHTML, /Unlock for|is-locked/);
    pressKey('7');
    assert.equal(game.state.classId, 'canary');
    assert.equal(game.state.act, 2);
    assert.deepEqual(bankModule.bank.unlockedClasses, []);

    openNewRun();
    assert.match(dialogElement.innerHTML, /Unlock for 650 gold/);
    pressKey('2');
    assert.notEqual(game.state.classId, 'reaper');
  });

  test('is only on the start screen when the address asks for it', (context) => {
    openStartScreen();
    assert.doesNotMatch(dialogElement.innerHTML, /Cheats/);
    pressKey('c');
    assert.equal(game.state.openScreen, 'start', 'its key does nothing either');

    openCheats(context);
    assert.match(dialogElement.innerHTML, /The Bellringer, with a busted build/);
    const titles = [...dialogElement.innerHTML.matchAll(/<h3>(.*?)<\/h3>/g)].map(
      ([, title]) => title,
    );
    assert.deepEqual(titles.slice(-4), ['Act 1', 'Act 2', 'The last train', 'Act 3']);
    pressKey('b');
    assert.match(dialogElement.innerHTML, /<h2>Cheats/, 'its entries have no keys');
    pressKey('bellringer');
    assert.match(dialogElement.innerHTML, /Who carries it this time/);
    pressKey('x');
    assert.match(dialogElement.innerHTML, /<h2>Cheats/, 'back to where it came from');
    pressKey('g');
    assert.equal(game.state.openScreen, 'start');
  });

  for (const { act, key, evolutionCount } of [
    { act: 1, key: 'bustedBellringer', evolutionCount: 4 },
    { act: 2, key: 'bustedForeman', evolutionCount: 7 },
  ]) {
    test(`has a busted build with everything act ${act} has`, (context) => {
      ownNothing(100);
      openCheats(context);
      pressKey(key);
      pressKey('1');
      const { state } = game;
      assert.equal(state.act, act);
      assert.deepEqual(Object.keys(state.powers).sort(), powersOfAct(act).sort());
      assert.equal(Object.keys(state.evolutions).length, evolutionCount);
    });
  }

  test('has busted builds at full strength, which earn no gold', (context) => {
    ownNothing(100);
    openCheats(context);
    pressKey('bustedBellringer');
    pressKey('1');
    const { state } = game;
    assert.equal(state.record.startedFrom, 'busted');
    assert.ok(Object.values(state.powers).every((rank) => rank === MAX_POWER_RANK));
    assert.equal(state.hero.health, state.totals.maxHealth);

    state.gold = 5000;
    finishRun('quit');
    assert.equal(bankModule.bank.gold, 100);
  });
});
