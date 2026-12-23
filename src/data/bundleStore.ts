import { type Bundle, FORMAT_VERSION, type Manifest } from '../../contracts/timetable';
import { isBundle } from './isBundle';

/** Storage of one folder: flat file names, no paths. */
export interface FileIo {
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>; // write tmp + move: never leaves a partial file
  remove(name: string): Promise<void>;
  list(): Promise<string[]>;
}

export const MANIFEST_URL = 'https://fildass1.github.io/odjezdy-brno/manifest.json';

const POINTER = 'current.json';
const TIMEOUT_MS = 60_000;
const SAFE_VERSION = /^[A-Za-z0-9._-]+$/;
const BUNDLE_FILE = /^bundle-[A-Za-z0-9._-]+\.json$/;

const fileName = (version: string) => `bundle-${version}.json`;

/** The published timetable has a format only a newer app can read. */
export class AppOutdatedError extends Error {
  override name = 'AppOutdatedError';
}

/** Throws AppOutdatedError for a format newer than this app knows. */
function rejectNewerFormat(formatVersion: unknown): void {
  if (typeof formatVersion === 'number' && formatVersion > FORMAT_VERSION) {
    throw new AppOutdatedError(`Timetable format ${formatVersion} needs a newer app`);
  }
}

/** Parses and checks a bundle; throws when it is not one this app version can use. */
function parseBundle(text: string): Bundle {
  const b: unknown = JSON.parse(text);
  rejectNewerFormat((b as { formatVersion?: unknown } | null)?.formatVersion);
  if (!isBundle(b) || !SAFE_VERSION.test(b.version)) throw new Error('Invalid timetable bundle');
  return b;
}

/** The stored bundle of that file name, or null when it is missing or unusable. */
async function readBundle(io: FileIo, name: string): Promise<Bundle | null> {
  try {
    const text = await io.read(name);
    return text === null ? null : parseBundle(text);
  } catch (e) {
    console.warn(`[odjezdy] unusable stored bundle ${name}`, e);
    return null;
  }
}

/** The bundle named by the current.json pointer, else the newest valid stored one, else null. */
export async function loadLocal(io: FileIo): Promise<Bundle | null> {
  try {
    const text = await io.read(POINTER);
    // No pointer yet is normal on a fresh install.
    if (text !== null) {
      const { version } = JSON.parse(text) as { version: string };
      const pointed = await readBundle(io, fileName(version));
      if (pointed) return pointed;
    }
  } catch (e) {
    // no usable pointer: fall through to the stored files
    console.warn('[odjezdy] unusable bundle pointer', e);
  }
  let newest: Bundle | null = null;
  for (const name of await io.list()) {
    if (!BUNDLE_FILE.test(name)) continue;
    const b = await readBundle(io, name);
    // Versions are hashes, so "newest" means the latest first day of the timetable.
    if (b && (!newest || b.startDate > newest.startDate)) newest = b;
  }
  return newest;
}

/** Body of a successful response; gives up after TIMEOUT_MS so a dead connection ends in a retry. */
async function fetchText(fetchFn: typeof fetch, url: string): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(url, { signal: abort.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Removes every stored bundle and leftover temporary file except `keep`. Failures only waste space. */
async function cleanUp(io: FileIo, keep: Set<string>): Promise<void> {
  try {
    for (const name of await io.list()) {
      if ((name.startsWith('bundle-') || name.endsWith('.tmp')) && !keep.has(name)) await io.remove(name);
    }
  } catch (e) {
    // the next successful update tries again
    console.warn('[odjezdy] removing old bundles failed', e);
  }
}

/**
 * Downloads and stores the published bundle if its version differs from `current`. Returns the new bundle, or
 * null when `current` is up to date. Throws without touching the stored bundle when anything goes wrong.
 */
export async function checkForUpdate(
  io: FileIo,
  current: Bundle | null,
  fetchFn: typeof fetch,
): Promise<Bundle | null> {
  const manifest = JSON.parse(await fetchText(fetchFn, MANIFEST_URL)) as Manifest;
  const { formatVersion, version, bundleFile } = manifest;
  rejectNewerFormat(formatVersion); // first: a newer format may have changed the other fields too
  if (formatVersion !== FORMAT_VERSION) throw new Error(`Unknown manifest format ${formatVersion}`);
  // Checked before the comparison: a missing version would otherwise equal "no current bundle".
  if (typeof version !== 'string' || !SAFE_VERSION.test(version) || !BUNDLE_FILE.test(bundleFile)) {
    throw new Error('Invalid manifest');
  }
  if (version === current?.version) return null;

  const text = await fetchText(fetchFn, MANIFEST_URL.replace(/[^/]*$/, bundleFile));
  const next = parseBundle(text);
  if (next.version !== version) throw new Error(`Bundle version ${next.version} does not match manifest ${version}`);

  // The pointer switches only after the new file is complete.
  await io.write(fileName(version), text);
  await io.write(POINTER, JSON.stringify({ version }));
  const keep = new Set([fileName(version)]);
  if (current) keep.add(fileName(current.version));
  await cleanUp(io, keep);
  return next;
}
