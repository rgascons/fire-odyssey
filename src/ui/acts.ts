/** Choosing where to go, for players who have more than one act. */
import type { Act, Actions, Item, Tileset } from '../types/index.ts';
import { OPEN_ACTS } from '../data/acts.ts';
import { describeEffect } from '../data/items.ts';
import { TILESETS } from '../data/tiles.ts';
import { RIDE_ACT, RIDE_GOLD_WORTH, RIDE_UNLOCK_ACT } from '../data/waves.ts';
import { floorPatternOf } from '../draw/tiles.ts';
import { startFullRide } from '../game/ride.ts';
import { startFullRun } from '../game/run.ts';
import { state } from '../game/state.ts';
import { bank, isActUnlocked, isRideUnlocked } from '../save/bank.ts';
import { openClassChoice } from './classes.ts';
import { openDialog } from './dialog.ts';
import { buttonHtml, goldStampHtml, joinHtml, keyHint } from './html.ts';
import { openStartScreen } from './start.ts';

/** Somewhere a run can go. The keys 1, 2 and so on choose them in order. */
interface Destination {
  /** Where it is on the way, such as "Act 1". */
  place: string;
  name: string;
  description: string;
  tileset: Tileset;
  isUnlocked: boolean;
  goldWorth: number;
  /** What to do to come here, shown until then. */
  condition: string;
  begin: () => void;
}

/** Suggested the next time. At first that is the farthest the player can go. */
let lastDestination: number | null = null;

function actDestination({ name, description, goldWorth, tiles }: Act, index: number): Destination {
  const act = index + 1;
  return {
    place: `Act ${act}`,
    name,
    description,
    tileset: TILESETS[tiles[0]],
    isUnlocked: isActUnlocked(act),
    goldWorth,
    condition:
      act === RIDE_UNLOCK_ACT + 1
        ? 'Ride the last train to the end of the line to come here'
        : `Beat act ${act - 1} to come here`,
    begin: () => openClassChoice((id) => startFullRun(id, act), { act, isFullRun: true }),
  };
}

/** Every act, and the last train right after the one that leads to it. */
function listDestinations(): Destination[] {
  const destinations = OPEN_ACTS.map(actDestination);
  destinations.splice(RIDE_UNLOCK_ACT, 0, {
    place: 'Interlude',
    name: TILESETS.train.name,
    description: TILESETS.train.description,
    tileset: TILESETS.train,
    isUnlocked: isRideUnlocked(),
    goldWorth: RIDE_GOLD_WORTH,
    condition: `Beat act ${RIDE_UNLOCK_ACT} to catch it`,
    begin: () => openClassChoice(startFullRide, { act: RIDE_ACT, isFullRun: true }),
  });
  return destinations;
}

function destinationCardHtml(destination: Destination, key: number) {
  const { place, name, description, goldWorth, tileset, isUnlocked, condition } = destination;
  floorPatternOf(tileset); // painting the floor also makes its preview picture
  const background = tileset.previewUrl
    ? `url(${tileset.previewUrl}) 0 0/84px`
    : tileset.groutColor;
  return `
    <button class="card route" data-action="${key}" ${isUnlocked ? '' : 'disabled'}>
      ${goldStampHtml(goldWorth)}
      <i style="background:${background};border-color:${tileset.waterColors[0]}"></i>
      <span>${place}</span>
      <strong>${name}</strong>
      <div>${isUnlocked ? description : condition}</div>
    </button>`;
}

function keptItemHtml(item: Item) {
  return `<p>You begin with the item you kept: <b class="gold">${item.name}</b>. ${describeEffect(item)}.</p>`;
}

function openDestinationChoice() {
  const destinations = listDestinations();
  const choose = (index: number) => {
    lastDestination = index;
    destinations[index].begin();
  };
  const farthest = destinations.findLastIndex(({ isUnlocked }) => isUnlocked);
  const suggested = Math.min(lastDestination ?? farthest, farthest);
  const actions: Actions = {
    g: () => choose(suggested),
    x: openStartScreen,
    p: openStartScreen,
  };
  destinations.forEach(({ isUnlocked }, index) => {
    if (isUnlocked) {
      actions[index + 1] = () => choose(index);
    }
  });
  openDialog(
    `<h2>Where to?</h2>
    <div class="cards places">
      ${joinHtml(destinations, (destination, index) => destinationCardHtml(destination, index + 1))}
    </div>
    <p>Every run starts again at level 1.</p>
    ${bank.keptItem ? keptItemHtml(bank.keptItem) : ''}
    ${buttonHtml('g', `${destinations[suggested].name}${keyHint('Enter')}`)}
    ${buttonHtml('x', `Back${keyHint('X')}`, { isSecondary: true })}`,
    actions,
  );
  state.openScreen = 'acts';
}

/** Begins a new run: to a place of the player's choice, if they have more than one, and a class. */
export function openNewRun() {
  if (isActUnlocked(2)) {
    openDestinationChoice();
  } else {
    openClassChoice((classId) => startFullRun(classId, 1), { isFullRun: true });
  }
}
