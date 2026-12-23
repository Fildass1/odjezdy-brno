import {
  clockLabel,
  directionLabels,
  inSpoken,
  leavingSpoken,
  lineSpoken,
  minutesLabel,
  nextAtLabel,
  noFavouritesHint,
  plusLabel,
  timesLabel,
} from '@/ui/format';
import type { TimedDeparture } from '@/engine/rows';
import { at } from '../engine/fixture';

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

describe('timesLabel', () => {
  const now = at(D, '08:00');
  const times = (...hhmm: string[]) =>
    timesLabel(
      hhmm.map((t) => at(D, t)),
      now,
    );
  it('lists minutes, with "teď" for an imminent departure', () => {
    expect(times('08:02', '08:09', '08:17')).toBe('2 · 9 · 17 min');
    expect(times('08:00', '08:09')).toBe('teď · 9 min');
    expect(times('08:00')).toBe('teď');
  });
  it('shows clock times for departures more than 60 minutes away', () => {
    expect(times('08:05', '09:00', '09:30')).toBe('5 · 60 min · 9:30');
    expect(times('10:00', '10:30')).toBe('10:00 · 10:30');
  });
});

it('direction labels stay unique, also when two stop numbers share a platform suffix', () => {
  const labels = directionLabels([
    { id: 'U1Z1', dir: 'A' },
    { id: 'U2Z1', dir: 'A' },
    { id: 'U1Z2', dir: 'A' },
    { id: 'U1Z3', dir: 'B' },
  ]);
  expect(labels).toEqual(['A (nástupiště U1Z1)', 'A (nástupiště U2Z1)', 'A (nástupiště 2)', 'B']);
});

it('spoken departure times: whole minutes, "odjíždí teď" under a minute', () => {
  const now = at(D, '08:00');
  expect(leavingSpoken(now + 59e3, now)).toBe('odjíždí teď');
  expect(leavingSpoken(now + 2 * 60e3 + 59e3, now)).toBe('za 2 minuty');
  expect(inSpoken(now + 30e3, now)).toBe('za 0 minut');
  expect(inSpoken(now + 60e3, now)).toBe('za 1 minutu');
});

it('asks to add a favourite only when there is none and loading did not fail', () => {
  expect(noFavouritesHint(true, null)).toBe('Přidej oblíbenou zastávku ☆');
  expect(noFavouritesHint(true, 'damaged')).toBe('Přidej oblíbenou zastávku ☆');
  expect(noFavouritesHint(true, 'load')).toBeNull();
  expect(noFavouritesHint(false, null)).toBeNull();
});

it('a line is spoken as its vehicle, number and direction', () => {
  expect(lineSpoken({ type: 0, name: '12' }, 'Komárov')).toBe('Tramvaj 12 směr Komárov');
});
