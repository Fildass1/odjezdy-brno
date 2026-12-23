import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SectionTitle } from '../SectionTitle';
import { BRAND } from '../colors';

interface Props {
  title: string;
  onEdit?: (() => void) | undefined; // given when the section can be edited
}

/** Heading of a main screen section, with an edit button when the section can be edited. */
export function SectionHeading({ title, onEdit }: Props) {
  const heading = <SectionTitle>{title}</SectionTitle>;
  if (!onEdit) return heading;
  return (
    <View style={styles.sectionRow}>
      {heading}
      <Pressable style={styles.edit} onPress={onEdit} accessibilityRole="button" accessibilityLabel="Upravit oblíbené">
        <Text style={styles.editText}>Upravit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  edit: { minHeight: 44, justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 4 },
  editText: { color: BRAND, fontSize: 14, fontWeight: '700' },
});
