import { StyleSheet, Text } from 'react-native';

/** Where a line goes, in the one line it has in a departure row. */
export function Headsign({ name }: { name: string }) {
  return (
    <Text style={styles.head} numberOfLines={1}>
      {`→ ${name}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  head: { flex: 1, color: '#333', fontSize: 14 },
});
