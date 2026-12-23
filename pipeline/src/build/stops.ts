import type { Group, Platform } from '../../../contracts/timetable';
import { compare } from '../compare';
import { readRows } from '../gtfs/read';

// Area filter from the GTFS spike: Brno and its closest surroundings.
const AREA = { minLat: 49.1, maxLat: 49.32, minLon: 16.45, maxLon: 16.78 };

export interface Stop {
  name: string;
  lat: number;
  lon: number;
  parent: string;
}

// Whether a stop lies inside the area the bundle covers (bounds included).
export function inArea({ lat, lon }: Stop): boolean {
  return lat >= AREA.minLat && lat <= AREA.maxLat && lon >= AREA.minLon && lon <= AREA.maxLon;
}

// Reads stops.txt (platforms and their parent stations) by stop_id.
export async function loadStops(feedDir: string): Promise<Map<string, Stop>> {
  const stops = new Map<string, Stop>();
  for await (const row of readRows(feedDir, 'stops.txt')) {
    const lat = Number(row.stop_lat || NaN);
    const lon = Number(row.stop_lon || NaN);
    if (!row.stop_id || !row.stop_name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new Error(`stops.txt: stop "${row.stop_id ?? ''}" lacks an id, name or coordinates`);
    }
    stops.set(row.stop_id, { name: row.stop_name, lat, lon, parent: row.parent_station ?? '' });
  }
  return stops;
}

// The stop group a stop belongs to: its parent station, else all stops of the same name.
export function groupKey({ parent, name }: Stop): string {
  return parent ? `station:${parent}` : `name:${name}`;
}

const round5 = (value: number) => Math.round(value * 1e5) / 1e5;
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

// Turns the used platform ids into groups (parent station, else stop name) and platforms with empty
// `dir` and `stops`. A group sits in the middle of its platforms. `index` maps stop_id to platform index.
export function buildGroups(
  ids: Iterable<string>,
  stops: Map<string, Stop>,
): { groups: Group[]; platforms: Platform[]; index: Map<string, number> } {
  const members = new Map<string, string[]>();
  for (const id of [...ids].sort(compare)) {
    const key = groupKey(stops.get(id)!);
    const list = members.get(key);
    if (list) list.push(id);
    else members.set(key, [id]);
  }

  const groups: Group[] = [];
  const platforms: Platform[] = [];
  const index = new Map<string, number>();
  for (const [, list] of [...members].sort(([a], [b]) => compare(a, b))) {
    const own = list.map((id) => ({ id, ...stops.get(id)! }));
    const first = own[0]!; // a member list is created with its first id
    const group: Group = {
      name: stops.get(first.parent)?.name ?? first.name,
      lat: round5(mean(own.map((s) => s.lat))),
      lon: round5(mean(own.map((s) => s.lon))),
      platforms: [],
    };
    own.forEach(({ id, lat, lon }) => {
      index.set(id, platforms.length);
      group.platforms.push(platforms.length);
      platforms.push({
        id,
        group: groups.length,
        lat: round5(lat),
        lon: round5(lon),
        dir: '',
        stops: [],
      });
    });
    groups.push(group);
  }
  return { groups, platforms, index };
}
