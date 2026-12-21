import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream';
import { parse } from 'csv-parse';
import { unzipSync } from 'fflate';

export type Row = Record<string, string>;

// Unpacks the .txt files of a GTFS zip into outDir; entries with a path in their name are ignored.
export function extractFeed(zipPath: string, outDir: string): void {
  // The archive is small (~10 MB, ~60 MB unpacked), so it is fine to unpack it in memory.
  const files = unzipSync(readFileSync(zipPath), { filter: (file) => /^[\w.-]+\.txt$/.test(file.name) });
  mkdirSync(outDir, { recursive: true });
  for (const [name, data] of Object.entries(files)) writeFileSync(join(outDir, name), data);
}

// Streams one feed file as records keyed by the header names, without loading the whole file.
export async function* readRows(feedDir: string, file: string): AsyncGenerator<Row> {
  const path = join(feedDir, file);
  if (!existsSync(path)) throw new Error(`Missing GTFS file ${file} in ${feedDir}`);
  const parser = parse({ bom: true, columns: true, relax_quotes: true, skip_empty_lines: true });
  // pipeline forwards read errors to the parser, so the loop below throws them; the callback has nothing to add.
  pipeline(createReadStream(path), parser, () => {});
  try {
    for await (const row of parser) yield row as Row;
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`, { cause: error });
  }
}
