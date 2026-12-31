/** Level-up choices: powers and evolutions on even levels, stats on odd ones. */
import type { Actions, EvolutionId, PowerId, StatId } from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { keysOf, random, takeRandom } from '../core/utils.ts';
import { EVOLUTIONS } from '../data/evolutions.ts';
import { POWERS } from '../data/powers.ts';
import { STATS } from '../data/stats.ts';
import { evolve, readyEvolutions } from '../game/evolutions.ts';
import { healingMultiplier, healWithText } from '../game/healing.ts';
import { pickPowersToOffer } from '../game/power-pool.ts';
import { startingPickCount } from '../game/run.ts';
import { keepsakeStrength, state } from '../game/state.ts';
import { recalculateTotals } from '../game/totals.ts';
import { logEvent, secondsSince } from '../save/log.ts';
import { TUNING } from '../tuning.ts';
import { openDialog } from './dialog.ts';
import {
  buttonHtml,
  cardKeysText,
  joinHtml,
  keyHint,
  paragraphHtml,
  powerCardContentHtml,
  powerLimitText,
} from './html.ts';
import { updateLoadoutBar } from './hud.ts';

const CHOICE_COUNT = 3;
/** At most this many of the choices are evolutions, so there is always an ordinary power too. */
const MAX_EVOLUTION_CHOICES = 2;
const HEAL_KEY = '4';
/** What a level-up gives when every power is already at its highest rank. */
const HEAL_WHEN_MAXED = 20;

/** Opens the choice for the oldest level-up still waiting. */
export function openLevelUp() {
  state.pendingLevelUps--;
  sounds.level();
  refillRerolls();
  const level = state.level - state.pendingLevelUps;
  if (level % 2 === 0) {
    openPowerChoice(level);
  } else {
    openStatChoice(level);
  }
}

/** Opens the choice of a power to begin the run with. */
export function openStartingPick() {
  refillRerolls();
  sounds.level();
  openPowerChoice(state.level, { title: startingPickTitle(), isStartingPick: true });
}

/** Opens the choice of a power for clearing a wave. */
export function openBonusPick() {
  refillRerolls();
  sounds.level();
  openPowerChoice(state.level, { title: 'Wave cleared. Choose a power' });
}

// ---------- other choices ----------

const REROLL_KEY = 'r';

/** Loaded dice: every choice can be exchanged a few times. */
function refillRerolls() {
  state.rerollsLeft = keepsakeStrength('loadedDice');
}

/** The action that asks for other choices, or nothing if the dice are used up. */
function rerollActions(level: number, offered: string[], reopen: () => void): Actions {
  if (state.rerollsLeft < 1) {
    return {};
  }
  return {
    [REROLL_KEY]: () => {
      state.rerollsLeft--;
      logEvent('reroll', { level, offered });
      sounds.gem(0.7);
      reopen();
    },
  };
}

function rerollButtonHtml() {
  const { rerollsLeft } = state;
  if (rerollsLeft < 1) {
    return '';
  }
  const count = rerollsLeft > 1 ? `, ${rerollsLeft} left` : '';
  return buttonHtml(REROLL_KEY, `Roll the dice again${count}${keyHint('R')}`, {
    isSecondary: true,
  });
}

// ---------- stats ----------

function pickStatChoices(avoided: StatId[]): StatId[] {
  const available = keysOf(STATS).filter((id) => !STATS[id].isRare && !avoided.includes(id));
  const choices = Array.from({ length: CHOICE_COUNT }, () => takeRandom(available));
  if (state.totals.maxDodges < TUNING.maxDodges && random() < TUNING.secondDodgeChance) {
    choices[Math.floor(random() * CHOICE_COUNT)] = 'dodge';
  }
  return choices;
}

function takeStat(id: StatId) {
  const previousMaxHealth = state.totals.maxHealth;
  state.stats[id] = (state.stats[id] ?? 0) + 1;
  recalculateTotals();
  state.hero.health += state.totals.maxHealth - previousMaxHealth;
}

function statCaption(id: StatId) {
  if (STATS[id].isRare) {
    return 'Rare';
  }
  const count = state.stats[id];
  if (!count) {
    return '';
  }
  return `Taken ${count} ${count > 1 ? 'times' : 'time'}`;
}

function statCardHtml(id: StatId, key: number) {
  const { name, description, isRare } = STATS[id];
  return `
    <button class="card ${isRare ? 'yellow' : ''}" data-action="${key}">
      <strong>${name}</strong>
      <div>${description}</div>
      <span>${statCaption(id)}</span>
    </button>`;
}

