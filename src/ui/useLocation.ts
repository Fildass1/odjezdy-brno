import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export interface LocationState {
  status: 'granted' | 'denied' | 'unavailable' | 'pending';
  coords: { lat: number; lon: number } | null;
}

/** A fresh fix that takes longer than this is given up on (status 'unavailable' if nothing cached). */
const FIX_TIMEOUT_MS = 12000;

/** A position older than this is not trusted after coming back to the app. */
const MAX_AGE_MS = 300000;

const toCoords = (p: Location.LocationObject | null) =>
  p ? { lat: p.coords.latitude, lon: p.coords.longitude } : null;

/**
 * Foreground location, looked up on mount and on every return to the app: fast cached fix first, then a
 * balanced-accuracy fix. Never throws.
 */
export function useLocation(): LocationState {
  const [state, setState] = useState<LocationState>({ status: 'pending', coords: null });
  useEffect(() => {
    let cancelled = false;
    let running = false; // the permission dialog itself also sends the app to the background and back
    let fixedAt = -Infinity;
    const set = (s: LocationState) => {
      if (!cancelled) setState(s);
    };
    const lookUp = async () => {
      try {
        let perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' && perm.canAskAgain) {
          perm = await Location.requestForegroundPermissionsAsync();
        }
        if (perm.status !== 'granted') return set({ status: 'denied', coords: null });
      } catch {
        return set({ status: 'denied', coords: null });
      }
      let got = false;
      try {
        const c = toCoords(await Location.getLastKnownPositionAsync({ maxAge: MAX_AGE_MS }));
        if (c) {
          got = true;
          fixedAt = Date.now();
          set({ status: 'granted', coords: c });
        } else if (Date.now() - fixedAt > MAX_AGE_MS) {
          set({ status: 'pending', coords: null });
        }
      } catch {
        // fall through to a fresh fix
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), FIX_TIMEOUT_MS);
        });
        const c = toCoords(
          await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), timeout]),
        );
        if (c) {
          got = true;
          fixedAt = Date.now();
          set({ status: 'granted', coords: c });
        }
      } catch {
        // keep the cached fix, if any
      } finally {
        clearTimeout(timer);
      }
      if (!got) set({ status: 'unavailable', coords: null });
    };
    const run = async () => {
      if (running) return;
      running = true;
      await lookUp();
      running = false;
    };
    void run();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);
  return state;
}
