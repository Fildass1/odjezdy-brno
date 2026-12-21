import type { Bundle } from '../../shared/bundle-format';
import { departuresAt, type Departure } from './departures';

export interface TripDelay { serviceDate: string; fromPosition: number; delaySec: number }
export type DelayMap = ReadonlyMap<number, TripDelay>; // key = trip index
export interface TimedDeparture extends Departure { expectedMs: number; delaySec: number | null }
export type RowState = 'soon' | 'later' | 'none';
export interface Row {
  key: string;
  platform: number;
  route: number;
  headsign: string;
  state: RowState;
  first: TimedDeparture | null;
  second: TimedDeparture | null;
}

const HORIZON_MS = 36 * 3600e3;
const SOON_MS = 60 * 60e3;
/** Look this far back so a delayed departure scheduled before now is still found. */
const DELAY_LOOKBACK_MS = 2 * 3600e3;

export function applyDelay(d: Departure, delays?: DelayMap): TimedDeparture {
  const delay = delays?.get(d.trip);
  if (delay && delay.serviceDate === d.serviceDate && d.position >= delay.fromPosition) {
    return { ...d, expectedMs: d.scheduledMs + delay.delaySec * 1000, delaySec: delay.delaySec };
  }
  return { ...d, expectedMs: d.scheduledMs, delaySec: null };
}

export interface PlatformLine {
  key: string;
  platform: number;
  route: number;
  headsign: string;
  departures: TimedDeparture[]; // sorted by expectedMs, within [now, now + 36 h)
}

/** Every route+headsign served at a platform, with its upcoming departures. */
export function platformLines(
  b: Bundle,
  platform: number,
  nowMs: number,
  delays?: DelayMap,
): PlatformLine[] {
  const lines = new Map<string, PlatformLine>();
  const pl = b.platforms[platform];
  if (!pl) return [];
  for (let i = 0; i + 1 < pl.stops.length; i += 2) {
    const p = b.patterns[pl.stops[i]];
    const key = `${platform}:${p.route}:${p.headsign}`;
    if (!lines.has(key)) {
      lines.set(key, { key, platform, route: p.route, headsign: p.headsign, departures: [] });
    }
  }
  const raw = departuresAt(b, platform, nowMs - DELAY_LOOKBACK_MS, nowMs + HORIZON_MS);
  for (const d of raw) {
    const p = b.patterns[d.pattern];
    const td = applyDelay(d, delays);
    if (td.expectedMs < nowMs) continue;
    if (d.scheduledMs >= nowMs + HORIZON_MS) continue;
    lines.get(`${platform}:${p.route}:${p.headsign}`)!.departures.push(td);
  }
  for (const l of lines.values()) {
    l.departures.sort((a, c) => a.expectedMs - c.expectedMs || a.trip - c.trip);
  }
  return [...lines.values()];
}

const RANK: Record<RowState, number> = { soon: 0, later: 1, none: 2 };

export function buildRows(
  b: Bundle,
  platforms: number[],
  nowMs: number,
  delays?: DelayMap,
): Row[] {
  const rows: Row[] = [];
  for (const platform of platforms) {
    for (const l of platformLines(b, platform, nowMs, delays)) {
      const first = l.departures[0] ?? null;
      const state: RowState = !first
        ? 'none'
        : first.expectedMs - nowMs <= SOON_MS
          ? 'soon'
          : 'later';
      rows.push({
        key: l.key,
        platform,
        route: l.route,
        headsign: l.headsign,
        state,
        first,
        second: l.departures[1] ?? null,
      });
    }
  }
  const name = (r: Row) => b.routes[r.route].name;
  return rows.sort((a, c) => {
    if (RANK[a.state] !== RANK[c.state]) return RANK[a.state] - RANK[c.state];
    if (a.first && c.first) return a.first.expectedMs - c.first.expectedMs;
    return name(a).localeCompare(name(c), 'cs', { numeric: true });
  });
}
