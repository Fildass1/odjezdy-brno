import { unzipSync } from 'fflate';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
const [zip, out] = process.argv.slice(2);
const files = unzipSync(new Uint8Array(readFileSync(zip)));
for (const [n, d] of Object.entries(files)) {
  if (n.includes('/') || n.includes('..')) { console.log('skip', n); continue; }
  writeFileSync(join(out, basename(n)), d);
}
