import type { Bundle, Group, Pattern, Platform, Route } from '../../shared/bundle-format';
import { addDays, localDate } from '../engine/time';

// TEMPORARY demo data until the pipeline (Tasks 2a-3) works
/**
 * Synthetic demo timetable around Brno centre. NOT real data: lines and times are made up. Every line goes on to
 * its headsign beyond the last demo stop, so all positions can be boarded.
 */

const DAYS = 60;

interface StopDef { id: string; name: string; lat: number; lon: number }
const STOPS: StopDef[] = [
  { id: 'U1073', name: 'Česká', lat: 49.199, lon: 16.6068 },
  { id: 'U1121', name: 'Grohova', lat: 49.2017, lon: 16.5972 },
  { id: 'U1262', name: 'Konečného nám.', lat: 49.2041, lon: 16.5946 },
];

interface LineDef {
  name: string;
  type: 0 | 3 | 800;
  /** Group indices served in the "forward" direction (platform Z1); reversed for Z2. */
  stops: number[];
  headsigns: [string, string];
  headway: number; // daytime minutes
}
const LINES: LineDef[] = [
  { name: '12', type: 0, stops: [0, 1, 2], headsigns: ['Komárov', 'Technologický park'], headway: 10 },
  { name: '4', type: 0, stops: [0, 1], headsigns: ['Náměstí Míru', 'Obřany'], headway: 12 },
  { name: '1', type: 0, stops: [1, 2], headsigns: ['Ečerova', 'Řečkovice'], headway: 8 },
  { name: '25', type: 800, stops: [0, 1, 2], headsigns: ['Osová', 'Novolíšeňská'], headway: 10 },
  { name: '37', type: 800, stops: [1, 2], headsigns: ['Univerzitní kampus', 'Jírova'], headway: 12 },
  { name: '84', type: 3, stops: [0, 2], headsigns: ['Mendlovo nám.', 'Kamenný vrch'], headway: 11 },
];

const HOUR = 3600;
/** Start times (seconds) for one service kind; weekday 0, Saturday 1, Sunday 2. */
function starts(headwayMin: number, kind: number, phase: number): number[] {
  const out: number[] = [];
  const factor = kind === 0 ? 1 : kind === 1 ? 1.5 : 2;
  const step = Math.round(headwayMin * factor) * 60;
  for (let t = 5 * HOUR + phase * 60; t < 23 * HOUR; t += step) out.push(t);
  // sparse night service, running past midnight (GTFS times > 24:00:00)
  for (let t = 23 * HOUR + phase * 60; t < 25 * HOUR + 30 * 60; t += 30 * 60) out.push(t);
  return out;
}

function buildDemoBundle(nowMs: number): Bundle {
  const startDate = addDays(localDate(nowMs), -1);
  const [y, m, d] = startDate.split('-').map(Number);
  const masks = ['', '', ''];
  for (let i = 0; i < DAYS; i++) {
    const dow = new Date(Date.UTC(y, m - 1, d + i)).getUTCDay();
    const kind = dow === 0 ? 2 : dow === 6 ? 1 : 0;
    for (let k = 0; k < 3; k++) masks[k] += k === kind ? '1' : '0';
  }

  const groups: Group[] = STOPS.map((s) => ({ name: s.name, lat: s.lat, lon: s.lon, platforms: [] }));
  const platforms: Platform[] = [];
  STOPS.forEach((s, g) => {
    for (const z of [1, 2]) {
      groups[g].platforms.push(platforms.length);
      platforms.push({
        id: `${s.id}Z${z}`,
        group: g,
        lat: s.lat + (z === 1 ? 0.0002 : -0.0002),
        lon: s.lon,
        dir: '',
        stops: [],
      });
    }
  });
  const platformOf = (group: number, z: 1 | 2) => groups[group].platforms[z - 1];

  const routes: Route[] = LINES.map((l) => ({ name: l.name, type: l.type }));
  const patterns: Pattern[] = [];
  const trips = { id: [] as string[], service: [] as number[], start: [] as number[] };

  LINES.forEach((line, route) => {
    ([1, 2] as const).forEach((z, dirIdx) => {
      const seq = z === 1 ? line.stops : [...line.stops].reverse();
      const pIdx = patterns.length;
      const pls = seq.map((g) => platformOf(g, z));
      pls.forEach((pl, pos) => platforms[pl].stops.push(pIdx, pos));
      const all: { service: number; start: number }[] = [];
      for (let kind = 0; kind < 3; kind++) {
        for (const s of starts(line.headway, kind, route * 2 + dirIdx)) all.push({ service: kind, start: s });
      }
      all.sort((a, b) => a.start - b.start || a.service - b.service);
      const tripStart = trips.id.length;
      all.forEach((t, i) => {
        trips.id.push(`demo-${route}-${dirIdx}-${i}`);
        trips.service.push(t.service);
        trips.start.push(t.start);
      });
      patterns.push({
        route,
        headsign: line.headsigns[dirIdx],
        platforms: pls,
        offsets: pls.map((_, i) => i * 150),
        tripStart,
        tripCount: all.length,
      });
    });
  });

  for (const pl of platforms) {
    const heads: string[] = [];
    for (let i = 0; i < pl.stops.length; i += 2) {
      const h = patterns[pl.stops[i]].headsign;
      if (!heads.includes(h)) heads.push(h);
    }
    pl.dir = heads.slice(0, 2).join(' / ');
  }

  return {
    formatVersion: 1,
    version: 'demo',
    startDate,
    days: DAYS,
    groups,
    platforms,
    routes,
    services: masks,
    patterns,
    trips,
  };
}

/** Built once at module load so the demo never expires while the app runs. */
export const demoBundle: Bundle = buildDemoBundle(Date.now());
export { buildDemoBundle };
