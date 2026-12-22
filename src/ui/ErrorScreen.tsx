import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  onRetry: () => void;
}

/** Shown when the app has crashed while drawing a screen. */
export function ErrorScreen({ onRetry }: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.text} accessibilityLiveRegion="polite">
        Něco se pokazilo.
      </Text>
      <Pressable style={styles.button} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.buttonText}>Zkusit znovu</Text>
      </Pressable>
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
