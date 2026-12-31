/**
 * The bank: gold brought back from the last run, the permanent upgrades and classes it bought, and
 * tickets with the keepsakes they unlocked.
 *
 * It is stored in one document, `save/bank`. The stored copy is never written before it has been
 * read, so a page that cannot reach its store can never replace a player's progress.
 */
import type { Bank, ClassId, Item, KeepsakeId, UpgradeId } from '../types/index.ts';
import { entriesOf, keysOf } from '../core/utils.ts';
import { CLASSES } from '../data/classes.ts';
import { AFFIXES, ITEM_SLOTS, SPECIAL_EFFECTS } from '../data/items.ts';
import {
  KEEPSAKES,
  KEEPSAKES_PER_RUN,
  keepsakeRankPrice,
  MAX_KEEPSAKE_RANK,
} from '../data/keepsakes.ts';
import { UPGRADES, upgradeRankPrice } from '../data/upgrades.ts';
import { RIDE_UNLOCK_ACT, STATION_NAMES } from '../data/waves.ts';
import { state } from '../game/state.ts';
import { refreshClassChoice } from '../ui/classes.ts';
import { refreshKeepsakeScreen } from '../ui/keepsakes.ts';
import { openStartScreen } from '../ui/start.ts';
import { openUpgradeScreen } from '../ui/upgrades.ts';
import { store } from './store.ts';

const RETRY_MILLISECONDS = 3000;

/** The names upgrades have in stored documents. Never change these: existing saves use them. */
const STORED_UPGRADE_NAMES: Record<UpgradeId, string> = {
  damage: 'dmg',
  health: 'hp',
  cooldown: 'cd',
  area: 'area',
  speed: 'spd',
  regeneration: 'regen',
  gold: 'gold',
  xp: 'xp',
  headStart: 'head',
  secondWind: 'wind',
};

/** The names classes have in stored documents. Never change these either. */
const STORED_CLASS_NAMES: Record<ClassId, string> = {
  lamplighter: 'lamplighter',
  reaper: 'reaper',
  winterling: 'winterling',
  ringer: 'ringer',
  sapper: 'sapper',
  delver: 'delver',
  canary: 'canary',
};

/** The names keepsakes have in stored documents. Never change these either. */
const STORED_KEEPSAKE_NAMES: Record<KeepsakeId, string> = {
  stowaway: 'ghost',
  loadedDice: 'dice',
  perfectTiming: 'watch',
  sixthFinger: 'finger',
  crackedBell: 'bell',
  lodestone: 'magnet',
  redWhistle: 'whistle',
  hourglass: 'glass',
  ramsHorn: 'horn',
  fatPurse: 'purse',
  wantedPoster: 'poster',
  woolBlanket: 'blanket',
};

/** The bank as it is stored. */
interface StoredBank {
  gold: number;
  /** Upgrade ranks, by stored name. */
  up: Record<string, number>;
  /** Unlocked classes, by stored name. Missing in saves from before version 17. */
  classes?: string[];
  /** The highest act beaten. Missing in saves from before version 18. */
  acts?: number;
  /** Stations of the train that each class reached, by stored name. Missing until the first. */
  tix?: Record<string, number>;
  /** Keepsake ranks, by stored name. Missing until the first. */
  keep?: Record<string, number>;
  /** The keepsakes that come along, by stored name. Missing if there are none. */
  bag?: string[];
  /** Whether the last train has reached the end of its line. Missing until then. */
  rode?: boolean;
  /** Whether the player has read what the last flame is for. Missing until then. */
  flame?: boolean;
  /** The item kept for the next run. Its names are the ones in types/ids.ts. */
  kept?: Partial<Item>;
  /** Id of the last payment collected. */
  got: string;
  /** When it was saved, in milliseconds. */
  at: number;
}

/** Gold to be added once, left in `save/owed` by whoever runs the game. */
interface StoredPayment {
  id: string;
  gold: number;
}

