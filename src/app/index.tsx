import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { useDelays, useLiveStatus } from '@/realtime/RealtimeContext';
import { HomeHeader } from '@/ui/home/HomeHeader';
import { HomeList } from '@/ui/home/HomeList';
import { useHomeItems } from '@/ui/home/useHomeItems';
import { RealtimeStatus } from '@/ui/RealtimeStatus';
import { TimetableWarnings } from '@/ui/TimetableWarnings';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';

/** Main screen: current time, favourite stop cards arranged by location and nearby stops. */
export default function Home() {
  const router = useRouter();
  const now = useNow();
  const timetable = useBundle();
  const { bundle } = timetable;
  const { cards, favouritedIds, error } = useFavourites();
  const location = useLocation();
  const realtime = useLiveStatus();
  const delays = useDelays();
  const items = useHomeItems({ bundle, cards, favouritedIds, error, location });
  const openStop = useCallback((platformId: string) => router.push(`/stop/${platformId}`), [router]);
  const openEditor = useCallback(() => router.push('/favourites'), [router]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <HomeHeader now={now} status={<RealtimeStatus {...realtime} now={now} />} onAbout={() => router.push('/about')} />
      <TimetableWarnings timetable={timetable} />
      <HomeList
        items={items}
        bundle={bundle}
        now={now}
        delays={delays}
        canEdit={cards.length > 0}
        onEdit={openEditor}
        onOpenStop={openStop}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f6f8' },
});
