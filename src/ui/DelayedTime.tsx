import { StyleSheet, Text, View } from 'react-native';
import { LATE } from './colors';
import { clockLabel } from './format';

interface Props {
  scheduledMs: number;
  expectedMs?: number | undefined; // left out where the corrected time is already written beside it
}

/** A delayed (or early) departure: the timetable time struck through in red above the corrected one. */
export function DelayedTime({ scheduledMs, expectedMs }: Props) {
  return (
    <View style={styles.times}>
      <Text style={styles.scheduled}>{clockLabel(scheduledMs)}</Text>
      {expectedMs === undefined ? null : <Text style={styles.expected}>{clockLabel(expectedMs)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  times: { alignItems: 'flex-end' },
  scheduled: { fontSize: 11, color: LATE, textDecorationLine: 'line-through' },
  expected: { fontSize: 12, color: '#111' },
});
