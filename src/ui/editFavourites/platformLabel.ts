import type { Bundle } from '../../../contracts/timetable';
import { directionLabels } from '../format';
import { platformIndex } from '../platformIndex';

/** "Stop · Směr …" for a saved platform id, or a note that the timetable no longer has it. */
export function platformLabel(bundle: Bundle | null, id: string): string {
  const platform = bundle?.platforms[platformIndex(bundle, id)];
  if (!bundle || !platform || platform.stops.length === 0) return `${id} - v jízdním řádu už není`;
  const group = bundle.groups[platform.group]!; // indices of a bundle are inside their lists (isBundle)
  // Compared with every direction of the stop, so the label matches the one on the stop detail.
  const siblings = group.platforms.map((p) => bundle.platforms[p]!).filter((p) => p.stops.length > 0);
  return `${group.name} · Směr ${directionLabels(siblings)[siblings.indexOf(platform)]}`;
}
