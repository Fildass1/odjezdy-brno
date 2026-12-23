import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { BundleProvider, useBundle } from '@/data/BundleContext';
import { FavouritesProvider, useFavourites } from '@/data/favourites';
import { RealtimeProvider } from '@/realtime/RealtimeContext';
import { ErrorScreen } from '@/ui/ErrorScreen';
import { FirstLaunch } from '@/ui/FirstLaunch';

// The native splash stays up until the stored timetable and favourites have been read.
SplashScreen.preventAutoHideAsync().catch((e: unknown) => console.warn('[odjezdy] keeping the splash failed', e));

/** Chooses between splash, first-launch screen and the app, by the state of the timetable. */
function Screens() {
  const { bundle, status, updateFailed, appOutdated, refresh } = useBundle();
  const { loaded } = useFavourites();
  const loading = status === 'loading' || !loaded;
  useEffect(() => {
    if (!loading) SplashScreen.hide();
  }, [loading]);

  if (loading) return null;
  if (status === 'missing') return <FirstLaunch failed={updateFailed} appOutdated={appOutdated} onRetry={refresh} />;
  return (
    <RealtimeProvider bundle={bundle} refreshBundle={refresh}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="stop/[platformId]" options={{ headerShown: false }} />
        <Stack.Screen name="favourites" options={{ title: 'Oblíbené' }} />
        <Stack.Screen name="about" options={{ title: 'O aplikaci' }} />
      </Stack>
    </RealtimeProvider>
  );
}

/** Replaces the whole app when a render throws; expo-router picks it up by its name. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  // The crash may come before the first screen, with the native splash still up.
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return <ErrorScreen onRetry={() => void retry()} />;
}

/** Root of the app: provides the timetable and favourites to all screens. */
export default function RootLayout() {
  return (
    <BundleProvider>
      <FavouritesProvider>
        <Screens />
      </FavouritesProvider>
    </BundleProvider>
  );
}
