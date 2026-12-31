/** The shelf of keepsakes: unlocking one, improving it, and choosing what comes along. */
import type { Actions, KeepsakeId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf } from '../core/utils.ts';
import {
  describeKeepsake,
  describeKeepsakeRank,
  KEEPSAKES,
  KEEPSAKES_PER_RUN,
  keepsakeRankPrice,
  MAX_KEEPSAKE_RANK,
} from '../data/keepsakes.ts';
import { broughtKeepsakes, practiceBag } from '../game/keepsakes.ts';
import { state } from '../game/state.ts';
import {
  bank,
  canImproveKeepsake,
  canUnlockKeepsake,
  improveKeepsake,
  saveBank,
  ticketsLeft,
  unlockKeepsake,
} from '../save/bank.ts';
import { acceptInputAfter, dialogElement, openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint, paragraphHtml } from './html.ts';
import { bankStatusText } from './upgrades.ts';

/** Shorter than usual, because nothing here happens by surprise. */
const INPUT_DELAY_MILLISECONDS = 90;

let isPractice = false;
let goBack = () => {};
/** The one the player is about to use the only ticket on. It takes a second press. */
let chosenId: KeepsakeId | null = null;

/** The keepsakes that come along, which are others in practice. */
function currentBag() {
  return isPractice ? practiceBag : bank.packedKeepsakes;
}

function isOwned(id: KeepsakeId) {
  return isPractice || bank.keepsakes[id] !== undefined;
}

/** Whether there is anything to see on the shelf. Until the first ticket it stays a secret. */
export function hasKeepsakes() {
  return ticketsLeft() > 0 || keysOf(bank.keepsakes).length > 0;
}

/** Takes a keepsake along in place of another, or leaves it at home. */
function togglePacked(id: KeepsakeId) {
  const bag = currentBag();
  const index = bag.indexOf(id);
  if (index >= 0) {
    bag.splice(index, 1);
  } else {
    bag.push(id);
    bag.splice(0, bag.length - KEEPSAKES_PER_RUN);
  }
  if (!isPractice) {
    void saveBank();
  }
}

function packButtonHtml(id: KeepsakeId) {
  if (!isOwned(id)) {
    const caption = chosenId === id ? 'Really this one? It is for good' : 'Unlock for a ticket';
    return buttonHtml(`unlock:${id}`, caption, { isDisabled: !canUnlockKeepsake(id) });
  }
  if (currentBag().includes(id)) {
    return buttonHtml(`pack:${id}`, 'Leave at home', { isSecondary: true });
  }
  return buttonHtml(`pack:${id}`, 'Take along');
}

/** What the next rank would change. Nothing in practice, where gold is of no use. */
function nextRankHtml(id: KeepsakeId) {
  const rank = bank.keepsakes[id];
  if (isPractice || !rank || rank === MAX_KEEPSAKE_RANK) {
    return '';
  }
  return `<span class="next-rank"><b>Next:</b> ${describeKeepsakeRank(id, rank + 1)}</span>`;
}

function improveButtonHtml(id: KeepsakeId) {
  if (!nextRankHtml(id)) {
    return '';
  }
  const price = keepsakeRankPrice(bank.keepsakes[id]! + 1);
  return buttonHtml(`improve:${id}`, `Improve, ${price} gold`, {
    isSecondary: true,
    isDisabled: !canImproveKeepsake(id),
  });
}

function keepsakeCardHtml(id: KeepsakeId) {
  const { name, icon } = KEEPSAKES[id];
  const rank = bank.keepsakes[id] ?? 1;
  const pips = '<i class="full"></i>'.repeat(rank) + '<i></i>'.repeat(MAX_KEEPSAKE_RANK - rank);
  const classes = [
    isOwned(id) ? '' : 'is-locked',
    currentBag().includes(id) ? 'is-chosen' : '',
  ].join(' ');
  return `
    <div class="card keepsake ${classes}">
      <header>${icon}<strong>${name}</strong></header>
      <div>${describeKeepsake(id, rank)}.</div>
      ${isOwned(id) ? `<span class="pips" aria-label="Rank ${rank} of ${MAX_KEEPSAKE_RANK}">${pips}</span>` : ''}
      ${nextRankHtml(id)}
      <footer>${improveButtonHtml(id)}${packButtonHtml(id)}</footer>
    </div>`;
}

