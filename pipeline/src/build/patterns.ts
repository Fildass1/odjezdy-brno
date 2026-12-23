import { compare } from '../compare';
import { readRows } from '../gtfs/read';
import { groupKey, inArea, type Stop } from './stops';

/** A trip the bundle keeps: what is known before its stop times are read. */
export interface TripInfo {
  route: number;
  service: number;
}

/** A pattern before platform indices exist; `trips` are sorted by start. */
export interface PatternDraft {
  route: number;
  headsign: string;
  stopIds: string[];
  offsets: number[];
  boardable: boolean[];
  trips: { id: string; service: number; start: number }[];
}

interface Call {
  sequence: number;
  stopId: string;
  departure: string;
  noPickup: boolean;
}
interface Visit {
  calls: Call[]; // only the calls inside the area
  lastSequence: number;
  lastStopId: string;
  otherSequence: number; // last call in a stop group other than that of lastStopId
}

function seconds(time: string, trip: string): number {
  const match = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(time);
  if (!match) throw new Error(`stop_times.txt: trip ${trip} has a malformed departure_time "${time}"`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

// The real feed has none; more than this share means stop_times.txt is incomplete.
const MAX_WITHOUT_STOP_TIMES = 0.001;

// Streams stop_times.txt and groups the kept trips into patterns, trimmed to the area. `known` holds every
// trip_id of trips.txt, `wanted` the trips to keep. Patterns with nowhere to board are left out.
export async function buildPatterns(
  feedDir: string,
  stops: Map<string, Stop>,
  known: ReadonlyMap<string, unknown>,
  wanted: ReadonlyMap<string, TripInfo>,
): Promise<PatternDraft[]> {
  const visits = new Map<string, Visit>();
  type Column = 'trip_id' | 'stop_id' | 'stop_sequence' | 'departure_time' | 'pickup_type';
  for await (const row of readRows<Column>(feedDir, 'stop_times.txt')) {
    const { trip_id: trip, stop_id: stopId } = row;
    if (!known.has(trip)) throw new Error(`stop_times.txt: trip ${trip} is not in trips.txt`);
    if (!wanted.has(trip)) continue;
    const stop = stops.get(stopId);
    if (!stop) throw new Error(`stop_times.txt: trip ${trip} uses stop ${stopId}, which is not in stops.txt`);
    const sequence = Number(row.stop_sequence || NaN);
    if (!Number.isInteger(sequence)) throw new Error(`stop_times.txt: trip ${trip} has no valid stop_sequence`);

    let visit = visits.get(trip);
    if (!visit) visits.set(trip, (visit = { calls: [], lastSequence: -1, lastStopId: '', otherSequence: -1 }));
    // Rows may come in any order, and calls outside the area count too.
    const newGroup = visit.lastStopId !== '' && groupKey(stop) !== groupKey(stops.get(visit.lastStopId)!);
    if (sequence > visit.lastSequence) {
      if (newGroup) visit.otherSequence = visit.lastSequence;
      visit.lastSequence = sequence;
      visit.lastStopId = stopId;
    } else if (newGroup && sequence > visit.otherSequence) {
      visit.otherSequence = sequence;
    }
    if (inArea(stop)) {
      visit.calls.push({ sequence, stopId, departure: row.departure_time, noPickup: row.pickup_type === '1' });
    }
  }

  const missing = [...wanted.keys()].filter((id) => !visits.has(id));
  if (missing.length > wanted.size * MAX_WITHOUT_STOP_TIMES) {
    throw new Error(
      `stop_times.txt: ${missing.length} of ${wanted.size} trips have no stop times, e.g. ${missing.slice(0, 3).join(', ')}`,
    );
  }

  const patterns = new Map<string, PatternDraft>();
  for (const [id, { calls, lastStopId, otherSequence }] of visits) {
    if (calls.length === 0) continue;
    calls.sort((a, b) => a.sequence - b.sequence);
    // Where only the final stop group of the full trip is still to come, there is nowhere to ride to
    // (this covers the final stop itself); where the area trims a trip, it goes on.
    const boardable = calls.map((c) => !c.noPickup && c.sequence <= otherSequence);
    if (!boardable.includes(true)) continue;

    const times = calls.map((c) => seconds(c.departure, id));
    const start = times[0]!; // there are calls, see above
    const { route, service } = wanted.get(id)!;
    const pattern = {
      route,
      headsign: stops.get(lastStopId)!.name,
      stopIds: calls.map((c) => c.stopId),
      offsets: times.map((t) => t - start),
      boardable,
    };
    const key = JSON.stringify(Object.values(pattern));
    let draft = patterns.get(key);
    if (!draft) patterns.set(key, (draft = { ...pattern, trips: [] }));
    draft.trips.push({ id, service, start });
  }

  // Sorted so that the same feed always gives the same bundle, whatever its row order.
  return [...patterns]
    .sort(([a, x], [b, y]) => x.route - y.route || compare(x.headsign, y.headsign) || compare(a, b))
    .map(([, draft]) => {
      draft.trips.sort((a, b) => a.start - b.start || compare(a.id, b.id));
      return draft;
    });
}
