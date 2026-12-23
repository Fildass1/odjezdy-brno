import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bundle } from '../../contracts/timetable';
import { MINIMUMS, SENTINELS, validateBundle, validateFeed } from '../src/validate';

const fixture = fileURLToPath(new URL('./fixtures/mini-gtfs/with-trips', import.meta.url));
const broken = fileURLToPath(new URL('./fixtures/broken-gtfs', import.meta.url));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gtfs-validate-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A copy of the fixture in a temp dir with one file changed. */
const mutated = (file: string, change: (text: string) => string) => {
  cpSync(fixture, dir, { recursive: true });
  writeFileSync(join(dir, file), change(readFileSync(join(dir, file), 'utf8')));
  return dir;
};

describe('validateFeed', () => {
  it('accepts a complete feed', () => {
    expect(validateFeed(fixture)).toEqual([]);
  });

  it('reports a missing stop_times.txt', () => {
    expect(validateFeed(broken)).toContain('missing stop_times.txt');
  });

  it('reports every missing file', () => {
    expect(validateFeed(dir)).toEqual(
      ['stops', 'routes', 'trips', 'stop_times', 'calendar', 'calendar_dates'].map((n) => `missing ${n}.txt`),
    );
  });

  it('reports a missing column', () => {
    const feed = mutated('stop_times.txt', (t) => t.replace('pickup_type', 'pickup'));
    expect(validateFeed(feed)).toEqual(['stop_times.txt: missing column pickup_type']);
  });

  it('reads a header with a BOM and quoted names', () => {
    const feed = mutated('trips.txt', (t) =>
      t.replace('route_id,service_id,trip_id', '\uFEFF"route_id","service_id","trip_id"'),
    );
    expect(validateFeed(feed)).toEqual([]);
  });

  it('reports an empty file', () => {
    expect(validateFeed(mutated('trips.txt', () => ''))).toContain('trips.txt: missing column trip_id');
  });
});

// One platform with `count` departures of one tram pattern, by default on each of its 10 days.
const bundleWith = (count: number, mask = '1111111111'): Bundle => ({
  formatVersion: 1,
  version: 'abc',
  startDate: '2026-12-21',
  days: 10,
  groups: [{ name: 'A', lat: 49.2, lon: 16.6, platforms: [0] }],
  platforms: [{ id: 'U1Z1', group: 0, lat: 49.2, lon: 16.6, dir: 'B', stops: [0, 0] }],
  routes: [{ name: '1', type: 0 }],
  services: [mask],
  patterns: [{ route: 0, headsign: 'B', platforms: [0], offsets: [0], tripStart: 0, tripCount: count }],
  trips: {
    id: Array.from({ length: count }, (_, i) => `T${i}`),
    service: Array<number>(count).fill(0),
    start: Array.from({ length: count }, (_, i) => i * 60),
  },
});
const noTrips = { tram: 0, trolleybus: 0, bus: 0 };
const none = { groups: 0, platforms: 0, routes: 0, patterns: 0, trips: 0, tripsByType: noTrips, dailyTrips: noTrips };
const check = (b: Bundle, opts: Partial<Parameters<typeof validateBundle>[1]> = {}) =>
  validateBundle(b, { buildDate: '2026-12-21', minimums: none, sentinels: [], ...opts });

