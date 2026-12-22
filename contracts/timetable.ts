export const FORMAT_VERSION = 1;
export type RouteType = 0 | 3 | 800;
export interface Manifest {
  formatVersion: 1;
  version: string;
  bundleFile: string; // e.g. "bundle-<version>.json"
  startDate: string;
  endDate: string; // YYYY-MM-DD, inclusive
  builtAt: string;
  bytes: number;
}
export interface Bundle {
  formatVersion: 1;
  version: string;
  startDate: string; // day index 0 of every service mask
  days: number;
  groups: Group[];
  platforms: Platform[];
  routes: Route[];
  services: string[]; // '0'/'1' per day, length === days
  patterns: Pattern[];
  trips: Trips;
}
export interface Group {
  name: string;
  lat: number;
  lon: number;
  platforms: number[];
}
export interface Platform {
  id: string; // "U1234Z2" (unpadded)
  group: number;
  lat: number;
  lon: number;
  dir: string; // up to 2 most frequent headsigns, " / " joined
  // Flat pairs [patternIdx, positionInPattern, ...], ONLY where passengers can board and ride somewhere: never
  // where every later call of the full trip is in the same stop group (which includes its final stop), nor a
  // stop with pickup_type 1. Empty = arrivals only, the app does not show the platform.
  stops: number[];
}
export interface Route {
  name: string;
  type: RouteType;
}
/** Trips share a pattern only if they also share every boardable position (see Platform.stops). */
export interface Pattern {
  route: number;
  headsign: string;
  platforms: number[];
  offsets: number[]; // departure seconds from trip start, same length
  tripStart: number;
  tripCount: number; // trips[tripStart, tripStart+tripCount), sorted by start
}
/** `start` is in GTFS seconds and may be over 86400. */
export interface Trips {
  id: string[];
  service: number[];
  start: number[];
}
