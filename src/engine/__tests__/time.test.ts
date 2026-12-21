import { addDays, coverage, dayIndex, localDate, serviceDayStartMs } from '../time';
import { bundleFrom } from './fixture';

describe('time', () => {
  it('service day starts at local noon minus 12 h (DST start)', () => {
    expect(serviceDayStartMs('2026-03-29') + 8 * 3600e3).toBe(Date.parse('2026-03-29T06:00:00Z'));
  });
  it('service day starts at local noon minus 12 h (DST end)', () => {
    expect(serviceDayStartMs('2026-10-25') + 8 * 3600e3).toBe(Date.parse('2026-10-25T07:00:00Z'));
  });
  it('localDate uses the local calendar day', () => {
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
});