/** The bank of someone who has never played. */
export function createEmptyBank(): Bank {
  return {
    gold: 0,
    upgrades: {},
    unlockedClasses: [],
    actsBeaten: 0,
    stationsReached: {},
    keepsakes: {},
    packedKeepsakes: [],
    hasSeenOpening: false,
    hasFinishedRide: false,
  };
}

export let bank: Bank = createEmptyBank();

/** Whether the stored bank has been read. Until then nothing may be bought or saved. */
export let isBankLoaded = false;

/** Whether the last attempt to save failed. */
export let hasBankSaveFailed = false;

let isSaving = false;
let shouldSaveAgain = false;

/** Replaces the bank on this page without saving it. For tests and bots. */
export function replaceBank(newBank: Bank) {
  bank = newBank;
}

/** The price of the next rank of an upgrade. */
export function nextRankPrice(id: UpgradeId) {
  return upgradeRankPrice(id, (bank.upgrades[id] ?? 0) + 1);
}

/** Whether gold may be spent: not before the stored bank has been read. */
export function canSpendGold() {
  return !store || isBankLoaded;
}

/** Whether the player could buy the next rank of an upgrade right now. */
export function canBuyUpgrade(id: UpgradeId) {
  const hasRanksLeft = (bank.upgrades[id] ?? 0) < UPGRADES[id].maxRank;
  return canSpendGold() && hasRanksLeft && bank.gold >= nextRankPrice(id);
}

/** Whether there is anything at all the player could buy right now. */
export function canBuyAnything() {
  return (
    keysOf(UPGRADES).some(canBuyUpgrade) ||
    keysOf(CLASSES).some(canUnlockClass) ||
    keysOf(KEEPSAKES).some(canImproveKeepsake)
  );
}

/**
 * Takes away all gold that was not spent, which happens when a new run begins. Saving it up over
 * many short runs would be as good as one long one otherwise.
 */
export function forfeitGold() {
  bank.gold = 0;
  void saveBank();
}

/** Whether the player may play a class. */
export function isClassUnlocked(id: ClassId) {
  return CLASSES[id].price === 0 || bank.unlockedClasses.includes(id);
}

/** Whether the player could unlock a class right now. */
export function canUnlockClass(id: ClassId) {
  const isForSale = isActUnlocked(CLASSES[id].firstAct ?? 1) && !isClassUnlocked(id);
  return canSpendGold() && isForSale && bank.gold >= CLASSES[id].price;
}

/** Buys a class for good. */
export function unlockClass(id: ClassId) {
  if (!canUnlockClass(id)) {
    return;
  }
  bank.gold -= CLASSES[id].price;
  bank.unlockedClasses.push(id);
  void saveBank();
}

/** Whether the player may play an act: the first, and any after one they have beaten. */
export function isActUnlocked(act: number) {
  return act <= bank.actsBeaten + 1;
}

/** Notes that the boss of an act was defeated. Returns whether that is new. */
export function recordActWin(act: number) {
  if (act <= bank.actsBeaten) {
    return false;
  }
  bank.actsBeaten = act;
  void saveBank();
  return true;
}

/** Whether the last train takes the player along. */
export function isRideUnlocked() {
  return bank.actsBeaten >= RIDE_UNLOCK_ACT;
}

/** Notes that the last train reached the end of its line. Returns whether that is new. */
export function recordRideWin() {
  const isNew = !bank.hasFinishedRide;
  bank.hasFinishedRide = true;
  void saveBank();
  return isNew;
}

// ---------- tickets and keepsakes ----------

/** Notes that a class reached a station of the train. Returns whether that is new. */
export function recordStation(id: ClassId, station: number) {
  if (station <= (bank.stationsReached[id] ?? 0)) {
    return false;
  }
  bank.stationsReached[id] = station;
  void saveBank();
  return true;
}

/** Tickets that have not been used yet. Every keepsake took one. */
export function ticketsLeft() {
  const earned = Object.values(bank.stationsReached).reduce((sum, count) => sum + count, 0);
  return Math.max(0, earned - keysOf(bank.keepsakes).length);
}

/** Whether the player could unlock a keepsake right now. */
export function canUnlockKeepsake(id: KeepsakeId) {
  return canSpendGold() && !bank.keepsakes[id] && ticketsLeft() > 0;
}

