// GTFS-RT vehicle positions, reduced to what delay estimation needs (field numbers from gtfs-realtime.proto).
import { asBytes, asText, asUint, readFields } from './pb';

export interface Vehicle {
  tripId: string;
  stopId: string | null; // as sent, zero-padded: see normalizeStopId
  status: 0 | 1 | 2 | null; // INCOMING_AT, STOPPED_AT, IN_TRANSIT_TO
  timestamp: number; // unix s, 0 when the feed gives none
}

export interface RtSnapshot {
  headerTimestamp: number; // unix s
  vehicles: Vehicle[]; // only those with a trip id that `keepTrip` accepted
  totalVehicles: number; // every vehicle in the feed
}

const FRESH_S = 120;

/** Decodes a FeedMessage; throws on malformed input or a feed without a header timestamp. */
export function decodeFeed(buf: Uint8Array, keepTrip: (tripId: string) => boolean): RtSnapshot {
  let headerTimestamp: number | null = null;
  const vehicles: Vehicle[] = [];
  let totalVehicles = 0;

  readFields(buf, (field, value) => {
    if (field === 1) {
      readFields(asBytes(value), (f, v) => {
        if (f === 3) headerTimestamp = asUint(v);
      });
    } else if (field === 2) {
      readFields(asBytes(value), (f, v) => {
        if (f !== 4) return;
        totalVehicles++;
        const vehicle = readVehicle(asBytes(v));
        if (vehicle.tripId && keepTrip(vehicle.tripId)) vehicles.push(vehicle);
      });
    }
  });

  if (headerTimestamp === null) throw new Error('Invalid protobuf: no feed header timestamp');
  return { headerTimestamp, vehicles, totalVehicles };
}

// One VehiclePosition; `tripId` is '' when it has none.
function readVehicle(buf: Uint8Array): Vehicle {
  const vehicle: Vehicle = { tripId: '', stopId: null, status: null, timestamp: 0 };
  readFields(buf, (field, value) => {
    if (field === 1) {
      readFields(asBytes(value), (f, v) => {
        if (f === 1) vehicle.tripId = asText(v);
      });
    } else if (field === 4) {
      const status = asUint(value);
      vehicle.status = status === 0 || status === 1 || status === 2 ? status : null;
    } else if (field === 5) {
      vehicle.timestamp = asUint(value);
    } else if (field === 7) {
      vehicle.stopId = asText(value) || null;
    }
  });
  return vehicle;
}

/** Turns a real-time stop id into the bundle's form: "U01233Z02" -> "U1233Z2". */
export function normalizeStopId(id: string): string {
  return id.replace(/^U0*(\d+)Z0*(\d+)$/, 'U$1Z$2');
}

/** Whether a vehicle reported recently enough to be believed. */
export function isFresh(vehicle: Vehicle, nowS: number): boolean {
  return nowS - vehicle.timestamp <= FRESH_S;
}

/**
 * Share of the fresh vehicles in `snap.vehicles` whose trip is in the bundle; 1 when there is none to judge by.
 * Only meaningful for a snapshot decoded without filtering by the bundle's trips.
 */
export function matchRatio(snap: RtSnapshot, tripIndex: ReadonlyMap<string, number>, nowS: number): number {
  const fresh = snap.vehicles.filter((v) => isFresh(v, nowS));
  return fresh.length === 0 ? 1 : fresh.filter((v) => tripIndex.has(v.tripId)).length / fresh.length;
}
