/** The words of the story. There are few of them, and never in the middle of a fight. */
import { openDialog } from './dialog.ts';
import { buttonHtml, keyHint } from './html.ts';

/** The flame of the game's icon, for its title. */
export const FLAME_ICON = `
  <svg class="flame" viewBox="42 22 24 43" aria-hidden="true">
    <path d="M54 24 65 43 54 63 43 43z" fill="#ffd23f"/><path d="m54 36 5.5 9L54 55l-5.5-10z" fill="#f3ead8"/>
  </svg>`;

/** What the player has to do, and why. Shown once, after the flame has come down to them. */
export function openStoryDialog() {
  openDialog(
    `${FLAME_ICON}
    <h2>You carry the last flame</h2>
    <p class="story">Bring it to the Lamplighter’s Tomb, deep within Mount Galleon, and end this world of horror.</p>
    ${buttonHtml('g', `Carry it${keyHint('Enter')}`)}`,
    { g: () => {} },
  );
}
