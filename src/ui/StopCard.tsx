import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Bundle } from '../../shared/bundle-format';
import { buildRows } from '../engine/rows';
import { DepartureRow } from './DepartureRow';

interface Props {
  bundle: Bundle;
  now: number;
  platforms: number[]; // stable identity: rows are recomputed only when bundle, now or platforms change
  title: string;
  star?: boolean;
  right?: string;
  accessibilityTitle: string;
  onPress: () => void;
}

export const StopCard = memo(function StopCard({ bundle, now, platforms, title, star, right, accessibilityTitle, onPress }: Props) {
  const rows = useMemo(() => buildRows(bundle, platforms, now), [bundle, now, platforms]);
  // One section per stop, in the order the platforms were saved, so a stop never jumps around.
  const sections = useMemo(() => {
    const groups = [...new Set(platforms.map((p) => bundle.platforms[p].group))];
    return groups.map((group) => ({
      group,
      name: bundle.groups[group].name,
      rows: rows.filter((r) => bundle.platforms[r.platform].group === group),
    }));
  }, [bundle, platforms, rows]);
  const multi = sections.length > 1;
  return (
    <Pressable style={styles.card} onPress={onPress} accessible={false}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityTitle}
        style={styles.header}
      >
        <Text style={styles.title}>
          {star ? <Text style={styles.star}>{'★ '}</Text> : null}
          {title}
        </Text>
        {right ? <Text style={styles.right}>{right}</Text> : null}
      </Pressable>
      {sections.map((s, i) => (
        <View key={s.group} style={multi && i > 0 ? styles.nextStop : undefined}>
          {multi ? <Text style={styles.stop} accessibilityRole="header">{s.name}</Text> : null}
          {s.rows.map((r) => (
            <DepartureRow key={r.key} row={r} bundle={bundle} now={now} spokenStop={multi ? s.name : undefined} />
          ))}
        </View>
      ))}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff', marginHorizontal: 10, marginVertical: 6, borderRadius: 12, padding: 12,
    elevation: 1,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  title: { fontWeight: '700', fontSize: 16, flexShrink: 1, color: '#111' },
  star: { color: '#f0a500' },
  right: { fontSize: 13, color: '#888' },
  stop: { fontSize: 14, color: '#c8102e', fontWeight: '700' },
  nextStop: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e8' },
});
