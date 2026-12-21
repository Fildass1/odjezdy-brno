import type { Row } from './read';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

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
    let mask = masks.get(service_id);
    if (!mask) masks.set(service_id, (mask = Array<string>(days).fill('0')));
    const i = dayIndex.get(date);
    if (i !== undefined) mask[i] = exception_type === '1' ? '1' : '0';
  }

  return new Map([...masks].map(([id, mask]) => [id, mask.join('')]));
}
