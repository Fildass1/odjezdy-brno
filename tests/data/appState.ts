import { AppState, type AppStateStatus } from 'react-native';

// The React Native preset makes addEventListener a jest.fn already, so jest.restoreAllMocks() would keep a
// replaced implementation; it has to be put back by hand.
const mocked = jest.mocked(AppState.addEventListener);
const preset = mocked.getMockImplementation()!;

/** Records the AppState listeners added from now on; returns a function that sends them a state. */
export function captureAppState(): (state: AppStateStatus) => void {
  let listeners: ((s: AppStateStatus) => void)[] = [];
  mocked.mockImplementation((_, listener) => {
    listeners.push(listener);
    return { remove: () => void (listeners = listeners.filter((l) => l !== listener)) };
  });
  return (state) => listeners.forEach((l) => l(state));
}

/** Gives AppState.addEventListener its preset behaviour back; call it after each test that captures. */
export function restoreAppState(): void {
  mocked.mockImplementation(preset);
}
