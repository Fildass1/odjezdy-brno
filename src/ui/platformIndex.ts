import type { Bundle } from '../../contracts/timetable';

/** Index of the platform with that id in the timetable, -1 when it has none. */
export function platformIndex(bundle: Bundle, id: string): number {
  return bundle.platforms.findIndex((p) => p.id === id);
}
