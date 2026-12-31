/** The start screen. */
import { isPracticeEnabled, isTouchScreen } from '../core/flags.ts';
import { keysOf } from '../core/utils.ts';
import { state } from '../game/state.ts';
import { bank, ticketsLeft } from '../save/bank.ts';
import { openNewRun } from './acts.ts';
import { openCheatScreen } from './cheats.ts';
import { openDialog } from './dialog.ts';
import { openHelpScreen } from './help.ts';
import { buttonHtml, keyHint, paragraphHtml } from './html.ts';
import { hasKeepsakes, openKeepsakeScreen } from './keepsakes.ts';
import { FLAME_ICON } from './story.ts';
import { bankStatusText, openUpgradeScreen } from './upgrades.ts';

/** Just enough to begin. The rest is on the help screen. */
function introductionHtml() {
  const controls = isTouchScreen()
    ? '<b>Hold and drag</b> to move. Tap <b>Dodge</b> to dash out of danger.'
    : `<b>WASD</b> or <b>arrow keys</b> to move. <b>Space</b> to dash out of danger.<br>
      <b>P</b> pauses, <b>M</b> mutes.`;
  return `<p>Your attacks fire on their own. Keep moving.</p><p>${controls}</p>`;
}

/** Says so if a ticket is waiting to be used. */
function keepsakeButtonText() {
  const tickets = ticketsLeft();
  const count = tickets > 0 ? `, ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} to use` : '';
  return `Keepsakes${count}${keyHint('K')}`;
}

/** The first screen: the controls, and where to begin. */
export function openStartScreen() {
  const hasProgress =
    bank.gold > 0 || keysOf(bank.upgrades).length > 0 || bank.unlockedClasses.length > 0;
  openDialog(
    `${FLAME_ICON}
    <h1>Fire Odyssey</h1>
    ${introductionHtml()}
    ${hasProgress ? `<p><b class="gold">${bank.gold} gold to spend</b></p>` : ''}
    ${paragraphHtml(bankStatusText())}
    ${buttonHtml('g', `Start${keyHint('Enter')}`)}
    ${hasProgress ? buttonHtml('u', `Upgrades${keyHint('U')}`, { isSecondary: true }) : ''}
    ${hasKeepsakes() ? buttonHtml('k', keepsakeButtonText(), { isSecondary: true }) : ''}
    ${buttonHtml('h', `How to play${keyHint('H')}`, { isSecondary: true })}
    ${isPracticeEnabled() ? buttonHtml('c', `Cheats${keyHint('C')}`, { isSecondary: true }) : ''}`,
    {
      g: openNewRun,
      u: openUpgradeScreen,
      ...(hasKeepsakes() && { k: () => openKeepsakeScreen(openStartScreen) }),
      h: () => openHelpScreen(openStartScreen),
      ...(isPracticeEnabled() && { c: openCheatScreen }),
    },
  );
  state.openScreen = 'start';
}
