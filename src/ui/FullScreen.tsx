import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BRAND } from './colors';

/** Centred content that replaces the whole app. */
export function FullScreen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

/** Message of a full screen; `announce` makes the screen reader read it when it appears. */
export function FullScreenText({ children, announce = false }: { children: string; announce?: boolean }) {
  return (
    <Text style={styles.text} accessibilityLiveRegion={announce ? 'polite' : undefined}>
      {children}
    </Text>
  );
}

/** The "try again" button of a full screen. */
export function RetryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.button} onPress={onPress} accessibilityRole="button">
      <Text style={styles.buttonText}>Zkusit znovu</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20, backgroundColor: '#f6f6f8' },
  text: { fontSize: 16, color: '#111', textAlign: 'center' },
  button: {
    backgroundColor: BRAND,
    borderRadius: 8,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
