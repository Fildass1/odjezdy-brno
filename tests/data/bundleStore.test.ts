import { AppOutdatedError, checkForUpdate, loadLocal, MANIFEST_URL } from '@/data/bundleStore';
import { bundle, fakeFetch, manifestFor, memoryIo, serving } from './memoryIo';

const stored = (...versions: ReturnType<typeof bundle>[]) =>
  Object.fromEntries(versions.map((b) => [`bundle-${b.version}.json`, JSON.stringify(b)]));
const pointer = (version: string) => ({ 'current.json': JSON.stringify({ version }) });

it('loadLocal returns null when nothing is stored, without a warning', async () => {
  const warn = jest.spyOn(console, 'warn');
  expect(await loadLocal(memoryIo())).toBeNull();
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

it('logs why a stored bundle was not used', async () => {
  const warn = jest.spyOn(console, 'warn');
  await loadLocal(memoryIo({ 'bundle-bad.json': '{' }));
  expect(warn).toHaveBeenCalledWith('[odjezdy] unusable stored bundle bundle-bad.json', expect.any(Error));
  warn.mockRestore();
});

it('loadLocal reads the bundle the pointer names, not just the newest one', async () => {
  const a = bundle('aaa', '2026-12-14');
  const b = bundle('bbb', '2026-12-21');
  expect((await loadLocal(memoryIo({ ...stored(a, b), ...pointer('aaa') })))?.version).toBe('aaa');
});

it('the first download stores the bundle so it loads again offline', async () => {
  const io = memoryIo();
  const fetchFn = serving(bundle('aaa'));
  expect((await checkForUpdate(io, null, fetchFn))?.version).toBe('aaa');
  expect(fetchFn.mock.calls[0][0]).toBe(MANIFEST_URL);
  expect((await loadLocal(io))?.version).toBe('aaa');
});

it('checkForUpdate skips the download when manifest.version === current.version', async () => {
  const a = bundle('aaa');
  const fetchFn = serving(a);
  expect(await checkForUpdate(memoryIo(), a, fetchFn)).toBeNull();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it.each([
  ['wrong formatVersion', { ...bundle('bbb'), formatVersion: 2 }, {}],
  ['version != manifest.version', bundle('other'), {}],
  ['a truncated body', JSON.stringify(bundle('bbb')).slice(0, 40), {}],
  ['a missing field', { ...bundle('bbb'), trips: undefined }, {}],
  ['service masks of the wrong length', { ...bundle('bbb'), services: ['1'] }, {}],
  ['no platforms', { ...bundle('bbb'), platforms: [] }, {}],
  ['no patterns', { ...bundle('bbb'), patterns: [] }, {}],
  ['no trips', { ...bundle('bbb'), trips: { id: [], service: [], start: [] } }, {}],
  ['an unknown manifest format', bundle('bbb'), { formatVersion: 2 as 1 }],
  ['a bundle file name with a path in it', bundle('bbb'), { bundleFile: '../current.json' }],
  ['a version unusable as a file name', bundle('bbb'), { version: '../x' }],
])('rejects %s and keeps the old one', async (_, body, over) => {
  const a = bundle('aaa');
  const io = memoryIo({ ...stored(a), ...pointer('aaa') });
  const before = new Map(io.files);
  const fetchFn = fakeFetch({ 'manifest.json': manifestFor(bundle('bbb'), over), 'bundle-bbb.json': body });
  await expect(checkForUpdate(io, a, fetchFn)).rejects.toThrow();
  expect(io.files).toEqual(before);
});

/** A valid bundle with one element damaged. */
const damaged = (damage: (b: any) => void) => {
  const b = JSON.parse(JSON.stringify(bundle('bbb')));
  damage(b);
  return b;
};

it.each<[string, (b: any) => void]>([
  ['an empty platform object', (b) => (b.platforms = [{}])],
  ['a null group', (b) => (b.groups[0] = null)],
  ['a group platform out of range', (b) => (b.groups[0].platforms = [99])],
  ['a platform of an unknown group', (b) => (b.platforms[0].group = 2)],
  ['an odd number of stops entries', (b) => (b.platforms[0].stops = [0])],
  ['a stop of an unknown pattern', (b) => (b.platforms[0].stops = [4, 0])],
  ['a stop position outside its pattern', (b) => (b.platforms[0].stops = [0, 2])],
  ['a missing coordinate', (b) => delete b.platforms[0].lat],
  ['an unknown route type', (b) => (b.routes[0].type = 2)],
  ['a service mask with other characters', (b) => (b.services[0] = 'x'.repeat(14))],
  ['a pattern of an unknown route', (b) => (b.patterns[0].route = 3)],
  ['a pattern without a headsign', (b) => delete b.patterns[0].headsign],
  ['a pattern platform out of range', (b) => (b.patterns[0].platforms = [0, 5])],
  ['offsets shorter than platforms', (b) => (b.patterns[0].offsets = [0])],
  ['a trip range past the trips', (b) => (b.patterns[3].tripCount = 3)],
  ['a negative trip range', (b) => (b.patterns[0].tripStart = -1)],
  ['a trip id that is not a string', (b) => (b.trips.id[1] = 1)],
  ['a trip of an unknown service', (b) => (b.trips.service[1] = 3)],
  ['a trip without a start', (b) => (b.trips.start[1] = null)],
])('rejects a bundle with %s, on download and when stored', async (_, damage) => {
  const bad = damaged(damage);
  await expect(
    checkForUpdate(
      memoryIo(),
      null,
      fakeFetch({ 'manifest.json': manifestFor(bundle('bbb')), 'bundle-bbb.json': bad }),
    ),
  ).rejects.toThrow('Invalid timetable bundle');
  expect(await loadLocal(memoryIo({ ...stored(bad), ...pointer('bbb') }))).toBeNull();
});

it.each([
  ['without a version', { version: undefined }],
  ['with a numeric version', { version: 1 as unknown as string }],
  ['without a bundle file', { bundleFile: undefined }],
])('rejects a manifest %s on first launch instead of calling it up to date', async (_, over) => {
  await expect(checkForUpdate(memoryIo(), null, serving(bundle('aaa'), over))).rejects.toThrow('Invalid manifest');
});

it('rejects a manifest without a bundle file even when the version is unchanged', async () => {
  const a = bundle('aaa');
  await expect(checkForUpdate(memoryIo(), a, serving(a, { bundleFile: undefined }))).rejects.toThrow(
    'Invalid manifest',
  );
});

it('throws when the manifest does not exist', async () => {
  await expect(checkForUpdate(memoryIo(), null, fakeFetch({}))).rejects.toThrow('404');
});

it('a download that throws mid-way leaves the old bundle loadable', async () => {
  const a = bundle('aaa');
  const io = memoryIo({ ...stored(a), ...pointer('aaa') });
  const ok = serving(bundle('bbb'));
  const broken = (async (url: string) => {
    const res = await ok(url);
    if (!url.includes('bundle-')) return res;
    return { ok: true, status: 200, text: async () => Promise.reject(new TypeError('connection lost')) };
  }) as unknown as typeof fetch;
  await expect(checkForUpdate(io, a, broken)).rejects.toThrow('connection lost');
  expect((await loadLocal(io))?.version).toBe('aaa');
});

it.each(['bundle-bbb.json', 'current.json'])('a failed write of %s leaves the old bundle loadable', async (failing) => {
  const a = bundle('aaa', '2026-12-21');
  const io = memoryIo({ ...stored(a), ...pointer('aaa') });
  const write = io.write;
  io.write = async (name, text) => {
    if (name === failing) throw new Error('disk full');
    await write(name, text);
  };
  await expect(checkForUpdate(io, a, serving(bundle('bbb')))).rejects.toThrow('disk full');
  expect((await loadLocal(io))?.version).toBe('aaa');
});

it('gives up on a request that never answers', async () => {
  jest.useFakeTimers();
  try {
    const hanging = ((_: string, init: RequestInit) =>
      new Promise((_resolve, reject) =>
        init.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
      )) as unknown as typeof fetch;
    const result = expect(checkForUpdate(memoryIo(), null, hanging)).rejects.toThrow('aborted');
    await jest.advanceTimersByTimeAsync(60_000);
    await result;
  } finally {
    jest.useRealTimers();
  }
});

it.each([
  ['unreadable', '{"vers'],
  ['pointing at a missing file', '{"version":"gone"}'],
  ['of the wrong shape', 'null'],
])('a current.json pointer %s falls back to the newest valid bundle file', async (_, text) => {
  const old = bundle('zzz', '2026-12-01');
  const newer = bundle('aaa', '2026-12-14');
  const io = memoryIo({ ...stored(old, newer), 'bundle-bad.json': '{', 'current.json': text });
  expect((await loadLocal(io))?.version).toBe('aaa');
});

it('a corrupt pointed-at bundle falls back to another valid one', async () => {
  const io = memoryIo({ ...stored(bundle('aaa')), 'bundle-bbb.json': '{', ...pointer('bbb') });
  expect((await loadLocal(io))?.version).toBe('aaa');
});

it('after a successful switch only the current and one previous bundle remain', async () => {
  const a = bundle('aaa');
  const b = bundle('bbb');
  const io = memoryIo({ ...stored(a, b), ...pointer('bbb'), 'bundle-ccc.json.tmp': 'half' });
  await checkForUpdate(io, b, serving(bundle('ccc')));
  expect([...io.files.keys()].sort()).toEqual(['bundle-bbb.json', 'bundle-ccc.json', 'current.json']);
});

it('a failing cleanup does not fail the update', async () => {
  const io = memoryIo(stored(bundle('old')));
  io.remove = async () => Promise.reject(new Error('busy'));
  expect((await checkForUpdate(io, null, serving(bundle('aaa'))))?.version).toBe('aaa');
});

it.each([
  ['manifest', bundle('bbb'), { formatVersion: 2 as 1 }],
  ['bundle', { ...bundle('bbb'), formatVersion: 2 }, {}],
])('a newer format in the %s says the app is outdated', async (_, body, over) => {
  const fetchFn = fakeFetch({ 'manifest.json': manifestFor(bundle('bbb'), over), 'bundle-bbb.json': body });
  await expect(checkForUpdate(memoryIo(), null, fetchFn)).rejects.toThrow(AppOutdatedError);
});

it.each([0, '2', undefined])('manifest format %s is a broken download, not an outdated app', async (formatVersion) => {
  const failure = checkForUpdate(memoryIo(), null, serving(bundle('aaa'), { formatVersion: formatVersion as 1 }));
  await expect(failure).rejects.toThrow('Unknown manifest format');
  await expect(failure).rejects.not.toThrow(AppOutdatedError);
});
