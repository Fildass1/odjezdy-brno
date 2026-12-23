import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  failed: boolean;
  appOutdated: boolean; // the failure is that only a newer app can read the timetable
  onRetry: () => void;
}

/** Shown while the phone has no timetable yet: downloading, or failed with a retry button. */
export function FirstLaunch({ failed, appOutdated, onRetry }: Props) {
  return (
    <View style={styles.screen}>
      {failed ? (
        <>
          <Text style={styles.text} accessibilityLiveRegion="polite">
            {appOutdated
              ? 'Aplikace je zastaralá a nový jízdní řád neumí přečíst. Nainstaluj novou verzi aplikace.'
              : 'Jízdní řád se nepodařilo stáhnout. Zkontroluj připojení a zkus to znovu.'}
          </Text>
          <Pressable style={styles.button} onPress={onRetry} accessibilityRole="button">
            <Text style={styles.buttonText}>Zkusit znovu</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color="#c8102e" />
          <Text style={styles.text}>Stahuji jízdní řád… (potřebuje internet)</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20, backgroundColor: '#f6f6f8' },
  text: { fontSize: 16, color: '#111', textAlign: 'center' },
  button: {
    backgroundColor: '#c8102e',
    borderRadius: 8,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
