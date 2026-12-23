import { useMemo } from 'react';
import type { Bundle } from '../../../contracts/timetable';
import { buildRows, type DelayMap, type Row } from '../../engine/rows';

/** The departures of one stop inside a card. */
export interface StopSectionData {
  group: number;
  platformId: string;
  name: string;
  rows: Row[];
}

const NO_PLATFORMS: number[] = [];

/** Departure rows of the platforms split by stop; nothing while the card is collapsed. */
export function useStopSections(
  bundle: Bundle,
  platforms: number[],
  now: number,
  collapsed: boolean,
  delays: DelayMap,
): StopSectionData[] {
  const rows = useMemo(
    () => buildRows(bundle, collapsed ? NO_PLATFORMS : platforms, now, delays),
    [bundle, now, platforms, collapsed, delays],
  );
  // One section per stop, in the order the platforms were saved, so a stop never jumps around.
  return useMemo(() => {
    if (collapsed) return [];
    // The indices of a bundle point inside their lists (isBundle checks it).
    const firstIds = new Map<number, string>(); // stop -> its first saved platform
    for (const p of platforms) {
      const { group, id } = bundle.platforms[p]!;
      if (!firstIds.has(group)) firstIds.set(group, id);
    }
    return [...firstIds].map(([group, platformId]) => ({
      group,
      platformId,
      name: bundle.groups[group]!.name,
      rows: rows.filter((r) => bundle.platforms[r.platform]!.group === group),
    }));
  }, [bundle, platforms, rows, collapsed]);
}
