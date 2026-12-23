import { Pressable, StyleSheet, Text } from 'react-native';
import type { DirectionChoice } from '../favouriteShapes';
import { directionLabels } from '../format';
import { SheetHeading } from './SheetHeading';
import { BRAND } from '../colors';

interface Props {
  platforms: DirectionChoice[];
  picked: ReadonlySet<string>;
  onFlip(id: string): void;
}

/** Checkboxes for choosing the directions to save. */
export function DirectionOptions({ platforms, picked, onFlip }: Props) {
  const labels = directionLabels(platforms);
  return (
    <>
      <SheetHeading>Které směry?</SheetHeading>
      {platforms.map((p, i) => (
        <Pressable
          key={p.id}
          style={styles.option}
          onPress={() => onFlip(p.id)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: picked.has(p.id) }}
          accessibilityLabel={`Směr ${labels[i]}`}
        >
          <Text style={styles.box}>{picked.has(p.id) ? '☑' : '☐'}</Text>
          <Text style={styles.optionText}>{`Směr ${labels[i]}`}</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  box: { fontSize: 20, color: BRAND },
  optionText: { flex: 1, fontSize: 15, color: '#111' },
});
