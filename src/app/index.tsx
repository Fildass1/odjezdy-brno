import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Bundle } from '../../contracts/timetable';
import { useBundle } from '@/data/BundleContext';
import { type FavouriteCard, useFavourites } from '@/data/favourites';
import { arrangeFavourites, nearbyGroups, type NearbyGroup } from '@/engine/nearby';
import { clockLabel, favouritesNote } from '@/ui/format';
import { StopCard } from '@/ui/StopCard';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';

type Item =
  | { kind: 'section'; key: string; title: string }
  | { kind: 'note'; key: string; text: string }
  | { kind: 'fav'; key: string; card: FavouriteCard; platforms: number[]; changed: boolean; far: boolean }
  | { kind: 'nearby'; key: string; ng: NearbyGroup };

const LOCATION_NOTE = {
  denied: 'Poloha není povolená - zobrazuji jen oblíbené.',
  unavailable: 'Polohu se nepodařilo zjistit.',
  pending: 'Zjišťuji polohu…',
} as const;

/** Indices of the saved platforms passengers can still board at; a missing one is reported by the card. */
function platformIndexes(bundle: Bundle, ids: string[]): number[] {
  const byId = new Map(bundle.platforms.map((p, i) => [p.id, i] as const));
  return ids.flatMap((id) => {
    const i = byId.get(id);
    return i !== undefined && bundle.platforms[i].stops.length > 0 ? [i] : [];
  });
}

