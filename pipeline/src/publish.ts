import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Manifest } from '../../contracts/timetable';
import { buildBundle } from './build/bundle';
import { extractFeed } from './gtfs/read';
import { validateBundle, validateFeed, type Minimums } from './validate';

// The calendar date (YYYY-MM-DD) in Prague at the given moment.
export function pragueDate(now: Date): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(now);
}

function check(what: string, errors: string[]): void {
  if (errors.length > 0) throw new Error(`Invalid ${what}:\n- ${errors.join('\n- ')}`);
}

// Turns a GTFS zip into manifest.json and the bundle it names in outDir. Throws before anything is
// written when the feed or the bundle built from it is not fit to publish.
export async function publish(
  zipPath: string,
  outDir: string,
  opts: { buildDate: string; minimums: Minimums; sentinels: string[] },
): Promise<{ manifest: Manifest; summary: string }> {
  // A new empty directory every time, so a file missing from this zip can never be read from an older one.
  const feedDir = mkdtempSync(join(tmpdir(), 'gtfs-feed-'));
  try {
    extractFeed(zipPath, feedDir);
    check('GTFS feed', validateFeed(feedDir));
    const { bundle, manifest } = await buildBundle(feedDir, { buildDate: opts.buildDate });
    check('bundle', validateBundle(bundle, opts));

    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, manifest.bundleFile), JSON.stringify(bundle));
    // The manifest goes last: it must never name a bundle that is not there.
    writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest));
    const summary =
      `${manifest.bundleFile}: ${manifest.bytes} B, ${manifest.startDate}..${manifest.endDate}, ` +
      `${bundle.groups.length} groups, ${bundle.platforms.length} platforms, ${bundle.patterns.length} patterns, ` +
      `${bundle.trips.id.length} trips`;
    return { manifest, summary };
  } finally {
    rmSync(feedDir, { recursive: true, force: true });
  }
}
