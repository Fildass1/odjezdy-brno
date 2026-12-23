import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState, type AppStateStatus } from 'react-native';
import { useLocation } from '@/ui/useLocation';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const m = Location as jest.Mocked<typeof Location>;
const pos = (lat: number, lon: number, ageMs = 0) =>
  ({ coords: { latitude: lat, longitude: lon }, timestamp: Date.now() - ageMs }) as never;

let emit: (s: AppStateStatus) => void;
beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, cb) => {
    emit = cb as typeof emit;
    return { remove: jest.fn() } as never;
  });
  m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true } as never);
});

describe('useLocation', () => {
  it('is pending, then granted with the fresh fix', async () => {
    let release: (v: never) => void = () => {};
    m.requestForegroundPermissionsAsync.mockReturnValue(new Promise((r) => (release = r)) as never);
    m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
    m.getCurrentPositionAsync.mockResolvedValue(pos(3, 4));
    const { result } = await renderHook(() => useLocation());
    expect(result.current.status).toBe('pending');
    release({ status: 'granted' } as never);
    await waitFor(() => expect(result.current.coords).toEqual({ lat: 3, lon: 4 }));
    expect(result.current.status).toBe('granted');
    expect(m.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 300000 });
    expect(m.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3, mayShowUserSettingsDialog: true });
  });

  it('maps denied permission to denied', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('denied'));
    expect(result.current.coords).toBeNull();
  });

  it('maps granted without any fix to unavailable', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    m.getLastKnownPositionAsync.mockResolvedValue(null);
    m.getCurrentPositionAsync.mockRejectedValue(new Error('no fix'));
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });

  it('keeps the cached fix when the fresh one fails', async () => {
    m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
    m.getCurrentPositionAsync.mockRejectedValue(new Error('x'));
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.coords).toEqual({ lat: 1, lon: 2 }));
    expect(result.current.status).toBe('granted');
  });

  it('does not re-request an already granted permission', async () => {
    m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted', canAskAgain: true } as never);
    m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
    m.getCurrentPositionAsync.mockResolvedValue(pos(1, 2));
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('granted'));
    expect(m.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does not ask again when the user blocked it', async () => {
    m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: false } as never);
    const { result } = await renderHook(() => useLocation());
    await waitFor(() => expect(result.current.status).toBe('denied'));
    expect(m.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  describe('returning to the foreground', () => {
    beforeEach(() => {
      m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted', canAskAgain: true } as never);
      m.getLastKnownPositionAsync.mockResolvedValue(null);
      m.getCurrentPositionAsync.mockResolvedValue(pos(1, 2));
    });

    it('takes a new fix, keeping a recent position shown meanwhile', async () => {
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.coords).toEqual({ lat: 1, lon: 2 }));
      let release: (v: never) => void = () => {};
      m.getCurrentPositionAsync.mockReturnValue(new Promise((r) => (release = r)) as never);
      await act(async () => emit('active'));
      expect(result.current.coords).toEqual({ lat: 1, lon: 2 });
      await act(async () => release(pos(3, 4)));
      expect(result.current.coords).toEqual({ lat: 3, lon: 4 });
    });

    it('drops a position older than 5 min until the new fix arrives', async () => {
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('granted'));
      const later = Date.now() + 301000;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      m.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}) as never);
      await act(async () => emit('active'));
      expect(result.current).toEqual({ status: 'pending', coords: null });
      clock.mockRestore();
    });

    it('drops an old position even when reading the cached one fails', async () => {
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('granted'));
      const later = Date.now() + 301000;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      m.getLastKnownPositionAsync.mockRejectedValue(new Error('x'));
      m.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}) as never);
      await act(async () => emit('active'));
      expect(result.current.status).toBe('pending');
      clock.mockRestore();
    });

    it('counts the age of a cached position from when it was measured', async () => {
      m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2, 240000));
      m.getCurrentPositionAsync.mockRejectedValue(new Error('x'));
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('granted'));
      const later = Date.now() + 120000; // measured 6 min ago by now
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      m.getLastKnownPositionAsync.mockResolvedValue(null);
      m.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}) as never);
      await act(async () => emit('active'));
      expect(result.current.status).toBe('pending');
      clock.mockRestore();
    });

    it('keeps a recent position when the new fix fails', async () => {
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('granted'));
      m.getCurrentPositionAsync.mockRejectedValue(new Error('indoors'));
      await act(async () => emit('active'));
      expect(m.getCurrentPositionAsync).toHaveBeenCalledTimes(2);
      expect(result.current).toEqual({ status: 'granted', coords: { lat: 1, lon: 2 } });
    });

    it('asks for permission only on start, but notices it was granted in settings', async () => {
      m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: true } as never);
      m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: true } as never);
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('denied'));
      await act(async () => emit('active'));
      expect(m.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
      m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted', canAskAgain: true } as never);
      await act(async () => emit('active'));
      expect(result.current.status).toBe('granted');
    });

    it('coming back during a lookup with an old position hides it and looks again afterwards', async () => {
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('granted'));
      let fail: (e: Error) => void = () => {};
      m.getCurrentPositionAsync.mockReturnValue(new Promise((_, rej) => (fail = rej)) as never);
      await act(async () => emit('active')); // position still recent, lookup hangs, app goes to background
      const later = Date.now() + 301000;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      await act(async () => emit('active'));
      expect(result.current).toEqual({ status: 'pending', coords: null });
      m.getCurrentPositionAsync.mockResolvedValue(pos(3, 4));
      await act(async () => fail(new Error('interrupted')));
      expect(result.current).toEqual({ status: 'granted', coords: { lat: 3, lon: 4 } });
      expect(m.getCurrentPositionAsync).toHaveBeenCalledTimes(3);
      clock.mockRestore();
    });

    it('returning from the permission dialog does not cause a second lookup', async () => {
      m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true } as never);
      let answer: (v: never) => void = () => {};
      m.requestForegroundPermissionsAsync.mockReturnValue(new Promise((r) => (answer = r)) as never);
      const { result } = await renderHook(() => useLocation());
      await act(async () => emit('active'));
      await act(async () => answer({ status: 'granted' } as never));
      expect(result.current.status).toBe('granted');
      expect(m.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    });

    it('offers the system "turn on location" dialog only on start, never again after it is declined', async () => {
      m.getCurrentPositionAsync.mockRejectedValue(new Error('settings unsatisfied'));
      const { result } = await renderHook(() => useLocation());
      await waitFor(() => expect(result.current.status).toBe('unavailable'));
      await act(async () => emit('active'));
      expect(m.getCurrentPositionAsync.mock.calls.map(([o]) => o?.mayShowUserSettingsDialog)).toEqual([true, false]);
    });

    it('does not start a second lookup while one is running', async () => {
      m.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}) as never);
      await renderHook(() => useLocation());
      await act(async () => emit('active'));
      expect(m.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    });
  });

  describe('with a hanging fresh fix', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      m.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
      m.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}) as never);
    });
    afterEach(() => jest.useRealTimers());

    it('becomes unavailable after 12 s when nothing is cached', async () => {
      m.getLastKnownPositionAsync.mockResolvedValue(null);
      const { result } = await renderHook(() => useLocation());
      expect(result.current.status).toBe('pending');
      await act(async () => {
        await jest.advanceTimersByTimeAsync(11900);
      });
      expect(result.current.status).toBe('pending');
      await act(async () => {
        await jest.advanceTimersByTimeAsync(200);
      });
      expect(result.current.status).toBe('unavailable');
    });

    it('keeps a cached fix shown after the timeout', async () => {
      m.getLastKnownPositionAsync.mockResolvedValue(pos(1, 2));
      const { result } = await renderHook(() => useLocation());
      await act(async () => {
        await jest.advanceTimersByTimeAsync(13000);
      });
      expect(result.current).toEqual({ status: 'granted', coords: { lat: 1, lon: 2 } });
    });

    it('does not update state or warn when unmounted before it resolves', async () => {
      m.getLastKnownPositionAsync.mockResolvedValue(null);
      const err = jest.spyOn(console, 'error').mockImplementation(() => {});
      const { unmount } = await renderHook(() => useLocation());
      await unmount();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(13000);
      });
      expect(err).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('stops its timer at once when unmounted', async () => {
      m.getLastKnownPositionAsync.mockResolvedValue(null);
      const start = jest.spyOn(global, 'setTimeout');
      const stop = jest.spyOn(global, 'clearTimeout');
      const { unmount } = await renderHook(() => useLocation());
      const i = start.mock.calls.findIndex(([, ms]) => ms === 12000);
      expect(i).toBeGreaterThanOrEqual(0);
      const timer = start.mock.results[i]!.value;
      expect(stop).not.toHaveBeenCalledWith(timer);
      await unmount();
      expect(stop).toHaveBeenCalledWith(timer);
      start.mockRestore();
      stop.mockRestore();
    });

    it('starts no location request when unmounted during the permission check', async () => {
      let release: (v: never) => void = () => {};
      m.getForegroundPermissionsAsync.mockReturnValue(new Promise((r) => (release = r)) as never);
      const { unmount } = await renderHook(() => useLocation());
      await unmount();
      await act(async () => release({ status: 'granted', canAskAgain: true } as never));
      expect(m.getLastKnownPositionAsync).not.toHaveBeenCalled();
      expect(m.getCurrentPositionAsync).not.toHaveBeenCalled();
    });
  });
});

it('with ask = false never shows the permission dialog', async () => {
  m.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: true } as never);
  const { result } = await renderHook(() => useLocation(false));
  await waitFor(() => expect(result.current.status).toBe('denied'));
  expect(m.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});
