import { parseArgs } from 'node:util';
import { pragueDate, publish } from './publish';
import { MINIMUMS, SENTINELS } from './validate';

// npm run build-bundle -- --zip <gtfs.zip> --out <dir>
const { values } = parseArgs({ options: { zip: { type: 'string' }, out: { type: 'string' } } });
if (!values.zip || !values.out) throw new Error('Usage: build-bundle -- --zip <gtfs.zip> --out <dir>');

const { summary } = await publish(values.zip, values.out, {
  buildDate: pragueDate(new Date()),
  minimums: MINIMUMS,
  sentinels: SENTINELS,
});
console.log(summary);
