import { StyleSheet } from 'react-native';

/** The white card look: `surface` alone, `card` with the spacing of a stop or favourite card. */
export const cardStyles = StyleSheet.create({
  surface: { backgroundColor: '#fff', marginHorizontal: 10, borderRadius: 12, elevation: 1 },
  card: { marginVertical: 6, padding: 12 },
});
