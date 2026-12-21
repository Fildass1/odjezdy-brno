import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { FavouriteEditList } from '@/ui/editFavourites/FavouriteEditList';
import { FavouritesNotes } from '@/ui/editFavourites/FavouritesNotes';

/** Edit screen of the favourite cards: rename, reorder, delete, remove a platform. */
export default function Favourites() {
  const { bundle } = useBundle();
  const { cards, dispatch, error, flush } = useFavourites();
  useEffect(() => flush, [flush]); // a name typed just before leaving

  return (
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      <FavouritesNotes error={error} empty={cards.length === 0} />
      <FavouriteEditList
        bundle={bundle}
        cards={cards}
        onRename={(cardId, name) => dispatch({ type: 'rename', cardId, name })}
        onMove={(cardId, delta) => dispatch({ type: 'move', cardId, delta })}
        onDelete={(cardId) => dispatch({ type: 'delete', cardId })}
        onRemovePlatform={(cardId, platformId) => dispatch({ type: 'removePlatform', cardId, platformId })}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 6 },
});
