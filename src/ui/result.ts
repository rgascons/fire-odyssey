/** The screen at the end of a run. */
import type { Actions, Item, MapSummary, RunResult } from '../types/index.ts';
import { getElement } from '../core/dom.ts';
import { isPracticeEnabled } from '../core/flags.ts';
import { sounds } from '../core/sound.ts';
import { formatTime } from '../core/utils.ts';
import { BELLRINGER } from '../data/boss.ts';
import { CLASSES } from '../data/classes.ts';
import { EVOLUTION_RANK, EVOLUTION_UNLOCK_ACT } from '../data/evolutions.ts';
import { campStageOf, OPEN_ACTS } from '../data/acts.ts';
import { WAVES } from '../data/waves.ts';
import { bossHealthShare, isBossFightActive } from '../enemies/boss.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { ITEM_KEEPING_ACT, keepableItems, keepItem } from '../game/keeping.ts';
import {
  currentAct,
  bossOf,
  currentBoss,
  currentStageName,
  goldWorth,
  isPracticeRun,
  state,
} from '../game/state.ts';
import { bank, ticketsLeft } from '../save/bank.ts';
import { keepsRunLogs } from '../save/store.ts';
import { openNewRun } from './acts.ts';
import { openDialog } from './dialog.ts';
import {
  buttonHtml,
  goldStampHtml,
  itemCardHtml,
  joinHtml,
  keyHint,
  paragraphHtml,
} from './html.ts';
import { openKeepsakeScreen } from './keepsakes.ts';
import { openUpgradeScreen } from './upgrades.ts';

const TITLES: Record<RunResult, string> = {
  won: 'You carried it through',
  died: 'The flame leaves you',
  quit: 'You turned back',
};

/** The rows of the table that compares the maps of this run, for tuning. */
const MAP_ROWS: [label: string, value: (summary: MapSummary) => string | number][] = [
  ['Time', (map) => formatTime(map.seconds)],
  ['Levels gained', (map) => map.levelsGained],
  ['Average gate fight', (map) => describeGateFight(map.averageGateFight)],
  ['Kills per second', (map) => map.pace.killsPerSecond],
  ['Quiet time', (map) => `${map.pace.quietPercent}%`],
  ['Longest wait for a reward', (map) => `${map.pace.longestRewardGap} s`],
];

function describeGateFight(seconds: number) {
  return seconds ? `${Math.round(seconds)} s` : 'none won';
}

/** One sentence about how far the run got. */
function describeEnding(result: RunResult) {
  if (state.glacier) {
    const { number, chambers } = state.glacier;
    if (isBossFightActive()) {
      const left = Math.ceil(bossHealthShare() * 100);
      return `${bossOf(state.bossFight!).name} had ${left}% of her health left.`;
    }
    return `You reached chamber ${number} of ${chambers.length - 1} of the glacier.`;
  }
  if (state.ride) {
    return result === 'won'
      ? `You cleared all ${WAVES.length} waves.`
      : `You reached wave ${state.stage + 1} of ${WAVES.length}.`;
  }
  const act = currentAct();
  const boss = currentBoss();
  if (state.bossFight?.gloom) {
    const left = Math.ceil(bossHealthShare() * 100);
    return left > 0 ? `Gloom had ${left}% health left.` : 'Gloom fell.';
  }
  if (!boss && result === 'won') {
    return 'You went as far as this act goes so far.';
  }
  if (boss && result === 'won') {
    const { startedAt, endedAt } = state.bossFight!;
    return `${boss.name} fell in ${formatTime(endedAt - startedAt)}.`;
  }
  if (boss && isBossFightActive()) {
    return `${boss.name} had ${Math.ceil(bossHealthShare() * 100)}% of his health left.`;
  }
  if (state.stage === campStageOf(act)) {
    return 'You stopped at the camp.';
  }
  const percent = Math.round(state.bestProgress * 100);
  const map = currentStageName().toLowerCase();
  return `You got ${percent}% of the way across ${map} of ${act.mapCount}.`;
}

function mapTableHtml() {
  const maps = state.mapSummaries;
  return `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th></th>${joinHtml(maps, (map) => `<th>${map.name}</th>`)}</tr>
        </thead>
        <tbody>
          ${joinHtml(
            MAP_ROWS,
            ([label, value]) =>
              `<tr><th>${label}</th>${joinHtml(maps, (map) => `<td>${value(map)}</td>`)}</tr>`,
          )}
        </tbody>
      </table>
    </div>`;
}

