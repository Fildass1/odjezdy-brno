import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  /**
   * 'expired': the timetable no longer covers today. 'stale': it has stopped updating.
   * 'appOutdated': only a newer app can read the published timetable.
   */
  problem: 'expired' | 'stale' | 'appOutdated';
  onRetry?: (() => void) | undefined; // none when checking again cannot help
}

const TEXT = {
  expired: 'Jízdní řád je zastaralý - připoj se k internetu',
  stale: 'Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné',
  appOutdated: 'Aplikace je zastaralá - nainstaluj novou verzi, jinak se jízdní řád nebude aktualizovat',
};

/** Warning about an old timetable or app; with `onRetry`, tapping it checks for a new timetable. */
export function TimetableBanner({ problem, onRetry }: Props) {
  // Connecting does not help when it is the app that is too old.
  const text = problem === 'expired' && !onRetry ? 'Jízdní řád je zastaralý' : TEXT[problem];
  if (!onRetry) {
    return (
      <View style={styles.banner}>
        <Text style={styles.text}>{text}</Text>
      </View>
    );
  }
  return (
    <Pressable style={styles.banner} onPress={onRetry} accessibilityRole="button">
      <Text style={styles.text}>{text}</Text>
      <Text style={styles.hint}>Klepnutím zkusíš aktualizovat</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fde8c8', padding: 10, minHeight: 48, justifyContent: 'center' },
  text: { color: '#7a4a00', fontSize: 14, textAlign: 'center' },
  hint: { color: '#7a4a00', fontSize: 12, textAlign: 'center', textDecorationLine: 'underline' },
});
