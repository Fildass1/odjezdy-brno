import { StyleSheet, Text, View } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import type { Row } from '../engine/rows';
import { DelayedTime } from './DelayedTime';
import { LATE } from './colors';
import {
  delaySpoken,
  inSpoken,
  isDelayed,
  leavingSpoken,
  minutesLabel,
  nextAtLabel,
  NO_DEPARTURE,
  plusLabel,
  lineSpoken,
} from './format';
import { Headsign } from './Headsign';
import { LineBadge } from './LineBadge';

interface Props {
  row: Row;
  bundle: Bundle;
  now: number;
  spokenStop?: string | undefined;
}

/** One line of a stop card: line badge, direction and when it leaves, with a spoken label for screen readers. */
export function DepartureRow({ row, bundle, now, spokenStop }: Props) {
  const route = bundle.routes[row.route]!; // indices of a bundle are inside their lists (isBundle)
  const { first, second } = row;
  let main = '';
  let next = '';
  let spoken: string;
  let urgent = false;
  if (!first) {
    main = NO_DEPARTURE;
    spoken = NO_DEPARTURE;
  } else if (row.state === 'later') {
    main = nextAtLabel(first.expectedMs);
    spoken = main + delaySpoken(first);
  } else {
    main = minutesLabel(first.expectedMs, now);
    next = plusLabel(second, now);
    urgent = main === 'teď';
    spoken = leavingSpoken(first.expectedMs, now) + delaySpoken(first);
    if (second) spoken += `, další ${inSpoken(second.expectedMs, now)}`;
  }
  const label = `${lineSpoken(route, row.headsign)}${spokenStop ? `, ${spokenStop}` : ''}, ${spoken}`;
  const later = row.state !== 'soon';
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      <LineBadge name={route.name} type={route.type} />
      <Headsign name={row.headsign} />
      {first && isDelayed(first) ? (
        <DelayedTime scheduledMs={first.scheduledMs} expectedMs={later ? undefined : first.expectedMs} />
      ) : null}
      <Text style={[later ? styles.later : styles.minutes, urgent && styles.now]}>{main}</Text>
      {next ? <Text style={styles.next}>{next}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, minHeight: 28 },
  minutes: { fontWeight: '700', fontSize: 16, minWidth: 48, textAlign: 'right', color: '#111' },
  later: { fontSize: 12, color: '#777', textAlign: 'right', maxWidth: 110 },
  now: { color: LATE },
  next: { color: '#999', fontSize: 12, minWidth: 30, textAlign: 'right' },
});
