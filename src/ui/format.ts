import type { TimedDeparture } from '../engine/rows';
import { pragueClock } from '../engine/time';

const MIN = 60000;
const VE_HOURS = new Set([2, 3, 4, 12, 13, 14, 20, 21, 22, 23]);

/** "teď" when under a minute away (or just departed), else "N min". */
export function minutesLabel(expectedMs: number, nowMs: number): string {
  const diff = expectedMs - nowMs;
  return diff < MIN ? 'teď' : `${Math.floor(diff / MIN)} min`;
}

/** Prague time "7:43" (no leading zero on hours). */
export function clockLabel(ms: number): string {
  const { hours, minutes } = pragueClock(ms);
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

/** Czech "next departure at H:MM" text. */
export function nextAtLabel(ms: number): string {
  const prep = VE_HOURS.has(pragueClock(ms).hours) ? 've' : 'v';
  return `další spoj ${prep} ${clockLabel(ms)}`;
}

/** "+N" = whole minutes from now to the second departure; "" if there is none. */
export function plusLabel(second: TimedDeparture | null, nowMs: number): string {
  return second ? `+${Math.floor((second.expectedMs - nowMs) / MIN)}` : '';
}

/** "1 minutu" / "2 minuty" / "5 minut" for spoken labels. */
export function minutesSpoken(n: number): string {
  return `${n} ${n === 1 ? 'minutu' : n >= 2 && n <= 4 ? 'minuty' : 'minut'}`;
}

const VEHICLE: Record<number, string> = { 0: 'Tramvaj', 3: 'Autobus', 800: 'Trolejbus' };
/** Czech vehicle name for a route type; a generic word for "line" when the type is unknown. */
export const vehicleName = (type: number): string => VEHICLE[type] ?? 'Linka';
