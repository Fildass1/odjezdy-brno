import { StyleSheet, Text, View } from 'react-native';
import type { Route } from '../../contracts/timetable';
import { minutesSpoken, nextAtLabel, timesLabel, vehicleName } from './format';
import { LineBadge } from './LineBadge';

interface Props {
  route: Route;
  headsign: string;
  times: number[]; // next departures, epoch ms, soonest first
  now: number;
}

// One line + headsign on the stop detail with its next departures.
export function DetailLineRow({ route, headsign, times, now }: Props) {
  const text = times.length ? timesLabel(times, now) : 'dnes už nejede';
  let spoken = 'dnes už nejede';
  if (times.length) {
    const mins = Math.floor((times[0] - now) / 60000);
    if (mins < 1) spoken = 'odjíždí teď';
    else spoken = mins <= 60 ? `za ${minutesSpoken(mins)}` : nextAtLabel(times[0]);
    if (times.length > 1) spoken += `, další odjezdy: ${timesLabel(times.slice(1), now)}`;
  }
  return (
    <View style={styles.row} accessible accessibilityLabel={`${vehicleName(route.type)} ${route.name} směr ${headsign}, ${spoken}`}>
      <LineBadge name={route.name} type={route.type} />
      <Text style={styles.head} numberOfLines={1}>{`→ ${headsign}`}</Text>
      <Text style={times.length ? styles.times : styles.none}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  head: { flex: 1, color: '#333', fontSize: 14 },
  times: { fontWeight: '700', fontSize: 15, color: '#111', textAlign: 'right' },
  none: { fontSize: 12, color: '#777', textAlign: 'right' },
});
