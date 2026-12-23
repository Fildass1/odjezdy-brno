import { buildDetail } from '@/engine/detail';
import { buildRows, type DelayMap } from '@/engine/rows';
import type { RtSnapshot, Vehicle } from '@/realtime/decode';
import { estimateDelays } from '@/realtime/delay';
import { tripIndexOf } from '@/realtime/useRealtime';
import { at, makeBundle } from '../engine/fixture';

// Trip t0 of the fixture: tram 4, 8:00 at U1Z1 (position 0), 8:10 at U2Z1 (position 1), Wednesday service.
const D = '2026-12-16';
const b = makeBundle();

/** A vehicle of t0 reporting from U2Z1 (scheduled 8:10) at `hhmm` plus `plusS` seconds. */
function vehicle(hhmm: string, plusS = 0, over: Partial<Vehicle> = {}): Vehicle {
  return { tripId: 't0', stopId: 'U2Z1', status: 1, timestamp: at(D, hhmm) / 1000 + plusS, ...over };
}

/** Estimates from vehicles, `ageS` seconds after the newest of their reports. */
function estimate(vehicles: Vehicle[], ageS = 5, bundle = b) {
  const newest = Math.max(...vehicles.map((v) => v.timestamp));
  const snap: RtSnapshot = { headerTimestamp: newest, vehicles, totalVehicles: vehicles.length };
  return estimateDelays(bundle, snap, tripIndexOf(bundle), (newest + ageS) * 1000);
}

const delayOf = (v: Vehicle, ageS?: number) => estimate([v], ageS).get(0);

it('STOPPED_AT 130 s after schedule -> 2 min delay from that position (AC5)', () => {
  expect(delayOf(vehicle('08:10', 130))).toEqual({ serviceDate: D, fromPosition: 1, delaySec: 120 });
});

it.each([2, 0] as const)('moving (status %i) before the scheduled time -> no delay', (status) => {
  expect(delayOf(vehicle('08:10', -200, { status }))).toBeUndefined();
  expect(delayOf(vehicle('08:10', 0, { status }))).toBeUndefined();
});

it.each([2, 0] as const)('moving (status %i) 200 s after scheduled -> 3 min lower bound', (status) => {
  expect(delayOf(vehicle('08:10', 200, { status }))).toEqual({ serviceDate: D, fromPosition: 1, delaySec: 180 });
});

it('an unknown status -> no delay', () => {
  expect(delayOf(vehicle('08:10', 200, { status: null }))).toBeUndefined();
});

it('vehicle timestamp 121 s old -> no delay, 120 s still counts', () => {
  expect(delayOf(vehicle('08:10', 200), 121)).toBeUndefined();
  expect(delayOf(vehicle('08:10', 200), 120)).toBeDefined();
});

it.each([
  ['an unknown trip', { tripId: 'nope' }],
  ['no stop id', { stopId: null }],
  ['a stop not in the pattern', { stopId: 'U2Z2' }],
  ['a stop unknown to the timetable', { stopId: 'U9Z9' }],
])('%s -> no delay', (_, over) => {
  expect(estimate([vehicle('08:10', 200, over)]).size).toBe(0);
});

it('a stop the trip calls at twice is ambiguous -> no delay', () => {
  // t8 is the loop: U2Z2 at 12:00 and again at 12:10.
  expect(estimate([vehicle('12:10', 200, { tripId: 't8', stopId: 'U2Z2' })]).size).toBe(0);
});

it('padded stop id U01233Z02 matches platform U1233Z2', () => {
  const c = makeBundle();
  c.platforms[2]!.id = 'U1233Z2';
  expect(estimate([vehicle('08:10', 130, { stopId: 'U01233Z02' })], 5, c).get(0)?.delaySec).toBe(120);
});

it("a trip running past midnight is matched to yesterday's service date", () => {
  // t5 starts at 25:10 of Wednesday's service, i.e. Thursday 1:10.
  const delays = estimate([vehicle('25:10', 180, { tripId: 't5', stopId: 'U1Z1' })]);
  expect(delays.get(5)).toEqual({ serviceDate: D, fromPosition: 0, delaySec: 180 });
});

