/** One named card of saved platforms. */
export interface FavouriteCard {
  id: string;
  name: string;
  platformIds: string[];
}
/** All favourites, as stored on the phone. */
export interface FavouritesFile {
  version: 1;
  cards: FavouriteCard[];
}
/** One change the user makes to the favourites. */
export type FavAction =
  | { type: 'add'; platformIds: string[]; cardId: string }
  | { type: 'create'; name: string; platformIds: string[]; id: string }
  | { type: 'rename'; cardId: string; name: string }
  | { type: 'move'; cardId: string; delta: -1 | 1 }
  | { type: 'delete'; cardId: string }
  | { type: 'removePlatform'; cardId: string; platformId: string };

/** A fresh install. */
export const EMPTY: FavouritesFile = { version: 1, cards: [] };

/** Applies one user action; returns the same object when nothing changes. No card is ever nameless or empty. */
export function favouritesReducer(s: FavouritesFile, a: FavAction): FavouritesFile {
  const withCards = (cards: FavouriteCard[]): FavouritesFile => ({ ...s, cards });
  if (a.type === 'create') {
    const name = a.name.trim();
    const platformIds = [...new Set(a.platformIds)];
    if (!name || platformIds.length === 0) return s;
    return withCards([...s.cards, { id: a.id, name, platformIds }]);
  }
  const at = s.cards.findIndex((c) => c.id === a.cardId);
  const card = s.cards[at];
  if (!card) return s; // no card of that id: `at` is -1
  const replace = (next: FavouriteCard) => withCards(s.cards.map((c, i) => (i === at ? next : c)));
  const drop = () => withCards(s.cards.filter((_, i) => i !== at));
  switch (a.type) {
    case 'add': {
      const platformIds = [...new Set([...card.platformIds, ...a.platformIds])];
      return platformIds.length === card.platformIds.length ? s : replace({ ...card, platformIds });
    }
    case 'rename': {
      const name = a.name.trim();
      return !name || name === card.name ? s : replace({ ...card, name });
    }
    case 'move': {
      const to = at + a.delta;
      const other = s.cards[to];
      if (!other) return s; // already first or last
      const cards = [...s.cards];
      cards[at] = other;
      cards[to] = card;
      return withCards(cards);
    }
    case 'delete':
      return drop();
    case 'removePlatform': {
      const platformIds = card.platformIds.filter((p) => p !== a.platformId);
      if (platformIds.length === card.platformIds.length) return s;
      return platformIds.length ? replace({ ...card, platformIds }) : drop();
    }
  }
}

/** Id for a new card. */
export function newCardId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
