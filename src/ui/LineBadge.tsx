import { StyleSheet, Text, View } from 'react-native';
import type { RouteType } from '../../contracts/timetable';

const COLORS: Record<RouteType, string> = { 0: '#d4232b', 800: '#1a8f3c', 3: '#1f5fbf' };

/** Line number on a background coloured by vehicle type. */
export function LineBadge({ name, type }: { name: string; type: RouteType }) {
  return (
    <View style={[styles.badge, { backgroundColor: COLORS[type] ?? '#555' }]}>
      <Text style={styles.text}>{name}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { minWidth: 34, borderRadius: 6, paddingVertical: 2, paddingHorizontal: 4, alignItems: 'center' },
  text: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
