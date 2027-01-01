/** What is always on screen: health, level, gold, the player's build, and messages. */
import { getElement } from '../core/dom.ts';
import { entriesOf, formatTime, keysOf } from '../core/utils.ts';
import { ITEM_SLOTS } from '../data/items.ts';
import { POWERS } from '../data/powers.ts';
import { campStageOf } from '../data/acts.ts';
import { BOONS, CURSES } from '../data/routes.ts';
import { WAVES } from '../data/waves.ts';
import { bossHealthShare, isBossFightActive, isBossProtected } from '../enemies/boss.ts';
import { hasEvolved } from '../game/evolutions.ts';
import { freePowerSlots, powerLimit } from '../game/power-pool.ts';
import { countChamberEnemies, glacierProgress } from '../game/glacier.ts';
import { countWaveEnemies, rideProgress } from '../game/ride.ts';
import { bossFights, bossOf, currentAct, currentStageName, state } from '../game/state.ts';
import type { BossFight, Gate, Glacier, PowerId, SlotId } from '../types/index.ts';
import { joinHtml } from './html.ts';

function toPercent(share: number) {
  return `${share * 100}%`;
}

/** Shows a message over the game for a few seconds, longer if it has a subtitle. */
export function showMessage(title: string, subtitle = '') {
  const element = getElement('#message');
  element.innerHTML = title + (subtitle ? `<span>${subtitle}</span>` : '');
  element.style.opacity = '1';
  state.messageSeconds = subtitle ? 5 : 2.4;
}

/** On the train, how far the wave has come instead of a map. */
function waveHtml() {
  if (state.map.arena) {
    return `Level ${state.level}, the end of the line`;
  }
  const left = countWaveEnemies();
  const count = left > 0 ? `<div>${left} left</div>` : '';
  return `Level ${state.level}, ${currentStageName().toLowerCase()} of ${WAVES.length}${count}`;
}

/** In the glacier, which chamber this is and who is left in it. */
function chamberHtml(glacier: Glacier) {
  const left = countChamberEnemies(glacier);
  const count = left > 0 ? `<div>${left} left</div>` : '';
  const place = `chamber ${glacier.number} of ${glacier.chambers.length - 1}`;
  return `Level ${state.level}, ${glacier.number > 0 ? place : 'the glacier'}${count}`;
}

function stageHtml() {
  if (state.glacier) {
    return chamberHtml(state.glacier);
  }
  if (state.ride) {
    return waveHtml();
  }
  const { level, stage, route } = state;
  const act = currentAct();
  const mapCount = stage === campStageOf(act) ? '' : ` of ${act.mapCount}`;
  const place = currentStageName().toLowerCase() + mapCount;
  const effects =
    route.curse && route.boon
      ? `<div class="curse-text">${CURSES[route.curse].name}</div>
        <div class="boon-text">${BOONS[route.boon].name}</div>`
      : '';
  return `Level ${level}, ${place}${effects}`;
}

/** How far along the line at the top the player is. */
function shownProgress() {
  if (state.glacier) {
    return glacierProgress(state.glacier);
  }
  return state.ride ? rideProgress() : state.progress;
}

/** Refreshes everything that changes all the time. */
export function updateHud() {
  const { hero, totals } = state;
  getElement('#hud').classList.toggle('is-hidden', state.opening !== null);
  getElement('#xp-bar i').style.width = toPercent(state.xp / state.xpNeeded);
  getElement('.health-bar i').style.width = toPercent(hero.health / totals.maxHealth);
  const shield = Math.floor(state.shield);
  getElement('.health-bar').classList.toggle('has-shield', shield > 0);
  getElement('.health-bar b').textContent =
    `${Math.ceil(hero.health)}${shield > 0 ? ` + ${shield}` : ''} / ${totals.maxHealth}`;
  getElement('#stage-info').innerHTML = stageHtml();
  getElement('#run-info').innerHTML =
    `${formatTime(state.time)}<br><span class="gold">${state.gold} gold</span>`;
  getElement('#progress-bar em').style.left = toPercent(shownProgress());

  const isFighting = isBossFightActive();
  getElement('#boss-bar').hidden = !isFighting;
  if (isFighting) {
    getElement('#boss-bar').innerHTML = joinHtml(bossFights(), bossBarHtml);
  }
}

/** The name and health of a boss. Two at once stand side by side. */
function bossBarHtml(fight: BossFight) {
  const isFrozen = Boolean(fight.gloom && fight.boss?.ice);
  const isProtected = !fight.isWon && (isFrozen || isBossProtected(fight));
  const protection = isFrozen ? 'frozen' : 'protected by his lamp';
  const note = isProtected && !fight.partner ? `: ${protection}` : '';
  const classes = [
    isProtected ? 'is-protected' : '',
    isFrozen ? 'is-frozen' : '',
    fight.isWon ? 'is-beaten' : '',
  ].join(' ');
  return `
    <section class="${classes}">
      <b>${bossOf(fight).name}${note}</b>
      <div><i style="width:${toPercent(bossHealthShare(fight))}"></i></div>
    </section>`;
}

function gateMarkerHtml(gate: Gate) {
  const kind = gate.isBossGate ? 'boss' : gate.isOpen && 'open';
  const left = toPercent(gate.distanceAlongPath / state.map.length);
  return `<span class="${kind || ''}" style="left:${left}"></span>`;
}

/** Marks where each wave but the first begins. */
function waveMarkersHtml() {
  return joinHtml(
    WAVES.slice(1),
    (_, index) =>
      `<span class="${WAVES[index].endsAtStation ? 'station' : ''}" style="left:${toPercent((index + 1) / WAVES.length)}"></span>`,
  );
}

/** Marks every chamber of the glacier but the first and the last. */
function chamberMarkersHtml({ chambers }: Glacier) {
  const count = chambers.length - 1;
  return joinHtml(
    chambers.slice(2),
    (_, index) => `<span style="left:${toPercent((index + 1) / count)}"></span>`,
  );
}

function currentMarkersHtml() {
  if (state.glacier) {
    return chamberMarkersHtml(state.glacier);
  }
  return state.ride ? waveMarkersHtml() : joinHtml(state.map.gates, gateMarkerHtml);
}

/** Redraws the line at the top that shows the map's gates. Call this when one opens. */
export function updateProgressBar() {
  const markers = currentMarkersHtml();
  // the last element marks the player, and updateHud moves it
  getElement('#progress-bar').innerHTML = `${markers}<em></em>`;
}

function powerIconHtml([id, rank]: [PowerId, number]) {
  const evolvedClass = hasEvolved(id) ? 'evolved' : '';
  return `<div class="icon ${evolvedClass}">${POWERS[id].icon}<small>${rank}</small></div>`;
}

function slotIconHtml(slot: SlotId) {
  const item = state.items[slot];
  const wornClass = item?.isRare ? 'yellow' : 'blue';
  return `<div class="icon ${item ? wornClass : 'empty'}">${ITEM_SLOTS[slot].icon}</div>`;
}

/** Redraws the row of powers and items. Call this when any of them changes. */
export function updateLoadoutBar() {
  const freeSlots = powerLimit() < Infinity ? freePowerSlots() : 0;
  getElement('#power-icons').innerHTML =
    joinHtml(entriesOf(state.powers), powerIconHtml) +
    '<div class="icon free"></div>'.repeat(freeSlots);
  getElement('#item-icons').innerHTML = joinHtml(keysOf(ITEM_SLOTS), slotIconHtml);
}
