import { StyleSheet, View } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import type { DetailLine } from '../../engine/detail';
import { cardStyles } from '../cardStyles';
import { DetailLineRow } from '../DetailLineRow';
import { SectionTitle } from '../SectionTitle';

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
      <SectionTitle>{`Směr ${direction}`}</SectionTitle>
      <View style={[cardStyles.surface, styles.card]}>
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
  card: { paddingHorizontal: 12, paddingVertical: 4 },
});
