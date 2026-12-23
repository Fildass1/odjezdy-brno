import type { FileIo } from './bundleStore';
import { EMPTY, type FavouriteCard, type FavouritesFile } from './favouritesReducer';

/**
 * Two slots written in turn, each {seq, version, cards}. A save writes only the slot that does not hold the newest
 * readable data, so the only good copy is never touched: a kill between the delete and the rename inside
 * FileIo.write costs at most the change being saved.
 * Residual risk: writes are not fsynced, so a power loss shortly after two saves in a row can damage both slots.
 */
const SLOTS = ['favourites.a.json', 'favourites.b.json'] as const;
type Slot =
  | { kind: 'ok'; seq: number; file: FavouritesFile }
  | { kind: 'newer' } // written by a later app version: not ours to overwrite
  | { kind: 'damaged'; text: string }
  | { kind: 'none' };

/** What one slot holds. */
function parseSlot(text: string | null): Slot {
  if (text === null) return { kind: 'none' };
  try {
    const { seq, version, cards } = JSON.parse(text) as { seq: number; version: number; cards: FavouriteCard[] };
    if (typeof version === 'number' && version > 1) return { kind: 'newer' };
    const ok =
      version === 1 &&
      Number.isInteger(seq) &&
      Array.isArray(cards) &&
      cards.every(
        (c) =>
          typeof c?.id === 'string' &&
          typeof c.name === 'string' &&
          Array.isArray(c.platformIds) &&
          c.platformIds.every((p) => typeof p === 'string'),
      );
    if (ok) return { kind: 'ok', seq, file: { version, cards } };
    console.warn('[odjezdy] favourites slot has a wrong shape');
  } catch (e) {
    // not JSON: damaged
    console.warn('[odjezdy] favourites slot is not JSON', e);
  }
  return { kind: 'damaged', text };
}

/** Copies an unreadable text to the first free numbered "bad" file, unless one of them already holds it. */
async function keepAside(io: FileIo, text: string): Promise<void> {
  const names = new Set(await io.list());
  for (let i = 1; ; i++) {
    const name = i === 1 ? 'favourites.bad.json' : `favourites.bad-${i}.json`;
    if (!names.has(name)) return io.write(name, text);
    if ((await io.read(name)) === text) return;
  }
}

/** Result of reading the stored favourites. */
export interface OpenedFavourites {
  file: FavouritesFile;
  /**
   * A slot could not be read and was put aside. 'all': nothing is readable. 'latest': the other slot is used, so
   * the latest change may be missing. Null: nothing damaged.
   */
  damaged: 'all' | 'latest' | null;
  /**
   * Null when the stored data must not be overwritten (a newer app version wrote it, or a damaged slot could not
   * be copied aside). One call at a time.
   */
  save: ((file: FavouritesFile) => Promise<void>) | null;
}

/**
 * Reads the newest readable favourites. Throws when the storage cannot be read (or nothing is readable and a damaged
 * text cannot be put aside), so that the caller never overwrites what it has not seen.
 */
export async function openFavourites(io: FileIo): Promise<OpenedFavourites> {
  const slots = await Promise.all(SLOTS.map(async (name) => parseSlot(await io.read(name))));
  let newest = -1;
  let seq = 0;
  let file = EMPTY;
  slots.forEach((slot, i) => {
    if (slot.kind === 'ok' && (newest < 0 || slot.seq > seq)) {
      newest = i;
      seq = slot.seq;
      file = slot.file;
    }
  });
  if (slots.some((slot) => slot.kind === 'newer')) return { file, damaged: null, save: null };

  let damaged: OpenedFavourites['damaged'] = null;
  for (const slot of slots) {
    if (slot.kind !== 'damaged') continue;
    try {
      await keepAside(io, slot.text);
    } catch (e) {
      console.warn('[odjezdy] keeping the damaged favourites aside failed', e);
      if (newest < 0) throw e;
      return { file, damaged: 'latest', save: null }; // still show the good copy
    }
    damaged = newest < 0 ? 'all' : 'latest';
  }
  let target: 0 | 1 = newest === 0 ? 1 : 0;
  const save = async (next: FavouritesFile) => {
    await io.write(SLOTS[target], JSON.stringify({ seq: seq + 1, ...next }));
    // Only after a successful write: a failed one is retried into the same slot.
    seq += 1;
    target = target === 0 ? 1 : 0;
  };
  return { file, damaged, save };
}
