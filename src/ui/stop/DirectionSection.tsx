import { StyleSheet, Text, View } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import type { DetailLine } from '../../engine/detail';
import { DetailLineRow } from '../DetailLineRow';

interface Props {
  bundle: Bundle;
  direction: string;
  lines: DetailLine[];
  now: number;
}

/** One direction of a stop: its heading and a card with the lines leaving that way. */
export function DirectionSection({ bundle, direction, lines, now }: Props) {
  return (
    <View>
      <Text style={styles.section} accessibilityRole="header">{`Směr ${direction}`}</Text>
      <View style={styles.card}>
        {lines.map((line) => (
          <DetailLineRow
            key={`${line.route}:${line.headsign}`}
            route={bundle.routes[line.route]!}
            headsign={line.headsign}
            times={line.next.map((d) => d.expectedMs)}
            now={now}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    color: '#777',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    elevation: 1,
  },
});
