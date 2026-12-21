import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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

const FILE = 'favourites.json';
// Written first: replacing a file deletes the old one before the rename, so a kill there must not lose anything.
const BACKUP = 'favourites.backup.json';
const BAD = 'favourites.bad.json';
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

/** The stored file, or null when the text is not a favourites file this app version understands. */
function parse(text: string): FavouritesFile | null {
  try {
    const f = JSON.parse(text) as FavouritesFile;
    const ok =
      f?.version === 1 &&
      Array.isArray(f.cards) &&
      f.cards.every(
        (c) =>
          typeof c?.id === 'string' &&
          typeof c.name === 'string' &&
          Array.isArray(c.platformIds) &&
          c.platformIds.every((p) => typeof p === 'string'),
      );
    return ok ? f : null;
  } catch {
    return null;
  }
}

/**
 * Reads the stored favourites; an unusable file is copied aside and counts as empty. Throws when the storage
 * cannot be read (or the copy cannot be made), so that the caller never overwrites what it has not seen.
 */
export async function loadFavourites(io: FileIo): Promise<FavouritesFile> {
  const text = (await io.read(FILE)) ?? (await io.read(BACKUP));
  if (text === null) return EMPTY;
  const file = parse(text);
  if (file) return file;
  await io.write(BAD, text);
  return EMPTY;
}

async function saveFavourites(io: FileIo, file: FavouritesFile): Promise<void> {
  const text = JSON.stringify(file);
  await io.write(BACKUP, text);
  await io.write(FILE, text);
}

interface Store {
  cards: FavouriteCard[];
  dispatch(a: FavAction): void;
  favouritedIds: ReadonlySet<string>;
  /** False until the stored favourites have been read. */
  loaded: boolean;
  /** 'load': nothing will be saved in this run. 'save': the latest change is not on the phone. */
  error: 'load' | 'save' | null;
}

const FavouritesContext = createContext<Store>({
  cards: [], dispatch: () => {}, favouritedIds: new Set(), loaded: true, error: null,
});

/** Holds the favourites for all screens: reads them once and saves every change. */
export function FavouritesProvider({ children, io = favouritesIo }: { children?: ReactNode; io?: FileIo }) {
  const [file, setFile] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Store['error']>(null);
  const current = useRef(EMPTY); // latest value, so that several dispatches in a row build on each other
  const mode = useRef<'loading' | 'saving' | 'memory'>('loading');
  const writes = useRef(Promise.resolve()); // one write at a time, in order

  useEffect(() => {
    let cancelled = false;
    loadFavourites(io)
      .then((stored) => {
        if (cancelled) return;
        current.current = stored;
        mode.current = 'saving';
        setFile(stored);
      })
      .catch(() => {
        if (cancelled) return;
        mode.current = 'memory';
        setError('load');
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [io]);

  const dispatch = useCallback(
    (a: FavAction) => {
      if (mode.current === 'loading') return; // no screen is shown yet
      const next = favouritesReducer(current.current, a);
      if (next === current.current) return;
      current.current = next;
      setFile(next);
      if (mode.current === 'memory') return;
      writes.current = writes.current
        .then(() => saveFavourites(io, current.current))
        .then(
          () => setError(null),
          () => setError('save'),
        );
    },
    [io],
  );

  const favouritedIds = useMemo<ReadonlySet<string>>(() => new Set(file.cards.flatMap((c) => c.platformIds)), [file]);
  const value = useMemo(
    () => ({ cards: file.cards, dispatch, favouritedIds, loaded, error }),
    [file, dispatch, favouritedIds, loaded, error],
  );
  return <FavouritesContext value={value}>{children}</FavouritesContext>;
}

/** The favourite cards and the way to change them. */
export function useFavourites(): Store {
  return useContext(FavouritesContext);
}
