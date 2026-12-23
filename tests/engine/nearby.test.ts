import { nearbyGroups, nearestPlatformM } from '@/engine/nearby';
import type { Bundle } from '../../contracts/timetable';
import { makeBundle } from './fixture';

// 1 degree of latitude = 6371000 * PI / 180 m
const M_PER_DEG = (6371000 * Math.PI) / 180;
const lat0 = 49.19;
const lon0 = 16.61;
const northOf = (m: number) => lat0 + m / M_PER_DEG;

function bundleAt(distances: number[]): Bundle {
  const b = makeBundle();
  for (const p of b.platforms) p.lon = lon0;
  b.groups[0]!.lon = lon0;
  b.groups[1]!.lon = lon0;
  // group 0 platforms (0, 1) at distances[0], group 1 platforms (2,3,4) at distances[1..]
  b.groups[0]!.lat = northOf(distances[0]!);
  b.platforms[0]!.lat = northOf(distances[0]!);
  b.platforms[1]!.lat = northOf(distances[0]! + 100);
  b.groups[1]!.lat = northOf(distances[1]!);
  for (const i of [2, 3, 4]) b.platforms[i]!.lat = northOf(distances[1]!);
  return b;
}

describe('nearbyGroups', () => {
  it('includes groups within 800 m by nearest platform, sorted by distance', () => {
    const b = bundleAt([500, 300]);
    b.platforms[0]!.lat = northOf(700); // group distance = nearest platform (platform 1)
    b.platforms[1]!.lat = northOf(500);
    const r = nearbyGroups(b, lat0, lon0, new Set());
    expect(r.map((g) => g.group)).toEqual([1, 0]);
    expect(r[0]!.distanceM).toBeCloseTo(300, 0);
    expect(r[1]!.distanceM).toBeCloseTo(500, 0);
    expect(r[1]!.platforms).toEqual([0, 1]);
  });

  it('excludes a group at 801 m and includes one at 800 m', () => {
    expect(nearbyGroups(bundleAt([801, 801]), lat0, lon0, new Set())).toEqual([]);
    const r = nearbyGroups(bundleAt([799.9, 5000]), lat0, lon0, new Set());
    expect(r.map((g) => g.group)).toEqual([0]);
  });

  it('hides only favourited platforms; other platforms of that station stay', () => {
    const r = nearbyGroups(bundleAt([100, 200]), lat0, lon0, new Set(['U1Z1']));
    expect(r.find((g) => g.group === 0)?.platforms).toEqual([1]);
  });

  it('drops a group whose every platform is favourited', () => {
    const r = nearbyGroups(bundleAt([100, 200]), lat0, lon0, new Set(['U1Z1', 'U1Z2']));
    expect(r.map((g) => g.group)).toEqual([1]);
  });

  it('uses the nearest platform for group distance even if hidden platform was nearest', () => {
    const b = bundleAt([100, 200]);
    const r = nearbyGroups(b, lat0, lon0, new Set(['U1Z1']));
    expect(r.find((g) => g.group === 0)?.distanceM).toBeCloseTo(200, 0); // platform 1 at 200
  });
  it('ignores platforms where nothing can be boarded (arrivals only)', () => {
    const c = makeBundle();
    c.platforms[2]!.stops = [];
    const near = () => nearbyGroups(c, 49.2, 16.62, new Set()).find((g) => g.group === 1);
    expect(near()!.platforms).toEqual([3, 4]);
    c.platforms[3]!.stops = [];
    c.platforms[4]!.stops = [];
    expect(near()).toBeUndefined();
  });
});

it('the distance to a set of platforms is that of the nearest one, endless for none', () => {
  const b = bundleAt([500, 300]);
  expect(nearestPlatformM(b, [0, 1], lat0, lon0)).toBeCloseTo(500, 0);
  expect(nearestPlatformM(b, [1, 2], lat0, lon0)).toBeCloseTo(300, 0);
  expect(nearestPlatformM(b, [], lat0, lon0)).toBe(Infinity);
});
