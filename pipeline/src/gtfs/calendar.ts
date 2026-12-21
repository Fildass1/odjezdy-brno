import type { Row } from './read';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

// A GTFS date is YYYYMMDD and must name an existing day.
function checkDate(value: string | undefined, what: string): void {
  const iso = /^\d{8}$/.test(value ?? '') ? value!.replace(/(....)(..)(..)/, '$1-$2-$3') : '';
  const day = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== iso) {
    throw new Error(`${what}: malformed or missing date "${value ?? ''}"`);
  }
}

// Turns calendar.txt and calendar_dates.txt rows into one mask per service_id: character i is '1'
// when the service runs on startDate (YYYY-MM-DD) + i days.
export function expandServices(
  calendar: Row[],
  calendarDates: Row[],
  startDate: string,
  days: number,
): Map<string, string> {
  // UTC arithmetic: these are calendar days, so daylight saving must not shift them.
  const window = Array.from({ length: days }, (_, i) => {
    const day = new Date(`${startDate}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + i);
    return { date: day.toISOString().slice(0, 10).replaceAll('-', ''), weekday: WEEKDAYS[day.getUTCDay()] };
  });
  const dayIndex = new Map(window.map((day, i) => [day.date, i]));

  const masks = new Map<string, string[]>();
  for (const row of calendar) {
    const id = row.service_id;
    if (!id) throw new Error('calendar.txt: row without service_id');
    if (masks.has(id)) throw new Error(`calendar.txt: service ${id} is listed twice`);
    for (const weekday of WEEKDAYS) {
      if (row[weekday] !== '0' && row[weekday] !== '1') {
        throw new Error(`calendar.txt: service ${id} has no valid ${weekday} column`);
      }
    }
    checkDate(row.start_date, `calendar.txt: service ${id}, start_date`);
    checkDate(row.end_date, `calendar.txt: service ${id}, end_date`);
    masks.set(
      row.service_id,
      window.map(({ date, weekday }) =>
        row[weekday] === '1' && date >= row.start_date && date <= row.end_date ? '1' : '0',
      ),
    );
  }

  // Exceptions come second, so they override the weekly pattern.
  for (const { service_id, date, exception_type } of calendarDates) {
    if (exception_type !== '1' && exception_type !== '2') {
      throw new Error(`Unknown exception_type "${exception_type}" for service ${service_id} on ${date}`);
    }
    if (!service_id) throw new Error('calendar_dates.txt: row without service_id');
    checkDate(date, `calendar_dates.txt: service ${service_id}, date`);
    let mask = masks.get(service_id);
    if (!mask) masks.set(service_id, (mask = Array<string>(days).fill('0')));
    const i = dayIndex.get(date);
    if (i !== undefined) mask[i] = exception_type === '1' ? '1' : '0';
  }

  return new Map([...masks].map(([id, mask]) => [id, mask.join('')]));
}