/** Uses a ticket on a keepsake, for good. If there is room, it comes along right away. */
export function unlockKeepsake(id: KeepsakeId) {
  if (!canUnlockKeepsake(id)) {
    return;
  }
  bank.keepsakes[id] = 1;
  if (bank.packedKeepsakes.length < KEEPSAKES_PER_RUN) {
    bank.packedKeepsakes.push(id);
  }
  void saveBank();
}

/** Whether the player could improve a keepsake right now. */
export function canImproveKeepsake(id: KeepsakeId) {
  const rank = bank.keepsakes[id];
  const canGrow = rank !== undefined && rank < MAX_KEEPSAKE_RANK;
  return canSpendGold() && canGrow && bank.gold >= keepsakeRankPrice(rank + 1);
}

/** Buys the next rank of a keepsake. */
export function improveKeepsake(id: KeepsakeId) {
  if (!canImproveKeepsake(id)) {
    return;
  }
  const rank = bank.keepsakes[id]! + 1;
  bank.gold -= keepsakeRankPrice(rank);
  bank.keepsakes[id] = rank;
  void saveBank();
}

/** Notes that the player has read the opening, so that later runs begin sooner. */
export function rememberOpening() {
  bank.hasSeenOpening = true;
  void saveBank();
}

function toNumber(value: unknown) {
  return Number(value) || 0;
}

/** Checks a stored item, so that a damaged one is left out instead of breaking a run. */
function readStoredItem(stored: Partial<Item> | undefined): Item | undefined {
  const { slot, effect, strength, name, isRare, bonuses = {} } = stored ?? {};
  const isKnown = slot && slot in ITEM_SLOTS && effect && effect in SPECIAL_EFFECTS;
  if (!isKnown || typeof strength !== 'number' || typeof name !== 'string') {
    return undefined;
  }
  const knownBonuses = entriesOf(bonuses).filter(
    ([id, amount]) => id in AFFIXES && typeof amount === 'number',
  );
  return {
    slot,
    effect,
    strength,
    name,
    isRare: Boolean(isRare),
    bonuses: Object.fromEntries(knownBonuses),
  };
}

function mergeStoredKeepsakes({ tix, keep, bag }: Partial<StoredBank>) {
  for (const id of keysOf(CLASSES)) {
    const storedCount = Math.min(STATION_NAMES.length, toNumber(tix?.[STORED_CLASS_NAMES[id]]));
    const count = Math.max(bank.stationsReached[id] ?? 0, storedCount);
    if (count > 0) {
      bank.stationsReached[id] = count;
    }
  }
  for (const id of keysOf(KEEPSAKES)) {
    const name = STORED_KEEPSAKE_NAMES[id];
    const storedRank = Math.min(MAX_KEEPSAKE_RANK, toNumber(keep?.[name]));
    const rank = Math.max(bank.keepsakes[id] ?? 0, storedRank);
    if (rank > 0) {
      bank.keepsakes[id] = rank;
    }
    const hasRoom = bank.packedKeepsakes.length < KEEPSAKES_PER_RUN;
    if (rank > 0 && hasRoom && bag?.includes(name) && !bank.packedKeepsakes.includes(id)) {
      bank.packedKeepsakes.push(id);
    }
  }
}

/** The tickets and keepsakes as they are stored. Nothing for players who have none. */
function toStoredKeepsakes(): Pick<StoredBank, 'tix' | 'keep' | 'bag'> {
  const { stationsReached, keepsakes, packedKeepsakes } = bank;
  const tix = entriesOf(stationsReached).map(([id, count]) => [STORED_CLASS_NAMES[id], count]);
  const keep = entriesOf(keepsakes).map(([id, rank]) => [STORED_KEEPSAKE_NAMES[id], rank]);
  return {
    ...(tix.length > 0 && { tix: Object.fromEntries(tix) }),
    ...(keep.length > 0 && { keep: Object.fromEntries(keep) }),
    ...(packedKeepsakes.length > 0 && {
      bag: packedKeepsakes.map((id) => STORED_KEEPSAKE_NAMES[id]),
    }),
  };
}

