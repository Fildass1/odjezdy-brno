export interface FavouriteCard { id: string; name: string; platformIds: string[] }
export interface FavouritesFile { version: 1; cards: FavouriteCard[] }
export type FavAction =
  | { type: 'add'; platformIds: string[]; cardId: string }
  | { type: 'create'; name: string; platformIds: string[]; id: string }
  | { type: 'rename'; cardId: string; name: string }
  | { type: 'move'; cardId: string; delta: -1 | 1 }
  | { type: 'delete'; cardId: string }
  | { type: 'removePlatform'; cardId: string; platformId: string };

// TEMPORARY until Task 9 (favourites store): one in-memory demo card, dispatch is a no-op.
const DEMO_CARDS: FavouriteCard[] = [{ id: 'demo-school', name: 'Do školy', platformIds: ['U1073Z1', 'U1121Z1'] }];
const DEMO_IDS: ReadonlySet<string> = new Set(DEMO_CARDS.flatMap((c) => c.platformIds));

export function useFavourites(): { cards: FavouriteCard[]; dispatch(a: FavAction): void; favouritedIds: ReadonlySet<string> } {
  return { cards: DEMO_CARDS, dispatch: () => {}, favouritedIds: DEMO_IDS };
}
