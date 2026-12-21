import { departuresAt } from '../../engine/departures';
import { coverage } from '../../engine/time';
import { buildDemoBundle, demoBundle as b } from '../demoBundle';

describe('demo bundle', () => {
  it('conforms to the contract', () => {
    expect(b.formatVersion).toBe(1);
    expect(b.services.every((s) => s.length === b.days)).toBe(true);
    for (const p of b.patterns) {
      expect(p.offsets).toHaveLength(p.platforms.length);
      expect(p.tripStart + p.tripCount).toBeLessThanOrEqual(b.trips.start.length);
      for (let t = p.tripStart + 1; t < p.tripStart + p.tripCount; t++) {
        expect(b.trips.start[t]).toBeGreaterThanOrEqual(b.trips.start[t - 1]);
      }
    }
    b.platforms.forEach((pl, i) => {
      expect(b.groups[pl.group].platforms).toContain(i);
      for (let k = 0; k < pl.stops.length; k += 2) {
        expect(b.patterns[pl.stops[k]].platforms[pl.stops[k + 1]]).toBe(i);
      }
    });
    expect(b.trips.start.some((s) => s > 86400)).toBe(true);
    expect(b.trips.id).toHaveLength(b.trips.start.length);
    expect(b.trips.id).toHaveLength(b.trips.service.length);
  });

  it('has departures today at every platform and is not expired', () => {
    const now = Date.now();
    expect(coverage(b, now)).toBe('ok');
    const from = now - 12 * 3600e3;
    b.platforms.forEach((_, i) => {
      expect(departuresAt(b, i, from, now + 36 * 3600e3).length).toBeGreaterThan(0);
    });
  });

  it('is expired once far in the future', () => {
    expect(coverage(buildDemoBundle(Date.now()), Date.now() + 90 * 86400e3)).toBe('expired');
  });
  it('no demo line ends at a demo stop, so every listed departure can be boarded', () => {
    const names = new Set(b.groups.map((g) => g.name));
    expect(b.patterns.filter((p) => names.has(p.headsign))).toEqual([]);
  });
});