/** Adds what is stored to anything already earned on this page. */
function mergeStoredBank(stored: Partial<StoredBank>, payment: Partial<StoredPayment>) {
  bank.gold += toNumber(stored.gold);
  for (const id of keysOf(UPGRADES)) {
    const storedRank = toNumber(stored.up?.[STORED_UPGRADE_NAMES[id]]);
    const rank = Math.max(bank.upgrades[id] ?? 0, Math.min(UPGRADES[id].maxRank, storedRank));
    if (rank > 0) {
      bank.upgrades[id] = rank;
    }
  }
  for (const id of keysOf(CLASSES)) {
    if (stored.classes?.includes(STORED_CLASS_NAMES[id]) && !isClassUnlocked(id)) {
      bank.unlockedClasses.push(id);
    }
  }
  bank.actsBeaten = Math.max(bank.actsBeaten, toNumber(stored.acts));
  mergeStoredKeepsakes(stored);
  bank.hasSeenOpening ||= Boolean(stored.flame);
  bank.hasFinishedRide ||= Boolean(stored.rode);
  bank.keptItem ??= readStoredItem(stored.kept);
  bank.lastPaymentId = String(stored.got ?? '');
  if (payment.id && payment.id !== bank.lastPaymentId) {
    bank.gold += toNumber(payment.gold);
    bank.lastPaymentId = String(payment.id);
  }
}

function toStoredBank(): StoredBank {
  const ranks: Record<string, number> = {};
  for (const id of keysOf(bank.upgrades)) {
    ranks[STORED_UPGRADE_NAMES[id]] = bank.upgrades[id]!;
  }
  return {
    gold: bank.gold,
    up: ranks,
    classes: bank.unlockedClasses.map((id) => STORED_CLASS_NAMES[id]),
    acts: bank.actsBeaten,
    ...toStoredKeepsakes(),
    ...(bank.hasSeenOpening && { flame: true }),
    ...(bank.hasFinishedRide && { rode: true }),
    ...(bank.keptItem && { kept: bank.keptItem }),
    got: bank.lastPaymentId ?? '',
    at: Date.now(),
  };
}

/** Shows the loaded gold if a screen that mentions it is already open. */
function refreshOpenScreen() {
  if (state.openScreen === 'start') {
    openStartScreen();
  } else if (state.openScreen === 'upgrades') {
    openUpgradeScreen();
  } else if (state.openScreen === 'classes') {
    refreshClassChoice();
  } else if (state.openScreen === 'keepsakes') {
    refreshKeepsakeScreen();
  }
}

/** Reads the stored bank, and keeps trying until that succeeds. */
export async function loadBank() {
  if (!store) {
    refreshOpenScreen(); // it has to say that nothing will be saved
    return;
  }
  if (isBankLoaded) {
    return;
  }
  try {
    const storedBank = await store.doc('save/bank').get();
    const storedPayment = await store.doc('save/owed').get();
    const stored = (storedBank.exists ? storedBank.data() : {}) as Partial<StoredBank>;
    mergeStoredBank(
      stored,
      (storedPayment.exists ? storedPayment.data() : {}) as Partial<StoredPayment>,
    );
    isBankLoaded = true;
    if (!storedBank.exists || bank.gold !== stored.gold) {
      void saveBank();
    }
    refreshOpenScreen();
  } catch {
    setTimeout(loadBank, RETRY_MILLISECONDS);
  }
}

/** Saves the bank. A save asked for while another is running happens right after it. */
export async function saveBank(): Promise<void> {
  if (!store || !isBankLoaded) {
    return;
  }
  if (isSaving) {
    shouldSaveAgain = true;
    return;
  }
  isSaving = true;
  try {
    await store.doc('save/bank').set(toStoredBank());
    hasBankSaveFailed = false;
  } catch {
    hasBankSaveFailed = true;
  }
  isSaving = false;
  if (shouldSaveAgain) {
    shouldSaveAgain = false;
    await saveBank();
  }
}
