import { Alert } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import { FavouriteEditCard } from '../FavouriteEditCard';
import type { FavouriteCard } from '../favouriteShapes';
import { platformLabel } from './platformLabel';

interface Props {
  bundle: Bundle | null;
  cards: FavouriteCard[];
  onRename(cardId: string, name: string): void;
  onMove(cardId: string, delta: -1 | 1): void;
  onDelete(cardId: string): void;
  onRemovePlatform(cardId: string, platformId: string): void;
}

/** Edit cards of all favourites; asks before anything that deletes a card. */
export function FavouriteEditList({ bundle, cards, onRename, onMove, onDelete, onRemovePlatform }: Props) {
  const confirmDelete = (card: FavouriteCard) =>
    Alert.alert('Smazat oblíbenou?', card.name, [
      { text: 'Zrušit', style: 'cancel' },
      { text: 'Smazat', style: 'destructive', onPress: () => onDelete(card.id) },
    ]);

  return cards.map((card, i) => (
    <FavouriteEditCard
      key={card.id}
      name={card.name}
      platforms={card.platformIds.map((id) => ({ id, label: platformLabel(bundle, id) }))}
      isFirst={i === 0}
      isLast={i === cards.length - 1}
      onRename={(name) => onRename(card.id, name)}
      onMove={(delta) => onMove(card.id, delta)}
      onDelete={() => confirmDelete(card)}
      onRemovePlatform={(platformId) =>
        // The last platform takes the whole card with it.
        card.platformIds.length === 1 ? confirmDelete(card) : onRemovePlatform(card.id, platformId)
      }
    />
  ));
}
