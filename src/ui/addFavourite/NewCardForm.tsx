import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { SheetButton } from './SheetButton';

interface Props {
  ids: string[]; // the ticked platforms
  onCreate(platformIds: string[], name: string): void;
}

/** "Nový…" button that turns into a name field for creating a card. */
export function NewCardForm({ ids, onCreate }: Props) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  if (!naming) return <SheetButton label="Nový…" onPress={() => setNaming(true)} />;
  return (
    <>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        autoFocus
        placeholder="např. Do školy"
        accessibilityLabel="Název karty"
      />
      <SheetButton
        label="Vytvořit"
        onPress={() => onCreate(ids, name.trim())}
        disabled={ids.length === 0 || !name.trim()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
    color: '#111',
  },
});
