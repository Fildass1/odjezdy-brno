import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

export interface LocationState {
  status: 'granted' | 'denied' | 'unavailable' | 'pending';
  coords: { lat: number; lon: number } | null;
}

/** A fresh fix that takes longer than this is given up on (status 'unavailable' if nothing cached). */
const FIX_TIMEOUT_MS = 12000;

const toCoords = (p: Location.LocationObject | null) =>
  p ? { lat: p.coords.latitude, lon: p.coords.longitude } : null;

/** One-shot foreground location: fast cached fix first, then a balanced-accuracy fix. Never throws. */
export function useLocation(): LocationState {
  const [state, setState] = useState<LocationState>({ status: 'pending', coords: null });
  useEffect(() => {
    let cancelled = false;
    const set = (s: LocationState) => {
      if (!cancelled) setState(s);
    };
    (async () => {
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
        const c = toCoords(await Location.getLastKnownPositionAsync({ maxAge: 300000 }));
        if (c) {
          got = true;
          set({ status: 'granted', coords: c });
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
          set({ status: 'granted', coords: c });
        }
      } catch {
        // keep the cached fix, if any
      } finally {
        clearTimeout(timer);
      }
      if (!got) set({ status: 'unavailable', coords: null });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
