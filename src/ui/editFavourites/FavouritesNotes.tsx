import { favouritesNote, noFavouritesHint } from '../format';
import { Note } from '../Note';

interface Props {
  error: Parameters<typeof favouritesNote>[0] | null;
  empty: boolean;
}

/** Notes of the edit screen: a problem with the stored favourites, or how to add the first one. */
export function FavouritesNotes({ error, empty }: Props) {
  const hint = noFavouritesHint(empty, error);
  return (
    <>
      {error ? <Note>{favouritesNote(error)}</Note> : null}
      {hint ? <Note>{hint}</Note> : null}
    </>
  );
}
