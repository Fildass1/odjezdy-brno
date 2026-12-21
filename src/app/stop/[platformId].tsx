import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { buildDetail } from '@/engine/detail';
import { haversineM } from '@/engine/nearby';
import { AddFavouriteSheet } from '@/ui/AddFavouriteSheet';
import { DetailLineRow } from '@/ui/DetailLineRow';
import { directionLabels } from '@/ui/format';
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
  const { bundle, status } = useBundle();
  const { coords } = useLocation(false); // the main screen is the one that asks for permission
  const { cards, dispatch, favouritedIds } = useFavourites();
  const [adding, setAdding] = useState(false);

  const group = useMemo(() => bundle?.platforms.find((p) => p.id === platformId)?.group, [bundle, platformId]);
  const sections = useMemo(
    () => (bundle && group !== undefined ? buildDetail(bundle, group, now) : []),
    [bundle, group, now],
  );

  const stop = group === undefined ? undefined : bundle?.groups[group];
  const platforms = bundle ? sections.map((s) => ({ id: bundle.platforms[s.platform].id, dir: s.dir })) : [];
  const directions = directionLabels(platforms);
  const favourited = platforms.some((p) => favouritedIds.has(p.id));

  let distance: string | null = null;
  if (bundle && stop && coords && sections.length > 0) {
    const metres = sections.map(({ platform }) => {
      const p = bundle.platforms[platform];
      return haversineM(coords.lat, coords.lon, p.lat, p.lon);
    });
    distance = `${Math.round(Math.min(...metres))} m`;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.bar}>
        <Pressable
          style={styles.button}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Zpět"
        >
          <Text style={styles.icon}>‹</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>{stop?.name ?? 'Zastávka'}</Text>
        {platforms.length > 0 ? (
          <Pressable
            testID="fav-star"
            style={styles.button}
            onPress={() => setAdding(true)}
            accessibilityRole="button"
            accessibilityLabel="Přidat do oblíbených"
          >
            <Text style={styles.icon}>{favourited ? '★' : '☆'}</Text>
          </Pressable>
        ) : null}
      </View>
      {distance ? <Text style={styles.sub}>{distance}</Text> : null}
      {status === 'expired' ? (
        <Text style={styles.banner}>Jízdní řád je zastaralý - připoj se k internetu</Text>
      ) : null}
      <ScrollView contentContainerStyle={styles.list}>
        {!stop ? <Text style={styles.note}>Tato zastávka už v jízdním řádu není.</Text> : null}
        {stop && sections.length === 0 ? <Text style={styles.note}>Z této zastávky nic neodjíždí.</Text> : null}
        {bundle && sections.map((s, i) => (
          <View key={s.platform}>
            <Text style={styles.section} accessibilityRole="header">{`Směr ${directions[i]}`}</Text>
            <View style={styles.card}>
              {s.lines.map((line) => (
                <DetailLineRow
                  key={`${line.route}:${line.headsign}`}
                  route={bundle.routes[line.route]}
                  headsign={line.headsign}
                  times={line.next.map((d) => d.expectedMs)}
                  now={now}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      {adding && platforms.length > 0 ? (
        <AddFavouriteSheet
          platforms={platforms}
          cards={cards}
          onClose={() => setAdding(false)}
          onAdd={(platformIds, cardId) => {
            dispatch({ type: 'add', platformIds, cardId });
            setAdding(false);
          }}
          onCreate={(platformIds, name) => {
            const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
            dispatch({ type: 'create', id, name, platformIds });
            setAdding(false);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f6f8' },
  bar: { backgroundColor: '#c8102e', flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 4 },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  icon: { color: '#fff', fontSize: 24 },
  title: { flex: 1, color: '#fff', fontWeight: '700', fontSize: 18 },
  sub: { backgroundColor: '#c8102e', color: '#fff', fontSize: 13, paddingHorizontal: 16, paddingBottom: 10 },
  banner: { backgroundColor: '#fde8c8', color: '#7a4a00', padding: 10, fontSize: 14, textAlign: 'center' },
  list: { paddingBottom: 24 },
  section: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, color: '#777', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  card: { backgroundColor: '#fff', marginHorizontal: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, elevation: 1 },
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 12 },
});
