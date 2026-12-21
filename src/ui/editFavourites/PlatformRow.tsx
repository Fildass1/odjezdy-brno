import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from './IconButton';

interface Props {
  label: string;
  onRemove(): void;
}

/** One saved platform of a card with its remove button. */
export function PlatformRow({ label, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.platform}>{label}</Text>
      <IconButton icon="✕" label={`Odebrat ${label}`} onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  platform: { flex: 1, fontSize: 14, color: '#333' },
});
