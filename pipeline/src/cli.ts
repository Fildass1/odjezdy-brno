import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildBundle, computeVersion } from './build/bundle';
import { extractFeed } from './gtfs/read';

// npm run build-bundle -- --zip <gtfs.zip> --out <dir>
const { values } = parseArgs({ options: { zip: { type: 'string' }, out: { type: 'string' } } });
if (!values.zip || !values.out) throw new Error('Usage: build-bundle -- --zip <gtfs.zip> --out <dir>');

const version = computeVersion(readFileSync(values.zip));
const buildDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(new Date());

// A new empty directory every time, so a file missing from this zip can never be read from an older one.
const feedDir = mkdtempSync(join(tmpdir(), 'gtfs-feed-'));
try {
  extractFeed(values.zip, feedDir);
  const { bundle, manifest } = await buildBundle(feedDir, { buildDate, version });
  mkdirSync(values.out, { recursive: true });
  writeFileSync(join(values.out, manifest.bundleFile), JSON.stringify(bundle));
  // The manifest goes last: it must never name a bundle that is not there.
  writeFileSync(join(values.out, 'manifest.json'), JSON.stringify(manifest));
  console.log(
    `${manifest.bundleFile}: ${manifest.bytes} B, ${manifest.startDate}..${manifest.endDate}, ` +
      `${bundle.groups.length} groups, ${bundle.platforms.length} platforms, ${bundle.patterns.length} patterns, ` +
      `${bundle.trips.id.length} trips`,
  );
} finally {
  rmSync(feedDir, { recursive: true, force: true });
}
