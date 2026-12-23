import type { Bundle } from '../../contracts/timetable';
import { departuresAt, type Departure } from './departures';

export interface TripDelay {
  serviceDate: string;
  fromPosition: number; // the call the vehicle was reported at or heading to, so it has not left it yet
  delaySec: number;
}
export type DelayMap = ReadonlyMap<number, TripDelay>; // key = trip index
export interface TimedDeparture extends Departure {
  expectedMs: number;
  delaySec: number | null;
}
export type RowState = 'soon' | 'later' | 'none';
export interface Row {
  key: string;
  platform: number;
  route: number;
  headsign: string; // of the next departure (display only)
  state: RowState;
  first: TimedDeparture | null;
  second: TimedDeparture | null;
}

const HORIZON_MS = 36 * 3600e3;
const SOON_MS = 60 * 60e3;
/** Look this far back so a delayed departure scheduled before now is still found. */
const DELAY_LOOKBACK_MS = 2 * 3600e3;

/** Adds the trip's delay, if one is known for this run and stop, to a scheduled departure. */
export function applyDelay(d: Departure, delays?: DelayMap): TimedDeparture {
  const delay = delays?.get(d.trip);
  if (delay && delay.serviceDate === d.serviceDate && d.position >= delay.fromPosition) {
    return { ...d, expectedMs: d.scheduledMs + delay.delaySec * 1000, delaySec: delay.delaySec };
  }
  return { ...d, expectedMs: d.scheduledMs, delaySec: null };
}

const byExpected = (a: TimedDeparture, c: TimedDeparture) => a.expectedMs - c.expectedMs || a.trip - c.trip;

export interface PlatformLine {
  key: string;
  platform: number;
  route: number;
  headsign: string;
  departures: TimedDeparture[]; // sorted by expectedMs, within 36 h; past ones only if the vehicle is still there
}

/** Every route+headsign served at a platform, with its upcoming departures. */
export function platformLines(b: Bundle, platform: number, nowMs: number, delays?: DelayMap): PlatformLine[] {
  const lines = new Map<string, PlatformLine>();
  const pl = b.platforms[platform];
  if (!pl) return [];
  for (let i = 0; i + 1 < pl.stops.length; i += 2) {
    const p = b.patterns[pl.stops[i]!]!; // indices of a bundle are inside their lists (isBundle)
    const key = `${platform}:${p.route}:${p.headsign}`;
    if (!lines.has(key)) {
      lines.set(key, { key, platform, route: p.route, headsign: p.headsign, departures: [] });
    }
  }
  const raw = departuresAt(b, platform, nowMs - DELAY_LOOKBACK_MS, nowMs + HORIZON_MS);
  for (const d of raw) {
    const p = b.patterns[d.pattern]!;
    const td = applyDelay(d, delays);
    // An estimate in whole minutes, from a report a little old, can lie in the past for the very call the vehicle
    // has not left yet: that departure is still to come.
    const notLeft = td.delaySec !== null && d.position === delays!.get(d.trip)!.fromPosition;
    if (td.expectedMs < nowMs && !notLeft) continue;
    if (d.scheduledMs >= nowMs + HORIZON_MS) continue;
    lines.get(`${platform}:${p.route}:${p.headsign}`)!.departures.push(td);
  }
  for (const l of lines.values()) {
    l.departures.sort(byExpected);
  }
  return [...lines.values()];
}

const RANK: Record<RowState, number> = { soon: 0, later: 1, none: 2 };

/** One row per platform+route: the direction is the platform, so short-turn variants share their line's row. */
export function buildRows(b: Bundle, platforms: number[], nowMs: number, delays?: DelayMap): Row[] {
  const rows: Row[] = [];
  for (const platform of platforms) {
    const byRoute = new Map<number, PlatformLine[]>();
    for (const l of platformLines(b, platform, nowMs, delays)) {
      byRoute.set(l.route, [...(byRoute.get(l.route) ?? []), l]);
    }
    for (const [route, variants] of byRoute) {
      const departures = variants.flatMap((l) => l.departures).sort(byExpected);
      const first = departures[0] ?? null;
      const state: RowState = !first ? 'none' : first.expectedMs - nowMs <= SOON_MS ? 'soon' : 'later';
      rows.push({
        key: `${platform}:${route}`,
        platform,
        route,
        headsign: first ? b.patterns[first.pattern]!.headsign : variants[0]!.headsign,
        state,
        first,
        second: departures[1] ?? null,
      });
    }
  }
  const name = (r: Row) => b.routes[r.route]!.name;
  return rows.sort((a, c) => {
    if (RANK[a.state] !== RANK[c.state]) return RANK[a.state] - RANK[c.state];
    if (a.first && c.first) return a.first.expectedMs - c.first.expectedMs;
    return name(a).localeCompare(name(c), 'cs', { numeric: true });
  });
}
