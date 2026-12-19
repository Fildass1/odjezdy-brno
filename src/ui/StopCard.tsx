import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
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
  const groups = useMemo(
    () => [...new Set(platforms.map((p) => bundle.platforms[p].group))],
    [bundle, platforms],
  );
  const multi = groups.length > 1;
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
      {multi ? <Text style={styles.grp}>{groups.map((g) => bundle.groups[g].name).join(' · ')}</Text> : null}
      {rows.map((r) => (
        <DepartureRow
          key={r.key}
          row={r}
          bundle={bundle}
          now={now}
          stopHint={multi ? bundle.groups[bundle.platforms[r.platform].group].name : undefined}
        />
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
  grp: { fontSize: 12, color: '#c8102e', fontWeight: '600' },
});
