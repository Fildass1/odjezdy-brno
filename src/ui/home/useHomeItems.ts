import { useMemo } from 'react';
import type { Bundle } from '../../../contracts/timetable';
import { arrangeFavourites, nearbyGroups, type NearbyGroup } from '../../engine/nearby';
import { isBoardable } from '../../engine/platforms';
import type { FavouriteCard } from '../favouriteShapes';
import { favouritesNote, noFavouritesHint } from '../format';
import { platformIndex } from '../platformIndex';
import type { LocationState } from '../useLocation';

/** One entry of the main screen list. */
export type HomeItem =
  | { kind: 'section'; key: string; title: string }
  | { kind: 'note'; key: string; text: string }
  | { kind: 'fav'; key: string; card: FavouriteCard; platforms: number[]; changed: boolean; far: boolean }
  | { kind: 'nearby'; key: string; ng: NearbyGroup };

const LOCATION_NOTE = {
  denied: 'Poloha není povolená - zobrazuji jen oblíbené.',
  unavailable: 'Polohu se nepodařilo zjistit.',
  pending: 'Zjišťuji polohu…',
} as const;

/** Indices of the saved platforms passengers can still board at; a missing one is reported by the card. */
function platformIndexes(bundle: Bundle, ids: string[]): number[] {
  return ids.flatMap((id) => {
    const i = platformIndex(bundle, id);
    const platform = bundle.platforms[i];
    return platform && isBoardable(platform) ? [i] : [];
  });
}

interface Input {
  bundle: Bundle | null;
  cards: FavouriteCard[];
  favouritedIds: ReadonlySet<string>;
  error: Parameters<typeof favouritesNote>[0] | null;
  location: LocationState;
}

/** The main screen list: section headings, notes, favourite cards arranged by location and nearby stops. */
export function useHomeItems({ bundle, cards, favouritedIds, error, location }: Input): HomeItem[] {
  const lat = location.coords?.lat;
  const lon = location.coords?.lon;

  const favs = useMemo(
    () =>
      bundle
        ? cards.map((card) => {
            const platforms = platformIndexes(bundle, card.platformIds);
            return { card, platforms, changed: platforms.length < card.platformIds.length };
          })
        : [],
    [bundle, cards],
  );
  const arranged = useMemo(() => {
    if (!bundle) return [];
    const coords = lat !== undefined && lon !== undefined ? { lat, lon } : null;
    return arrangeFavourites(
      bundle,
      favs.map((f) => f.platforms),
      coords,
    ).map(({ index, far }) => ({ ...favs[index]!, far })); // one arranged entry per card
  }, [bundle, favs, lat, lon]);
  const nearby = useMemo(
    () => (bundle && lat !== undefined && lon !== undefined ? nearbyGroups(bundle, lat, lon, favouritedIds) : []),
    [bundle, lat, lon, favouritedIds],
  );

  return useMemo<HomeItem[]>(() => {
    const out: HomeItem[] = [{ kind: 'section', key: 's-fav', title: '★ Oblíbené' }];
    if (error) out.push({ kind: 'note', key: 'n-faverr', text: favouritesNote(error) });
    const hint = noFavouritesHint(favs.length === 0, error);
    if (hint) out.push({ kind: 'note', key: 'n-nofav', text: hint });
    for (const f of arranged) out.push({ kind: 'fav', key: `f-${f.card.id}`, ...f });
    out.push({ kind: 'section', key: 's-near', title: 'V okolí' });
    if (location.status !== 'granted') out.push({ kind: 'note', key: 'n-loc', text: LOCATION_NOTE[location.status] });
    else if (nearby.length === 0) out.push({ kind: 'note', key: 'n-none', text: 'V okolí 800 m není žádná zastávka.' });
    // Keyed by a platform id: group indexes change between timetables, and the key holds the collapsed state.
    for (const ng of nearby) {
      // A nearby group exists only with a bundle, and has a platform.
      const platform = bundle!.platforms[bundle!.groups[ng.group]!.platforms[0]!]!;
      out.push({ kind: 'nearby', key: `g-${platform.id}`, ng });
    }
    return out;
  }, [bundle, favs, arranged, nearby, location.status, error]);
}
