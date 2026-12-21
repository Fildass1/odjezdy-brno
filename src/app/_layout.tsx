import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { BundleProvider, useBundle } from '@/data/BundleContext';
import { FirstLaunch } from '@/ui/FirstLaunch';

// The native splash stays up until the stored timetable has been read.
SplashScreen.preventAutoHideAsync();

/** Chooses between splash, first-launch screen and the app, by the state of the timetable. */
function Screens() {
  const { status, updateFailed, refresh } = useBundle();
  const loading = status === 'loading';
  useEffect(() => {
    if (!loading) SplashScreen.hide();
  }, [loading]);

  if (loading) return null;
  if (status === 'missing') return <FirstLaunch failed={updateFailed} onRetry={refresh} />;
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="stop/[platformId]" options={{ headerShown: false }} />
      <Stack.Screen name="about" options={{ title: 'O aplikaci' }} />
    </Stack>
  );
}

/** Root of the app: provides the timetable to all screens. */
export default function RootLayout() {
  return (
    <BundleProvider>
      <Screens />
    </BundleProvider>
  );
}
