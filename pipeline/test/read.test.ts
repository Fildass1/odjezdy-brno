import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { extractFeed, readRows, type Row } from '../src/gtfs/read';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gtfs-read-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const collect = async (file: string) => {
  const rows: Row[] = [];
  for await (const row of readRows(dir, file)) rows.push(row);
  return rows;
};

describe('readRows', () => {
  it('strips the UTF-8 BOM and handles CRLF and quoted commas', async () => {
    writeFileSync(join(dir, 'a.txt'), '\uFEFFtrip_id,name\r\n1,"Česká, rohová"\r\n2,x\r\n');
    expect(await collect('a.txt')).toEqual([
      { trip_id: '1', name: 'Česká, rohová' },
      { trip_id: '2', name: 'x' },
    ]);
  });

  it('names a missing file', async () => {
    await expect(collect('nope.txt')).rejects.toThrow('nope.txt');
  });

  it('fails on a row with a wrong number of columns', async () => {
    writeFileSync(join(dir, 'a.txt'), 'a,b\n1,2\n3\n');
    await expect(collect('a.txt')).rejects.toThrow(/a\.txt/);
  });
});

describe('extractFeed', () => {
  it('writes the .txt files of the zip and skips entries with paths', () => {
    const zip = join(dir, 'feed.zip');
    writeFileSync(
      zip,
      zipSync({ 'stops.txt': strToU8('a\n1\n'), '../evil.txt': strToU8('x'), 'sub/x.txt': strToU8('x') }),
    );
    const out = join(dir, 'out');
    extractFeed(zip, out);
    expect(readdirSync(out)).toEqual(['stops.txt']);
    expect(readFileSync(join(out, 'stops.txt'), 'utf8')).toBe('a\n1\n');
    expect(readdirSync(dir).sort()).toEqual(['feed.zip', 'out']);
  });

  it('fails on a truncated zip', () => {
    const zip = join(dir, 'feed.zip');
    writeFileSync(zip, zipSync({ 'stops.txt': strToU8('a\n1\n') }).slice(0, 30));
    expect(() => extractFeed(zip, join(dir, 'out'))).toThrow();
  });
});
