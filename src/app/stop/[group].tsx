import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useBundle } from '@/data/BundleContext';

// Placeholder until Task 8 (stop detail).
/** Stop detail screen; shows only the stop name and a "coming soon" note for now. */
export default function StopDetail() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const { bundle } = useBundle();
  const name = bundle?.groups[Number(group)]?.name ?? 'Zastávka';
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{name}</Text>
      <Text style={styles.text}>Detail zastávky - připravujeme</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  text: { fontSize: 16 },
});