it('a run whose service does not operate, or more than 3 h from the report, is not matched', () => {
  // t3 runs on Saturdays only, so there is none on Wednesday or the day before.
  expect(estimate([vehicle('10:10', 180, { tripId: 't3' })]).size).toBe(0);
  expect(delayOf(vehicle('11:11'))).toBeUndefined();
});

it.each([
  [-90, -60],
  [-59, undefined],
  [45, undefined],
  [60, 60],
  [60 * 60 + 59, 3600],
  [61 * 60, undefined],
  [70 * 60, undefined],
  [-10 * 60 - 59, -600],
  [-11 * 60, undefined],
])('STOPPED_AT %i s from schedule -> delay %s', (offset, delaySec) => {
  expect(delayOf(vehicle('08:10', offset))?.delaySec).toBe(delaySec);
});

it('waiting at the first stop before departure is not running early', () => {
  expect(delayOf(vehicle('08:00', -180, { stopId: 'U1Z1' }))).toBeUndefined();
  expect(delayOf(vehicle('08:00', 180, { stopId: 'U1Z1' }))?.delaySec).toBe(180);
});

it('two vehicles that disagree about one trip -> no delay; agreeing ones count once', () => {
  expect(estimate([vehicle('08:10', 130), vehicle('08:10', 190)]).size).toBe(0);
  expect(estimate([vehicle('08:10', 130), vehicle('08:10', 190), vehicle('08:10', 130)]).size).toBe(0);
  expect(estimate([vehicle('08:10', 130), vehicle('08:10', 135)]).get(0)?.delaySec).toBe(120);
});

describe('the estimate on the departure lists', () => {
  const trip0 = (hhmm: string, offset: number) => {
    const delays = estimate([vehicle('08:10', offset)]);
    const now = at(D, hhmm);
    const [row] = buildRows(b, [2], now, delays);
    const [section] = buildDetail(b, 1, now, delays).filter((s) => s.platform === 2);
    return { row: row!.first!, detail: section!.lines[0]!.next[0]! };
  };

  it('a late trip stays listed after its scheduled time has passed', () => {
    const { row, detail } = trip0('08:14', 300);
    expect(row).toMatchObject({ trip: 0, scheduledMs: at(D, '08:10'), expectedMs: at(D, '08:15'), delaySec: 300 });
    expect(detail).toMatchObject({ trip: 0, delaySec: 300 });
  });

  it.each([
    ['standing at', 1],
    ['still on its way to', 2],
  ] as const)('a late trip %s the stop stays listed after the report', (_, status) => {
    // 5 min 30 s late, so the estimate (8:15) is already behind both the report and the clock.
    const report = vehicle('08:10', 330, { status });
    const now = (report.timestamp + 20) * 1000;
    const delays = estimate([report], 20);
    const [row] = buildRows(b, [2], now, delays);
    const [section] = buildDetail(b, 1, now, delays).filter((s) => s.platform === 2);
    expect(row!.first).toMatchObject({ trip: 0, expectedMs: at(D, '08:15') });
    expect(section!.lines[0]!.next[0]).toMatchObject({ trip: 0 });
  });

  it('a delayed trip is dropped once its expected time passes at a stop after the reported one', () => {
    // Reported at the first stop; U2Z1 is further on and is judged by the clock as usual.
    const delays = estimate([vehicle('08:00', 300, { stopId: 'U1Z1' })]);
    expect(buildRows(b, [2], at(D, '08:14'), delays)[0]!.first).toMatchObject({ trip: 0 });
    expect(buildRows(b, [2], at(D, '08:16'), delays)[0]!.first).toMatchObject({ trip: 1 });
  });

  it('an early trip reported further back gives way to the next one once its expected time passes', () => {
    const delays = estimate([vehicle('08:00', -180, { stopId: 'U1Z1', status: 1 })]);
    expect(delays.size).toBe(0); // waiting at the first stop
    const early: DelayMap = new Map([[0, { serviceDate: D, fromPosition: 0, delaySec: -180 }]]);
    expect(buildRows(b, [2], at(D, '08:06'), early)[0]!.first).toMatchObject({ trip: 0, expectedMs: at(D, '08:07') });
    expect(buildRows(b, [2], at(D, '08:08'), early)[0]!.first).toMatchObject({ trip: 1, delaySec: null });
  });
});
