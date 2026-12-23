import { StyleSheet, Text, View } from 'react-native';
import type { Route } from '../../contracts/timetable';
import {
  clockLabel,
  isOverAnHourAway,
  leavingSpoken,
  nextAtLabel,
  NO_DEPARTURE,
  timesLabel,
  vehicleName,
} from './format';
import { Headsign } from './Headsign';
import { LineBadge } from './LineBadge';

interface Props {
  route: Route;
  headsign: string;
  times: number[]; // next departures, epoch ms, soonest first
  now: number;
}

/** One line + headsign on the stop detail with its next departures. */
export function DetailLineRow({ route, headsign, times, now }: Props) {
  let text = NO_DEPARTURE;
  let spoken = text;
  const [first, ...rest] = times;
  if (first !== undefined) {
    // One comparison for what is seen and what is spoken: more than an hour away is a clock time.
    const far = isOverAnHourAway(first, now);
    text = far ? [nextAtLabel(first), ...rest.map(clockLabel)].join(' · ') : timesLabel(times, now);
    spoken = far ? nextAtLabel(first) : leavingSpoken(first, now);
    if (rest.length) spoken += `, další odjezdy: ${timesLabel(rest, now)}`;
  }
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${vehicleName(route.type)} ${route.name} směr ${headsign}, ${spoken}`}
    >
      <LineBadge name={route.name} type={route.type} />
      <Headsign name={headsign} />
      <Text style={times.length ? styles.times : styles.none}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  times: { fontWeight: '700', fontSize: 15, color: '#111', textAlign: 'right', flexShrink: 1, maxWidth: '60%' },
  none: { fontSize: 12, color: '#777', textAlign: 'right' },
});
