import { StyleSheet, Text } from 'react-native';
import { favouritesNote } from '../format';

interface Props {
  error: Parameters<typeof favouritesNote>[0] | null;
  empty: boolean;
}

/** Notes of the edit screen: a problem with the stored favourites, or how to add the first one. */
export function FavouritesNotes({ error, empty }: Props) {
  return (
    <>
      {error ? <Text style={styles.note}>{favouritesNote(error)}</Text> : null}
      {empty && error !== 'load' ? <Text style={styles.note}>Přidej oblíbenou zastávku ☆</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 12 },
});
