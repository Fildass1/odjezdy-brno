import { StyleSheet, Text, View } from 'react-native';
import type { Route } from '../../contracts/timetable';
import { DelayedTime } from './DelayedTime';
import {
  clockLabel,
  delaySpoken,
  isDelayed,
  isOverAnHourAway,
  leavingSpoken,
  nextAtLabel,
  NO_DEPARTURE,
  timesLabel,
  lineSpoken,
  type Timing,
} from './format';
import { Headsign } from './Headsign';
import { LineBadge } from './LineBadge';

interface Props {
  route: Route;
  headsign: string;
  departures: Timing[]; // the next ones, soonest first
  now: number;
}

/** One line + headsign on the stop detail with its next departures. */
export function DetailLineRow({ route, headsign, departures, now }: Props) {
  const times = departures.map((d) => d.expectedMs);
  const delayed = departures.filter(isDelayed);
  let text = NO_DEPARTURE;
  let spoken = text;
  const [first, ...rest] = times;
  if (first !== undefined) {
    // One comparison for what is seen and what is spoken: more than an hour away is a clock time.
    const far = isOverAnHourAway(first, now);
    text = far ? [nextAtLabel(first), ...rest.map(clockLabel)].join(' · ') : timesLabel(times, now);
    spoken = far ? nextAtLabel(first) : leavingSpoken(first, now);
    spoken += delaySpoken(departures[0]!);
    if (rest.length) spoken += `, další odjezdy: ${timesLabel(rest, now)}`;
    spoken += departures.slice(1).map(delaySpoken).join('');
  }
  return (
    <View style={styles.row} accessible accessibilityLabel={`${lineSpoken(route, headsign)}, ${spoken}`}>
      <LineBadge name={route.name} type={route.type} />
      <Headsign name={headsign} />
      <View style={styles.right}>
        <Text style={times.length ? styles.times : styles.none}>{text}</Text>
        {delayed.length > 0 ? (
          <View style={styles.delays}>
            {delayed.map((d, i) => (
              <DelayedTime key={i} scheduledMs={d.scheduledMs} expectedMs={d.expectedMs} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  right: { alignItems: 'flex-end', flexShrink: 1, maxWidth: '60%' },
  delays: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  times: { fontWeight: '700', fontSize: 15, color: '#111', textAlign: 'right' },
  none: { fontSize: 12, color: '#777', textAlign: 'right' },
});
