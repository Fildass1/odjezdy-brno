import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parse } from 'csv-parse/sync';
import type { Bundle } from '../../contracts/timetable';
import { dayNumber, isoDay } from './dates';

// Every file and column the build reads. An optional GTFS column is listed too when its absence would
// silently change the result (parent_station, pickup_type).
const COLUMNS: Record<string, string[]> = {
  'stops.txt': ['stop_id', 'stop_name', 'stop_lat', 'stop_lon', 'parent_station'],
  'routes.txt': ['route_id', 'route_short_name', 'route_type'],
  'trips.txt': ['route_id', 'service_id', 'trip_id'],
  'stop_times.txt': ['trip_id', 'departure_time', 'stop_id', 'stop_sequence', 'pickup_type'],
  'calendar.txt': [
    'service_id',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
    'start_date',
    'end_date',
  ],
  'calendar_dates.txt': ['service_id', 'date', 'exception_type'],
};

const VEHICLES = { tram: 0, trolleybus: 800, bus: 3 } as const;
type Vehicle = keyof typeof VEHICLES;
type Counts = Record<'groups' | 'platforms' | 'routes' | 'patterns' | 'trips', number>;

// Counts and tripsByType are for the whole bundle, dailyTrips for each single day from buildDate on.
export type Minimums = Counts & { tripsByType: Record<Vehicle, number>; dailyTrips: Record<Vehicle, number> };

// About half of what the GTFS spike counted in the area (787 groups, 1908 platforms), and of the routes
// and patterns of the first real bundle (124, 5647). Trips: the window shrinks towards the end of a feed
// and then holds as few as 19,439 (45,028 with the full 120 days), so half of that.
// Daily: the quietest day of the real calendar, 24 December, has 1165 tram, 795 trolleybus and 2548 bus
// trips; weekends and other holidays (Easter too) at least 1801, 1251 and 3347. Limits are half of the former.
export const MINIMUMS: Minimums = {
  groups: 390,
  platforms: 950,
  routes: 60,
  patterns: 2800,
  trips: 10000,
  // The end-of-feed window holds 5163 tram, 3552 trolleybus and 10,724 bus trips (full: 12,967, 7439, 24,622).
  tripsByType: { tram: 2500, trolleybus: 1700, bus: 5000 },
  dailyTrips: { tram: 550, trolleybus: 390, bus: 1200 },
};

// Both directions at Česká, Grohova and Konečného náměstí: at least 173 departures a day, holidays included.
export const SENTINELS = ['U1073Z1', 'U1073Z4', 'U1121Z1', 'U1121Z2', 'U1262Z1', 'U1262Z2'];
const SENTINEL_DEPARTURES = 50;
const DAYS_AHEAD = 7;
const MAX_COMPRESSED_BYTES = 5e6; // the phone's download budget

// The column names of a CSV file, read without loading the rest of it.
function header(path: string): string[] {
  const buffer = Buffer.alloc(4096);
  const file = openSync(path, 'r');
  try {
    const length = readSync(file, buffer, 0, buffer.length, 0);
    const line = buffer.toString('utf8', 0, length).split(/\r?\n/)[0]!; // split gives at least one item
    const records: string[][] = parse(line, { bom: true });
    return records[0] ?? [];
  } finally {
    closeSync(file);
  }
}

// Lists the files and columns an unpacked GTFS feed lacks; empty when the build can read it.
export function validateFeed(feedDir: string): string[] {
  return Object.entries(COLUMNS).flatMap(([file, columns]) => {
    const path = join(feedDir, file);
    if (!existsSync(path)) return [`missing ${file}`];
    const present = new Set(header(path));
    return columns.filter((c) => !present.has(c)).map((c) => `${file}: missing column ${c}`);
  });
}

// Whether a trip of the bundle runs on one day of its window. The indices of a built bundle point inside
// their lists, here and below.
const runsOn = (bundle: Bundle, trip: number, day: number) =>
  bundle.services[bundle.trips.service[trip]!]![day] === '1';

