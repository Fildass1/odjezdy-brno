import type { Bundle } from '../../contracts/timetable';
import { isBoardable } from './platforms';
import { platformLines, type DelayMap, type TimedDeparture } from './rows';

export interface DetailLine {
  route: number;
  headsign: string;
  next: TimedDeparture[];
} // <= 3
export interface DetailSection {
  platform: number;
  dir: string;
  lines: DetailLine[];
}

/** Stop detail data: per boardable platform of a stop, each line+headsign with its next 3 departures. */
export function buildDetail(b: Bundle, group: number, nowMs: number, delays?: DelayMap): DetailSection[] {
  const platforms = (b.groups[group]?.platforms ?? []).filter((p) => isBoardable(b.platforms[p]!));
  return platforms.map((platform) => {
    const lines = platformLines(b, platform, nowMs, delays)
      .map((l) => ({ route: l.route, headsign: l.headsign, next: l.departures.slice(0, 3) }))
      .sort((a, c) => {
        const [x] = a.next;
        const [y] = c.next;
        if (x && y) return x.expectedMs - y.expectedMs;
        return Number(!x) - Number(!y);
      });
    return { platform, dir: b.platforms[platform]!.dir, lines };
  });
}
