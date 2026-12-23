import { ScrollView, StyleSheet, Text } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import type { DetailSection } from '../../engine/detail';
import { DirectionSection } from './DirectionSection';

interface Props {
  bundle: Bundle | null;
  found: boolean; // false: the stop is not in the timetable
  sections: DetailSection[];
  directions: string[]; // one label per section
  now: number;
}

/** Scrollable departures of a stop by direction, or a note saying why there are none. */
export function StopDepartures({ bundle, found, sections, directions, now }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.list}>
      {!found ? <Text style={styles.note}>Tato zastávka už v jízdním řádu není.</Text> : null}
      {found && sections.length === 0 ? <Text style={styles.note}>Z této zastávky nic neodjíždí.</Text> : null}
      {bundle &&
        sections.map((s, i) => (
          <DirectionSection key={s.platform} bundle={bundle} direction={directions[i]!} lines={s.lines} now={now} />
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24 },
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 12 },
});
