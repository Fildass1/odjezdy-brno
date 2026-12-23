import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clockLabel } from '../format';
import { BRAND } from '../colors';

interface Props {
  now: number;
  onAbout(): void;
}

/** Top bar of the main screen: title, current time and the about button. */
export function HomeHeader({ now, onAbout }: Props) {
  return (
    <View style={styles.bar}>
      <Text style={styles.barTitle} accessibilityRole="header">
        Odjezdy
      </Text>
      <View style={styles.barRight}>
        <Text style={styles.clock} accessibilityLabel={`Čas ${clockLabel(now)}`}>
          {clockLabel(now)}
        </Text>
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
  barRight: { flexDirection: 'row', alignItems: 'center' },
  clock: { color: '#fff', fontSize: 15, opacity: 0.9 },
  info: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: '#fff', fontSize: 22 },
});