function factsHtml(goldKept: number) {
  const facts: [label: string, value: string | number][] = [
    ['Final level', state.level],
    ['Kills', state.kills],
    ['Elites killed', state.eliteKills],
    ['Gold spent', state.goldSpent],
    ['Gold brought back', goldKept],
    ['Total time', formatTime(state.time)],
  ];
  return `<dl>${joinHtml(
    facts,
    ([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`,
  )}</dl>`;
}

/** What the player unlocked with this run, or why a win in practice unlocked nothing. */
function rewardHtml(result: RunResult) {
  const isPracticeWin = result === 'won' && isPracticeRun();
  if (isPracticeWin && !areEvolutionsUnlocked()) {
    return `<p>Practice does not unlock anything. Defeat ${BELLRINGER.nameInText} in a full run, and your
      powers can evolve.</p>`;
  }
  if (state.isFirstRideWin) {
    return `
    <div class="card evolution reward">
      <strong>New: act 3, the Frozen Sea</strong>
      <div>
        The line ends here. Ahead of you the sea is frozen, and your flame has to melt the way. It
        opens now, and its gold is worth twice as much at home.
      </div>
    </div>`;
  }
  if (!state.isFirstActWin) {
    return '';
  }
  if (state.act === ITEM_KEEPING_ACT) {
    return `
    <div class="card evolution reward">
      <strong>New: the last train</strong>
      <div>
        It is waiting for you, and climbs out of the mines. Ride it to the end of the line, and
        you get a ticket for something special.
      </div>
    </div>
    <div class="card evolution reward">
      <strong>New: you can keep an item</strong>
      <div>
        When you lose a run, choose one of your items to begin the next one with. Each can be kept
        only once.
      </div>
    </div>`;
  }
  if (state.act === OPEN_ACTS.length) {
    return `
    <div class="card evolution reward">
      <strong>What the ice held back</strong>
      <div>
        The darkness is out, and runs back along the way you came. Ahead of you stands Mount
        Galleon. That part of the way is still being built.
      </div>
    </div>`;
  }
  if (state.act !== EVOLUTION_UNLOCK_ACT) {
    return '';
  }
  return `
    <div class="card evolution reward">
      <strong>New: your powers can evolve</strong>
      <div>
        Bring a power to rank ${EVOLUTION_RANK} and own its partner, and it can become something
        greater. Pause during a run to see the recipes.
      </div>
    </div>`;
}

/** Whether this run brought the ticket, and it has not been used yet. */
function hasNewTicket() {
  return state.isFirstRideWin && ticketsLeft() > 0;
}

/** A secret class that the player found in this run. */
function freedClassHtml() {
  const { freedClass } = state;
  if (!freedClass) {
    return '';
  }
  const { name, description } = CLASSES[freedClass];
  return `
    <div class="card evolution reward">
      <strong>New: the ${name}</strong>
      <div>${description} You can play her in every act.</div>
    </div>`;
}

/** The ticket of this run, and where to use it. */
function ticketHtml() {
  if (!hasNewTicket()) {
    return '';
  }
  return `
    <div class="card evolution reward">
      <strong>You found a ticket</strong>
      <div>It unlocks one keepsake for good, which can come along on every run. There is no second ticket
        for a long time, so choose well.</div>
      ${buttonHtml('k', `Choose a keepsake${keyHint('K')}`)}
    </div>`;
}

function spendingText() {
  return bank.gold > 0 ? 'What you do not spend is lost when your next run begins.' : '';
}

function goldHtml(result: RunResult, goldKept: number, goldLost: number) {
  if (isPracticeRun()) {
    return 'Practice earns no gold.';
  }
  const rest = result === 'won' ? ', all of it' : `, ${goldLost} lost`;
  return `<b class="gold">${goldKept} gold brought back</b>${rest}. ${spendingText()}`;
}

/** The choice of an item for the next run. It can be changed until that begins. */
function keepItemHtml(items: Item[]) {
  if (items.length === 0) {
    return '';
  }
  const cardHtml = (item: Item, index: number) => {
    const isChosen = item === bank.keptItem;
    const caption = isChosen ? 'Kept for your next run' : `Keep${keyHint(index + 1)}`;
    return itemCardHtml(item, caption, { action: index + 1, isChosen });
  };
  return `
    <h3>${bank.keptItem ? 'You begin your next run with this' : 'Keep one item for your next run'}</h3>
    <div class="cards keep-cards">${joinHtml(items, cardHtml)}</div>`;
}

/** Numbers for tuning the game, which would only be in the way after an ordinary run. */
function tuningHtml() {
  const saveStatus = keepsRunLogs()
    ? 'Saving this run...'
    : 'This run was not recorded. Only the local server keeps logs of runs.';
  return `${mapTableHtml()}<p id="save-status">${saveStatus}</p>`;
}

/** Shows how the run went. `saving` is the last save of its log, which may still be running. */
export function openResultScreen(
  result: RunResult,
  goldKept: number,
  goldLost: number,
  saving: Promise<boolean>,
) {
  const showsTuning = isPracticeEnabled();
  const items = keepableItems();
  const reopen = () => openResultScreen(result, goldKept, goldLost, saving);
  const actions: Actions = {
    u: openUpgradeScreen,
    g: openUpgradeScreen,
    r: openNewRun,
    ...(hasNewTicket() && { k: () => openKeepsakeScreen(reopen) }),
  };
  items.forEach((item, index) => {
    actions[index + 1] = () => {
      keepItem(item);
      sounds.item();
      reopen();
    };
  });
  openDialog(
    `<h1>${state.ride && result === 'won' ? 'You made it' : TITLES[result]}</h1>
    <p>${describeEnding(result)} ${goldHtml(result, goldKept, goldLost)}</p>
    ${isPracticeRun() ? '' : paragraphHtml(goldStampHtml(goldWorth()))}
    ${rewardHtml(result)}
    ${freedClassHtml()}
    ${ticketHtml()}
    ${keepItemHtml(items)}
    ${factsHtml(goldKept)}
    ${showsTuning ? tuningHtml() : ''}
    ${buttonHtml('u', `Spend gold${keyHint('U')}`)}
    ${buttonHtml('r', `New run${keyHint('R')}`, { isSecondary: true })}`,
    actions,
  );
  if (keepsRunLogs() && showsTuning) {
    void showSaveResult(saving);
  }
}

async function showSaveResult(saving: Promise<boolean>) {
  const hasSaved = await saving;
  const status = getElement('#save-status');
  // the player may have moved on to another screen by now
  if (status) {
    status.textContent = hasSaved
      ? 'This run was recorded for tuning.'
      : 'This run could not be saved.';
  }
}
