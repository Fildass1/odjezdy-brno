import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

/** What checking for a new timetable is doing, and how to start it. */
export interface Retry {
  running: boolean;
  failed: boolean;
  nothingNewer: boolean;
  onPress(): void;
}

interface Props {
  /**
   * 'expired': the timetable no longer covers today. 'stale': it has stopped updating.
   * 'appOutdated': only a newer app can read the published timetable.
   */
  problem: 'expired' | 'stale' | 'appOutdated';
  retry?: Retry | undefined; // none when checking again cannot help
}

const TEXT = {
  expired: 'Jízdní řád je zastaralý - připoj se k internetu',
  stale: 'Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné',
  appOutdated: 'Aplikace je zastaralá - nainstaluj novou verzi, jinak se jízdní řád nebude aktualizovat',
};

function hint({ running, failed, nothingNewer }: Retry): string {
  if (running) return 'Stahuji jízdní řád…';
  if (nothingNewer) return 'Novější jízdní řád zatím není. Klepnutím to zkusíš znovu';
  return failed ? 'Aktualizace se nepodařila. Klepnutím ji zkusíš znovu' : 'Klepnutím zkusíš aktualizovat';
}

/** Warning about an old timetable or app; with `retry`, tapping it checks for a new timetable. */
export function TimetableBanner({ problem, retry }: Props) {
  // No advice to connect when that cannot help: the app is too old, or a check just found nothing newer.
  const connectingHelps = retry !== undefined && !retry.nothingNewer;
  const text = problem === 'expired' && !connectingHelps ? 'Jízdní řád je zastaralý' : TEXT[problem];
  if (!retry) {
    return (
      <View style={styles.banner}>
        <Text style={styles.text}>{text}</Text>
      </View>
    );
  }
  return (
    <Pressable
      style={styles.banner}
      onPress={retry.onPress}
      disabled={retry.running}
      accessibilityRole="button"
      accessibilityState={{ disabled: retry.running, busy: retry.running }}
    >
      <Text style={styles.text}>{text}</Text>
      <View style={styles.hintRow}>
        {retry.running ? <ActivityIndicator size="small" color="#7a4a00" /> : null}
        <Text style={[styles.hint, !retry.running && styles.link]} accessibilityLiveRegion="polite">
          {hint(retry)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fde8c8', padding: 10, minHeight: 48, justifyContent: 'center' },
  text: { color: '#7a4a00', fontSize: 14, textAlign: 'center' },
  hintRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  hint: { color: '#7a4a00', fontSize: 12, textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
});
