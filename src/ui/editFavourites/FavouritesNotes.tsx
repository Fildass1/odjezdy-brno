import { favouritesNote } from '../format';
import { Note } from '../Note';

interface Props {
  error: Parameters<typeof favouritesNote>[0] | null;
  empty: boolean;
}

/** Notes of the edit screen: a problem with the stored favourites, or how to add the first one. */
export function FavouritesNotes({ error, empty }: Props) {
  return (
    <>
      {error ? <Note>{favouritesNote(error)}</Note> : null}
      {empty && error !== 'load' ? <Note>Přidej oblíbenou zastávku ☆</Note> : null}
    </>
  );
}
