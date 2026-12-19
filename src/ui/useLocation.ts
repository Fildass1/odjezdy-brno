import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

export interface LocationState {
  status: 'granted' | 'denied' | 'unavailable' | 'pending';
  coords: { lat: number; lon: number } | null;
}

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
        const perm = await Location.requestForegroundPermissionsAsync();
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
      try {
        const c = toCoords(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (c) {
          got = true;
          set({ status: 'granted', coords: c });
        }
      } catch {
        // keep the cached fix, if any
      }
      if (!got) set({ status: 'unavailable', coords: null });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
