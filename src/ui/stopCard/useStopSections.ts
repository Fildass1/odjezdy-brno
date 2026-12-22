import { useMemo } from 'react';
import type { Bundle } from '../../../contracts/timetable';
import { buildRows, type Row } from '../../engine/rows';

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
): StopSectionData[] {
  const rows = useMemo(
    () => buildRows(bundle, collapsed ? NO_PLATFORMS : platforms, now),
    [bundle, now, platforms, collapsed],
  );
  // One section per stop, in the order the platforms were saved, so a stop never jumps around.
  return useMemo(() => {
    if (collapsed) return [];
    const groups = [...new Set(platforms.map((p) => bundle.platforms[p].group))];
    return groups.map((group) => ({
      group,
      platformId: bundle.platforms[platforms.find((p) => bundle.platforms[p].group === group)!].id,
      name: bundle.groups[group].name,
      rows: rows.filter((r) => bundle.platforms[r.platform].group === group),
    }));
  }, [bundle, platforms, rows, collapsed]);
}
