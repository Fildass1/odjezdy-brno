import { StyleSheet, Text } from 'react-native';

/** Heading of one step in the add-favourite sheet. */
export function SheetHeading({ children }: { children: string }) {
  return (
    <Text style={styles.heading} accessibilityRole="header">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 13, fontWeight: '700', color: '#555', marginTop: 8, marginBottom: 4 },
});