function openStatChoice(level: number, avoided: StatId[] = []) {
  const openedAt = performance.now();
  const choices = pickStatChoices(avoided);
  const actions = rerollActions(level, choices, () => openStatChoice(level, choices));
  choices.forEach((id, index) => {
    actions[index + 1] = () => {
      takeStat(id);
      logEvent('stat', {
        level,
        offered: choices,
        picked: id,
        secondsToChoose: secondsSince(openedAt),
      });
    };
  });
  openDialog(
    `<h2>Level ${level}</h2>
    <div class="cards stat-cards">
      ${joinHtml(choices, (id, index) => statCardHtml(id, index + 1))}
    </div>
    ${rerollButtonHtml()}
    ${paragraphHtml(cardKeysText(choices.length))}`,
    actions,
  );
  state.choices = choices;
}

// ---------- powers ----------

interface PowerChoices {
  evolutions: EvolutionId[];
  powers: PowerId[];
}

/** A power that is ready to evolve always takes one of the places. */
function pickPowerChoices(isStartingPick: boolean, avoided: PowerId[]): PowerChoices {
  const evolutions = isStartingPick ? [] : readyEvolutions().slice(0, MAX_EVOLUTION_CHOICES);
  return { evolutions, powers: pickPowersToOffer(CHOICE_COUNT - evolutions.length, avoided) };
}

function evolutionCardHtml(id: EvolutionId, key: number) {
  return `
    <button class="card evolution" data-action="${key}">
      ${POWERS[id].icon}
      <strong>${EVOLUTIONS[id].name}</strong>
      <span>Evolved from ${POWERS[id].name}</span>
      <div>${EVOLUTIONS[id].description}</div>
    </button>`;
}

function powerCardHtml(id: PowerId, key: number) {
  return `<button class="card" data-action="${key}">${powerCardContentHtml(id)}</button>`;
}

function healCardHtml(healAmount: number) {
  const shownAmount = Math.round(healAmount * healingMultiplier());
  return `
    <button class="card heal" data-action="${HEAL_KEY}">
      <strong>Heal ${shownAmount} health instead</strong>
      <span>
        You are at ${Math.ceil(state.hero.health)} of ${state.totals.maxHealth}.
        You give up this power for good.
      </span>
    </button>`;
}

/** Numbers the choices if there are several, so that a second one does not look like a mistake. */
function startingPickTitle() {
  const count = startingPickCount();
  const number = count - state.startingPicks;
  const progress = count > 1 ? ` (${number} of ${count})` : '';
  return `Choose a power to start with${progress}`;
}

interface PowerChoiceOptions {
  title?: string;
  /** Before the first map there is nothing to evolve or to heal yet. */
  isStartingPick?: boolean;
  /** What the player has just turned down. It only comes back if there is nothing else. */
  avoided?: PowerId[];
}

function openPowerChoice(
  level: number,
  { title = `Level ${level}`, isStartingPick = false, avoided = [] }: PowerChoiceOptions = {},
) {
  const openedAt = performance.now();
  const { evolutions, powers } = pickPowerChoices(isStartingPick, avoided);
  const choices = [...evolutions.map((id) => `evolution:${id}`), ...powers];
  if (choices.length === 0) {
    state.hero.health = Math.min(state.totals.maxHealth, state.hero.health + HEAL_WHEN_MAXED);
    return;
  }

  const actions = rerollActions(level, choices, () =>
    openPowerChoice(level, { title, isStartingPick, avoided: powers }),
  );
  evolutions.forEach((id, index) => {
    actions[index + 1] = () => {
      evolve(id);
      logEvent('evolve', {
        level,
        offered: choices,
        picked: id,
        secondsToChoose: secondsSince(openedAt),
      });
      updateLoadoutBar();
    };
  });
  const firstPowerKey = evolutions.length + 1;
  powers.forEach((id, index) => {
    actions[firstPowerKey + index] = () => {
      const rank = (state.powers[id] ?? 0) + 1;
      state.powers[id] = rank;
      logEvent('pick', {
        level,
        offered: choices,
        picked: id,
        rank,
        secondsToChoose: secondsSince(openedAt),
      });
      updateLoadoutBar();
    };
  });

  const { hero, totals } = state;
  const canHeal = !isStartingPick && hero.health < totals.maxHealth * TUNING.healOfferBelow;
  const healAmount = Math.round(totals.maxHealth * TUNING.healOfferShare);
  if (canHeal) {
    actions[HEAL_KEY] = () => {
      logEvent('rest', { level, health: Math.round(hero.health), offered: choices });
      healWithText(healAmount, 'rest');
    };
  }

  openDialog(
    `<h2>${title}</h2>
    <div class="cards">
      ${joinHtml(evolutions, (id, index) => evolutionCardHtml(id, index + 1))}
      ${joinHtml(powers, (id, index) => powerCardHtml(id, firstPowerKey + index))}
    </div>
    ${canHeal ? healCardHtml(healAmount) : ''}
    ${rerollButtonHtml()}
    ${paragraphHtml(powerLimitText(), cardKeysText(canHeal ? Number(HEAL_KEY) : choices.length))}`,
    actions,
  );
  state.choices = choices;
}
