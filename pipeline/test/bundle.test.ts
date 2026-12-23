import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Bundle, Manifest, Pattern } from '../../contracts/timetable';
import { buildBundle } from '../src/build/bundle';

const fixture = fileURLToPath(new URL('./fixtures/mini-gtfs/with-trips', import.meta.url));
const opts = { buildDate: '2026-12-21' };

let bundle: Bundle;
let manifest: Manifest;
let dir: string;
beforeAll(async () => {
  ({ bundle, manifest } = await buildBundle(fixture, opts));
});
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gtfs-bundle-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const platformIds = () => bundle.platforms.map((p) => p.id).sort();
const platform = (id: string) => bundle.platforms.find((p) => p.id === id)!;
const patternOf = (trip: string): Pattern => {
  const i = bundle.trips.id.indexOf(trip);
  return bundle.patterns.find((p) => i >= p.tripStart && i < p.tripStart + p.tripCount)!;
};
const idsOf = (p: Pattern) => p.platforms.map((i) => bundle.platforms[i]!.id);
/** [pattern, position] pairs of a platform as readable "trip-of-pattern@position" strings. */
const boardings = (id: string) => {
  const stops = platform(id).stops;
  const out: string[] = [];
  for (let i = 0; i < stops.length; i += 2) {
    out.push(`${bundle.trips.id[bundle.patterns[stops[i]!]!.tripStart]}@${stops[i + 1]}`);
  }
  return out.sort();
};

/** A copy of the fixture in a temp dir with one file changed. */
const mutated = (file: string, change: (text: string) => string) => {
  cpSync(fixture, dir, { recursive: true });
  writeFileSync(join(dir, file), change(readFileSync(join(dir, file), 'utf8')));
  return dir;
};

