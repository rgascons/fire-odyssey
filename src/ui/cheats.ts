/**
 * The cheats: every way to begin somewhere in the middle, in one list. Only there if the address
 * says `?practice`, and nothing in it earns or unlocks anything.
 */
import type { Actions, ClassId } from '../types/index.ts';
import { RIDE_ACT, WAVES } from '../data/waves.ts';
import {
  createBustedBuild,
  createSampleBuild,
  startAfterGlacier,
  startDeckTrial,
  startGlacierTrial,
  startLakeTrial,
  startPractice,
  startVansheeTrial,
  startWithOpening,
} from '../game/practice.ts';
import { startRide, startRideAtStation } from '../game/ride.ts';
import { openClassChoice } from './classes.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, joinHtml, keyHint } from './html.ts';
import { openKeepsakeScreen } from './keepsakes.ts';
import { openStartScreen } from './start.ts';

interface Cheat {
  /** Longer than any key, so that it can only be clicked. */
  id: string;
  name: string;
  open: () => void;
}

/** Opens the class choice for a practice run. */
function practice(begin: (id: ClassId) => void, act = 1) {
  return () => openClassChoice(begin, { act, isPractice: true });
}

const CHEAT_GROUPS: { title: string; cheats: Cheat[] }[] = [
  {
    title: 'For any of these',
    cheats: [
      {
        id: 'keepsakes',
        name: 'Choose your keepsakes',
        open: () => openKeepsakeScreen(openCheatScreen, true),
      },
    ],
  },
  {
    title: 'Act 1',
    cheats: [
      {
        id: 'opening',
        name: 'The beginning, with the flame',
        open: practice(startWithOpening),
      },
      {
        id: 'camp',
        name: 'The camp',
        open: practice((id) => startPractice(createSampleBuild(false, id))),
      },
      {
        id: 'bellringer',
        name: 'The Bellringer',
        open: practice((id) => startPractice(createSampleBuild(true, id), true)),
      },
      {
        id: 'bustedBellringer',
        name: 'The Bellringer, with a busted build',
        open: practice((id) => startPractice(createBustedBuild(id), true)),
      },
    ],
  },
  {
    title: 'Act 2',
    cheats: [
      {
        id: 'foreman',
        name: 'The Foreman',
        open: practice((id) => startPractice(createSampleBuild(true, id, 2), true, 2), 2),
      },
      {
        id: 'bustedForeman',
        name: 'The Foreman, with a busted build',
        open: practice((id) => startPractice(createBustedBuild(id, 2), true, 2), 2),
      },
    ],
  },
  {
    title: 'The last train',
    cheats: [
      {
        id: 'ride',
        name: `The whole ride, ${WAVES.length} waves`,
        open: practice((id) => startRide(id), RIDE_ACT),
      },
      {
        id: 'firstStation',
        name: 'From the first station',
        open: practice((id) => startRideAtStation(id, 1), RIDE_ACT),
      },
      {
        id: 'secondStation',
        name: 'From the second station',
        open: practice((id) => startRideAtStation(id, 2), RIDE_ACT),
      },
      {
        id: 'bothBosses',
        name: 'Both bosses at once',
        open: practice((id) => startRideAtStation(id, 3), RIDE_ACT),
      },
    ],
  },
  {
    title: 'Act 3',
    cheats: [
      {
        id: 'glacier',
        name: 'From the start, with the glacier',
        open: practice(startGlacierTrial, 3),
      },
      {
        id: 'graveyard',
        name: 'The Waiting Fleet, after the glacier',
        open: practice((id) => startAfterGlacier(id, 'graveyard'), 3),
      },
      {
        id: 'lighthouses',
        name: 'The Unlit Road, after the glacier',
        open: practice((id) => startAfterGlacier(id, 'lighthouses'), 3),
      },
      {
        id: 'lake',
        name: 'The frozen lake, and the ship',
        open: practice(startLakeTrial, 3),
      },
      {
        id: 'gloom',
        name: '‘One Eye’ Gloom',
        open: practice((id) => startDeckTrial(id), 3),
      },
      {
        id: 'gloomLoose',
        name: '‘One Eye’ Gloom, off the wheel',
        open: practice((id) => startDeckTrial(id, 1), 3),
      },
      {
        id: 'gloomShip',
        name: '‘One Eye’ Gloom, and the whole ship',
        open: practice((id) => startDeckTrial(id, 2), 3),
      },
      {
        id: 'vanshee',
        name: 'The rare gate, and who sings behind it',
        open: practice(startVansheeTrial, 3),
      },
    ],
  },
];

function cheatHtml({ id, name }: Cheat) {
  return `<button class="cheat" data-action="${id}">${name}</button>`;
}

/** Shows the list. */
export function openCheatScreen() {
  const actions: Actions = { g: openStartScreen, p: openStartScreen };
  for (const { id, open } of CHEAT_GROUPS.flatMap(({ cheats }) => cheats)) {
    actions[id] = open;
  }
  openDialog(
    `<h2>Cheats</h2>
    <p>Begin wherever you like. This earns and unlocks nothing.</p>
    <div class="cheat-list">
      ${joinHtml(CHEAT_GROUPS, ({ title, cheats }) => `<h3>${title}</h3>${joinHtml(cheats, cheatHtml)}`)}
    </div>
    ${buttonHtml('g', `Back${keyHint('Enter')}`, { isSecondary: true })}`,
    actions,
  );
}
