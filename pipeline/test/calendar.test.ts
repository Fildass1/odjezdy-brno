import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type CalendarDateRow, type CalendarRow, expandServices } from '../src/gtfs/calendar';
import { readRows, type Row } from '../src/gtfs/read';

const NO_DAYS = { monday: '0', tuesday: '0', wednesday: '0', thursday: '0', friday: '0', saturday: '0', sunday: '0' };
const service = (id: string, days: Partial<typeof NO_DAYS>, start = '20261201', end = '20261231'): CalendarRow => ({
  service_id: id,
  ...NO_DAYS,
  ...days,
  start_date: start,
  end_date: end,
});
const exception = (id: string, date: string, type: string): CalendarDateRow => ({
  service_id: id,
  date,
  exception_type: type,
});

describe('expandServices', () => {
  it('applies weekday flags within the date range', () => {
    const m = expandServices([service('SAT', { saturday: '1' })], [], '2026-12-19', 3);
    expect(m.get('SAT')).toBe('100'); // 19 Sat, 20 Sun, 21 Mon
  });

  it('includes start_date and end_date and nothing outside them', () => {
    const all = { monday: '1', tuesday: '1', wednesday: '1', thursday: '1', friday: '1', saturday: '1', sunday: '1' };
    const m = expandServices([service('D', all, '20261220', '20261222')], [], '2026-12-19', 5);
    expect(m.get('D')).toBe('01110');
  });

  it('calendar_dates exception_type 2 removes and 1 adds a day', () => {
    const calendar = [
      service('WD', { monday: '1', tuesday: '1', wednesday: '1', thursday: '1', friday: '1' }),
      service('SUN', { sunday: '1' }),
    ];
    const dates = [exception('WD', '20261224', '2'), exception('SUN', '20261224', '1')];
    const m = expandServices(calendar, dates, '2026-12-23', 3); // Wed, Thu, Fri
    expect(m.get('WD')).toBe('101');
    expect(m.get('SUN')).toBe('010');
  });

  it('supports services defined only in calendar_dates', () => {
    const m = expandServices([], [exception('X', '20261220', '1')], '2026-12-19', 3);
    expect(m.get('X')).toBe('010');
  });

  it('ignores exceptions outside the window', () => {
    const dates = [exception('X', '20261218', '1'), exception('X', '20261222', '1')];
    const m = expandServices([], dates, '2026-12-19', 3);
    expect(m.get('X')).toBe('000');
  });

  it('keeps one character per calendar day across the DST changes and the new year', () => {
    const dates = [exception('X', '20270329', '1'), exception('Y', '20270101', '1')];
    expect(expandServices([], dates, '2027-03-27', 4).get('X')).toBe('0010');
    expect(expandServices([], dates, '2026-12-31', 3).get('Y')).toBe('010');
  });

  it('rejects an unknown exception_type', () => {
    expect(() => expandServices([], [exception('X', '20261220', '3')], '2026-12-19', 3)).toThrow(/exception_type.*X/);
  });

  it.each(['monday', 'sunday', 'start_date', 'end_date'])('names the service whose %s column is missing', (column) => {
    const row = service('BAD', {});
    delete (row as Row)[column];
    expect(() => expandServices([row], [], '2026-12-19', 3)).toThrow(new RegExp(`BAD.*${column}`));
  });

  it('rejects a calendar row without service_id', () => {
    const row = service('', {});
    expect(() => expandServices([row], [], '2026-12-19', 3)).toThrow(/service_id/);
  });

  it.each(['2026-12-01', '2026121', '20261301', '20260230', ''])(
    'names the service with the malformed date "%s"',
    (date) => {
      const calendar = [service('BAD', {}, date)];
      expect(() => expandServices(calendar, [], '2026-12-19', 3)).toThrow(/BAD.*start_date/);
      expect(() => expandServices([service('BAD', {}, '20261201', date)], [], '2026-12-19', 3)).toThrow(
        /BAD.*end_date/,
      );
      expect(() => expandServices([], [exception('BAD', date, '1')], '2026-12-19', 3)).toThrow(/BAD.*date/);
    },
  );

  it('names a service listed twice in calendar.txt', () => {
    const rows = [service('DUP', { monday: '1' }), service('DUP', { sunday: '1' })];
    expect(() => expandServices(rows, [], '2026-12-19', 3)).toThrow(/DUP.*twice/);
  });

  it('works on rows read from the feed files', async () => {
    const dir = fileURLToPath(new URL('./fixtures/mini-gtfs', import.meta.url));
    const all = async <T extends Row>(file: string) => {
      const rows: T[] = [];
      for await (const row of readRows(dir, file)) rows.push(row as T);
      return rows;
    };
    const m = expandServices(
      await all<CalendarRow>('calendar.txt'),
      await all<CalendarDateRow>('calendar_dates.txt'),
      '2026-12-24',
      3,
    );
    expect(Object.fromEntries(m)).toEqual({ '1': '010', '2': '001', '3': '100', '4': '001' });
  });
});
