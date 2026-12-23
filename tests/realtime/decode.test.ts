import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import bindings from 'gtfs-realtime-bindings';

import { decodeFeed, isFresh, matchRatio, normalizeStopId, type Vehicle } from '@/realtime/decode';

import { chunk, fixed, text, uint } from '../helpers/protobuf';

const fixture = new Uint8Array(readFileSync(join(__dirname, '../fixtures/rt-sample.pb')));

const header = (timestamp = 1000) => chunk(1, [...text(1, '2.0'), ...uint(3, timestamp)]);
const entity = (vehicle: number[]) => chunk(2, [...text(1, 'e'), ...chunk(4, vehicle)]);
const trip = (id: string) => chunk(1, text(1, id));
const decode = (bytes: number[]) => decodeFeed(Uint8Array.from(bytes));

const feed = [
  ...header(),
  ...entity([...trip('11'), ...uint(4, 1), ...uint(5, 990), ...text(7, 'U01233Z02')]),
  ...entity([...trip('22'), ...uint(4, 2), ...uint(5, 980)]),
];

it('decodes the fixture exactly as gtfs-realtime-bindings does', () => {
  const oracle = bindings.transit_realtime.FeedMessage.decode(fixture);
  const positions = oracle.entity.flatMap((e) => (e.vehicle ? [e.vehicle] : []));
  const expected = positions.flatMap((v) =>
    v.trip?.tripId
      ? [{ tripId: v.trip.tripId, stopId: v.stopId || null, status: v.currentStatus, timestamp: Number(v.timestamp) }]
      : [],
  );

  const snapshot = decodeFeed(fixture);

  expect(snapshot.headerTimestamp).toBe(Number(oracle.header.timestamp));
  expect(snapshot.totalVehicles).toBe(1828); // the count in the spike notes
  expect(snapshot.vehicles).toHaveLength(1785);
  expect(snapshot.vehicles).toEqual(expected);
});

it('counts but does not keep vehicles that have no trip', () => {
  const snapshot = decode([...feed, ...entity(uint(5, 990)), ...entity(trip(''))]);
  expect(snapshot.totalVehicles).toBe(4);
  expect(snapshot.vehicles.map((v) => v.tripId)).toEqual(['11', '22']);
});

it('drops only what has an unreadable id: the vehicle for a trip id, the field for a stop id', () => {
  const snapshot = decode([
    ...header(),
    ...entity(trip('č')),
    ...entity([...trip('1'), ...text(7, 'č')]),
    ...entity(trip('2')),
  ]);
  expect(snapshot.totalVehicles).toBe(3);
  expect(snapshot.vehicles.map((v) => [v.tripId, v.stopId])).toEqual([
    ['1', null],
    ['2', null],
  ]);
});

it('defaults a missing status to IN_TRANSIT_TO, gives null for an unknown one and 0 for a missing timestamp', () => {
  const { vehicles } = decode([...header(), ...entity(trip('1')), ...entity([...trip('2'), ...uint(4, 9)])]);
  expect(vehicles).toEqual([
    { tripId: '1', stopId: null, status: 2, timestamp: 0 },
    { tripId: '2', stopId: null, status: null, timestamp: 0 },
  ]);
});

it('ignores fields and entities it does not need', () => {
  const snapshot = decode([
    ...fixed(1000, 5),
    ...header(),
    ...chunk(2, [...text(1, 'alert'), ...chunk(5, [1, 2])]),
    ...entity([...chunk(2, fixed(1, 5)), ...trip('1'), ...uint(3, 4)]),
  ]);
  expect(snapshot.totalVehicles).toBe(1);
  expect(snapshot.vehicles.map((v) => v.tripId)).toEqual(['1']);
});

it.each([
  ['empty input', []],
  ['an HTML error page', [...Buffer.from('<!DOCTYPE html><html><body>502</body></html>')]],
  ['a JSON error body', [...Buffer.from('{"error":"unavailable"}')]],
  ['a feed without a header', entity(trip('1'))],
  ['a header without a timestamp', chunk(1, text(1, '2.0'))],
  ['a number where a message belongs', [...header(), ...uint(2, 5)]],
  ['bytes where a number belongs', [...header(), ...entity([...trip('1'), ...text(5, 'x')])]],
  ['a broken message inside an entity', [...header(), ...entity([0x0a, 0x7f])]],
])('throws on %s', (_, bytes) => {
  expect(() => decode(bytes)).toThrow('protobuf');
});

it('a cut feed throws, or (cut between entities) returns only whole, unchanged vehicles', () => {
  const full = decode(feed).vehicles;
  let survived = 0;
  for (let length = 0; length < feed.length; length++) {
    let vehicles: Vehicle[];
    try {
      vehicles = decode(feed.slice(0, length)).vehicles;
    } catch {
      continue;
    }
    survived++;
    expect(vehicles).toEqual(full.slice(0, vehicles.length));
  }
  expect(survived).toBe(2); // after the header and after the first entity
  expect(() => decodeFeed(fixture.subarray(0, fixture.length - 1))).toThrow('protobuf');
});

it('throws on random bytes', () => {
  let seed = 1;
  const next = () => (seed = (seed * 48271) % 2147483647);
  for (let round = 0; round < 500; round++) {
    const bytes = Uint8Array.from({ length: 1 + (next() % 200) }, () => next() >> 8);
    expect(() => decodeFeed(bytes)).toThrow('protobuf');
  }
});

it('removes the zero padding of stop ids', () => {
  expect(normalizeStopId('U01233Z02')).toBe('U1233Z2');
  expect(normalizeStopId('U1233Z2')).toBe('U1233Z2');
  expect(normalizeStopId('U01000Z10')).toBe('U1000Z10');
  expect(normalizeStopId('other')).toBe('other');
});

const vehicle = (tripId: string, timestamp: number): Vehicle => ({ tripId, stopId: null, status: null, timestamp });
const snapshotOf = (vehicles: Vehicle[]) => ({ headerTimestamp: 1000, vehicles, totalVehicles: vehicles.length });
const trips = new Map([['known', 0]]);

it('a vehicle is fresh up to 120 s old', () => {
  expect(isFresh(vehicle('a', 880), 1000)).toBe(true);
  expect(isFresh(vehicle('a', 879), 1000)).toBe(false);
});

it('a vehicle more than 30 s ahead of the clock is not fresh', () => {
  expect(isFresh(vehicle('a', 1030), 1000)).toBe(true);
  expect(isFresh(vehicle('a', 1031), 1000)).toBe(false);
  expect(isFresh(vehicle('a', 1_000_000), 1000)).toBe(false); // milliseconds instead of seconds
});

it('matchRatio ignores vehicles older than 120 s', () => {
  const snapshot = snapshotOf([vehicle('known', 990), vehicle('unknown', 990), vehicle('unknown', 100)]);
  expect(matchRatio(snapshot, trips, 1000)).toBe(0.5);
});

it('matchRatio reports no mismatch when there is no fresh vehicle to judge by', () => {
  expect(matchRatio(snapshotOf([vehicle('unknown', 100)]), trips, 1000)).toBe(1);
  expect(matchRatio(snapshotOf([]), trips, 1000)).toBe(1);
});
