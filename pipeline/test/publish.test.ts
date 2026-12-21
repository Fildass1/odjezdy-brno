import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bundle, Manifest } from '../../contracts/timetable';
import { pragueDate, publish } from '../src/publish';

const fixture = fileURLToPath(new URL('./fixtures/mini-gtfs/with-trips', import.meta.url));
const broken = fileURLToPath(new URL('./fixtures/broken-gtfs', import.meta.url));
const opts = {
  buildDate: '2026-12-21',
  minimums: {
    groups: 1,
    platforms: 1,
    routes: 1,
    patterns: 1,
    trips: 1,
    tripsByType: { tram: 0, trolleybus: 0, bus: 0 },
    dailyTrips: { tram: 0, trolleybus: 0, bus: 0 },
  },
  sentinels: [],
};

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gtfs-publish-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const zip = (from: string, name = 'feed.zip') => {
  const path = join(dir, name);
  writeFileSync(path, zipSync(Object.fromEntries(readdirSync(from).map((f) => [f, readFileSync(join(from, f))]))));
  return path;
};
const run = (zipPath: string, out: string) =>
  spawnSync(process.execPath, ['--import', 'tsx', 'src/cli.ts', '--zip', zipPath, '--out', out], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    encoding: 'utf8',
  });

describe('publish', () => {
  it('writes manifest.json and the bundle it names', async () => {
    const out = join(dir, 'out');
    await publish(zip(fixture), out, opts);
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')) as Manifest;
    const text = readFileSync(join(out, manifest.bundleFile));
    expect(manifest.version).toMatch(/^[0-9a-f]{12}$/);
    expect(manifest.bundleFile).toBe(`bundle-${manifest.version}.json`);
    expect(manifest.builtAt).toBe('2026-12-21');
    expect(text.byteLength).toBe(manifest.bytes);
    expect((JSON.parse(text.toString('utf8')) as Bundle).version).toBe(manifest.version);
    expect(readdirSync(out).sort()).toEqual([manifest.bundleFile, 'manifest.json']);
  });

  it('writes nothing when the bundle is invalid', async () => {
    const out = join(dir, 'out');
    await expect(publish(zip(fixture), out, { ...opts, sentinels: ['U1Z1'] })).rejects.toThrow(/U1Z1 has/);
    expect(existsSync(out)).toBe(false);
  });

  it('writes nothing when the feed is incomplete', async () => {
    const out = join(dir, 'out');
    await expect(publish(zip(broken), out, opts)).rejects.toThrow('missing stop_times.txt');
    expect(existsSync(out)).toBe(false);
  });
});

describe('pragueDate', () => {
  it('is the date in Prague, not in UTC', () => {
    expect(pragueDate(new Date('2026-12-21T23:30:00Z'))).toBe('2026-12-22');
    expect(pragueDate(new Date('2026-06-30T21:59:00Z'))).toBe('2026-06-30');
    expect(pragueDate(new Date('2026-06-30T22:00:00Z'))).toBe('2026-07-01');
  });
});

describe('cli', () => {
  it('exits non-zero and writes no output dir for broken-gtfs', () => {
    const out = join(dir, 'out');
    const result = run(zip(broken), out);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('missing stop_times.txt');
    expect(existsSync(out)).toBe(false);
  });

  it('applies the production limits, so a tiny feed is not published', () => {
    const out = join(dir, 'out');
    const result = run(zip(fixture), out);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('trips, expected at least');
    expect(existsSync(out)).toBe(false);
  });

  it('never reads files left over from an earlier extraction', () => {
    const out = join(dir, 'out');
    mkdirSync(join(out, 'feed'), { recursive: true });
    writeFileSync(join(out, 'feed', 'stop_times.txt'), readFileSync(join(fixture, 'stop_times.txt')));
    const result = run(zip(broken), out);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('missing stop_times.txt');
    expect(existsSync(join(out, 'manifest.json'))).toBe(false);
  });
});