describe('validateBundle', () => {
  it('accepts a bundle that covers the week, is big enough and has busy sentinels', () => {
    const minimums = { ...none, groups: 1, platforms: 1, routes: 1, patterns: 1, trips: 50 };
    expect(check(bundleWith(50), { minimums, sentinels: ['U1Z1'] })).toEqual([]);
  });

  it('accepts a window that ends exactly on buildDate + 7', () => {
    expect(check(bundleWith(1), { buildDate: '2026-12-23' })).toEqual([]);
  });

  it('rejects a bundle whose window does not cover buildDate .. buildDate+7', () => {
    for (const buildDate of ['2026-12-20', '2026-12-24', '2027-03-01']) {
      expect(check(bundleWith(1), { buildDate })).toEqual([expect.stringContaining('2026-12-21..2026-12-30')]);
    }
  });

  it('rejects row counts under the minimums', () => {
    const minimums = { ...none, groups: 2, platforms: 3, routes: 4, patterns: 5, trips: 6 };
    expect(check(bundleWith(1), { minimums })).toEqual([
      '1 groups, expected at least 2',
      '1 platforms, expected at least 3',
      '1 routes, expected at least 4',
      '1 patterns, expected at least 5',
      '1 trips, expected at least 6',
    ]);
  });

  it('rejects when a sentinel platform has < 50 departures on buildDate', () => {
    expect(check(bundleWith(49), { sentinels: ['U1Z1'] })).toEqual([
      'sentinel platform U1Z1 has 49 departures on 2026-12-21, expected at least 50',
    ]);
  });

  it('counts only departures of trips that run on buildDate', () => {
    expect(check(bundleWith(50, '0111111111'), { sentinels: ['U1Z1'] })).toEqual([
      expect.stringContaining('has 0 departures'),
    ]);
  });

  it('rejects a sentinel that goes quiet on any day up to buildDate + 7', () => {
    for (const mask of ['1011111111', '1111111011']) {
      expect(check(bundleWith(50, mask), { sentinels: ['U1Z1'] })).toEqual([
        expect.stringContaining('has 0 departures'),
      ]);
    }
    expect(check(bundleWith(50, '1111111101'), { sentinels: ['U1Z1'] })).toEqual([]); // buildDate + 8
  });

  it('rejects a vehicle type with too few trips on any day up to buildDate + 7', () => {
    const minimums = { ...none, dailyTrips: { tram: 2, trolleybus: 1, bus: 0 } };
    expect(check(bundleWith(2, '1111110111'), { minimums })).toEqual([
      '0 tram trips on 2026-12-27, expected at least 2 on every day',
      '0 trolleybus trips on 2026-12-21, expected at least 1 on every day',
    ]);
  });

  it('rejects a vehicle type with too few trips in the whole bundle', () => {
    const minimums = { ...none, tripsByType: { tram: 3, trolleybus: 1, bus: 0 } };
    expect(check(bundleWith(2), { minimums })).toEqual([
      '2 tram trips, expected at least 3',
      '0 trolleybus trips, expected at least 1',
    ]);
  });

  it('keeps the limits per type at about half of the short window at the end of a feed', () => {
    expect(MINIMUMS.tripsByType).toEqual({ tram: 2500, trolleybus: 1700, bus: 5000 });
  });

  it('keeps the daily limits at about half of the quietest real day, 24 December', () => {
    expect(MINIMUMS.dailyTrips).toEqual({ tram: 550, trolleybus: 390, bus: 1200 });
  });

  it('rejects a missing sentinel platform', () => {
    expect(check(bundleWith(50), { sentinels: ['U9Z9'] })).toEqual([expect.stringContaining('U9Z9 has 0')]);
  });

  it('expects about half of the patterns of a real bundle', () => {
    expect(MINIMUMS.patterns).toBe(2800);
  });

  it('allows the short window at the end of a feed, which holds far fewer trips', () => {
    expect(MINIMUMS.trips).toBe(10000);
  });

  it('rejects a bundle of 5 MB or more when compressed', () => {
    const big = bundleWith(1);
    big.groups[0]!.name = randomBytes(6e6).toString('base64'); // random, so it hardly compresses
    expect(check(big)).toEqual([expect.stringMatching(/bytes compressed, expected under 5000000/)]);
  });

  it('rejects an empty bundle with the real limits', () => {
    const empty: Bundle = {
      ...bundleWith(0),
      groups: [],
      platforms: [],
      routes: [],
      services: [],
      patterns: [],
    };
    expect(check(empty, { minimums: MINIMUMS, sentinels: SENTINELS })).toHaveLength(5 + 3 + 3 + SENTINELS.length);
  });
});
