import type { Bundle, Manifest } from '../../contracts/timetable';
import type { FileIo } from '@/data/bundleStore';
import { MANIFEST_URL } from '@/data/bundleStore';
import { makeBundle } from '../engine/fixture';

/** In-memory FileIo; `files` is exposed so tests can inspect and corrupt it. */
export function memoryIo(initial: Record<string, string> = {}): FileIo & { files: Map<string, string> } {
  const files = new Map(Object.entries(initial));
  return {
    files,
    read: async (name) => files.get(name) ?? null,
    write: async (name, text) => void files.set(name, text),
    remove: async (name) => void files.delete(name),
    list: async () => [...files.keys()],
  };
}

export const bundle = (version: string, startDate = '2026-12-14'): Bundle => ({
  ...makeBundle(),
  startDate,
  version,
});

/** Fields to replace in a manifest; `undefined` removes one, to build an invalid manifest. */
type ManifestOverride = { [K in keyof Manifest]?: Manifest[K] | undefined };

export const manifestFor = (b: Bundle, over: ManifestOverride = {}) => ({
  formatVersion: 1,
  version: b.version,
  bundleFile: `bundle-${b.version}.json`,
  startDate: b.startDate,
  endDate: b.startDate,
  builtAt: '2026-12-14T03:00:00Z',
  bytes: 1,
  ...over,
});

/** fetch that serves `responses` by URL (relative to the manifest); strings are sent as they are. */
export function fakeFetch(responses: Record<string, unknown>) {
  return jest.fn(async (url: string) => {
    const name = url.replace(MANIFEST_URL.replace(/[^/]*$/, ''), '');
    if (!(name in responses)) return { ok: false, status: 404, text: async () => 'not found' };
    const body = responses[name];
    return { ok: true, status: 200, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) };
  }) as unknown as typeof fetch & jest.Mock;
}

export const serving = (b: Bundle, over: ManifestOverride = {}) =>
  fakeFetch({ 'manifest.json': manifestFor(b, over), [`bundle-${b.version}.json`]: b });

/** The cards of the newest favourites slot. */
export function storedCards(io: ReturnType<typeof memoryIo>): { id: string; name: string; platformIds: string[] }[] {
  const slots = ['favourites.a.json', 'favourites.b.json'].flatMap((n) =>
    io.files.has(n) ? [JSON.parse(io.files.get(n)!)] : [],
  );
  return slots.sort((a, b) => b.seq - a.seq)[0]?.cards ?? [];
}