/** Main screen: favourite cards and nearby stops. */
export default function Home() {
  const router = useRouter();
  const now = useNow();
  const { bundle, status, stale } = useBundle();
  const { cards, favouritedIds, error } = useFavourites();
  const loc = useLocation();
  const lat = loc.coords?.lat;
  const lon = loc.coords?.lon;

  const favs = useMemo(
    () =>
      bundle
        ? cards.map((card) => {
            const platforms = platformIndexes(bundle, card.platformIds);
            return { card, platforms, changed: platforms.length < card.platformIds.length };
          })
        : [],
    [bundle, cards],
  );
  const arranged = useMemo(() => {
    if (!bundle) return [];
    const coords = lat !== undefined && lon !== undefined ? { lat, lon } : null;
    return arrangeFavourites(bundle, favs.map((f) => f.platforms), coords).map(({ index, far }) => ({ ...favs[index], far }));
  }, [bundle, favs, lat, lon]);
  const nearby = useMemo(
    () => (bundle && lat !== undefined && lon !== undefined ? nearbyGroups(bundle, lat, lon, favouritedIds) : []),
    [bundle, lat, lon, favouritedIds],
  );

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [{ kind: 'section', key: 's-fav', title: '★ Oblíbené' }];
    if (error) out.push({ kind: 'note', key: 'n-faverr', text: favouritesNote(error) });
    if (favs.length === 0 && error !== 'load') out.push({ kind: 'note', key: 'n-nofav', text: 'Přidej oblíbenou zastávku ☆' });
    for (const f of arranged) out.push({ kind: 'fav', key: `f-${f.card.id}`, ...f });
    out.push({ kind: 'section', key: 's-near', title: 'V okolí' });
    if (loc.status !== 'granted') out.push({ kind: 'note', key: 'n-loc', text: LOCATION_NOTE[loc.status] });
    else if (nearby.length === 0) out.push({ kind: 'note', key: 'n-none', text: 'V okolí 800 m není žádná zastávka.' });
    // Keyed by a platform id: group indexes change between timetables, and the key holds the collapsed state.
    for (const ng of nearby) {
      out.push({ kind: 'nearby', key: `g-${bundle!.platforms[bundle!.groups[ng.group].platforms[0]].id}`, ng });
    }
    return out;
  }, [bundle, favs, arranged, nearby, loc.status, error]);

  // Cards the user flipped from their default. A favourite's key includes its default, so a choice made while
  // the card was far does not carry over to when it is near.
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((key: string) => {
    setFlipped((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  const openStop = useCallback((platformId: string) => router.push(`/stop/${platformId}`), [router]);

  const openEditor = useCallback(() => router.push('/favourites'), [router]);

  const renderItem = useCallback(
    ({ item }: { item: Item }) => {
      if (item.kind === 'section') {
        const title = <Text style={styles.section} accessibilityRole="header">{item.title}</Text>;
        if (item.key !== 's-fav' || cards.length === 0) return title;
        return (
          <View style={styles.sectionRow}>
            {title}
            <Pressable style={styles.edit} onPress={openEditor} accessibilityRole="button" accessibilityLabel="Upravit oblíbené">
              <Text style={styles.editText}>Upravit</Text>
            </Pressable>
          </View>
        );
      }
      if (item.kind === 'note') return <Text style={styles.note}>{item.text}</Text>;
      if (!bundle) return null;
      if (item.kind === 'fav') {
        const n = new Set(item.platforms.map((p) => bundle.platforms[p].group)).size;
        const count = n === 0 ? undefined : `${n} ${n === 1 ? 'zastávka' : n >= 2 && n <= 4 ? 'zastávky' : 'zastávek'}`;
        const flipKey = `${item.key}:${item.far ? 'far' : 'near'}`;
        return (
          <StopCard
            collapsed={item.far !== flipped.has(flipKey)}
            onToggle={() => toggle(flipKey)}
            bundle={bundle}
            now={now}
            platforms={item.platforms}
            title={item.card.name}
            star
            right={count}
            accessibilityTitle={`Oblíbené ${item.card.name}${count ? `, ${count}` : ''}`}
            onFix={item.changed ? openEditor : undefined}
            onOpenStop={openStop}
          />
        );
      }
      const name = bundle.groups[item.ng.group].name;
      const dist = `${Math.round(item.ng.distanceM)} m`;
      return (
        <StopCard
          collapsed={flipped.has(item.key)}
          onToggle={() => toggle(item.key)}
          bundle={bundle}
          now={now}
          platforms={item.ng.platforms}
          title={name}
          right={dist}
          accessibilityTitle={`Zastávka ${name}, ${dist}`}
          onOpenStop={openStop}
        />
      );
    },
    [bundle, now, openStop, openEditor, cards.length, flipped, toggle],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.bar}>
        <Text style={styles.barTitle} accessibilityRole="header">Odjezdy</Text>
        <View style={styles.barRight}>
          <Text style={styles.clock} accessibilityLabel={`Čas ${clockLabel(now)}`}>{clockLabel(now)}</Text>
          <Pressable
            style={styles.info}
            onPress={() => router.push('/about')}
            accessibilityRole="button"
            accessibilityLabel="O aplikaci"
          >
            <Text style={styles.infoText}>ⓘ</Text>
          </Pressable>
        </View>
      </View>
      {status === 'expired' ? (
        <Text style={styles.banner}>Jízdní řád je zastaralý - připoj se k internetu</Text>
      ) : null}
      {stale ? <Text style={styles.banner}>Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        renderItem={renderItem}
        extraData={now}
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f6f8' },
  bar: {
    backgroundColor: '#c8102e', paddingLeft: 14, paddingRight: 4, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', minHeight: 52,
  },
  barTitle: { color: '#fff', fontWeight: '700', fontSize: 18 },
  barRight: { flexDirection: 'row', alignItems: 'center' },
  clock: { color: '#fff', fontSize: 15, opacity: 0.9 },
  info: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: '#fff', fontSize: 22 },
  banner: { backgroundColor: '#fde8c8', color: '#7a4a00', padding: 10, fontSize: 14, textAlign: 'center' },
  list: { paddingBottom: 24 },
  section: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, color: '#777', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  edit: { minHeight: 44, justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 4 },
  editText: { color: '#c8102e', fontSize: 14, fontWeight: '700' },
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 8 },
});
