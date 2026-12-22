import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

interface Props {
  name: string;
  onRename(name: string): void;
}

/** Editable card name, saved while typing; an emptied field brings back the name from before editing. */
export function NameInput({ name, onRename }: Props) {
  // Only while editing; a name is saved as it is typed, because leaving the screen may not blur the field.
  // `original` is the name from before editing: an emptied field saves it back, not the last letter left.
  const [edit, setEdit] = useState<{ draft: string; original: string } | null>(null);
  return (
    <TextInput
      style={styles.input}
      value={edit?.draft ?? name}
      onChangeText={(text) => {
        const original = edit?.original ?? name;
        setEdit({ draft: text, original });
        onRename(text.trim() ? text : original);
      }}
      onBlur={() => setEdit(null)}
      accessibilityLabel={`Název karty ${name}`}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#bbb',
    minHeight: 48,
  },
});
