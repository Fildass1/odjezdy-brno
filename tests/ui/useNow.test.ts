import { act, renderHook } from '@testing-library/react-native';
import { useNow } from '@/ui/useNow';
import { captureAppState, restoreAppState } from '../helpers/appState';

describe('useNow', () => {
  let appState: ReturnType<typeof captureAppState>;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-16T08:00:00+01:00'));
    appState = captureAppState();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    restoreAppState();
  });

  it('advances after the interval', async () => {
    const { result } = await renderHook(() => useNow());
    const t0 = result.current;
    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(result.current).toBe(t0 + 15000);
  });

  it('ticks immediately when the app becomes active after hours in background', async () => {
    const { result } = await renderHook(() => useNow());
    const t0 = result.current;
    // timers are throttled in background: clock jumps without interval firing
    jest.setSystemTime(Date.now() + 3 * 3600e3);
    expect(result.current).toBe(t0);
    await act(async () => {
      appState('active');
    });
    expect(result.current).toBe(t0 + 3 * 3600e3);
  });

  it('ignores non-active states', async () => {
    const { result } = await renderHook(() => useNow());
    const t0 = result.current;
    jest.setSystemTime(Date.now() + 1000);
    await act(async () => {
      appState('background');
    });
    expect(result.current).toBe(t0);
  });

  it('cleans up timer and subscription on unmount', async () => {
    const clear = jest.spyOn(global, 'clearInterval');
    const { unmount } = await renderHook(() => useNow());
    expect(appState.count()).toBe(1);
    await unmount();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(appState.count()).toBe(0);
  });
});
