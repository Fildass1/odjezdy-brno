import { BottomSheet } from './addFavourite/BottomSheet';
import { CardChoices } from './addFavourite/CardChoices';
import { DirectionOptions } from './addFavourite/DirectionOptions';
import { NewCardForm } from './addFavourite/NewCardForm';
import { SheetHeading } from './addFavourite/SheetHeading';
import { useDirectionPick } from './addFavourite/useDirectionPick';

interface Props {
  platforms: { id: string; dir: string }[];
  cards: { id: string; name: string; platformIds: string[] }[];
  onAdd(platformIds: string[], cardId: string): void;
  onCreate(platformIds: string[], name: string): void;
  onClose(): void;
}

/** Bottom sheet of the ☆ button: pick direction(s), then an existing card or a new one. Mount it to open it. */
export function AddFavouriteSheet({ platforms, cards, onAdd, onCreate, onClose }: Props) {
  const { picked, ids, flip } = useDirectionPick(platforms);
  return (
    <BottomSheet onClose={onClose}>
      <DirectionOptions platforms={platforms} picked={picked} onFlip={flip} />
      <SheetHeading>Kam přidat?</SheetHeading>
      <CardChoices cards={cards} ids={ids} onAdd={onAdd} />
      <NewCardForm ids={ids} onCreate={onCreate} />
    </BottomSheet>
  );
}
