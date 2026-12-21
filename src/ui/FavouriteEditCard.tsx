import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

interface Props {
  name: string;
  platforms: { id: string; label: string }[];
  isFirst: boolean;
  isLast: boolean;
  onRename(name: string): void;
  onMove(delta: -1 | 1): void;
  onDelete(): void;
  onRemovePlatform(platformId: string): void;
}

/** One favourite card on the edit screen: name, order, platforms, delete. */
export function FavouriteEditCard(props: Props) {
  const { name, platforms, isFirst, isLast, onRename, onMove, onDelete, onRemovePlatform } = props;
  // Only while editing; a name is saved as it is typed, because leaving the screen may not blur the field.
  // `original` is the name from before editing: an emptied field saves it back, not the last letter left.
  const [edit, setEdit] = useState<{ draft: string; original: string } | null>(null);

  const icon = (text: string, label: string, onPress: () => void, disabled = false) => (
    <Pressable
      style={[styles.icon, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
    >
      <Text style={styles.iconText}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.card}>
      <View style={styles.row}>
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
        {icon('↑', `Posunout ${name} nahoru`, () => onMove(-1), isFirst)}
        {icon('↓', `Posunout ${name} dolů`, () => onMove(1), isLast)}
        {icon('🗑', `Smazat ${name}`, onDelete)}
      </View>
      {platforms.map((p) => (
        <View key={p.id} style={styles.row}>
          <Text style={styles.platform}>{p.label}</Text>
          {icon('✕', `Odebrat ${p.label}`, () => onRemovePlatform(p.id))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', marginHorizontal: 10, marginVertical: 6, borderRadius: 12, padding: 12, elevation: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111', borderBottomWidth: 1, borderBottomColor: '#bbb', minHeight: 48 },
  platform: { flex: 1, fontSize: 14, color: '#333' },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 20, color: '#c8102e' },
  disabled: { opacity: 0.3 },
});
