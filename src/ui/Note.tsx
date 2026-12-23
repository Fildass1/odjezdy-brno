import { StyleSheet, Text } from 'react-native';

/** Grey explanatory line shown in place of, or above, a list; `compact` inside the main screen list. */
export function Note({ children, compact = false }: { children: string; compact?: boolean }) {
  return <Text style={[styles.note, compact && styles.compact]}>{children}</Text>;
}

const styles = StyleSheet.create({
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 12 },
  compact: { paddingVertical: 8 },
});
