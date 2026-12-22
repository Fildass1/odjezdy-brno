import { StyleSheet, Text, View } from 'react-native';
import type { Route } from '../../contracts/timetable';
import { clockLabel, minutesSpoken, nextAtLabel, timesLabel, vehicleName } from './format';
import { LineBadge } from './LineBadge';

interface Props {
  route: Route;
  headsign: string;
  times: number[]; // next departures, epoch ms, soonest first
  now: number;
}

/** One line + headsign on the stop detail with its next departures. */
export function DetailLineRow({ route, headsign, times, now }: Props) {
  let text = 'dnes už nejede';
  let spoken = text;
  if (times.length) {
    // One comparison for what is seen and what is spoken: more than an hour away is a clock time.
    const far = times[0] - now > 60 * 60000;
    text = far ? [nextAtLabel(times[0]), ...times.slice(1).map(clockLabel)].join(' · ') : timesLabel(times, now);
    const mins = Math.floor((times[0] - now) / 60000);
    if (far) spoken = nextAtLabel(times[0]);
    else spoken = mins < 1 ? 'odjíždí teď' : `za ${minutesSpoken(mins)}`;
    if (times.length > 1) spoken += `, další odjezdy: ${timesLabel(times.slice(1), now)}`;
  }
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${vehicleName(route.type)} ${route.name} směr ${headsign}, ${spoken}`}
    >
      <LineBadge name={route.name} type={route.type} />
      <Text style={styles.head} numberOfLines={1}>{`→ ${headsign}`}</Text>
      <Text style={times.length ? styles.times : styles.none}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  head: { flex: 1, color: '#333', fontSize: 14 },
  times: { fontWeight: '700', fontSize: 15, color: '#111', textAlign: 'right', flexShrink: 1, maxWidth: '60%' },
  none: { fontSize: 12, color: '#777', textAlign: 'right' },
});
