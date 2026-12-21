import { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useBundle } from '@/data/BundleContext';
import { type FavouriteCard, useFavourites } from '@/data/favourites';
import { FavouriteEditCard } from '@/ui/FavouriteEditCard';
import { directionLabels, favouritesNote } from '@/ui/format';

/** Edit screen of the favourite cards: rename, reorder, delete, remove a platform. */
export default function Favourites() {
  const { bundle } = useBundle();
  const { cards, dispatch, error, flush } = useFavourites();
  useEffect(() => flush, [flush]); // a name typed just before leaving

  const platformLabel = (id: string) => {
    const platform = bundle?.platforms.find((p) => p.id === id);
    if (!bundle || !platform || platform.stops.length === 0) return `${id} - v jízdním řádu už není`;
    const group = bundle.groups[platform.group];
    // Compared with every direction of the stop, so the label matches the one on the stop detail.
    const siblings = group.platforms.map((p) => bundle.platforms[p]).filter((p) => p.stops.length > 0);
    return `${group.name} · Směr ${directionLabels(siblings)[siblings.indexOf(platform)]}`;
  };

  const confirmDelete = (card: FavouriteCard) =>
    Alert.alert('Smazat oblíbenou?', card.name, [
      { text: 'Zrušit', style: 'cancel' },
      { text: 'Smazat', style: 'destructive', onPress: () => dispatch({ type: 'delete', cardId: card.id }) },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      {error ? <Text style={styles.note}>{favouritesNote(error)}</Text> : null}
      {cards.length === 0 && error !== 'load' ? <Text style={styles.note}>Přidej oblíbenou zastávku ☆</Text> : null}
      {cards.map((card, i) => (
        <FavouriteEditCard
          key={card.id}
          name={card.name}
          platforms={card.platformIds.map((id) => ({ id, label: platformLabel(id) }))}
          isFirst={i === 0}
          isLast={i === cards.length - 1}
          onRename={(name) => dispatch({ type: 'rename', cardId: card.id, name })}
          onMove={(delta) => dispatch({ type: 'move', cardId: card.id, delta })}
          onDelete={() => confirmDelete(card)}
          onRemovePlatform={(platformId) =>
            // The last platform takes the whole card with it.
            card.platformIds.length === 1
              ? confirmDelete(card)
              : dispatch({ type: 'removePlatform', cardId: card.id, platformId })
          }
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 6 },
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 12 },
});
