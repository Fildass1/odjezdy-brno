import { render, screen } from '@testing-library/react-native';
import Home from '@/app/index';
import StopDetail from '@/app/stop/[platformId]';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { buildRows, type DelayMap, type Row } from '@/engine/rows';
import { useDelays, useLiveStatus } from '@/realtime/RealtimeContext';
import { DepartureRow } from '@/ui/DepartureRow';
import { DetailLineRow } from '@/ui/DetailLineRow';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';
import { bundleState, favouritesState } from '../data/hookStates';
import { at, makeBundle } from '../engine/fixture';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useLocalSearchParams: () => ({ platformId: 'U1Z1' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/data/BundleContext');
jest.mock('@/data/favourites');
jest.mock('@/realtime/RealtimeContext');
jest.mock('@/ui/useLocation');
jest.mock('@/ui/useNow');

const RED = '#d4232b';
const STRUCK = { textDecorationLine: 'line-through', color: RED } as const;
const D = '2026-12-16';
const b = makeBundle();

/** Trip t0 (tram 4, 8:00 at U1Z1) running `delaySec` late. */
const delayed = (delaySec: number): DelayMap => new Map([[0, { serviceDate: D, fromPosition: 0, delaySec }]]);

const tramRow = (now: number, delays?: DelayMap): Row => buildRows(b, [0], now, delays).find((r) => r.route === 0)!;

async function renderRow(hhmm: string, delaySec?: number) {
  const now = at(D, hhmm);
  const row = tramRow(now, delaySec === undefined ? undefined : delayed(delaySec));
  await render(<DepartureRow row={row} bundle={b} now={now} />);
}

it('a delayed row shows the scheduled time struck through in red, the corrected time and minutes (AC5)', async () => {
  await renderRow('07:58', 120);
  expect(screen.getByText('8:00')).toHaveStyle(STRUCK);
  expect(screen.getByText('8:02')).not.toHaveStyle({ textDecorationLine: 'line-through' });
  expect(screen.getByText('4 min')).toBeTruthy();
  expect(
    screen.getByLabelText(
      'Tramvaj 4 směr Králové Pole, za 4 minuty, zpoždění o 2 minuty, podle jízdního řádu 8:00, další za 32 minut',
    ),
  ).toBeTruthy();
});

it('an early row says so in words', async () => {
  await renderRow('07:55', -60);
  expect(screen.getByText('8:00')).toHaveStyle(STRUCK);
  expect(screen.getByText('7:59')).toBeTruthy();
  expect(screen.getByLabelText(/za 4 minuty, o 1 minutu dříve, podle jízdního řádu 8:00/)).toBeTruthy();
});

it('a delayed row over an hour away strikes the scheduled time next to the corrected one', async () => {
  await renderRow('06:00', 300);
  expect(screen.getByText('8:00')).toHaveStyle(STRUCK);
  expect(screen.getByText('další spoj v 8:05')).toBeTruthy();
  expect(screen.queryByText('8:05')).toBeNull(); // not said twice
  expect(screen.getByLabelText(/další spoj v 8:05, zpoždění o 5 minut, podle jízdního řádu 8:00$/)).toBeTruthy();
});

it('no delay -> plain time, no strike-through and nothing about a delay', async () => {
  await renderRow('07:58');
  expect(screen.getByText('2 min')).toBeTruthy();
  expect(screen.queryByText('8:00')).toBeNull();
  expect(screen.queryByLabelText(/zpoždění|dříve/)).toBeNull();
});

it('a detail line shows every delayed departure with both times, and says which', async () => {
  const now = at(D, '07:58');
  const departures = [
    { scheduledMs: at(D, '08:00'), expectedMs: at(D, '08:02'), delaySec: 120 },
    { scheduledMs: at(D, '08:30'), expectedMs: at(D, '08:30'), delaySec: null },
    { scheduledMs: at(D, '09:30'), expectedMs: at(D, '09:35'), delaySec: 300 },
  ];
  await render(<DetailLineRow route={b.routes[0]!} headsign="Králové Pole" departures={departures} now={now} />);
  expect(screen.getByText('4 · 32 min · 9:35')).toBeTruthy();
  expect(screen.getByText('8:00')).toHaveStyle(STRUCK);
  expect(screen.getByText('8:02')).toBeTruthy();
  expect(screen.getByText('9:30')).toHaveStyle(STRUCK);
  expect(screen.getByText('9:35')).toBeTruthy();
  expect(screen.queryByText('8:30')).toBeNull();
  expect(
    screen.getByLabelText(
      'Tramvaj 4 směr Králové Pole, za 4 minuty, zpoždění o 2 minuty, podle jízdního řádu 8:00, ' +
        'další odjezdy: 32 min · 9:35, zpoždění o 5 minut, podle jízdního řádu 9:30',
    ),
  ).toBeTruthy();
});

describe('the screens pass the delays on', () => {
  beforeEach(() => {
    const card = { id: 'c1', name: 'Do školy', platformIds: ['U1Z1'] };
    jest.mocked(useBundle).mockReturnValue(bundleState({ bundle: b }));
    jest.mocked(useFavourites).mockReturnValue(favouritesState({ cards: [card], favouritedIds: new Set(['U1Z1']) }));
    jest.mocked(useLocation).mockReturnValue({ status: 'denied', coords: null });
    jest.mocked(useNow).mockReturnValue(at(D, '08:01'));
    jest.mocked(useLiveStatus).mockReturnValue({ live: true, updatedAt: at(D, '08:01') });
    jest.mocked(useDelays).mockReturnValue(delayed(180));
  });

  it.each([
    ['the main screen', Home],
    ['the stop detail', StopDetail],
  ])('%s shows a late departure whose scheduled time has passed', async (_, Screen) => {
    await render(<Screen />);
    expect(screen.getByText('8:00')).toHaveStyle(STRUCK);
    expect(screen.getByText('8:03')).toBeTruthy();
  });
});
