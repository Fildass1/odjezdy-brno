import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import { decodeFeed, matchRatio, type RtSnapshot } from './decode';

export const FEED_URL = 'https://kordis-jmk.cz/gtfs/gtfsReal.dat';

const POLL_MS = 30_000;
const TIMEOUT_MS = 10_000;
/** Below this share of known trips the feed belongs to another timetable than the stored one. */
const MIN_MATCH = 0.5;

export interface Realtime {
  snapshot: RtSnapshot | null; // only while 'live': a wrong delay is worse than none
  state: 'live' | 'offline' | 'mismatch';
  updatedAt: number | null; // ms, the time stamped on the last feed received
}

/** Before the first answer and without a timetable. */
export const NO_REALTIME: Realtime = { snapshot: null, state: 'offline', updatedAt: null };

// Timetables a newer one was already asked for. Outside the hook, so that a remount does not ask again.
const askedAbout = new WeakSet<Bundle>();

/**
 * Polls the vehicle positions while the app is in the foreground and there is a timetable to match them with.
 * A feed that mostly does not fit the timetable calls `refreshBundle`, once per timetable.
 */
export function useRealtime(bundle: Bundle | null, refreshBundle: () => void, fetchFn: typeof fetch = fetch): Realtime {
  const [result, setResult] = useState(NO_REALTIME);

  useEffect(() => {
    if (!bundle) return;
    let tripIndex: Map<string, number> | undefined; // built on the first answer, not while rendering
    let request: AbortController | null = null; // the one in flight; replaced or cleared = its outcome is void
    let timer: ReturnType<typeof setInterval> | undefined;

    const poll = async () => {
      if (request) return;
      const mine = (request = new AbortController());
      const timeout = setTimeout(() => mine.abort(), TIMEOUT_MS);
      try {
        const res = await fetchFn(FEED_URL, { signal: mine.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${FEED_URL}`);
        const snapshot = decodeFeed(new Uint8Array(await res.arrayBuffer()));
        if (request !== mine) return;
        tripIndex ??= new Map(bundle.trips.id.map((id, i) => [id, i]));
        const fits = matchRatio(snapshot, tripIndex, Date.now() / 1000) >= MIN_MATCH;
        setResult({
          snapshot: fits ? snapshot : null,
          state: fits ? 'live' : 'mismatch',
          updatedAt: snapshot.headerTimestamp * 1000,
        });
        if (!fits && !askedAbout.has(bundle)) {
          askedAbout.add(bundle);
          refreshBundle();
        }
      } catch (e) {
        if (request !== mine) return;
        console.warn('[odjezdy] real-time update failed', e);
        setResult((last) => ({ snapshot: null, state: 'offline', updatedAt: last.updatedAt }));
      } finally {
        clearTimeout(timeout);
        if (request === mine) request = null;
      }
    };

    const stop = () => {
      clearInterval(timer);
      request?.abort();
      request = null;
    };
    const start = () => {
      clearInterval(timer);
      timer = setInterval(() => void poll(), POLL_MS);
      void poll();
    };

    if (AppState.currentState !== 'background') start();
    const sub = AppState.addEventListener('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, [bundle, refreshBundle, fetchFn]);

  return result;
}
