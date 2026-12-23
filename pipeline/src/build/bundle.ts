import { createHash } from 'node:crypto';
import {
  FORMAT_VERSION,
  type Bundle,
  type Manifest,
  type Platform,
  type Route,
  type RouteType,
} from '../../../contracts/timetable';
import { addDays, dayNumber, isoDate, weekdayIndex } from '../dates';
import { type CalendarDateRow, type CalendarRow, expandServices } from '../gtfs/calendar';
import { readRows, type Row } from '../gtfs/read';
import { loadTrips } from '../gtfs/trips';
import { buildPatterns, type PatternDraft, type TripInfo } from './patterns';
import { buildGroups, loadStops } from './stops';

const MAX_DAYS = 120;
// Tram, bus, trolleybus. Rail (2) is out of scope.
const ROUTE_TYPES: readonly number[] = [0, 3, 800] satisfies RouteType[];

// Bundle version: changes with anything the phone would download, whether the feed or the pipeline
// caused it, so the app downloads only then.
function contentVersion(content: Omit<Bundle, 'version'>): string {
  return createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 12);
}

async function allRows<T extends Row>(feedDir: string, file: string): Promise<T[]> {
  const rows: T[] = [];
  for await (const row of readRows(feedDir, file)) rows.push(row as T);
  return rows;
}

const sortedUnique = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

// Monday of the week before buildDate: it always includes yesterday, whose trips may run past midnight,
// and moves only once a week, so an unchanged feed keeps its bundle version in between.
function windowAnchor(buildDate: string): string {
  const daysSinceMonday = (weekdayIndex(buildDate) + 6) % 7;
  return addDays(buildDate, -daysSinceMonday - 7);
}

// The days the bundle covers: the feed's calendar range without its long past part, at most MAX_DAYS.
async function loadServices(feedDir: string, buildDate: string) {
  const calendar = await allRows<CalendarRow>(feedDir, 'calendar.txt');
  const dates = await allRows<CalendarDateRow>(feedDir, 'calendar_dates.txt');
  const all = [...calendar.flatMap((r) => [r.start_date, r.end_date]), ...dates.map((r) => r.date)]
    .filter(Boolean)
    .sort();
  const [earliest] = all;
  const latest = all.at(-1);
  if (!earliest || !latest) throw new Error('calendar.txt and calendar_dates.txt hold no dates');
  const first = isoDate(earliest);
  const anchor = windowAnchor(buildDate);
  const startDate = first > anchor ? first : anchor;
  const range = dayNumber(isoDate(latest)) - dayNumber(startDate) + 1;
  // A malformed date makes the range NaN; expandServices then reports it with its service.
  // A calendar that ended before the window leaves no days; validation then rejects the bundle.
  const days = Number.isFinite(range) ? Math.max(0, Math.min(MAX_DAYS, range)) : 0;
  return { startDate, days, masks: expandServices(calendar, dates, startDate, days) };
}

async function loadRoutes(feedDir: string): Promise<Map<string, { name: string; type: number }>> {
  const routes = new Map<string, { name: string; type: number }>();
  for await (const row of readRows<'route_id' | 'route_short_name' | 'route_type'>(feedDir, 'routes.txt')) {
    const type = Number(row.route_type || NaN);
    if (!Number.isInteger(type)) {
      throw new Error(`routes.txt: route ${row.route_id} has no valid route_type "${row.route_type ?? ''}"`);
    }
    routes.set(row.route_id, { name: row.route_short_name, type });
  }
  return routes;
}

// Fills Platform.stops with boardable [pattern, position] pairs and Platform.dir with the headsigns
// that most trips leave for.
function fillPlatforms(platforms: Platform[], index: Map<string, number>, drafts: PatternDraft[]): void {
  const slots = platforms.map((platform) => ({ platform, headsigns: new Map<string, number>() }));
  drafts.forEach((draft, pattern) => {
    draft.stopIds.forEach((stopId, position) => {
      if (!draft.boardable[position]) return;
      // buildGroups made a platform for every stop of the drafts.
      const { platform, headsigns: counts } = slots[index.get(stopId)!]!;
      platform.stops.push(pattern, position);
      counts.set(draft.headsign, (counts.get(draft.headsign) ?? 0) + draft.trips.length);
    });
  });
  slots.forEach(({ platform, headsigns }) => {
    platform.dir = [...headsigns]
      .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'cs'))
      .slice(0, 2)
      .map(([headsign]) => headsign)
      .join(' / ');
  });
}

