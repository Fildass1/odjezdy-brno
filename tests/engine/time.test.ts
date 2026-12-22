import { addDays, coverage, dayIndex, isStale, localDate, pragueClock, serviceDayStartMs } from '@/engine/time';
import { at, bundleFrom } from './fixture';

describe('time', () => {
  it('service day starts at local noon minus 12 h (DST start)', () => {
    expect(serviceDayStartMs('2026-03-29') + 8 * 3600e3).toBe(Date.parse('2026-03-29T06:00:00Z'));
  });
  it('service day starts at local noon minus 12 h (DST end)', () => {
    expect(serviceDayStartMs('2026-10-25') + 8 * 3600e3).toBe(Date.parse('2026-10-25T07:00:00Z'));
  });
  it('localDate uses the calendar day in Prague', () => {
    expect(localDate(Date.parse('2026-12-18T23:30:00Z'))).toBe('2026-12-19');
  });
  it('addDays crosses month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });
  it('dayIndex is relative to startDate and may fall outside', () => {
    const b = bundleFrom('2026-12-01', 10);
    expect(dayIndex(b, '2026-12-01')).toBe(0);
    expect(dayIndex(b, '2026-12-10')).toBe(9);
    expect(dayIndex(b, '2026-11-30')).toBe(-1);
    expect(dayIndex(b, '2026-12-11')).toBe(10);
  });
  it('coverage is expired once today is past the bundle window', () => {
    expect(coverage(bundleFrom('2026-12-01', 10), Date.parse('2026-12-19T10:00:00Z'))).toBe('expired');
    expect(coverage(bundleFrom('2026-12-01', 30), Date.parse('2026-12-19T10:00:00Z'))).toBe('ok');
  });
  it('coverage is expired before the first day of the bundle window', () => {
    const later = bundleFrom('2026-12-20', 10);
    expect(coverage(later, Date.parse('2026-12-19T22:59:00Z'))).toBe('expired'); // 23:59 local on 12-19
    expect(coverage(later, Date.parse('2026-12-19T23:00:00Z'))).toBe('ok'); // 00:00 local on 12-20
  });
  it('matches the Europe/Prague time zone database, summer time switches included', () => {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Prague',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const check = (ms: number) => {
      const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));
      const c = pragueClock(ms);
      expect([localDate(ms), c.hours, c.minutes]).toEqual([
        `${p.year}-${p.month}-${p.day}`,
        Number(p.hour),
        Number(p.minute),
      ]);
    };
    for (let ms = Date.parse('2026-01-01T00:30:00Z'); ms < Date.parse('2030-01-01T00:00:00Z'); ms += 13 * 3600e3)
      check(ms);
    for (const t of ['2026-03-29T00:59:00Z', '2026-03-29T01:00:00Z', '2026-10-25T00:59:00Z', '2026-10-25T01:00:00Z'])
      check(Date.parse(t));
  });
});

describe('isStale', () => {
  const b = bundleFrom('2026-12-01', 60);

  it('is false up to 21 days after the start date', () => {
    expect(isStale(b, at('2026-12-01', '12:00'))).toBe(false);
    expect(isStale(b, at('2026-12-22', '23:59'))).toBe(false);
  });

  it('is true from the 22nd day, counted in Prague time', () => {
    expect(isStale(b, at('2026-12-23', '00:00'))).toBe(true);
  });

  it('is false before the start date', () => {
    expect(isStale(b, at('2026-11-01', '12:00'))).toBe(false);
  });
});
