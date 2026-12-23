import type { Bundle } from '../../contracts/timetable';
import { serviceDayStartMs } from '@/engine/time';

/** Epoch ms of local `HH:MM` (may be >= 24:00) on the service day `date`. */
export function at(date: string, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return serviceDayStartMs(date) + (h! * 3600 + m! * 60) * 1000;
}

/** Bundle with the given start date and number of days and a single always-on service. */
export function bundleFrom(startDate: string, days: number): Bundle {
  return {
    formatVersion: 1,
    version: 't',
    startDate,
    days,
    groups: [],
    platforms: [],
    routes: [],
    services: ['1'.repeat(days)],
    patterns: [],
    trips: { id: [], service: [], start: [] },
  };
}

const mask = (ones: number[], days = 14) =>
  Array.from({ length: days }, (_, i) => (ones.includes(i) ? '1' : '0')).join('');

const s = (h: number, m: number) => h * 3600 + m * 60;

/**
 * Synthetic bundle, 14 days from Mon 2026-12-14 (idx 0).
 * Services: 0 = weekdays except Tue 12-15 (calendar_dates removal), 1 = Saturdays only, 2 = every day.
 * Platforms: 0 (group 0) tram 4 + trolley 33; 1 (group 0) tram 4 opposite; 2 (group 1) tram 4 end;
 * 3 (group 1) loop of bus 52 (positions 0 and 2); 4 (group 1) bus 52 middle.
 * Patterns 0 and 2 go on beyond the area, so their last position here can still be boarded.
 */
export function makeBundle(): Bundle {
  return {
    formatVersion: 1,
    version: 'fixture',
    startDate: '2026-12-14',
    days: 14,
    groups: [
      { name: 'Hlavní', lat: 49.19, lon: 16.61, platforms: [0, 1] },
      { name: 'Kruh', lat: 49.2, lon: 16.62, platforms: [2, 3, 4] },
    ],
    platforms: [
      { id: 'U1Z1', group: 0, lat: 49.19, lon: 16.61, dir: 'Králové Pole / Lesná', stops: [0, 0, 1, 0] },
      { id: 'U1Z2', group: 0, lat: 49.19, lon: 16.61, dir: 'Modřice', stops: [3, 0] },
      { id: 'U2Z1', group: 1, lat: 49.2, lon: 16.62, dir: 'Králové Pole', stops: [0, 1] },
      { id: 'U2Z2', group: 1, lat: 49.2, lon: 16.62, dir: 'Bystrc', stops: [2, 0, 2, 2] },
      { id: 'U2Z3', group: 1, lat: 49.2, lon: 16.62, dir: 'Bystrc', stops: [2, 1] },
    ],
    routes: [
      { name: '4', type: 0 },
      { name: '33', type: 800 },
      { name: '52', type: 3 },
    ],
    services: [mask([0, 2, 3, 4, 7, 8, 9, 10, 11]), mask([5, 12]), mask([...Array(14).keys()])],
    patterns: [
      { route: 0, headsign: 'Králové Pole', platforms: [0, 2], offsets: [0, 600], tripStart: 0, tripCount: 6 },
      { route: 1, headsign: 'Lesná', platforms: [0], offsets: [0], tripStart: 6, tripCount: 2 },
      { route: 2, headsign: 'Bystrc', platforms: [3, 4, 3], offsets: [0, 300, 600], tripStart: 8, tripCount: 1 },
      { route: 0, headsign: 'Modřice', platforms: [1], offsets: [0], tripStart: 9, tripCount: 2 },
    ],
    trips: {
      id: ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10'],
      service: [0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 2],
      start: [
        s(8, 0),
        s(8, 30),
        s(9, 30),
        s(10, 0),
        s(23, 50),
        s(25, 10), // pattern 0 (trip 3 = Saturday)
        s(8, 10),
        s(9, 10), // pattern 1
        s(12, 0), // pattern 2 (loop)
        s(4, 32),
        s(11, 0), // pattern 3 (every day)
      ],
    },
  };
}