// Builds the timetable bundle and its manifest from an unpacked GTFS feed. Trips that run on no day of
// the window are left out, and so is everything that only they used.
export async function buildBundle(
  feedDir: string,
  { buildDate }: { buildDate: string },
): Promise<{ bundle: Bundle; manifest: Manifest }> {
  const { startDate, days, masks } = await loadServices(feedDir, buildDate);
  const feedRoutes = await loadRoutes(feedDir);
  const feedTrips = await loadTrips(feedDir);

  const routeIds = [...feedRoutes.keys()].sort();
  const services: string[] = []; // distinct masks only
  const wanted = new Map<string, TripInfo>();
  for (const [id, { routeId, serviceId }] of feedTrips) {
    const route = feedRoutes.get(routeId);
    if (!route) throw new Error(`trips.txt: trip ${id} has unknown route_id ${routeId}`);
    const mask = masks.get(serviceId);
    if (mask === undefined) throw new Error(`trips.txt: trip ${id} has unknown service_id ${serviceId}`);
    if (!ROUTE_TYPES.includes(route.type) || !mask.includes('1')) continue;
    if (!route.name) throw new Error(`routes.txt: route ${routeId} has no route_short_name`);
    let service = services.indexOf(mask);
    if (service < 0) service = services.push(mask) - 1;
    wanted.set(id, { route: routeIds.indexOf(routeId), service });
  }

  const stops = await loadStops(feedDir);
  const drafts = await buildPatterns(feedDir, stops, feedTrips, wanted);
  const { groups, platforms, index } = buildGroups(new Set(drafts.flatMap((d) => d.stopIds)), stops);
  fillPlatforms(platforms, index, drafts);

  // Only the routes and masks that survived the filters go into the bundle.
  const usedRoutes = sortedUnique(drafts.map((d) => d.route));
  const routes: Route[] = usedRoutes.map((i) => {
    const { name, type } = feedRoutes.get(routeIds[i]!)!;
    return { name, type: type as RouteType };
  });
  const usedServices = sortedUnique(drafts.flatMap((d) => d.trips.map((t) => t.service)));
  const serviceIndex = new Map(usedServices.map((old, i) => [old, i]));

  const trips: Bundle['trips'] = { id: [], service: [], start: [] };
  const patterns: Bundle['patterns'] = drafts.map((draft) => {
    const tripStart = trips.id.length;
    for (const trip of draft.trips) {
      trips.id.push(trip.id);
      trips.service.push(serviceIndex.get(trip.service)!);
      trips.start.push(trip.start);
    }
    return {
      route: usedRoutes.indexOf(draft.route),
      headsign: draft.headsign,
      platforms: draft.stopIds.map((id) => index.get(id)!),
      offsets: draft.offsets,
      tripStart,
      tripCount: draft.trips.length,
    };
  });

  const content: Omit<Bundle, 'version'> = {
    formatVersion: FORMAT_VERSION,
    startDate,
    days,
    groups,
    platforms,
    routes,
    services: usedServices.map((i) => services[i]!), // indices of `services`
    patterns,
    trips,
  };
  const version = contentVersion(content);
  const bundle: Bundle = { version, ...content };
  const manifest: Manifest = {
    formatVersion: bundle.formatVersion,
    version,
    bundleFile: `bundle-${version}.json`,
    startDate,
    endDate: addDays(startDate, days - 1),
    builtAt: buildDate,
    bytes: Buffer.byteLength(JSON.stringify(bundle)),
  };
  return { bundle, manifest };
}
