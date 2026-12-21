import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBundle } from '@/data/BundleContext';
import { buildDetail } from '@/engine/detail';
import { haversineM } from '@/engine/nearby';
import { DetailLineRow } from '@/ui/DetailLineRow';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';

// Stop detail: every line of the whole stop that `platformId` belongs to, grouped by platform (direction).
// The route carries a platform id because group indexes change when a new timetable is swapped in.
export default function StopDetail() {
  const { platformId } = useLocalSearchParams<{ platformId: string }>();
  const router = useRouter();
  const now = useNow();
  const { bundle, status } = useBundle();
  const { coords } = useLocation(false); // the main screen is the one that asks for permission

  const group = useMemo(() => bundle?.platforms.find((p) => p.id === platformId)?.group, [bundle, platformId]);
  const sections = useMemo(
    () => (bundle && group !== undefined ? buildDetail(bundle, group, now) : []),
    [bundle, group, now],
  );

  const stop = group === undefined ? undefined : bundle?.groups[group];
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
        {stop ? (
          // The add-to-favourites flow is Task 9; it connects onPress here.
          <Pressable testID="fav-star" style={styles.button} accessibilityRole="button" accessibilityLabel="Přidat do oblíbených">
            <Text style={styles.icon}>☆</Text>
          </Pressable>
        ) : null}
      </View>
      {distance ? <Text style={styles.sub}>{distance}</Text> : null}
      {status === 'expired' ? (
        <Text style={styles.banner}>Jízdní řád je zastaralý - připoj se k internetu</Text>
      ) : null}
      <ScrollView contentContainerStyle={styles.list}>
        {!stop ? <Text style={styles.note}>Tato zastávka už v jízdním řádu není.</Text> : null}
        {bundle && sections.map((s) => (
          <View key={s.platform}>
            <Text style={styles.section} accessibilityRole="header">{`Směr ${s.dir}`}</Text>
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