// How many trips leave a platform on one day of the bundle window.
function departuresOn(bundle: Bundle, platformId: string, day: number): number {
  const stops = bundle.platforms.find((p) => p.id === platformId)?.stops ?? [];
  let count = 0;
  for (let i = 0; i < stops.length; i += 2) {
    const { tripStart, tripCount } = bundle.patterns[stops[i]!]!;
    for (let trip = tripStart; trip < tripStart + tripCount; trip++) {
      if (runsOn(bundle, trip, day)) count++;
    }
  }
  return count;
}

// How many trips of one vehicle type run on one day of the bundle window, or are in the bundle at all.
function tripsOf(bundle: Bundle, vehicle: Vehicle, day?: number): number {
  let count = 0;
  for (const { route, tripStart, tripCount } of bundle.patterns) {
    if (bundle.routes[route]!.type !== VEHICLES[vehicle]) continue;
    for (let trip = tripStart; trip < tripStart + tripCount; trip++) {
      if (day === undefined || runsOn(bundle, trip, day)) count++;
    }
  }
  return count;
}

// Lists why a built bundle must not be published on buildDate (YYYY-MM-DD); empty when it is fine.
export function validateBundle(
  bundle: Bundle,
  { buildDate, minimums, sentinels }: { buildDate: string; minimums: Minimums; sentinels: string[] },
): string[] {
  const errors: string[] = [];

  const day = dayNumber(buildDate) - dayNumber(bundle.startDate);
  if (!(day >= 0 && day + DAYS_AHEAD < bundle.days)) {
    const end = isoDay(dayNumber(bundle.startDate) + bundle.days - 1);
    errors.push(`window ${bundle.startDate}..${end} does not cover ${buildDate} and the ${DAYS_AHEAD} days after it`);
  }

  const counts: Counts = {
    groups: bundle.groups.length,
    platforms: bundle.platforms.length,
    routes: bundle.routes.length,
    patterns: bundle.patterns.length,
    trips: bundle.trips.id.length,
  };
  for (const key of Object.keys(counts) as (keyof Counts)[]) {
    if (counts[key] < minimums[key]) errors.push(`${counts[key]} ${key}, expected at least ${minimums[key]}`);
  }

  const compressed = gzipSync(JSON.stringify(bundle)).length;
  if (compressed >= MAX_COMPRESSED_BYTES) {
    errors.push(`${compressed} bytes compressed, expected under ${MAX_COMPRESSED_BYTES}`);
  }

  for (const vehicle of Object.keys(VEHICLES) as Vehicle[]) {
    const count = tripsOf(bundle, vehicle);
    const minimum = minimums.tripsByType[vehicle];
    if (count < minimum) errors.push(`${count} ${vehicle} trips, expected at least ${minimum}`);
  }

  // A feed can be full today and nearly empty tomorrow, so activity is checked for every day ahead. Days
  // outside the window are already reported above.
  const ahead = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => day + i).filter((d) => d >= 0 && d < bundle.days);
  // Reports the quietest of those days when it is below the minimum.
  const checkDaily = (minimum: number, count: (d: number) => number, message: (n: number, date: string) => string) => {
    const [quietest] = ahead.map((d) => ({ d, n: count(d) })).sort((a, b) => a.n - b.n);
    if (quietest && quietest.n < minimum) {
      errors.push(message(quietest.n, isoDay(dayNumber(bundle.startDate) + quietest.d)));
    }
  };

  for (const vehicle of Object.keys(VEHICLES) as Vehicle[]) {
    const minimum = minimums.dailyTrips[vehicle];
    checkDaily(
      minimum,
      (d) => tripsOf(bundle, vehicle, d),
      (n, date) => `${n} ${vehicle} trips on ${date}, expected at least ${minimum} on every day`,
    );
  }

  for (const id of sentinels) {
    checkDaily(
      SENTINEL_DEPARTURES,
      (d) => departuresOn(bundle, id, d),
      (n, date) => `sentinel platform ${id} has ${n} departures on ${date}, expected at least ${SENTINEL_DEPARTURES}`,
    );
  }
  return errors;
}
