import type { RouteType } from '../../contracts/timetable';

// The GTFS route types the bundle keeps, by vehicle. Rail (2) is out of scope.
export const VEHICLES = { tram: 0, trolleybus: 800, bus: 3 } as const satisfies Record<string, RouteType>;
export type Vehicle = keyof typeof VEHICLES;
