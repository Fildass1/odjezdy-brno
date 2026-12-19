// Step 1-3/7 inventory: stop lookup, route-id rule check, zone/bbox filter, row counts. Streams, prints summaries only.
import { createReadStream, readFileSync } from 'node:fs';
import { parse } from 'csv-parse';
import { gzipSync } from 'node:zlib';
const dir = '../../.data/gtfs/';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rd = async (f: string) => { const a: any[] = []; for await (const r of createReadStream(dir + f).pipe(parse({ columns: true, bom: true, relax_quotes: true }))) a.push(r); return a; };
const stops = await rd('stops.txt'), routes = await rd('routes.txt');
const bySid = new Map(stops.map(s => [s.stop_id, s]));
for (const q of ['Česká', 'Grohova', 'Konečného']) {
  const f = stops.filter(s => fold(s.stop_name).includes(fold(q)));
  console.log(q, '->', f.map(s => `${s.stop_id}|${s.stop_name}|${s.stop_lat},${s.stop_lon}|zone ${s.zone_id}|parent ${s.parent_station}|loc ${s.location_type}`).join('\n   '));
}
const rtype = new Map(routes.map(r => [r.route_id, r.route_type]));
const tc: Record<string, number> = {}; routes.forEach(r => tc[r.route_type] = (tc[r.route_type] ?? 0) + 1); console.log('route_type counts', tc);
// api -> trip route
const trip2route = new Map<string, string>(); let bad = 0;
for (const l of readFileSync(dir + 'api.txt', 'utf8').split(/\r?\n/)) { const m = l.match(/: ([^/]+)\/(\d+) = (\d+)$/); if (!m) continue; const rid = `L${m[1]}D99`; if (!rtype.has(rid)) bad++; trip2route.set(m[3], rid); }
console.log('api trips', trip2route.size, 'route_id L<line>D99 not in routes.txt:', bad);
// zone ids
const zc: Record<string, number> = {}; for (const s of stops) zc[s.zone_id || '-'] = (zc[s.zone_id || '-'] ?? 0) + 1;
console.log('distinct zone_id', Object.keys(zc).length, 'top', Object.entries(zc).sort((a, b) => b[1] - a[1]).slice(0, 8).join(' '));
const inBox = (s: any) => s.stop_lat >= 49.10 && s.stop_lat <= 49.32 && s.stop_lon >= 16.45 && s.stop_lon <= 16.78;
const zoneOf = (s: any) => s.zone_id;
const boxZones: Record<string, number> = {}; for (const s of stops.filter(inBox)) boxZones[zoneOf(s)] = (boxZones[zoneOf(s)] ?? 0) + 1;
console.log('zones inside bbox', JSON.stringify(boxZones));
const z100 = stops.filter(s => s.zone_id === '100'); const inZ = z100.filter(inBox).length;
console.log('zone 100 stops', z100.length, 'of which in bbox', inZ, 'bbox stops', stops.filter(inBox).length);
const keepStop = new Set(stops.filter(s => inBox(s) && s.location_type !== '1').map(s => s.stop_id));
const keepType = new Set(['0', '800', '3']);
// stop_times pass: group by trip
let rows = 0, kept = 0, tripsKept = 0; const patterns = new Set<string>(); const platforms = new Set<string>();
let cur = '', buf: any[] = [];
const flush = () => { if (!buf.length) return; const rt = rtype.get(trip2route.get(cur) ?? ''); if (rt && keepType.has(rt)) { const k = buf.filter(r => keepStop.has(r.stop_id)); if (k.length) { tripsKept++; kept += k.length; k.forEach(r => platforms.add(r.stop_id)); const t0 = toS(buf[0].departure_time); patterns.add(k.map(r => r.stop_id + '@' + (toS(r.arrival_time) - t0)).join(',')); } } buf = []; };
const toS = (t: string) => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
let over24 = 0, tripCount = 0;
for await (const r of createReadStream(dir + 'stop_times.txt').pipe(parse({ columns: true, bom: true }))) {
  rows++; if (r.trip_id !== cur) { flush(); cur = r.trip_id; tripCount++; } buf.push(r); if (toS(r.arrival_time) >= 86400) over24++;
}
flush();
console.log('stop_times rows', rows, 'trips', tripCount, 'rows with time >=24:00', over24);
const groups = new Set([...platforms].map(p => bySid.get(p)?.parent_station || p));
console.log('IN FILTER (bbox, types 0/800/3): platforms', platforms.size, 'groups', groups.size, 'trips', tripsKept, 'stop_times rows', kept, 'distinct patterns', patterns.size);
const gz = gzipSync(Buffer.from([...patterns].join('\n')));
console.log('patterns text gzip bytes', gz.length);
