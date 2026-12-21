import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Bundle } from '../../contracts/timetable';
import { coverage, isStale } from '../engine/time';
import { checkForUpdate, type FileIo, loadLocal } from './bundleStore';
import { fileIo } from './fileIo';

export type BundleStatus = 'loading' | 'ready' | 'missing' | 'expired';

interface Store {
  bundle: Bundle | null;
  loaded: boolean;
  updateFailed: boolean;
  refresh(): void;
}

const BundleStoreContext = createContext<Store>({ bundle: null, loaded: false, updateFailed: false, refresh: () => {} });

interface ProviderProps {
  children: ReactNode;
  io?: FileIo;
  fetchFn?: typeof fetch;
}

/** Loads the stored timetable once, then checks for a newer one in the background. */
export function BundleProvider({ children, io = fileIo, fetchFn = fetch }: ProviderProps) {
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const current = useRef<Bundle | null>(null);
  const busy = useRef(true); // until the stored bundle has been read
  const started = useRef(false);

  const refresh = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setUpdateFailed(false);
    checkForUpdate(io, current.current, fetchFn)
      .then((next) => {
        if (!next) return;
        current.current = next;
        setBundle(next);
      })
      .catch(() => setUpdateFailed(true))
      .finally(() => {
        busy.current = false;
      });
  }, [io, fetchFn]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    loadLocal(io)
      .catch(() => null)
      .then((stored) => {
        current.current = stored;
        setBundle(stored);
        setLoaded(true);
        busy.current = false;
        refresh();
      });
  }, [io, refresh]);

  return <BundleStoreContext value={{ bundle, loaded, updateFailed, refresh }}>{children}</BundleStoreContext>;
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
 * `updateFailed`: the last update attempt threw; `refresh` tries again.
 */
export function useBundle(): {
  bundle: Bundle | null;
  status: BundleStatus;
  stale: boolean;
  updateFailed: boolean;
  refresh(): void;
} {
  'use no memo'; // the React Compiler must not cache the date-dependent status
  const { bundle, loaded, updateFailed, refresh } = useContext(BundleStoreContext);
  const status = statusOf(bundle, loaded);
  const stale = staleOf(bundle, status);
  return { bundle, status, stale, updateFailed, refresh };
}
