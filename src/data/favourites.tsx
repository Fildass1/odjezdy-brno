import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { FileIo } from './bundleStore';
import { EMPTY, type FavAction, type FavouriteCard, favouritesReducer } from './favouritesReducer';
import { type OpenedFavourites, openFavourites } from './favouritesStorage';
import { favouritesIo } from './fileIo';

export {
  type FavAction,
  type FavouriteCard,
  type FavouritesFile,
  favouritesReducer,
  newCardId,
} from './favouritesReducer';
export { type OpenedFavourites, openFavourites } from './favouritesStorage';

/** Renaming saves only after this pause, not on every keystroke. */
const RENAME_DELAY_MS = 500;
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
  cards: [],
  dispatch: () => {},
  favouritedIds: new Set(),
  loaded: true,
  error: null,
  flush: () => {},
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
