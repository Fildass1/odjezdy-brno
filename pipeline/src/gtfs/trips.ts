import { readRows } from './read';

// Maps trip_id to its route and service, from trips.txt. Throws, naming the trip, on a row it cannot map.
export async function loadTrips(feedDir: string): Promise<Map<string, { routeId: string; serviceId: string }>> {
  const trips = new Map<string, { routeId: string; serviceId: string }>();
  for await (const { trip_id, route_id, service_id } of readRows(feedDir, 'trips.txt')) {
    if (!trip_id) throw new Error(`trips.txt: row without trip_id (route ${route_id}, service ${service_id})`);
    if (!route_id) throw new Error(`trips.txt: trip ${trip_id} has no route_id`);
    if (!service_id) throw new Error(`trips.txt: trip ${trip_id} has no service_id`);
    if (trips.has(trip_id)) throw new Error(`trips.txt: trip ${trip_id} is listed twice`);
    trips.set(trip_id, { routeId: route_id, serviceId: service_id });
  }
  return trips;
}
