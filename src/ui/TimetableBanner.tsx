import { Pressable, StyleSheet, Text } from 'react-native';

interface Props {
  /** 'expired': the timetable no longer covers today. 'stale': it has stopped updating. */
  problem: 'expired' | 'stale';
  onRetry(): void;
}

const TEXT = {
  expired: 'Jízdní řád je zastaralý - připoj se k internetu',
  stale: 'Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné',
};

/** Warning about an old timetable; tapping it checks for a new one. */
export function TimetableBanner({ problem, onRetry }: Props) {
  return (
    <Pressable style={styles.banner} onPress={onRetry} accessibilityRole="button">
      <Text style={styles.text}>{TEXT[problem]}</Text>
      <Text style={styles.hint}>Klepnutím zkusíš aktualizovat</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fde8c8', padding: 10, minHeight: 48, justifyContent: 'center' },
  text: { color: '#7a4a00', fontSize: 14, textAlign: 'center' },
  hint: { color: '#7a4a00', fontSize: 12, textAlign: 'center', textDecorationLine: 'underline' },
});
