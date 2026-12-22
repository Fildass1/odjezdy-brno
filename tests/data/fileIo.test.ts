import { favouritesIo, fileIo } from '@/data/fileIo';

const mockFiles = new Map<string, string>();
const mockLog: string[] = [];

// In-memory stand-in for the parts of expo-file-system the adapter uses, with the same move rules.
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) =>
    parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop()!;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    create(o?: { overwrite?: boolean }) {
      if (this.exists && !o?.overwrite) throw new Error('exists');
      mockFiles.set(this.uri, '');
    }
    async write(text: string) {
      mockLog.push(`write ${this.name}`);
      mockFiles.set(this.uri, text);
    }
    async text() {
      return mockFiles.get(this.uri)!;
    }
    async move(to: File, o?: { overwrite?: boolean }) {
      if (to.exists && !o?.overwrite) throw new Error('destination exists');
      mockLog.push(`move ${this.name} ${to.name}`);
      mockFiles.set(to.uri, mockFiles.get(this.uri)!);
      mockFiles.delete(this.uri);
      this.uri = to.uri;
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  class Directory {
    static made = new Set<string>();
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return Directory.made.has(this.uri);
    }
    create() {
      Directory.made.add(this.uri);
    }
    list() {
      return [...mockFiles.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => new File(k));
    }
  }
  return { File, Directory, Paths: { document: { uri: 'doc' } } };
});

it('reads null and lists nothing before anything is written', async () => {
  expect(await fileIo.read('current.json')).toBeNull();
  expect(await fileIo.list()).toEqual([]);
  await fileIo.remove('current.json');
});

it('writes through a temporary file, so the target never holds a partial text', async () => {
  await fileIo.write('current.json', 'one');
  mockLog.length = 0;
  await fileIo.write('current.json', 'two');
  expect(mockLog).toEqual(['write current.json.tmp', 'move current.json.tmp current.json']);
  expect(await fileIo.read('current.json')).toBe('two');
  expect(await fileIo.list()).toEqual(['current.json']);
  expect([...mockFiles.keys()]).toEqual(['doc/bundle/current.json']);
});

it('removes a file', async () => {
  await fileIo.write('a.json', 'x');
  await fileIo.remove('a.json');
  expect(await fileIo.read('a.json')).toBeNull();
});

it('keeps favourites in their own folder, out of reach of the bundle cleanup', async () => {
  mockFiles.clear();
  await favouritesIo.write('favourites.json', 'x');
  expect([...mockFiles.keys()]).toEqual(['doc/favourites/favourites.json']);
  expect(await fileIo.list()).toEqual([]);
});
