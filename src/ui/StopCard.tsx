import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import { buildRows } from '../engine/rows';
import { DepartureRow } from './DepartureRow';

interface Props {
  bundle: Bundle;
  now: number;
  platforms: number[]; // stable identity: rows are recomputed only when bundle, now or platforms change
  title: string;
  star?: boolean;
  right?: string | undefined;
  accessibilityTitle: string;
  onOpenStop: (platformId: string) => void; // any platform of the stop to open
  collapsed: boolean;
  onToggle: () => void;
  onFix?: (() => void) | undefined; // given when a saved platform is gone from the timetable: shows the notice
}

const NO_PLATFORMS: number[] = [];

/** Collapsible favourite or nearby card: departures of its platforms, sectioned by stop; tapping a stop opens its detail. */
export const StopCard = memo(function StopCard({ bundle, now, platforms, title, star, right, accessibilityTitle, onOpenStop, collapsed, onToggle, onFix }: Props) {
  const rows = useMemo(
    () => buildRows(bundle, collapsed ? NO_PLATFORMS : platforms, now),
    [bundle, now, platforms, collapsed],
  );
  // One section per stop, in the order the platforms were saved, so a stop never jumps around.
  const sections = useMemo(() => {
    if (collapsed) return [];
    const groups = [...new Set(platforms.map((p) => bundle.platforms[p].group))];
    return groups.map((group) => ({
      group,
      platformId: bundle.platforms[platforms.find((p) => bundle.platforms[p].group === group)!].id,
      name: bundle.groups[group].name,
      rows: rows.filter((r) => bundle.platforms[r.platform].group === group),
    }));
  }, [bundle, platforms, rows, collapsed]);
  const multi = sections.length > 1;
  const onHeader = () => {
    if (collapsed) onToggle();
    else if (sections.length > 0) onOpenStop(sections[0].platformId);
  };
  return (
    <View style={[styles.card, collapsed && styles.cardCollapsed]}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={onHeader}
          accessibilityRole="button"
          accessibilityLabel={`${accessibilityTitle}. ${collapsed ? 'Rozbalit' : 'Otevřít detail'}`}
          style={styles.header}
        >
          <Text style={styles.title}>
            {star ? <Text style={styles.star}>{'★ '}</Text> : null}
            {title}
          </Text>
          {right ? <Text style={styles.right}>{right}</Text> : null}
        </Pressable>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={`${collapsed ? 'Rozbalit' : 'Sbalit'} ${title}`}
          accessibilityState={{ expanded: !collapsed }}
          style={styles.toggle}
        >
          <Text style={styles.arrow}>{collapsed ? '▾' : '▴'}</Text>
        </Pressable>
      </View>
      {onFix ? (
        <Pressable style={styles.fix} onPress={onFix} accessibilityRole="button">
          <Text style={styles.fixText}>zastávka se změnila - uprav oblíbenou</Text>
        </Pressable>
      ) : null}
      {sections.map((s, i) => (
        // The whole section opens its own stop; for TalkBack the heading (or the card title) is the button.
        <Pressable
          key={s.group}
          style={multi && i > 0 ? styles.nextStop : undefined}
          onPress={() => onOpenStop(s.platformId)}
          accessible={false}
        >
          {multi ? (
            <Text
              style={styles.stop}
              onPress={() => onOpenStop(s.platformId)}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}. Otevřít detail`}
            >
              {s.name}
            </Text>
          ) : null}
          {s.rows.map((r) => (
            <DepartureRow key={r.key} row={r} bundle={bundle} now={now} spokenStop={multi ? s.name : undefined} />
          ))}
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff', marginHorizontal: 10, marginVertical: 6, borderRadius: 12, padding: 12,
    elevation: 1,
  },
  fix: { minHeight: 44, justifyContent: 'center' },
  fixText: { color: '#7a4a00', backgroundColor: '#fde8c8', padding: 8, borderRadius: 6, fontSize: 13 },
  cardCollapsed: { paddingVertical: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  toggle: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 18, color: '#777' },
  header: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  title: { fontWeight: '700', fontSize: 16, flexShrink: 1, color: '#111' },
  star: { color: '#f0a500' },
  right: { fontSize: 13, color: '#888' },
  stop: { fontSize: 14, color: '#c8102e', fontWeight: '700' },
  nextStop: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e8' },
});
