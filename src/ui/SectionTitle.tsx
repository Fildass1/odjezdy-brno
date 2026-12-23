import { StyleSheet, Text } from 'react-native';

/** Small uppercase header above a group of cards. */
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text style={styles.title} accessibilityRole="header">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    color: '#777',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
});
