import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  title: string;
  star?: boolean | undefined;
  right?: string | undefined;
  accessibilityTitle: string;
  collapsed: boolean;
  onPress(): void;
  onToggle(): void;
}

/** Title row of a card with the collapse toggle. */
export function CardHeader({ title, star, right, accessibilityTitle, collapsed, onPress, onToggle }: Props) {
  return (
    <View style={styles.headerRow}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityTitle}. ${collapsed ? 'Rozbalit' : 'Otevřít detail'}`}
        style={styles.header}
      >
        <Text style={styles.title}>
          {star ? <Text style={styles.star}>{'★ '}</Text> : null}
          {title}
        </Text>
        {right ? <Text style={styles.right}>{right}</Text> : null}
      </Pressable>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${collapsed ? 'Rozbalit' : 'Sbalit'} ${title}`}
        accessibilityState={{ expanded: !collapsed }}
        style={styles.toggle}
      >
        <Text style={styles.arrow}>{collapsed ? '▾' : '▴'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  toggle: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 18, color: '#777' },
  header: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  title: { fontWeight: '700', fontSize: 16, flexShrink: 1, color: '#111' },
  star: { color: '#f0a500' },
  right: { fontSize: 13, color: '#888' },
});
