import type { FavouriteCard } from '../favouriteShapes';
import { SheetButton } from './SheetButton';

interface Props {
  cards: FavouriteCard[];
  ids: string[]; // the ticked platforms
  onAdd(platformIds: string[], cardId: string): void;
}

/** One button per existing card for adding the ticked directions to it. */
export function CardChoices({ cards, ids, onAdd }: Props) {
  const none = ids.length === 0;
  return cards.map((c) => {
    // Nothing to add when the card holds everything ticked.
    const held = !none && ids.every((id) => c.platformIds.includes(id));
    const label = `Přidat do „${c.name}“${held ? ' (už tam je)' : ''}`;
    return <SheetButton key={c.id} label={label} onPress={() => onAdd(ids, c.id)} disabled={none || held} />;
  });
}
