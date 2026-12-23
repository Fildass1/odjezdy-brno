import type { Bundle } from '../../contracts/timetable';
import { addDays, dayIndex, localDate, serviceDayStartMs } from './time';

export interface Departure {
  trip: number;
  pattern: number;
  position: number;
  serviceDate: string;
  scheduledMs: number;
}

/** First index in [lo, hi) of `start` whose value is >= target. */
function lowerBound(start: number[], lo: number, hi: number, target: number): number {
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (start[mid]! < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Scheduled departures of a platform in [fromMs, toMs), sorted by scheduledMs. */
export function departuresAt(b: Bundle, platform: number, fromMs: number, toMs: number): Departure[] {
  const out: Departure[] = [];
  const pl = b.platforms[platform];
  if (!pl || toMs <= fromMs) return out;
  const firstDate = addDays(localDate(fromMs), -1);
  // The DST-start service day begins at 23:00 the evening before, so look one day further.
  const lastDate = addDays(localDate(toMs), 1);
  for (let date = firstDate; date <= lastDate; date = addDays(date, 1)) {
    const idx = dayIndex(b, date);
    if (idx < 0 || idx >= b.days) continue;
    const dayStart = serviceDayStartMs(date);
    for (let i = 0; i + 1 < pl.stops.length; i += 2) {
      // The indices of a bundle point inside their lists (isBundle checks it).
      const pIdx = pl.stops[i]!;
      const position = pl.stops[i + 1]!;
      const p = b.patterns[pIdx]!;
      const offset = p.offsets[position]!;
      const end = p.tripStart + p.tripCount;
      const minStart = Math.ceil((fromMs - dayStart) / 1000) - offset;
      for (let t = lowerBound(b.trips.start, p.tripStart, end, minStart); t < end; t++) {
        const scheduledMs = dayStart + (b.trips.start[t]! + offset) * 1000;
        if (scheduledMs >= toMs) break;
        if (scheduledMs < fromMs) continue;
        if (b.services[b.trips.service[t]!]![idx] !== '1') continue;
        out.push({ trip: t, pattern: pIdx, position, serviceDate: date, scheduledMs });
      }
    }
  }
  return out.sort((a, c) => a.scheduledMs - c.scheduledMs || a.trip - c.trip || a.position - c.position);
}
