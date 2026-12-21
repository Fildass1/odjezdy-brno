import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { FileIo } from './bundleStore';
import { favouritesIo } from './fileIo';

export interface FavouriteCard { id: string; name: string; platformIds: string[] }
export interface FavouritesFile { version: 1; cards: FavouriteCard[] }
export type FavAction =
  | { type: 'add'; platformIds: string[]; cardId: string }
  | { type: 'create'; name: string; platformIds: string[]; id: string }
  | { type: 'rename'; cardId: string; name: string }
  | { type: 'move'; cardId: string; delta: -1 | 1 }
  | { type: 'delete'; cardId: string }
  | { type: 'removePlatform'; cardId: string; platformId: string };

/**
 * Two slots written in turn, each {seq, version, cards}. A save writes only the slot that does not hold the newest
 * readable data, so the only good copy is never touched: a kill between the delete and the rename inside
 * FileIo.write costs at most the change being saved.
 * Residual risk: writes are not fsynced, so a power loss shortly after two saves in a row can damage both slots.
 */
const SLOTS = ['favourites.a.json', 'favourites.b.json'];
/** Renaming saves only after this pause, not on every keystroke. */
const RENAME_DELAY_MS = 500;
const EMPTY: FavouritesFile = { version: 1, cards: [] };

/** Applies one user action; returns the same object when nothing changes. No card is ever nameless or empty. */
export function favouritesReducer(s: FavouritesFile, a: FavAction): FavouritesFile {
  const withCards = (cards: FavouriteCard[]): FavouritesFile => ({ ...s, cards });
  if (a.type === 'create') {
    const name = a.name.trim();
    const platformIds = [...new Set(a.platformIds)];
    if (!name || platformIds.length === 0) return s;
    return withCards([...s.cards, { id: a.id, name, platformIds }]);
  }
  const at = s.cards.findIndex((c) => c.id === a.cardId);
  if (at < 0) return s;
  const card = s.cards[at];
  const replace = (next: FavouriteCard) => withCards(s.cards.map((c, i) => (i === at ? next : c)));
  const drop = () => withCards(s.cards.filter((_, i) => i !== at));
  switch (a.type) {
    case 'add': {
      const platformIds = [...new Set([...card.platformIds, ...a.platformIds])];
      return platformIds.length === card.platformIds.length ? s : replace({ ...card, platformIds });
    }
    case 'rename': {
      const name = a.name.trim();
      return !name || name === card.name ? s : replace({ ...card, name });
    }
    case 'move': {
      const to = at + a.delta;
      if (to < 0 || to >= s.cards.length) return s;
      const cards = [...s.cards];
      [cards[at], cards[to]] = [cards[to], cards[at]];
      return withCards(cards);
    }
    case 'delete':
      return drop();
    case 'removePlatform': {
      const platformIds = card.platformIds.filter((p) => p !== a.platformId);
      if (platformIds.length === card.platformIds.length) return s;
      return platformIds.length ? replace({ ...card, platformIds }) : drop();
    }
  }
}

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
  let target = newest === 0 ? 1 : 0;
  const save = async (next: FavouritesFile) => {
    await io.write(SLOTS[target], JSON.stringify({ seq: seq + 1, ...next }));
    // Only after a successful write: a failed one is retried into the same slot.
    seq += 1;
    target = 1 - target;
  };
  return { file, damaged, save };
}

interface Store {
  cards: FavouriteCard[];
  dispatch(a: FavAction): void;
  favouritedIds: ReadonlySet<string>;
  /** False until the stored favourites have been read. */
  loaded: boolean;
  /**
   * 'load': nothing will be saved in this run. 'save': the latest change is not on the phone.
   * 'damaged': what was stored could not be read. 'outdated': an older copy is shown, the latest change may be
   * missing.
   */
  error: 'load' | 'save' | 'damaged' | 'outdated' | null;
  /** Saves whatever is not on the phone yet; call it when leaving a screen where the user types. */
  flush(): void;
}

const FavouritesContext = createContext<Store>({
  cards: [], dispatch: () => {}, favouritedIds: new Set(), loaded: true, error: null, flush: () => {},
});

/** Holds the favourites for all screens: reads them once and saves every change. */
export function FavouritesProvider({ children, io = favouritesIo }: { children?: ReactNode; io?: FileIo }) {
  const [file, setFile] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Store['error']>(null);
  const current = useRef(EMPTY); // latest value, so that several dispatches in a row build on each other
  const saved = useRef(EMPTY); // what the phone holds
  const ready = useRef(false);
  const save = useRef<OpenedFavourites['save']>(null); // stays null when nothing may be written
  const writes = useRef(Promise.resolve()); // one write at a time, in order
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined); // set while a rename waits to be saved

  const persist = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    writes.current = writes.current.then(async () => {
      const next = current.current;
      // Already stored: writing it again would only put both slots at risk at the same time.
      if (!save.current || next === saved.current) return;
      try {
        await save.current(next);
        saved.current = next;
        setError((e) => (e === 'save' ? null : e));
      } catch (e) {
        console.warn('[odjezdy] saving favourites failed', e);
        setError('save');
      }
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    openFavourites(io)
      .then((opened) => {
        if (cancelled) return;
        current.current = saved.current = opened.file;
        save.current = opened.save;
        setFile(opened.file);
        if (!opened.save) setError('load');
        else if (opened.damaged) setError(opened.damaged === 'all' ? 'damaged' : 'outdated');
      })
      .catch((e: unknown) => {
        console.warn('[odjezdy] reading favourites failed', e);
        if (!cancelled) setError('load');
      })
      .finally(() => {
        if (cancelled) return;
        ready.current = true;
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [io]);

  // The app may be killed once it is in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') persist();
    });
    return () => {
      sub.remove();
      persist();
    };
  }, [persist]);

  const dispatch = useCallback(
    (a: FavAction) => {
      if (!ready.current) return; // no screen is shown yet
      const next = favouritesReducer(current.current, a);
      if (next === current.current) return;
      current.current = next;
      setFile(next);
      if (a.type !== 'rename') return persist();
      clearTimeout(timer.current);
      timer.current = setTimeout(persist, RENAME_DELAY_MS);
    },
    [persist],
  );

  const favouritedIds = useMemo<ReadonlySet<string>>(() => new Set(file.cards.flatMap((c) => c.platformIds)), [file]);
  const value = useMemo(
    () => ({ cards: file.cards, dispatch, favouritedIds, loaded, error, flush: persist }),
    [file, dispatch, favouritedIds, loaded, error, persist],
  );
  return <FavouritesContext value={value}>{children}</FavouritesContext>;
}

/** The favourite cards and the way to change them. */
export function useFavourites(): Store {
  return useContext(FavouritesContext);
}
