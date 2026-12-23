import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBundle } from '@/data/BundleContext';
import { type FavAction, newCardId, useFavourites } from '@/data/favourites';
import { useDelays, useLiveStatus } from '@/realtime/RealtimeContext';
import { AddFavouriteSheet } from '@/ui/AddFavouriteSheet';
import { RealtimeStatus } from '@/ui/RealtimeStatus';
import { StopDepartures } from '@/ui/stop/StopDepartures';
import { StopHeader } from '@/ui/stop/StopHeader';
import { useStopDetail } from '@/ui/stop/useStopDetail';
import { TimetableWarnings } from '@/ui/TimetableWarnings';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';

/**
 * Stop detail: every line of the whole stop that `platformId` belongs to, grouped by platform (direction).
 * The route carries a platform id because group indexes change when a new timetable is swapped in.
 */
export default function StopDetail() {
  const { platformId } = useLocalSearchParams<{ platformId: string }>();
  const router = useRouter();
  const now = useNow();
  const timetable = useBundle();
  const { bundle } = timetable;
  const { coords } = useLocation(false); // the main screen is the one that asks for permission
  const { cards, dispatch, favouritedIds } = useFavourites();
  const [adding, setAdding] = useState(false);
  const realtime = useLiveStatus();
  const delays = useDelays();
  const { stop, sections, platforms, directions, distance } = useStopDetail(bundle, platformId, now, coords, delays);

  const save = (action: FavAction) => {
    dispatch(action);
    setAdding(false);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StopHeader
        title={stop?.name ?? 'Zastávka'}
        distance={distance}
        status={<RealtimeStatus {...realtime} now={now} />}
        favourited={platforms.some((p) => favouritedIds.has(p.id))}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        onStar={platforms.length > 0 ? () => setAdding(true) : undefined}
      />
      <TimetableWarnings timetable={timetable} />
      <StopDepartures bundle={bundle} found={!!stop} sections={sections} directions={directions} now={now} />
      {adding && platforms.length > 0 ? (
        <AddFavouriteSheet
          platforms={platforms}
          cards={cards}
          onClose={() => setAdding(false)}
          onAdd={(platformIds, cardId) => save({ type: 'add', platformIds, cardId })}
          onCreate={(platformIds, name) => save({ type: 'create', id: newCardId(), name, platformIds })}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f6f8' },
});
