import type { Bundle } from '../../contracts/timetable';
import { platformLines, type DelayMap, type TimedDeparture } from './rows';

export interface DetailLine { route: number; headsign: string; next: TimedDeparture[] } // <= 3
export interface DetailSection { platform: number; dir: string; lines: DetailLine[] }

/** Stop detail of a group: one section per boardable platform, each line with its next departures (up to 3). */
export function buildDetail(
  b: Bundle,
  group: number,
  nowMs: number,
  delays?: DelayMap,
): DetailSection[] {
  const platforms = (b.groups[group]?.platforms ?? []).filter((p) => b.platforms[p].stops.length > 0);
  return platforms.map((platform) => {
    const lines = platformLines(b, platform, nowMs, delays)
      .map((l) => ({ route: l.route, headsign: l.headsign, next: l.departures.slice(0, 3) }))
      .sort((a, c) => {
        if (a.next.length && c.next.length) return a.next[0].expectedMs - c.next[0].expectedMs;
        return Number(a.next.length === 0) - Number(c.next.length === 0);
      });
    return { platform, dir: b.platforms[platform].dir, lines };
  });
}
