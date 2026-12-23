import { buildDetail } from '@/engine/detail';
import { at, makeBundle } from './fixture';

const b = makeBundle();

describe('buildDetail', () => {
  it('groups by platform, every route+headsign present, next 3 each, none-state lines kept with next = []', () => {
    // AC8
    const secs = buildDetail(b, 0, at('2026-12-19', '09:00'));
    expect(secs.map((s) => [s.platform, s.dir])).toEqual([
      [0, 'Králové Pole / Lesná'],
      [1, 'Modřice'],
    ]);
    // platform 0 on Saturday 09:00: tram has 10:00, trolley none -> kept last with next = []
    expect(secs[0]!.lines.map((l) => [l.route, l.next.length])).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(secs[1]!.lines.map((l) => l.next.map((n) => n.expectedMs))).toEqual([
      [at('2026-12-19', '11:00'), at('2026-12-20', '04:32'), at('2026-12-20', '11:00')],
    ]);
  });
  it('caps each line at 3 departures and sorts lines by next departure', () => {
    const [s0] = buildDetail(b, 0, at('2026-12-16', '04:00'));
    expect(s0!.lines.map((l) => [l.route, l.next.length])).toEqual([
      [0, 3],
      [1, 3],
    ]);
    expect(s0!.lines[0]!.next.map((n) => n.expectedMs)).toEqual([
      at('2026-12-16', '08:00'),
      at('2026-12-16', '08:30'),
      at('2026-12-16', '09:30'),
    ]);
  });
  it('applies delays to the lines', () => {
    const delays = new Map([[0, { serviceDate: '2026-12-16', fromPosition: 0, delaySec: 900 }]]);
    const [s0] = buildDetail(b, 0, at('2026-12-16', '07:55'), delays);
    expect(s0!.lines.map((l) => l.route)).toEqual([1, 0]); // trolley 08:10 now before delayed tram 08:15
  });
  it('lists every platform of the group, loop platform included', () => {
    const secs = buildDetail(b, 1, at('2026-12-16', '11:00'));
    expect(secs.map((s) => s.platform)).toEqual([2, 3, 4]);
    expect(secs[1]!.lines[0]!.next.slice(0, 2).map((n) => n.position)).toEqual([0, 2]); // both loop positions
  });
  it('an unknown group gives no sections instead of throwing', () => {
    expect(buildDetail(b, 99, at('2026-12-16', '11:00'))).toEqual([]);
  });
  it('leaves out a platform where nothing can be boarded (arrivals only)', () => {
    const c = makeBundle();
    c.platforms[2]!.stops = [];
    expect(buildDetail(c, 1, at('2026-12-16', '11:00')).map((s) => s.platform)).toEqual([3, 4]);
  });
});
