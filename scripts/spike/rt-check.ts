// Usage: npx tsx rt-check.ts [--fetch]   (--fetch downloads gtfsReal.dat once and saves the fixture)
import { readFileSync, writeFileSync, createReadStream } from 'node:fs';
import { parse } from 'csv-parse';
import gtfsrb from 'gtfs-realtime-bindings';
const { transit_realtime } = gtfsrb;
const fixture = '../../pipeline/test/fixtures/rt-sample.pb';
if (process.argv.includes('--fetch')) {
  const r = await fetch('https://kordis-jmk.cz/gtfs/gtfsReal.dat');
  writeFileSync(fixture, new Uint8Array(await r.arrayBuffer()));
}
const feed = transit_realtime.FeedMessage.decode(readFileSync(fixture));
const ents = feed.entity;
console.log('header', JSON.stringify(feed.header));
console.log('entities', ents.length, 'withTripUpdate', ents.filter(e => e.tripUpdate).length,
  'withVehicle', ents.filter(e => e.vehicle).length, 'withAlert', ents.filter(e => e.alert).length);
const veh = ents.filter(e => e.vehicle).map(e => e.vehicle!);
console.log('sample vehicle', JSON.stringify(veh[0]));
// static trips and stops
const dir = '../../.data/gtfs/';
const trips = new Set<string>(); const stops = new Set<string>();
for await (const r of createReadStream(dir + 'stop_times.txt').pipe(parse({ columns: true, bom: true }))) trips.add(r.trip_id);
for await (const r of createReadStream(dir + 'stops.txt').pipe(parse({ columns: true, bom: true }))) stops.add(r.stop_id);
const tid = veh.map(v => v.trip?.tripId ?? '');
const m = tid.filter(t => trips.has(t)).length;
console.log('vehicles with trip_id', tid.filter(Boolean).length, 'matching static stop_times trip_ids', m, ((100 * m / veh.length).toFixed(1)) + '%');
const withRoute = veh.filter(v => v.trip?.routeId).length, withStart = veh.filter(v => v.trip?.startDate).length;
console.log('with trip.routeId', withRoute, 'with trip.startDate', withStart);
const sid = veh.map(v => v.stopId ?? '').filter(Boolean);
console.log('stop id samples', sid.slice(0, 5));
const pad = /^U0\d+Z0?\d+$/;
console.log('zero-padded', sid.filter(s => /^U0/.test(s)).length, 'of', sid.length);
const norm = (s: string) => s.replace(/^U0*(\d+)Z0*(\d+)$/, 'U$1Z$2');
const sm = sid.filter(s => stops.has(norm(s))).length;
console.log('stop ids matching stops.txt after normalising', sm, 'raw match', sid.filter(s => stops.has(s)).length);
const cs: Record<string, number> = {};
for (const v of veh) cs[String(v.currentStatus)] = (cs[String(v.currentStatus)] ?? 0) + 1;
console.log('current_status', cs);
const now = Number(feed.header.timestamp);
const ages = veh.map(v => now - Number(v.timestamp)).sort((a, b) => a - b);
const q = (p: number) => ages[Math.floor(p * (ages.length - 1))];
console.log('timestamp age vs header (s) min/p50/p90/max', q(0), q(.5), q(.9), q(1), 'header age vs wallclock', Math.round(Date.now() / 1000 - now));
const rtype: Record<string, number> = {};
for (const v of veh) { const k = String(v.trip?.scheduleRelationship); rtype[k] = (rtype[k] ?? 0) + 1; }
console.log('schedule_relationship', rtype);
