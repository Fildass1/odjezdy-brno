import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import { coverage, isStale } from '../engine/time';
import { AppOutdatedError, checkForUpdate, type FileIo, loadLocal } from './bundleStore';
import { fileIo } from './fileIo';

export type BundleStatus = 'loading' | 'ready' | 'missing' | 'expired';

/** Returning to the app checks again only this long after the last check finished. */
const RECHECK_AFTER_OK_MS = 60 * 60_000;
const RECHECK_AFTER_FAILURE_MS = 60_000;

interface Store {
  bundle: Bundle | null;
  loaded: boolean;
  updating: boolean;
  updateFailed: boolean;
  nothingNewer: boolean;
  appOutdated: boolean;
  refresh(): void;
}

const BundleStoreContext = createContext<Store>({
  bundle: null,
  loaded: false,
  updating: false,
  updateFailed: false,
  nothingNewer: false,
  appOutdated: false,
  refresh: () => {},
});

interface ProviderProps {
  children: ReactNode;
  io?: FileIo;
  fetchFn?: typeof fetch;
}

/** Loads the stored timetable once, then checks for a newer one in the background, also on return to the app. */
export function BundleProvider({ children, io = fileIo, fetchFn = fetch }: ProviderProps) {
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const [nothingNewer, setNothingNewer] = useState(false);
  const [appOutdated, setAppOutdated] = useState(false);
  const current = useRef<Bundle | null>(null);
  const busy = useRef(true); // until the stored bundle has been read
  const started = useRef(false);
  const nextCheck = useRef({ at: 0, wait: 0 }); // when the last check finished and how long to leave it

  const refresh = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setUpdating(true);
    setUpdateFailed(false);
    setNothingNewer(false);
    let wait = RECHECK_AFTER_FAILURE_MS;
    checkForUpdate(io, current.current, fetchFn)
      .then((next) => {
        wait = RECHECK_AFTER_OK_MS;
        setAppOutdated(false); // only a successful check takes it back
        if (!next) return setNothingNewer(true);
        current.current = next;
        setBundle(next);
      })
      .catch((e: unknown) => {
        console.warn('[odjezdy] timetable update failed', e);
        setUpdateFailed(true);
        if (e instanceof AppOutdatedError) setAppOutdated(true);
      })
      .finally(() => {
        busy.current = false;
        setUpdating(false);
        nextCheck.current = { at: Date.now(), wait };
      });
  }, [io, fetchFn]);

  // Android keeps the app alive for days, so checking on start alone is not enough.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const { at, wait } = nextCheck.current;
      // Math.abs: a phone clock moved backwards must not postpone the check.
      if (state === 'active' && Math.abs(Date.now() - at) >= wait) refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void loadLocal(io)
      .catch((e: unknown) => {
        console.warn('[odjezdy] reading the stored timetable failed', e);
        return null;
      })
      .then((stored) => {
        current.current = stored;
        setBundle(stored);
        setLoaded(true);
        busy.current = false;
        refresh();
      });
  }, [io, refresh]);

  return (
    <BundleStoreContext value={{ bundle, loaded, updating, updateFailed, nothingNewer, appOutdated, refresh }}>
      {children}
    </BundleStoreContext>
  );
}

/** Depends on today's date, so it is worked out on every render, never stored. */
function statusOf(bundle: Bundle | null, loaded: boolean): BundleStatus {
  if (!loaded) return 'loading';
  if (!bundle) return 'missing';
  return coverage(bundle, Date.now()) === 'expired' ? 'expired' : 'ready';
}

/** Date-dependent like the status. An expired timetable has its own, stronger notice. */
function staleOf(bundle: Bundle | null, status: BundleStatus): boolean {
  return status === 'ready' && bundle !== null && isStale(bundle, Date.now());
}

/**
 * The timetable on the phone. `stale`: not expired, but so old that updating has evidently stopped working.
 * `updating`: a check or download is running. `updateFailed`: the last update attempt threw; `refresh` tries again.
 * `nothingNewer`: the last check succeeded and there was nothing newer.
 * `appOutdated`: the published timetable needs a newer app; the stored one stays in use.
 */
export function useBundle(): Omit<Store, 'loaded'> & { status: BundleStatus; stale: boolean } {
  'use no memo'; // the React Compiler must not cache the date-dependent status
  const { bundle, loaded, updating, updateFailed, nothingNewer, appOutdated, refresh } = useContext(BundleStoreContext);
  const status = statusOf(bundle, loaded);
  const stale = staleOf(bundle, status);
  return { bundle, status, stale, updating, updateFailed, nothingNewer, appOutdated, refresh };
}
