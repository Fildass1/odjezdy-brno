import { applyDelay, buildRows, type DelayMap } from '@/engine/rows';
import { at, makeBundle } from './fixture';

const b = makeBundle();
const D = '2026-12-16'; // Wednesday

describe('buildRows', () => {
  it('one row per platform+route, sorted by first expected time', () => {
    const rows = buildRows(b, [0], at(D, '08:05'));
    expect(rows.map((r) => r.key)).toEqual(['0:1', '0:0']);
    expect(rows[0]!.first!.expectedMs).toBe(at(D, '08:10'));
    expect(rows[0]!.state).toBe('soon');
  });
  it('only the given platforms appear (favourite direction only)', () => {
    // AC2
    const rows = buildRows(b, [1], at(D, '08:05'));
    expect(rows.length).toBe(1);
    expect(rows.every((r) => r.platform === 1)).toBe(true);
  });
  it('second = next departure of the same row', () => {
    const [, tram] = buildRows(b, [0], at(D, '08:05'));
    expect(tram!.first!.expectedMs).toBe(at(D, '08:30'));
    expect(tram!.second!.expectedMs).toBe(at(D, '09:30'));
  });
  it('first > 60 min away -> state later; nothing in 36 h -> state none', () => {
    // AC7
    const later = buildRows(b, [0], at(D, '04:00'));
    expect(later.map((r) => r.state)).toEqual(['later', 'later']);
    const none = buildRows(b, [0], at('2026-12-19', '12:00')); // Sat noon, no weekday service until Mon
    expect(none.map((r) => r.state)).toEqual(['none', 'none']);
    expect(none.every((r) => r.first === null && r.second === null)).toBe(true);
    expect(none.map((r) => b.routes[r.route]!.name)).toEqual(['4', '33']); // stable by route name
  });
  it('exactly 60 min away is still soon', () => {
    expect(buildRows(b, [0], at(D, '07:00'))[0]!.state).toBe('soon');
  });
  it('next departure across midnight is found (23:50 -> 04:32 next day)', () => {
    // AC7
    const [row] = buildRows(b, [1], at('2026-12-18', '23:50'));
    expect(row!.first!.expectedMs).toBe(at('2026-12-19', '04:32'));
    expect(row!.first!.serviceDate).toBe('2026-12-19');
    expect(row!.state).toBe('later');
  });
  it('none rows sort after rows with departures', () => {
    const rows = buildRows(b, [0], at('2026-12-19', '09:00')); // Sat: tram has 10:00, trolley none
    expect(rows.map((r) => [r.key, r.state])).toEqual([
      ['0:0', 'soon'],
      ['0:1', 'none'],
    ]);
  });
  it('delay applies only to the same serviceDate and positions >= fromPosition', () => {
    const d = { trip: 0, pattern: 0, position: 0, serviceDate: D, scheduledMs: at(D, '08:00') };
    const mk = (serviceDate: string, fromPosition: number): DelayMap =>
      new Map([[0, { serviceDate, fromPosition, delaySec: 120 }]]);
    expect(applyDelay(d, mk(D, 0))).toMatchObject({ expectedMs: at(D, '08:02'), delaySec: 120 });
    expect(applyDelay(d, mk('2026-12-15', 0))).toMatchObject({ expectedMs: at(D, '08:00'), delaySec: null });
    expect(applyDelay(d, mk(D, 1))).toMatchObject({ expectedMs: at(D, '08:00'), delaySec: null });
    expect(applyDelay(d)).toMatchObject({ expectedMs: at(D, '08:00'), delaySec: null });
  });
  it('rows re-sort by expectedMs when a delay reorders them', () => {
    const now = at(D, '07:55');
    expect(buildRows(b, [0], now).map((r) => r.key)).toEqual(['0:0', '0:1']);
    const delays: DelayMap = new Map([[0, { serviceDate: D, fromPosition: 0, delaySec: 900 }]]);
    const rows = buildRows(b, [0], now, delays);
    expect(rows.map((r) => r.key)).toEqual(['0:1', '0:0']);
    expect(rows[1]!.first!.expectedMs).toBe(at(D, '08:15'));
    expect(rows[1]!.first!.scheduledMs).toBe(at(D, '08:00'));
  });
  it('a delayed departure scheduled before now is still shown; an early one already gone is dropped', () => {
    const delayed: DelayMap = new Map([[0, { serviceDate: D, fromPosition: 0, delaySec: 600 }]]);
    const [late] = buildRows(b, [0], at(D, '08:05'), delayed).filter((r) => r.route === 0);
    expect(late!.first!.trip).toBe(0); // 08:00 + 10 min = 08:10 > now
    const [gone] = buildRows(b, [0], at(D, '08:20')).filter((r) => r.route === 0);
    expect(gone!.first!.trip).toBe(1);
  });
  it('an unknown platform gives no rows instead of throwing', () => {
    expect(buildRows(b, [99], at(D, '08:05'))).toEqual([]);
    expect(buildRows(b, [99, 0], at(D, '08:05'))).toEqual(buildRows(b, [0], at(D, '08:05')));
  });
  it('a short-turn variant shares the row of its line; the headsign is that of the next departure', () => {
    // AC2
    const c = makeBundle();
    // tram 4 "Vozovna" at 08:06, between the regular 08:00 and 08:30
    c.patterns.push({ route: 0, headsign: 'Vozovna', platforms: [0], offsets: [0], tripStart: 11, tripCount: 1 });
    c.platforms[0]!.stops.push(4, 0);
    c.trips.id.push('t11');
    c.trips.service.push(0);
    c.trips.start.push(8 * 3600 + 6 * 60);
    const tram = (hhmm: string) => buildRows(c, [0], at(D, hhmm)).filter((r) => r.route === 0);
    expect(tram('07:58').map((r) => [r.headsign, r.first!.expectedMs, r.second!.expectedMs])).toEqual([
      ['Králové Pole', at(D, '08:00'), at(D, '08:06')],
    ]);
    expect(tram('08:05').map((r) => [r.headsign, r.first!.expectedMs, r.second!.expectedMs])).toEqual([
      ['Vozovna', at(D, '08:06'), at(D, '08:30')],
    ]);
  });
});