describe('buildBundle', () => {
  it('drops rail routes and stops outside the area', () => {
    expect(bundle.routes).toEqual([
      { name: '1', type: 0 },
      { name: '25', type: 800 },
      { name: '67', type: 3 },
    ]);
    // U8Z1 is rail only, U9* are outside, U5Z1 is used only by a trip that never runs
    expect(platformIds()).toEqual(['U1Z1', 'U1Z2', 'U2Z1', 'U3Z1', 'U3Z2', 'U4Z1']);
    expect(bundle.trips.id).not.toContain('T8');
    expect(bundle.trips.id).not.toContain('T9');
  });

  it('drops trips that run on no day of the window', () => {
    expect(bundle.trips.id).not.toContain('T11');
  });

  it('groups platforms by parent_station, falling back to stop_name', () => {
    const groups = bundle.groups.map((g) => [g.name, g.platforms.map((p) => bundle.platforms[p]!.id)]);
    expect(groups.sort()).toEqual(
      [
        ['Česká', ['U1Z1', 'U1Z2']],
        ['Grohova', ['U2Z1']],
        ['Tyršova', ['U3Z1', 'U3Z2']],
        ['Výstup', ['U4Z1']],
      ].sort(),
    );
    bundle.groups.forEach((g, i) => g.platforms.forEach((p) => expect(bundle.platforms[p]!.group).toBe(i)));
  });

  it('dedupes patterns by route + headsign + platform sequence + offsets + boardable positions', () => {
    expect(patternOf('T1')).toBe(patternOf('T2'));
    expect(patternOf('T1').tripCount).toBe(2);
    expect(patternOf('T3')).not.toBe(patternOf('T1'));
    expect(patternOf('T3').offsets).toEqual([0, 180, 300]);
    expect(patternOf('T1').offsets).toEqual([0, 120, 300]);
    expect(idsOf(patternOf('T1'))).toEqual(['U1Z1', 'U2Z1', 'U3Z1']);
  });

  it('keeps a trip ending at the area edge apart from a longer trip trimmed there', () => {
    const ending = patternOf('T5');
    const longer = patternOf('T6');
    expect(longer).not.toBe(ending);
    expect([longer.route, longer.headsign, longer.platforms, longer.offsets]).toEqual([
      ending.route,
      ending.headsign,
      ending.platforms,
      ending.offsets,
    ]);
    expect(boardings('U2Z1')).toContain('T6@1');
    expect(boardings('U2Z1')).not.toContain('T5@1');
  });

  it('keeps trips of a pattern sorted by start and contiguous', () => {
    let next = 0;
    for (const p of bundle.patterns) {
      expect(p.tripStart).toBe(next);
      next += p.tripCount;
      const starts = bundle.trips.start.slice(p.tripStart, next);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
    expect(next).toBe(bundle.trips.id.length);
    expect(bundle.trips.service).toHaveLength(next);
    expect(bundle.trips.start).toHaveLength(next);
    const p = patternOf('T1');
    expect(bundle.trips.id.slice(p.tripStart, p.tripStart + 2)).toEqual(['T2', 'T1']);
  });

  it('headsign is the last stop of the full trip, before area trimming', () => {
    expect(patternOf('T4').headsign).toBe('Vyškov');
    expect(patternOf('T1').headsign).toBe('Tyršova');
  });

  it('stores 25:10:00 as 90600 seconds', () => {
    expect(bundle.trips.start[bundle.trips.id.indexOf('T4')]).toBe(90600);
  });

  it('platform.stops lists [pattern, position] pairs', () => {
    expect(boardings('U1Z1')).toEqual(['T2@0', 'T3@0', 'T7@0']);
  });

  it('platform.stops omits the final stop of the full trip and stops with pickup_type 1', () => {
    expect(platform('U3Z1').stops).toEqual([]);
    expect(platform('U3Z2').stops).toEqual([]);
    expect(platform('U4Z1').stops).toEqual([]);
    expect(idsOf(patternOf('T7'))).toEqual(['U1Z1', 'U4Z1', 'U2Z1', 'U3Z2']);
    expect(boardings('U2Z1')).toContain('T7@2'); // pickup_type 3 (on request) is boardable
  });

  it('platform.stops keeps the last position of a pattern trimmed to the area', () => {
    expect(idsOf(patternOf('T4'))).toEqual(['U1Z2', 'U2Z1']);
    expect(boardings('U2Z1')).toContain('T10@1'); // the pattern of T4 and T10
  });

  it('platform.dir holds at most 2 headsigns, most frequent first', () => {
    // departures from U2Z1: Tyršova 4, Vyškov 2, Grohova 1
    expect(platform('U2Z1').dir).toBe('Tyršova / Vyškov');
    expect(platform('U1Z1').dir).toBe('Tyršova');
    expect(platform('U3Z1').dir).toBe('');
  });

  it('unpads nothing and rounds coordinates to 5 decimals', () => {
    expect(platform('U1Z1')).toMatchObject({ lat: 49.19813, lon: 16.60504 });
    const group = bundle.groups[platform('U1Z1').group];
    expect(group).toMatchObject({ lat: 49.19792, lon: 16.60575 });
  });

  it('window = feed calendar range clipped to 120 days from its start', () => {
    expect(bundle.startDate).toBe('2026-12-18');
    expect(bundle.days).toBe(120);
    expect(manifest.startDate).toBe('2026-12-18');
    expect(manifest.endDate).toBe('2027-04-16');
    for (const mask of bundle.services) expect(mask).toHaveLength(120);
  });

  it('starts the window on Monday of the previous week when the feed started long before', async () => {
    // 2027-05-01 is 134 days after the first calendar date of the feed.
    const { bundle: late, manifest: m } = await buildBundle(fixture, { buildDate: '2027-05-01' });
    expect([late.startDate, late.days, m.startDate, m.endDate]).toEqual(['2027-04-19', 73, '2027-04-19', '2027-06-30']);
    const mask = late.services[late.trips.service[late.trips.id.indexOf('T1')]!]!;
    expect(mask).toHaveLength(73);
    expect(mask.slice(0, 8)).toBe('11111001'); // Mon 19 Apr .. Mon 26 Apr
    expect(late.trips.id).not.toContain('T3'); // its Saturday service ended in December
  });

  it('moves the window only when a new week starts, also on a Monday or Sunday build', async () => {
    const start = async (buildDate: string) => (await buildBundle(fixture, { buildDate })).bundle.startDate;
    expect(await start('2027-04-26')).toBe('2027-04-19');
    expect(await start('2027-05-02')).toBe('2027-04-19');
    expect(await start('2027-05-03')).toBe('2027-04-26');
  });

  it('builds an empty window, not an error, when the whole calendar is in the past', async () => {
    const { bundle: expired } = await buildBundle(fixture, { buildDate: '2027-08-01' });
    expect(expired.days).toBe(0);
    expect(expired.trips.id).toEqual([]);
  });

  it('does not extend a calendar range shorter than 120 days', async () => {
    const short = mutated('calendar.txt', (t) => t.replaceAll('20270630', '20261227'));
    const built = await buildBundle(short, opts);
    expect(built.bundle.days).toBe(14); // until the SAT service ends on 31 Dec
    expect(built.manifest.endDate).toBe('2026-12-31');
  });

  it('shares one mask between services that run on the same days', () => {
    expect(new Set(bundle.services).size).toBe(bundle.services.length);
    const index = (trip: string) => bundle.trips.service[bundle.trips.id.indexOf(trip)];
    expect(index('T1')).toBe(index('T2')); // WD and WD2 have the same calendar
    expect(bundle.services[index('T1')!]!.slice(0, 8)).toBe('10011101'); // Fri 18 Dec .. Fri 25 Dec, without the 24th
  });

  it('describes the bundle in the manifest', () => {
    expect(bundle.formatVersion).toBe(1);
    expect(manifest).toMatchObject({
      formatVersion: 1,
      version: bundle.version,
      bundleFile: `bundle-${bundle.version}.json`,
      builtAt: '2026-12-21',
      bytes: Buffer.byteLength(JSON.stringify(bundle)),
    });
  });

  it('version = first 12 hex chars of sha256 over the bundle without its version', () => {
    const { version, ...content } = bundle;
    expect(version).toBe(createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 12));
  });

  it('keeps the version within a week of build dates and changes it with the content', async () => {
    expect((await buildBundle(fixture, { buildDate: '2026-12-27' })).bundle.version).toBe(bundle.version);
    const later = mutated('stop_times.txt', (t) => t.replace('T1,8:05:00,8:05:00', 'T1,8:06:00,8:06:00'));
    expect((await buildBundle(later, opts)).bundle.version).not.toBe(bundle.version);
  });

  it('a position is not boardable when every later call of the trip is in the same stop group', async () => {
    // T12 ends at Tyršova, calling at both of its platforms; its rows are not in stop_sequence order.
    cpSync(fixture, dir, { recursive: true });
    const add = (file: string, text: string) =>
      writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8') + text);
    add('trips.txt', 'L67D99,WD,T12\n');
    add(
      'stop_times.txt',
      'T12,14:04:00,14:04:00,U3Z2,3,0\nT12,14:00:00,14:00:00,U1Z1,1,0\nT12,14:02:00,14:02:00,U3Z1,2,0\n',
    );
    const built = (await buildBundle(dir, opts)).bundle;
    const i = built.trips.id.indexOf('T12');
    const pattern = built.patterns.findIndex((p) => i >= p.tripStart && i < p.tripStart + p.tripCount);
    const positions = built.platforms.map((p) => [
      p.id,
      p.stops.flatMap((v, j) => (j % 2 === 0 && v === pattern ? [p.stops[j + 1]] : [])),
    ]);
    expect(Object.fromEntries(positions)).toMatchObject({ U1Z1: [0], U3Z1: [], U3Z2: [] });
  });

  it('keeps a stop group boardable when the trip leaves it and comes back', async () => {
    cpSync(fixture, dir, { recursive: true });
    const add = (file: string, text: string) =>
      writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8') + text);
    add('trips.txt', 'L67D99,WD,T13\n');
    add(
      'stop_times.txt',
      'T13,15:00:00,15:00:00,U3Z1,1,0\nT13,15:02:00,15:02:00,U1Z1,2,0\nT13,15:04:00,15:04:00,U3Z2,3,0\n',
    );
    const built = (await buildBundle(dir, opts)).bundle;
    const boardable = (id: string) => built.platforms.find((p) => p.id === id)!.stops.length / 2;
    expect(boardable('U3Z1')).toBe(1);
    expect(boardable('U3Z2')).toBe(0);
  });

  it('counts later calls outside the area', async () => {
    cpSync(fixture, dir, { recursive: true });
    const add = (file: string, text: string) =>
      writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8') + text);
    add('trips.txt', 'L67D99,WD,T14\n');
    // The only later call is outside the area, in another stop group.
    add('stop_times.txt', 'T14,16:00:00,16:00:00,U3Z1,1,0\nT14,16:30:00,16:30:00,U9Z1,2,0\n');
    const built = (await buildBundle(dir, opts)).bundle;
    expect(built.platforms.find((p) => p.id === 'U3Z1')!.stops).toHaveLength(2);
  });

  it('fails when trips that should run have no stop times', async () => {
    const feed = mutated('stop_times.txt', (text) => text.replace(/^T[456],.*\n/gm, ''));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/3 of 9 trips.*no stop times.*T4/);
  });

  it('tolerates a very small share of trips without stop times', async () => {
    cpSync(fixture, dir, { recursive: true });
    const add = (file: string, lines: string[]) =>
      writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8') + lines.join(''));
    const extra = Array.from({ length: 1000 }, (_, i) => `X${i}`);
    add(
      'trips.txt',
      [...extra, 'EMPTY'].map((id) => `L67D99,WD,${id}\n`),
    );
    add(
      'stop_times.txt',
      extra.map((id) => `${id},17:00:00,17:00:00,U1Z1,1,0\n${id},17:05:00,17:05:00,U4Z1,2,0\n`),
    );
    expect((await buildBundle(dir, opts)).bundle.trips.id).toContain('X999');
  });

  it.each(['', 'tram', '1.5'])('names the route with route_type "%s"', async (type) => {
    const feed = mutated('routes.txt', (t) => t.replace('Trolleybus,800', `Trolleybus,${type}`));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/L25D99.*route_type/);
  });

  it('names the service whose date is malformed, even at the edge of the calendar range', async () => {
    const feed = mutated('calendar.txt', (t) =>
      t.replace('SAT,0,0,0,0,0,1,0,20261219', 'SAT,0,0,0,0,0,1,0,18.12.2026'),
    );
    await expect(buildBundle(feed, opts)).rejects.toThrow(/SAT.*start_date/);
  });

  it('names a stop_times trip that is missing in trips.txt', async () => {
    const feed = mutated('stop_times.txt', (t) => `${t}T99,8:00:00,8:00:00,U1Z1,1,0\n`);
    await expect(buildBundle(feed, opts)).rejects.toThrow(/T99\b.*trips\.txt/);
  });

  it('names an unknown service_id', async () => {
    const feed = mutated('trips.txt', (t) => t.replace('L1D99,WD,T1\n', 'L1D99,GHOST,T1\n'));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/T1\b.*service_id GHOST/);
  });

  it('names an unknown route_id', async () => {
    const feed = mutated('trips.txt', (t) => t.replace('L1D99,WD,T1\n', 'LXD99,WD,T1\n'));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/T1\b.*route_id LXD99/);
  });

  it('names an unknown stop_id', async () => {
    const feed = mutated('stop_times.txt', (t) => t.replace('U2Z1,2,0', 'U77Z1,2,0'));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/U77Z1/);
  });

  it('names the trip with a malformed departure time', async () => {
    const feed = mutated('stop_times.txt', (t) => t.replace('T1,8:00:00,8:00:00', 'T1,8:00:00,'));
    await expect(buildBundle(feed, opts)).rejects.toThrow(/T1\b.*departure_time/);
  });
});
