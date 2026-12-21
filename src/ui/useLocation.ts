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

const toCoords = (p: Location.LocationObject) => ({ lat: p.coords.latitude, lon: p.coords.longitude });

/**
 * Foreground location, looked up on mount and on every return to the app: fast cached fix first, then a
 * balanced-accuracy fix. Never throws. With `ask` false no permission or "turn on location" dialog is shown.
 */
export function useLocation(ask = true): LocationState {
  const [state, setState] = useState<LocationState>({ status: 'pending', coords: null });
  useEffect(() => {
    let cancelled = false;
    let resumed = false; // came back to the app while a lookup was running
    let running = false; // the permission dialog itself also sends the app to the background and back
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fixedAt = -Infinity; // when the position now shown was measured
    const set = (next: LocationState) => {
      if (!cancelled) setState(next);
    };
    const tooOld = () => Date.now() - fixedAt > MAX_AGE_MS;
    const show = (p: Location.LocationObject, measuredAt: number) => {
      fixedAt = measuredAt;
      set({ status: 'granted', coords: toCoords(p) });
    };
    const lookUp = async (mayAsk: boolean) => {
      try {
        let perm = await Location.getForegroundPermissionsAsync();
        if (cancelled) return;
        if (mayAsk && perm.status !== 'granted' && perm.canAskAgain) {
          perm = await Location.requestForegroundPermissionsAsync();
        }
        if (perm.status !== 'granted') return set({ status: 'denied', coords: null });
      } catch (e) {
        console.warn('[odjezdy] location permission check failed', e);
        return set({ status: 'denied', coords: null });
      }
      if (cancelled) return;
      try {
        const p = await Location.getLastKnownPositionAsync({ maxAge: MAX_AGE_MS });
        if (p && p.timestamp > fixedAt) show(p, p.timestamp);
      } catch (e) {
        console.warn('[odjezdy] reading the last known position failed', e); // fall through to a fresh fix
      }
      if (cancelled) return;
      if (tooOld()) set({ status: 'pending', coords: null });
      try {
        const timeout = new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), FIX_TIMEOUT_MS);
        });
        const p = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
            mayShowUserSettingsDialog: mayAsk, // "turn on location": closing it is itself a return to the app
          }),
          timeout,
        ]);
        if (p) show(p, Date.now());
      } catch (e) {
        console.warn('[odjezdy] getting the current position failed', e); // keep the one shown, if recent enough
      } finally {
        clearTimeout(timer);
      }
      if (tooOld()) set({ status: 'unavailable', coords: null });
    };
    const run = async (mayAsk: boolean) => {
      if (running) {
        resumed = true;
        if (fixedAt > -Infinity && tooOld()) set({ status: 'pending', coords: null });
        return;
      }
      running = true;
      resumed = false;
      await lookUp(mayAsk);
      running = false;
      // That lookup may have been cut off in the background: try once more unless it gave a usable position.
      if (resumed && !cancelled && tooOld()) void run(false);
    };
    void run(ask);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run(false); // never pop the permission dialog just for coming back
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      sub.remove();
    };
  }, [ask]);
  return state;
}
