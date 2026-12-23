import type { useBundle } from '@/data/BundleContext';
import type { useFavourites } from '@/data/favourites';

/** What a mocked useBundle returns: a quiet, ready state without a timetable unless overridden. */
export const bundleState = (over: Partial<ReturnType<typeof useBundle>> = {}): ReturnType<typeof useBundle> => ({
  bundle: null,
  status: 'ready',
  stale: false,
  updating: false,
  updateFailed: false,
  nothingNewer: false,
  appOutdated: false,
  refresh: jest.fn(),
  ...over,
});

/** What a mocked useFavourites returns: loaded and empty unless overridden. */
export const favouritesState = (
  over: Partial<ReturnType<typeof useFavourites>> = {},
): ReturnType<typeof useFavourites> => ({
  cards: [],
  dispatch: jest.fn(),
  favouritedIds: new Set(),
  loaded: true,
  error: null,
  flush: jest.fn(),
  ...over,
});
