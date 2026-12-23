import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clockLabel } from '../format';
import { BRAND } from '../colors';

interface Props {
  now: number;
  status: ReactNode; // how fresh the real-time data is
  onAbout(): void;
}

/** Top bar of the main screen: title, current time, real-time status and the about button. */
export function HomeHeader({ now, status, onAbout }: Props) {
  return (
    <View style={styles.bar}>
      <Text style={styles.barTitle} accessibilityRole="header">
        Odjezdy
      </Text>
      <View style={styles.barRight}>
        <Text style={styles.clock} accessibilityLabel={`Čas ${clockLabel(now)}`}>
          {clockLabel(now)}
        </Text>
        <Text style={styles.status}> · {status}</Text>
        <Pressable style={styles.info} onPress={onAbout} accessibilityRole="button" accessibilityLabel="O aplikaci">
          <Text style={styles.infoText}>ⓘ</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: BRAND,
    paddingLeft: 14,
    paddingRight: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 52,
  },
  barTitle: { color: '#fff', fontWeight: '700', fontSize: 18 },
  barRight: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  clock: { color: '#fff', fontSize: 15, opacity: 0.9 },
  status: { color: '#fff', fontSize: 13, opacity: 0.9, flexShrink: 1 },
  info: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: '#fff', fontSize: 22 },
});
