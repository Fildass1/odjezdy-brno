import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import { decodeFeed, isFresh, matchRatio, type RtSnapshot } from './decode';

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

const offline = (updatedAt: number | null): Realtime => ({ snapshot: null, state: 'offline', updatedAt });

/** Before the first answer and without a timetable. */
const NO_REALTIME = offline(null);

/** A feed that is frozen, empty or stamped with a wrong clock tells nothing about now. */
function isCurrent(snapshot: RtSnapshot, nowS: number): boolean {
  return isFresh({ timestamp: snapshot.headerTimestamp }, nowS) && snapshot.vehicles.some((v) => isFresh(v, nowS));
}

const tripIndexes = new WeakMap<Bundle, Map<string, number>>();

/** Trip id -> trip index of a timetable, built once per timetable and only when first needed. */
export function tripIndexOf(bundle: Bundle): ReadonlyMap<string, number> {
  let index = tripIndexes.get(bundle);
  if (!index) tripIndexes.set(bundle, (index = new Map(bundle.trips.id.map((id, i) => [id, i]))));
  return index;
}

// Timetables a newer one was already asked for. Outside the hook, so that a remount does not ask again.
const askedAbout = new WeakSet<Bundle>();

/**
 * Polls the vehicle positions while the app is in the foreground and there is a timetable to match them with.
 * A feed that mostly does not fit the timetable calls `refreshBundle`, once per timetable.
 */
export function useRealtime(bundle: Bundle | null, refreshBundle: () => void, fetchFn: typeof fetch = fetch): Realtime {
  // The answer is kept with the timetable it was matched against.
  const [answer, setAnswer] = useState({ bundle, result: NO_REALTIME });

  useEffect(() => {
    if (!bundle) return;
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
        const nowS = Date.now() / 1000;
        if (!isCurrent(snapshot, nowS)) throw new Error('The feed is stale or empty');
        const tripIndex = tripIndexOf(bundle);
        const fits = matchRatio(snapshot, tripIndex, nowS) >= MIN_MATCH;
        const updatedAt = snapshot.headerTimestamp * 1000;
        setAnswer({
          bundle,
          result: { snapshot: fits ? snapshot : null, state: fits ? 'live' : 'mismatch', updatedAt },
        });
        if (!fits && !askedAbout.has(bundle)) {
          askedAbout.add(bundle);
          refreshBundle();
        }
      } catch (e) {
        if (request !== mine) return;
        console.warn('[odjezdy] real-time update failed', e);
        setAnswer((last) => ({ bundle, result: offline(last.result.updatedAt) }));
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
    // After a stay in the background the last answer may be too old to show while the next one is on its way.
    const dropOld = () =>
      setAnswer((last) => {
        const { updatedAt } = last.result;
        if (updatedAt === null || isFresh({ timestamp: updatedAt / 1000 }, Date.now() / 1000)) return last;
        return { ...last, result: offline(updatedAt) };
      });
    const start = () => {
      dropOld();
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

  return answer.bundle === bundle ? answer.result : offline(answer.result.updatedAt);
}
