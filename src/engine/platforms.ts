import type { Platform } from '../../contracts/timetable';

/** Whether passengers can board anywhere at this platform; arrival-only platforms are not shown. */
export function isBoardable(platform: Platform): boolean {
  return platform.stops.length > 0;
}
