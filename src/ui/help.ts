/**
 * How to play, for whoever asks. It opens from the start screen and the pause screen. Every system
 * that players meet belongs here. Those they have to unlock stay out of it until then.
 */
import { isAndroidApp, isPracticeEnabled, isTouchScreen } from '../core/flags.ts';
import { EVOLUTION_RANK } from '../data/evolutions.ts';
import { areEvolutionsUnlocked } from '../game/evolutions.ts';
import { bank, isActUnlocked, isRideUnlocked } from '../save/bank.ts';
import { keepsRunLogs, store } from '../save/store.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint } from './html.ts';
import { hasKeepsakes } from './keepsakes.ts';

/** Empty until the player has seen it come down. */
function flameText() {
  return bank.hasSeenOpening
    ? 'It is the last one, and you carry it. Bring it to the Lamplighter’s Tomb within Mount Galleon.'
    : '';
}

function controlsText() {
  return isTouchScreen()
    ? 'Hold and drag anywhere to move. Tap the Dodge button to dodge.'
    : 'WASD, arrow keys, or hold and drag to move. Space dodges, P pauses, M mutes.';
}

/** Empty until evolutions are unlocked, so that they come as a surprise. */
function evolutionText() {
  return areEvolutionsUnlocked()
    ? `A power at rank ${EVOLUTION_RANK} can evolve if you own its partner. Pause to see the recipes.`
    : '';
}

/** Empty until the train takes the player along. */
function trainText() {
  return isRideUnlocked()
    ? 'Clear a wave to get a power and some health back. Every other wave gives an item, and every station a choice.'
    : '';
}

/** Empty until the frozen sea is open. */
function frozenSeaText() {
  return isActUnlocked(3)
    ? 'Your flame thaws whatever you come near: monsters, cannons, chests, and the way itself. Hold it to a gate in the glacier to choose what comes next.'
    : '';
}

/** Empty until the first ticket, for the same reason. In practice they are there from the start. */
function keepsakeText() {
  return hasKeepsakes() || isPracticeEnabled()
    ? `Passives that bend the rules. One comes along on every run. Your first ride to the end of the line gives a ticket, which unlocks one for good, and gold improves it.`
    : '';
}

/** Where the player's progress goes, which depends on where the game runs. Empty if nowhere. */
function savingText() {
  if (!store) {
    return '';
  }
  return isAndroidApp() || keepsRunLogs()
    ? 'Your progress is saved on this device.'
    : 'Your progress is saved in this browser.';
}

/** Shows the rules. `goBack` opens the screen it came from. */
export function openHelpScreen(goBack: () => void) {
  const allTopics: [title: string, text: string][] = [
    ['The flame', flameText()],
    ['Controls', controlsText()],
    ['Dodging', 'Nothing can hurt you while you do. Ready again in 2.5 seconds.'],
    ['Gates', 'Kill the elites at a gate to open it and gain a level.'],
    ['Shrines', 'Stand on one to call elites that carry double gold.'],
    [
      'The way',
      'Cross four maps, each harder than the last, with a camp on the way and a boss at the end.',
    ],
    ['The last train', trainText()],
    ['The frozen sea', frozenSeaText()],
    ['Powers', 'Your attacks. Level up to get new ones, or to make them stronger.'],
    ['Evolutions', evolutionText()],
    ['Keepsakes', keepsakeText()],
    [
      'Gold',
      'Buys permanent upgrades and classes. Farther places pay more at home. You lose half if you die, and the rest if you do not spend it before your next run.',
    ],
    ['Saving', savingText()],
  ];
  const topics = allTopics.filter(([, text]) => text);
  openDialog(
    `<h2>How to play</h2>
    <dl class="help">
      ${joinHtml(topics, ([title, text]) => `<dt>${title}</dt><dd>${text}</dd>`)}
    </dl>
    ${buttonHtml('g', `Back${keyHint('Enter')}`)}`,
    { g: goBack, x: goBack, p: goBack },
  );
}
