import { clockLabel, minutesLabel, nextAtLabel, plusLabel } from '../format';
import type { TimedDeparture } from '../../engine/rows';
import { at } from '../../engine/__tests__/fixture';

const D = '2026-12-16';
const dep = (expectedMs: number) => ({ expectedMs }) as TimedDeparture;

describe('format', () => {
  it('nextAtLabel uses "ve" before hours 2-4, 12-14, 20-23', () => {
    expect(nextAtLabel(at(D, '04:32'))).toBe('další spoj ve 4:32');
    expect(nextAtLabel(at(D, '05:10'))).toBe('další spoj v 5:10');
    expect(nextAtLabel(at(D, '22:05'))).toBe('další spoj ve 22:05');
    for (const h of [2, 3, 4, 12, 13, 14, 20, 21, 22, 23]) {
      expect(nextAtLabel(at(D, `${String(h).padStart(2, '0')}:00`))).toBe(`další spoj ve ${h}:00`);
    }
    for (const h of [0, 1, 5, 6, 7, 8, 9, 10, 11, 15, 16, 17, 18, 19]) {
      expect(nextAtLabel(at(D, `${String(h).padStart(2, '0')}:00`))).toBe(`další spoj v ${h}:00`);
    }
  });

  it('clockLabel has no leading zero on hours', () => {
    expect(clockLabel(at(D, '07:43'))).toBe('7:43');
    expect(clockLabel(at(D, '00:05'))).toBe('0:05');
  });

  it('minutesLabel', () => {
    const now = at(D, '08:00');
    expect(minutesLabel(now + 30e3, now)).toBe('teď');
    expect(minutesLabel(now - 20e3, now)).toBe('teď');
    expect(minutesLabel(now + 60e3, now)).toBe('1 min');
    expect(minutesLabel(now + 5 * 60e3 + 59e3, now)).toBe('5 min');
  });

  it('plusLabel', () => {
    const now = at(D, '08:00');
    expect(plusLabel(dep(now + 9 * 60e3), now)).toBe('+9');
    expect(plusLabel(dep(now + 9 * 60e3 + 59e3), now)).toBe('+9');
    expect(plusLabel(null, now)).toBe('');
  });
  it('clock labels are in Prague time whatever zone the phone is set to', () => {
    expect(clockLabel(Date.parse('2026-12-16T07:43:00Z'))).toBe('8:43');
    expect(clockLabel(Date.parse('2026-07-16T07:43:00Z'))).toBe('9:43');
    expect(nextAtLabel(Date.parse('2026-12-16T03:32:00Z'))).toBe('další spoj ve 4:32');
  });
});
