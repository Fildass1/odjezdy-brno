import { type Bundle, FORMAT_VERSION } from '../../contracts/timetable';

type Fields = Record<string, unknown>;

const isObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null;
const isString = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isCoord = (v: unknown): boolean => Number.isFinite(v);
/** An index into a list of `length` items. */
const isIndex = (v: unknown, length: number): v is number => isInt(v) && v >= 0 && v < length;

/** An array whose every item passes `check`. */
function every(v: unknown, check: (item: unknown) => boolean): v is unknown[] {
  return Array.isArray(v) && v.every(check);
}

/**
 * True when `b` has the shape of contracts/timetable.ts and every index points inside its list, so that no screen
 * can throw on it. One pass over the data. An empty timetable is rejected: it must never replace a good one.
 */
export function isBundle(b: unknown): b is Bundle {
  if (!isObject(b)) return false;
  const { formatVersion, version, startDate, days, groups, platforms, routes, services, patterns, trips } = b;
  if (formatVersion !== FORMAT_VERSION || !isString(version) || !isInt(days) || days <= 0) return false;
  if (!isString(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return false;
  if (!Array.isArray(groups) || !Array.isArray(platforms) || !Array.isArray(routes)) return false;
  if (!Array.isArray(services) || !Array.isArray(patterns) || !isObject(trips)) return false;
  const { id, service, start } = trips;
  if (!every(id, isString)) return false;
  const tripCount = id.length;
  if (platforms.length === 0 || patterns.length === 0 || tripCount === 0) return false;

  return (
    every(service, (s) => isIndex(s, services.length)) &&
    service.length === tripCount &&
    every(start, (s) => isInt(s) && s >= 0) &&
    start.length === tripCount &&
    services.every((s) => isString(s) && s.length === days && /^[01]*$/.test(s)) &&
    routes.every((r) => isObject(r) && isString(r.name) && (r.type === 0 || r.type === 3 || r.type === 800)) &&
    groups.every(
      (g) =>
        isObject(g) &&
        isString(g.name) &&
        isCoord(g.lat) &&
        isCoord(g.lon) &&
        every(g.platforms, (p) => isIndex(p, platforms.length)),
    ) &&
    patterns.every(
      (p) =>
        isObject(p) &&
        isIndex(p.route, routes.length) &&
        isString(p.headsign) &&
        every(p.platforms, (i) => isIndex(i, platforms.length)) &&
        every(p.offsets, isInt) &&
        p.offsets.length === p.platforms.length &&
        isIndex(p.tripStart, tripCount) &&
        isInt(p.tripCount) &&
        p.tripCount >= 0 &&
        p.tripStart + p.tripCount <= tripCount,
    ) &&
    platforms.every(
      (p) =>
        isObject(p) &&
        isString(p.id) &&
        isString(p.dir) &&
        isIndex(p.group, groups.length) &&
        isCoord(p.lat) &&
        isCoord(p.lon) &&
        isStops(p.stops, patterns),
    )
  );
}

/** Flat pairs of a pattern index and a position inside that pattern. */
function isStops(stops: unknown, patterns: unknown[]): boolean {
  if (!Array.isArray(stops) || stops.length % 2 !== 0) return false;
  for (let i = 0; i < stops.length; i += 2) {
    const at: unknown = stops[i];
    if (!isIndex(at, patterns.length)) return false;
    const pattern = patterns[at];
    if (!isObject(pattern) || !Array.isArray(pattern.platforms)) return false;
    if (!isIndex(stops[i + 1], pattern.platforms.length)) return false;
  }
  return true;
}
