import type { Bundle } from '../../contracts/timetable';

const DAY_MS = 86400e3;

function parts(date: string): [number, number, number] {
  const [y = NaN, m = NaN, d = NaN] = date.split('-').map(Number);
  return [y, m, d];
}

/** 01:00 UTC on the last Sunday of a month (0-based): when the EU switches summer time. */
function euSwitchMs(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month + 1, 0, 1));
  return last.getTime() - last.getUTCDay() * DAY_MS;
}

/**
 * Prague's UTC offset, from the EU summer-time rule. The phone's own zone is never used: the timetable is in
 * Prague time wherever the phone is. (Intl would do too, but is slow to call for every label.)
 */
function pragueOffsetMs(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const summer = ms >= euSwitchMs(year, 2) && ms < euSwitchMs(year, 9);
  return (summer ? 2 : 1) * 3600e3;
}

/** Start of a GTFS service day: Prague noon minus 12 h (DST-safe). */
export function serviceDayStartMs(date: string): number {
  const [y, m, d] = parts(date);
  const noonUtc = Date.UTC(y, m - 1, d, 12);
  return noonUtc - pragueOffsetMs(noonUtc) - 12 * 3600e3;
}

/** YYYY-MM-DD in Prague. */
export function localDate(ms: number): string {
  return new Date(ms + pragueOffsetMs(ms)).toISOString().slice(0, 10);
}

/** Wall-clock time in Prague. */
export function pragueClock(ms: number): { hours: number; minutes: number } {
  const d = new Date(ms + pragueOffsetMs(ms));
  return { hours: d.getUTCHours(), minutes: d.getUTCMinutes() };
}

/** The date `n` days after `date` (before it when `n` is negative), as YYYY-MM-DD. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Day index of `date` in the bundle; negative / >= days when outside. */
export function dayIndex(b: Bundle, date: string): number {
  const [y, m, d] = parts(date);
  const [sy, sm, sd] = parts(b.startDate);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(sy, sm - 1, sd)) / DAY_MS);
}

/** 'expired' whenever today (local) is outside the days the bundle covers, before or after. */
export function coverage(b: Bundle, nowMs: number): 'ok' | 'expired' {
  const idx = dayIndex(b, localDate(nowMs));
  return idx < 0 || idx >= b.days ? 'expired' : 'ok';
}

/**
 * Publishing keeps `startDate` at most about two weeks old, so an older one means the timetable is no longer
 * being updated, although its days may still cover today.
 */
const STALE_AFTER_DAYS = 21;

/** True when the bundle started more than STALE_AFTER_DAYS days before today (Prague). */
export function isStale(b: Bundle, nowMs: number): boolean {
  return dayIndex(b, localDate(nowMs)) > STALE_AFTER_DAYS;
}
