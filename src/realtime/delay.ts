import type { Bundle } from '../../contracts/timetable';
import type { DelayMap, TripDelay } from '../engine/rows';
import { addDays, dayIndex, localDate, serviceDayStartMs } from '../engine/time';
import { isFresh, normalizeStopId, type RtSnapshot, type Vehicle } from './decode';

const STOPPED_AT = 1;
/** A report further than this from every run of its trip belongs to none of them. */
const MAX_RUN_OFFSET_S = 3 * 3600;
const MAX_LATE_MIN = 60;
const MAX_EARLY_MIN = 10;

/** The run of a trip a report belongs to: the service date whose time at this call is closest to the report. */
function closestRun(b: Bundle, trip: number, offsetS: number, timestamp: number, nowMs: number) {
  const today = localDate(nowMs);
  let best: { serviceDate: string; scheduledS: number } | null = null;
  for (const serviceDate of [addDays(today, -1), today]) {
    // A day outside the timetable has no character in the mask, so it never reads as running.
    if (b.services[b.trips.service[trip]!]![dayIndex(b, serviceDate)] !== '1') continue;
    const scheduledS = serviceDayStartMs(serviceDate) / 1000 + b.trips.start[trip]! + offsetS;
    if (!best || Math.abs(timestamp - scheduledS) < Math.abs(timestamp - best.scheduledS)) {
      best = { serviceDate, scheduledS };
    }
  }
  return best && Math.abs(timestamp - best.scheduledS) <= MAX_RUN_OFFSET_S ? best : null;
}

/** The delay one vehicle shows for its trip; null whenever it cannot be told for sure. */
function vehicleDelay(b: Bundle, v: Vehicle, trip: number, nowMs: number): TripDelay | null {
  if (v.stopId === null || v.status === null || !isFresh(v, nowMs / 1000)) return null;
  const pattern = b.patterns.find((p) => trip >= p.tripStart && trip < p.tripStart + p.tripCount)!;
  const stopId = normalizeStopId(v.stopId);
  const calls = pattern.platforms.flatMap((platform, i) => (b.platforms[platform]!.id === stopId ? [i] : []));
  const [position] = calls;
  // A loop calls twice at one platform, and the report does not say which call it means.
  if (position === undefined || calls.length > 1) return null;

  const run = closestRun(b, trip, pattern.offsets[position]!, v.timestamp, nowMs);
  if (!run) return null;
  const lateS = v.timestamp - run.scheduledS;
  const stopped = v.status === STOPPED_AT;
  // On the way to a stop, the time already passed is only the least it can be late.
  if (!stopped && lateS <= 0) return null;
  const minutes = Math.trunc(lateS / 60);
  if (minutes === 0 || minutes > MAX_LATE_MIN || minutes < -MAX_EARLY_MIN) return null;
  // A vehicle at its first stop ahead of time is waiting to leave, not running early.
  if (minutes < 0 && position === 0) return null;
  return { serviceDate: run.serviceDate, fromPosition: position, delaySec: minutes * 60 };
}

const sameDelay = (a: TripDelay, c: TripDelay) =>
  a.serviceDate === c.serviceDate && a.fromPosition === c.fromPosition && a.delaySec === c.delaySec;

/** How late or early each trip runs, from the vehicle positions; a trip with any doubt has no entry. */
export function estimateDelays(
  b: Bundle,
  snap: RtSnapshot,
  tripIndex: ReadonlyMap<string, number>,
  nowMs: number,
): DelayMap {
  const delays = new Map<number, TripDelay>();
  const disputed = new Set<number>(); // trips two vehicles report differently
  for (const v of snap.vehicles) {
    const trip = tripIndex.get(v.tripId);
    if (trip === undefined || disputed.has(trip)) continue;
    const delay = vehicleDelay(b, v, trip, nowMs);
    if (!delay) continue;
    const known = delays.get(trip);
    if (known && !sameDelay(known, delay)) {
      delays.delete(trip);
      disputed.add(trip);
    } else delays.set(trip, delay);
  }
  return delays;
}
