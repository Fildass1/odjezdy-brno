import { Pressable, StyleSheet, Text } from 'react-native';
import { BRAND } from '../colors';

interface Props {
  icon: string;
  label: string;
  onPress(): void;
  disabled?: boolean;
}

/** Square icon button of the favourite edit card. */
export function IconButton({ icon, label, onPress, disabled = false }: Props) {
  return (
    <Pressable
      style={[styles.icon, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
    >
      <Text style={styles.iconText}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 20, color: BRAND },
  disabled: { opacity: 0.3 },
});
