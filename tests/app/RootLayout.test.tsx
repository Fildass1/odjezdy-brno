import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import RootLayout, { ErrorBoundary } from '@/app/_layout';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { RealtimeProvider } from '@/realtime/RealtimeContext';
import { bundle } from '../data/memoryIo';
import { bundleState, favouritesState } from '../data/hookStates';

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  function Stack() {
    return <Text>screens</Text>;
  }
  Stack.Screen = function Screen() {
    return null;
  };
  return { Stack };
});
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(() => Promise.resolve()), hide: jest.fn() }));
jest.mock('@/data/BundleContext', () => ({
  BundleProvider: ({ children }: { children: React.ReactNode }) => children,
  useBundle: jest.fn(),
}));
jest.mock('@/data/favourites', () => ({
  FavouritesProvider: ({ children }: { children: React.ReactNode }) => children,
  useFavourites: jest.fn(),
}));

jest.mock('@/realtime/RealtimeContext', () => ({
  RealtimeProvider: jest.fn(({ children }: { children: React.ReactNode }) => children),
}));

const state = (over: Parameters<typeof bundleState>[0]) =>
  jest.mocked(useBundle).mockReturnValue(bundleState({ status: 'loading', ...over }));

const favourites = (loaded: boolean) => jest.mocked(useFavourites).mockReturnValue(favouritesState({ loaded }));

beforeEach(() => {
  jest.mocked(SplashScreen.hide).mockClear();
  favourites(true);
});

it('keeps the native splash until the favourites are read too', async () => {
  favourites(false);
  state({ status: 'ready', bundle: bundle('aaa') });
  await render(<RootLayout />);
  expect(screen.toJSON()).toBeNull();
  expect(SplashScreen.hide).not.toHaveBeenCalled();
});

it('keeps the native splash while the stored bundle is being read', async () => {
  state({});
  await render(<RootLayout />);
  expect(screen.toJSON()).toBeNull();
  expect(SplashScreen.hide).not.toHaveBeenCalled();
});

it('shows the first-launch screen when there is no timetable, with retry wired to refresh', async () => {
  const refresh = jest.fn();
  state({ status: 'missing', updateFailed: true, refresh });
  await render(<RootLayout />);
  expect(screen.queryByText('screens')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Zkusit znovu' }));
  expect(refresh).toHaveBeenCalled();
  expect(SplashScreen.hide).toHaveBeenCalled();
});

it.each(['ready', 'expired'] as const)('shows the app when the bundle is %s', async (status) => {
  state({ status, bundle: bundle('aaa') });
  await render(<RootLayout />);
  expect(screen.getByText('screens')).toBeTruthy();
  expect(SplashScreen.hide).toHaveBeenCalled();
});

it('gives real-time the timetable and its refresh', async () => {
  const refresh = jest.fn();
  const stored = bundle('aaa');
  state({ status: 'ready', bundle: stored, refresh });
  await render(<RootLayout />);
  expect(jest.mocked(RealtimeProvider).mock.lastCall![0]).toMatchObject({ bundle: stored, refreshBundle: refresh });
});

it('a crash hides the splash and offers a retry instead of a blank screen', async () => {
  const retry = jest.fn(async () => {});
  await render(<ErrorBoundary error={new Error('boom')} retry={retry} />);
  expect(screen.getByText('Něco se pokazilo.')).toBeTruthy();
  expect(SplashScreen.hide).toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Zkusit znovu' }));
  expect(retry).toHaveBeenCalled();
});

it('tells the user to update the app when the timetable cannot be read by it', async () => {
  state({ status: 'missing', updateFailed: true, appOutdated: true });
  await render(<RootLayout />);
  expect(screen.getByText(/Nainstaluj novou verzi aplikace/)).toBeTruthy();
});
