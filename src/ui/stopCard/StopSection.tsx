import { Pressable, StyleSheet, Text } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import { DepartureRow } from '../DepartureRow';
import type { StopSectionData } from './useStopSections';
import { BRAND } from '../colors';

interface Props {
  section: StopSectionData;
  bundle: Bundle;
  now: number;
  multi: boolean; // the card shows several stops, so each is named
  separated: boolean; // not the first stop of the card
  onOpenStop(platformId: string): void;
}

/** Departures of one stop in a card; tapping it opens that stop. */
export function StopSection({ section, bundle, now, multi, separated, onOpenStop }: Props) {
  return (
    // The whole section opens its own stop; for TalkBack the heading (or the card title) is the button.
    <Pressable
      style={separated ? styles.nextStop : undefined}
      onPress={() => onOpenStop(section.platformId)}
      accessible={false}
    >
      {multi ? (
        <Text
          style={styles.stop}
          onPress={() => onOpenStop(section.platformId)}
          accessibilityRole="button"
          accessibilityLabel={`${section.name}. Otevřít detail`}
        >
          {section.name}
        </Text>
      ) : null}
      {section.rows.map((r) => (
        <DepartureRow key={r.key} row={r} bundle={bundle} now={now} spokenStop={multi ? section.name : undefined} />
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stop: { fontSize: 14, color: BRAND, fontWeight: '700' },
  nextStop: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e8' },
});
