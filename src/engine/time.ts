import type { Bundle } from '../../shared/bundle-format';

const DAY_MS = 86400e3;

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** Start of a GTFS service day: local noon minus 12 h (DST-safe). */
export function serviceDayStartMs(date: string): number {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d, 12, 0, 0, 0).getTime() - 12 * 3600e3;
}

/** YYYY-MM-DD in the phone's local time. */
export function localDate(ms: number): string {
  const dt = new Date(ms);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Day index of `date` in the bundle; -1 / >= days when outside. */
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
