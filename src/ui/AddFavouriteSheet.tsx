import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { directionLabels } from './format';

interface Props {
  platforms: { id: string; dir: string }[];
  cards: { id: string; name: string; platformIds: string[] }[];
  onAdd(platformIds: string[], cardId: string): void;
  onCreate(platformIds: string[], name: string): void;
  onClose(): void;
}

/** Bottom sheet of the ☆ button: pick direction(s), then an existing card or a new one. Mount it to open it. */
export function AddFavouriteSheet({ platforms, cards, onAdd, onCreate, onClose }: Props) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(platforms.length === 1 ? [platforms[0].id] : []),
  );
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const labels = directionLabels(platforms);
  // In the order of the stop, whatever order they were ticked in.
  const ids = platforms.map((p) => p.id).filter((id) => picked.has(id));
  const none = ids.length === 0;

  const flip = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const button = (label: string, onPress: () => void, disabled = false, key = label) => (
    <Pressable
      key={key}
      style={[styles.button, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.heading} accessibilityRole="header">Které směry?</Text>
            {platforms.map((p, i) => (
              <Pressable
                key={p.id}
                style={styles.option}
                onPress={() => flip(p.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: picked.has(p.id) }}
                accessibilityLabel={`Směr ${labels[i]}`}
              >
                <Text style={styles.box}>{picked.has(p.id) ? '☑' : '☐'}</Text>
                <Text style={styles.optionText}>{`Směr ${labels[i]}`}</Text>
              </Pressable>
            ))}
            <Text style={styles.heading} accessibilityRole="header">Kam přidat?</Text>
            {cards.map((c) => {
              // Nothing to add when the card holds everything ticked.
              const held = !none && ids.every((id) => c.platformIds.includes(id));
              const label = `Přidat do „${c.name}“${held ? ' (už tam je)' : ''}`;
              return button(label, () => onAdd(ids, c.id), none || held, c.id);
            })}
            {naming ? (
              <>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  placeholder="např. Do školy"
                  accessibilityLabel="Název karty"
                />
                {button('Vytvořit', () => onCreate(ids, name.trim()), none || !name.trim())}
              </>
            ) : (
              button('Nový…', () => setNaming(true))
            )}
            <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
              <Text style={styles.cancelText}>Zrušit</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '85%', backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
  heading: { fontSize: 13, fontWeight: '700', color: '#555', marginTop: 8, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  box: { fontSize: 20, color: '#c8102e' },
  optionText: { flex: 1, fontSize: 15, color: '#111' },
  input: { borderWidth: 1, borderColor: '#bbb', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, fontSize: 16, color: '#111' },
  button: {
    backgroundColor: '#c8102e', borderRadius: 8, minHeight: 48, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 16, marginTop: 8,
  },
  disabled: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  cancel: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  cancelText: { color: '#555', fontSize: 15 },
});
