import { useMemo } from 'react';
import type { Bundle } from '../../../contracts/timetable';
import { buildDetail } from '../../engine/detail';
import { haversineM } from '../../engine/nearby';
import { directionLabels } from '../format';
import { platformIndex } from '../platformIndex';

/**
 * Everything the stop detail shows about the stop that `platformId` belongs to: its name, departure sections,
 * platforms (id and direction) and the distance from `coords`.
 */
export function useStopDetail(
  bundle: Bundle | null,
  platformId: string,
  now: number,
  coords: { lat: number; lon: number } | null,
) {
  const group = useMemo(() => bundle?.platforms[platformIndex(bundle, platformId)]?.group, [bundle, platformId]);
  const sections = useMemo(
    () => (bundle && group !== undefined ? buildDetail(bundle, group, now) : []),
    [bundle, group, now],
  );

  const stop = group === undefined ? undefined : bundle?.groups[group];
  const platforms = bundle ? sections.map((s) => ({ id: bundle.platforms[s.platform]!.id, dir: s.dir })) : [];
  const directions = directionLabels(platforms);

  let distance: string | null = null;
  if (bundle && stop && coords && sections.length > 0) {
    const metres = sections.map(({ platform }) => {
      const p = bundle.platforms[platform]!;
      return haversineM(coords.lat, coords.lon, p.lat, p.lon);
    });
    distance = `${Math.round(Math.min(...metres))} m`;
  }

  return { stop, sections, platforms, directions, distance };
}
