import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadTrips } from '../src/gtfs/trips';

const fixture = fileURLToPath(new URL('./fixtures/mini-gtfs', import.meta.url));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gtfs-trips-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const writeTrips = (...rows: string[]) =>
  writeFileSync(join(dir, 'trips.txt'), ['route_id,service_id,trip_id', ...rows, ''].join('\r\n'));

describe('loadTrips', () => {
  it('maps every trip_id to its route and service', async () => {
    expect(Object.fromEntries(await loadTrips(fixture))).toEqual({
      '101': { routeId: 'L1D99', serviceId: '1' },
      '102': { routeId: 'L1D99', serviceId: '2' },
      '103': { routeId: 'L25D99', serviceId: '3' },
    });
  });

  it('requires trips.txt, api.txt is not a substitute', async () => {
    writeFileSync(join(dir, 'api.txt'), 'Linka/CVlaku = trip_id: 1/4 = 101\n');
    await expect(loadTrips(dir)).rejects.toThrow('trips.txt');
  });

  it('names the trip that has no route_id', async () => {
    writeTrips('L1D99,1,101', ',1,777');
    await expect(loadTrips(dir)).rejects.toThrow(/trip 777\b.*route_id/);
  });

  it('names the trip that has no service_id', async () => {
    writeTrips('L1D99,,888');
    await expect(loadTrips(dir)).rejects.toThrow(/trip 888\b.*service_id/);
  });

  it('rejects a row without trip_id', async () => {
    writeTrips('L1D99,1,101', 'L1D99,1,');
    await expect(loadTrips(dir)).rejects.toThrow(/trips\.txt.*without trip_id/);
  });

  it('rejects a trip_id listed twice', async () => {
    writeTrips('L1D99,1,101', 'L1D99,2,101');
    await expect(loadTrips(dir)).rejects.toThrow(/trip 101\b.*twice/);
  });
});
