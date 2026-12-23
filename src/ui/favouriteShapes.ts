/** A favourite card as the components take it. */
export interface FavouriteCard {
  id: string;
  name: string;
  platformIds: string[];
}

/** A platform offered when adding a favourite, with its direction. */
export interface DirectionChoice {
  id: string;
  dir: string;
}
