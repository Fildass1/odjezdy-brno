// Calendar days only: everything is computed in UTC, so daylight saving never shifts a date.
const DAY_MS = 86400e3;

// A GTFS date (YYYYMMDD) as YYYY-MM-DD; other text comes back unchanged.
export function isoDate(yyyymmdd: string): string {
  return yyyymmdd.replace(/(....)(..)(..)/, '$1-$2-$3');
}

// Days since 1970-01-01 of a YYYY-MM-DD date; NaN when it cannot be parsed.
export function dayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

// The YYYY-MM-DD date of a day number.
export function isoDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

// The date `n` days after `date`.
export function addDays(date: string, n: number): string {
  return isoDay(dayNumber(date) + n);
}

// Day of the week of a YYYY-MM-DD date, 0 = Sunday.
export function weekdayIndex(date: string): number {
  return new Date(dayNumber(date) * DAY_MS).getUTCDay();
}