function statusHtml() {
  if (isPractice) {
    return '<p>One comes along on every run. In practice they are all free.</p>';
  }
  const hint =
    ticketsLeft() > 0
      ? '<b class="gold">You have one ticket.</b> It unlocks one of these for good.'
      : 'One comes along on every run.';
  return `<p>${hint} <b class="gold">${bank.gold} gold.</b></p>`;
}

/** Uses the ticket, but only if the player presses twice. It is the only one for a long time. */
function unlockWhenSure(id: KeepsakeId) {
  if (chosenId === id) {
    unlockKeepsake(id);
    chosenId = null;
  } else {
    chosenId = id;
  }
}

/** Does something with a keepsake, and shows the shelf again where the player was looking. */
function thenRefresh(change: () => void, sound: () => void) {
  return () => {
    const { scrollTop } = dialogElement;
    change();
    sound();
    refreshKeepsakeScreen();
    dialogElement.scrollTop = scrollTop;
  };
}

/** Shows the shelf again, after the bank has changed. */
export function refreshKeepsakeScreen() {
  const ids = keysOf(KEEPSAKES);
  const actions: Actions = { g: goBack, x: goBack, p: goBack };
  for (const id of ids) {
    if (canUnlockKeepsake(id)) {
      actions[`unlock:${id}`] = thenRefresh(() => unlockWhenSure(id), sounds.item);
    }
    if (isOwned(id)) {
      actions[`pack:${id}`] = thenRefresh(() => togglePacked(id), sounds.gem);
    }
    if (canImproveKeepsake(id)) {
      actions[`improve:${id}`] = thenRefresh(() => improveKeepsake(id), sounds.gold);
    }
  }
  openDialog(
    `<h2>Keepsakes</h2>
    ${statusHtml()}
    ${paragraphHtml(bankStatusText())}
    ${buttonHtml('g', `Done${keyHint('Enter')}`)}
    <div class="cards keepsake-cards">${joinHtml(ids, keepsakeCardHtml)}</div>
    ${buttonHtml('x', `Back${keyHint('X')}`, { isSecondary: true })}`,
    actions,
  );
  acceptInputAfter(INPUT_DELAY_MILLISECONDS);
  state.openScreen = 'keepsakes';
}

/** Opens the shelf. `onBack` opens the screen it came from. */
export function openKeepsakeScreen(onBack: () => void, isForPractice = false) {
  goBack = onBack;
  isPractice = isForPractice;
  chosenId = null;
  refreshKeepsakeScreen();
}

/** What comes along on the next run, with a button to change it. */
export function packedKeepsakesHtml(isForPractice: boolean) {
  if (!isForPractice && !hasKeepsakes()) {
    return '';
  }
  const ids = isForPractice ? practiceBag : bank.packedKeepsakes;
  const icons = joinHtml(ids, (id) => `<span>${KEEPSAKES[id].icon}${KEEPSAKES[id].name}</span>`);
  return `
    <div class="packed-keepsakes">
      ${icons || '<span>No keepsake comes along yet</span>'}
      ${buttonHtml('k', `Keepsakes${keyHint('K')}`, { isSecondary: true })}
    </div>`;
}

/** What the player brought into this run, for the pause screen. */
export function broughtKeepsakesHtml() {
  const ids = broughtKeepsakes();
  if (ids.length === 0) {
    return '';
  }
  const cardHtml = (id: KeepsakeId) => `
    <div class="card keepsake">
      <header>${KEEPSAKES[id].icon}<strong>${KEEPSAKES[id].name}</strong></header>
      <div>${describeKeepsake(id, state.keepsakes[id]!)}.</div>
    </div>`;
  return `<h3>Keepsakes</h3><div class="cards">${joinHtml(ids, cardHtml)}</div>`;
}
