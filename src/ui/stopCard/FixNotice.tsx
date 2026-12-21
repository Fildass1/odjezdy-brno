import { Pressable, StyleSheet, Text } from 'react-native';

/** Notice that a saved platform is gone from the timetable; tapping it leads to fixing the favourite. */
export function FixNotice({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.fix} onPress={onPress} accessibilityRole="button">
      <Text style={styles.fixText}>zastávka se změnila - uprav oblíbenou</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fix: { minHeight: 44, justifyContent: 'center' },
  fixText: { color: '#7a4a00', backgroundColor: '#fde8c8', padding: 8, borderRadius: 6, fontSize: 13 },
});
