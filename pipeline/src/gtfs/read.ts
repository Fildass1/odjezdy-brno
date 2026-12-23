import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream';
import { parse } from 'csv-parse';
import { unzipSync } from 'fflate';

// One record of a feed file, with the columns its reader uses. They are there: validateFeed checks every column
// the build reads, and the parser rejects a row with a different number of fields than the header.
export type Row<Column extends string = string> = Record<Column, string>;

// Unpacks the .txt files of a GTFS zip into outDir; entries with a path in their name are ignored.
export function extractFeed(zipPath: string, outDir: string): void {
  // The archive is small (~10 MB, ~60 MB unpacked), so it is fine to unpack it in memory.
  const files = unzipSync(readFileSync(zipPath), { filter: (file) => /^[\w.-]+\.txt$/.test(file.name) });
  mkdirSync(outDir, { recursive: true });
  for (const [name, data] of Object.entries(files)) writeFileSync(join(outDir, name), data);
}

// Streams one feed file as records keyed by the header names, without loading the whole file.
export async function* readRows<Column extends string = string>(
  feedDir: string,
  file: string,
): AsyncGenerator<Row<Column>> {
  const path = join(feedDir, file);
  if (!existsSync(path)) throw new Error(`Missing GTFS file ${file} in ${feedDir}`);
  const parser = parse({ bom: true, columns: true, relax_quotes: true, skip_empty_lines: true });
  // pipeline forwards read errors to the parser, so the loop below throws them; the callback has nothing to add.
  pipeline(createReadStream(path), parser, () => {});
  try {
    for await (const row of parser) yield row as Row<Column>;
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`, { cause: error });
  }
}

// All records of one feed file at once, for the small ones.
export async function allRows<T extends Row>(feedDir: string, file: string): Promise<T[]> {
  const rows: T[] = [];
  for await (const row of readRows(feedDir, file)) rows.push(row as T);
  return rows;
}
