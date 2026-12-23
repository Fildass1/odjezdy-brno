import { ScrollView, StyleSheet } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import type { DetailSection } from '../../engine/detail';
import { Note } from '../Note';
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
      {!found ? <Note>Tato zastávka už v jízdním řádu není.</Note> : null}
      {found && sections.length === 0 ? <Note>Z této zastávky nic neodjíždí.</Note> : null}
      {bundle &&
        sections.map((s, i) => (
          <DirectionSection key={s.platform} bundle={bundle} direction={directions[i]!} lines={s.lines} now={now} />
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24 },
});
