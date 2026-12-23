import { departuresAt } from '@/engine/departures';
import { at, bundleFrom, makeBundle } from './fixture';
import { serviceDayStartMs } from '@/engine/time';

const b = makeBundle();
const trips = (ds: { trip: number }[]) => ds.map((d) => d.trip);

describe('departuresAt', () => {
  it('Saturday shows only Saturday trips (AC11)', () => {
    const ds = departuresAt(b, 0, at('2026-12-19', '06:00'), at('2026-12-19', '20:00'));
    expect(trips(ds)).toEqual([3]);
    expect(ds[0]!.scheduledMs).toBe(at('2026-12-19', '10:00'));
    expect(ds[0]!.serviceDate).toBe('2026-12-19');
  });
  it('a calendar_dates-removed day shows nothing for that service (AC11)', () => {
    expect(departuresAt(b, 0, at('2026-12-15', '06:00'), at('2026-12-15', '20:00'))).toEqual([]);
    expect(trips(departuresAt(b, 0, at('2026-12-16', '08:00'), at('2026-12-16', '08:40')))).toEqual([0, 6, 1]);
  });
  it('at 00:30 Saturday shows Friday trip at 25:10 as 01:10', () => {
    const ds = departuresAt(b, 0, at('2026-12-19', '00:30'), at('2026-12-19', '03:00'));
    expect(trips(ds)).toEqual([5]);
    expect(ds[0]!.serviceDate).toBe('2026-12-18');
    expect(ds[0]!.scheduledMs).toBe(at('2026-12-19', '01:10'));
    expect(ds[0]!.scheduledMs).toBe(serviceDayStartMs('2026-12-18') + (25 * 3600 + 600) * 1000);
  });
  it('returns departures in [from, to) sorted by scheduledMs', () => {
    const ds = departuresAt(b, 0, at('2026-12-16', '08:00'), at('2026-12-16', '09:30'));
    expect(trips(ds)).toEqual([0, 6, 1, 7]); // 08:00 included, 09:30 excluded
    const ms = ds.map((d) => d.scheduledMs);
    expect([...ms].sort((a, c) => a - c)).toEqual(ms);
  });
  it('a loop platform lists both positions of the pattern', () => {
    const ds = departuresAt(b, 3, at('2026-12-16', '11:00'), at('2026-12-16', '13:00'));
    expect(ds.map((d) => d.position)).toEqual([0, 2]);
    expect(ds.map((d) => d.scheduledMs)).toEqual([at('2026-12-16', '12:00'), at('2026-12-16', '12:10')]);
  });
  it('returns [] outside the bundle window instead of throwing', () => {
    expect(departuresAt(b, 0, at('2027-02-01', '06:00'), at('2027-02-01', '20:00'))).toEqual([]);
    expect(departuresAt(b, 0, at('2026-01-01', '06:00'), at('2026-01-01', '20:00'))).toEqual([]);
    expect(departuresAt(bundleFrom('2026-12-01', 3), 0, 0, 1e12)).toEqual([]);
  });
  it('includes the DST-start service day, which begins at 23:00 the evening before', () => {
    const dst = { ...makeBundle(), startDate: '2026-03-16' }; // idx 13 = Sun 2026-03-29
    dst.trips = { ...dst.trips, start: dst.trips.start.map(() => 600), service: dst.trips.service.map(() => 2) };
    const from = Date.parse('2026-03-28T22:05:00Z'); // 23:05 local
    const ds = departuresAt(dst, 0, from, Date.parse('2026-03-28T22:30:00Z')); // to = 23:30 local
    expect(ds.length).toBeGreaterThan(0);
    expect(ds.every((d) => d.serviceDate === '2026-03-29')).toBe(true);
    expect(ds[0]!.scheduledMs).toBe(Date.parse('2026-03-28T22:10:00Z'));
  });
});
