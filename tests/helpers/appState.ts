import { AppState, type AppStateStatus } from 'react-native';

// The React Native preset makes addEventListener a jest.fn already, so jest.restoreAllMocks() would keep a
// replaced implementation; it has to be put back by hand.
const mocked = jest.mocked(AppState.addEventListener);
const preset = mocked.getMockImplementation()!;

/**
 * Records the AppState listeners added from now on. Returns a function that sends them a state; its `count` says
 * how many are still subscribed.
 */
export function captureAppState() {
  let listeners: ((s: AppStateStatus) => void)[] = [];
  mocked.mockImplementation((_, listener) => {
    listeners.push(listener);
    return { remove: () => void (listeners = listeners.filter((l) => l !== listener)) };
  });
  const send = (state: AppStateStatus) => listeners.forEach((l) => l(state));
  return Object.assign(send, { count: () => listeners.length });
}

/** Gives AppState.addEventListener its preset behaviour back; call it after each test that captures. */
export function restoreAppState(): void {
  mocked.mockImplementation(preset);
}
