import { fireEvent, render, screen } from '@testing-library/react-native';
import StopDetail from '@/app/stop/[platformId]';
import { useBundle } from '@/data/BundleContext';
import { useLiveStatus } from '@/realtime/RealtimeContext';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';
import type { Bundle } from '../../contracts/timetable';
import { at, makeBundle } from '../engine/fixture';
import { bundleState } from '../data/hookStates';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParam = 'U1Z1';
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => ({ platformId: mockParam }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/data/BundleContext');
jest.mock('@/realtime/RealtimeContext');
jest.mock('@/ui/useLocation');
jest.mock('@/ui/useNow');

function setup(
  opts: {
    bundle?: Bundle;
    now?: number;
    param?: string;
    coords?: { lat: number; lon: number };
    status?: 'expired';
    stale?: boolean;
    refresh?: () => void;
    updating?: boolean;
    updateFailed?: boolean;
    live?: boolean;
  } = {},
) {
  const {
    bundle = makeBundle(),
    now = at('2026-12-16', '07:58'),
    param = 'U1Z1',
    coords,
    live = false,
    ...timetable
  } = opts;
  jest.mocked(useLiveStatus).mockReturnValue({ live, updatedAt: live ? now - 120_000 : null });
  mockParam = param;
  jest.mocked(useBundle).mockReturnValue(bundleState({ ...timetable, bundle }));
  jest.mocked(useLocation).mockReturnValue(coords ? { status: 'granted', coords } : { status: 'denied', coords: null });
  jest.mocked(useNow).mockReturnValue(now);
}

beforeEach(() => mockBack.mockClear());

it('shows sections "Směr <dir>" per platform and each line with its next 3 times (AC8)', async () => {
  setup();
  await render(<StopDetail />);
  expect(screen.getByText('Směr Králové Pole / Lesná')).toBeTruthy();
  expect(screen.getByText('Směr Modřice')).toBeTruthy();
  expect(screen.getByText('→ Králové Pole')).toBeTruthy();
  expect(screen.getByText('→ Lesná')).toBeTruthy();
  expect(screen.getByText('→ Modřice')).toBeTruthy();
  expect(screen.getByText('2 · 32 min · 9:30')).toBeTruthy(); // 08:00, 08:30, and 09:30 is over an hour away
  expect(screen.getByLabelText(/^Tramvaj 4 směr Králové Pole, za 2 minuty/)).toBeTruthy();
});

it('a line with no departure in 36 h shows "dnes už nejede"', async () => {
  setup({ now: at('2026-12-19', '09:00') });
  await render(<StopDetail />);
  expect(screen.getByText('→ Lesná')).toBeTruthy();
  expect(screen.getByText('dnes už nejede')).toBeTruthy();
});

it('header shows group name and distance to the nearest platform when location is known', async () => {
  setup({ coords: { lat: 49.19 + 0.0018, lon: 16.61 } });
  await render(<StopDetail />);
  expect(screen.getByText('Hlavní')).toBeTruthy();
  expect(screen.getByText('200 m')).toBeTruthy();
});

it('the header says how old the real-time data is, or that there is none', async () => {
  setup({ live: true });
  const view = await render(<StopDetail />);
  expect(screen.getByText('aktualizováno před 2 min')).toBeTruthy();
  setup();
  await view.rerender(<StopDetail />);
  expect(screen.getByText('bez živých dat')).toBeTruthy();
});

it('no distance without a location', async () => {
  setup();
  await render(<StopDetail />);
  expect(screen.queryByText(/ m$/)).toBeNull();
});

it('any platform id of the stop opens the whole stop, and only boardable platforms are listed', async () => {
  const bundle = makeBundle();
  bundle.platforms[2]!.stops = []; // arrivals only
  setup({ bundle, param: 'U2Z1' });
  await render(<StopDetail />);
  expect(screen.getByText('Kruh')).toBeTruthy();
  expect(screen.queryByText('Směr Králové Pole')).toBeNull();
  expect(screen.getByText('Směr Bystrc (nástupiště 2)')).toBeTruthy();
  expect(screen.getByText('Směr Bystrc (nástupiště 3)')).toBeTruthy();
});

it('follows the platform id when a new timetable renumbers the groups', async () => {
  const bundle = makeBundle();
  bundle.groups.reverse();
  bundle.platforms.forEach((p) => (p.group = 1 - p.group));
  setup({ bundle });
  await render(<StopDetail />);
  expect(screen.getByText('Hlavní')).toBeTruthy();
});

it('says so when the stop is no longer in the timetable', async () => {
  setup({ param: 'U999Z1' });
  await render(<StopDetail />);
  expect(screen.getByText('Tato zastávka už v jízdním řádu není.')).toBeTruthy();
});

it('has a back button and a favourite star', async () => {
  setup();
  await render(<StopDetail />);
  expect(screen.getByTestId('fav-star')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Zpět'));
  expect(mockBack).toHaveBeenCalled();
});

it('warns when the timetable is out of date', async () => {
  setup({ status: 'expired' });
  await render(<StopDetail />);
  expect(screen.getByText('Jízdní řád je zastaralý - připoj se k internetu')).toBeTruthy();
});

it('warns about a stale timetable too, and tapping the warning checks for a new one', async () => {
  const refresh = jest.fn();
  setup({ stale: true, refresh });
  await render(<StopDetail />);
  await fireEvent.press(screen.getByText('Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné'));
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('does not ask for location permission', async () => {
  setup();
  await render(<StopDetail />);
  expect(useLocation).toHaveBeenCalledWith(false);
});

it.each([
  ['06:00', 'další spoj v 8:00 · 8:30 · 9:30'],
  ['06:59', 'další spoj v 8:00 · 8:30 · 9:30'],
])('a first departure over an hour away is announced as "další spoj" (%s)', async (now, text) => {
  setup({ now: at('2026-12-16', now) });
  await render(<StopDetail />);
  expect(screen.getByText(text)).toBeTruthy();
});

it('uses "ve" before the hours that need it', async () => {
  setup({ now: at('2026-12-16', '01:00'), param: 'U1Z2' });
  await render(<StopDetail />);
  expect(screen.getByText('další spoj ve 4:32 · 11:00 · 4:32')).toBeTruthy();
});

it('seen and spoken agree just over 60 minutes before the departure', async () => {
  setup({ now: at('2026-12-16', '07:00') - 30_000 }); // 60.5 min before 08:00
  await render(<StopDetail />);
  expect(screen.getByText('další spoj v 8:00 · 8:30 · 9:30')).toBeTruthy();
  expect(screen.getByLabelText(/^Tramvaj 4 směr Králové Pole, další spoj v 8:00/)).toBeTruthy();
});

it('exactly 60 minutes away is still minutes, seen and spoken', async () => {
  setup({ now: at('2026-12-16', '07:00') });
  await render(<StopDetail />);
  expect(screen.getByText('60 min · 8:30 · 9:30')).toBeTruthy();
  expect(screen.getByLabelText(/^Tramvaj 4 směr Králové Pole, za 60 minut/)).toBeTruthy();
});

it('a stop with nothing to board says so and offers no star', async () => {
  const bundle = makeBundle();
  for (const p of bundle.groups[0]!.platforms) bundle.platforms[p]!.stops = [];
  setup({ bundle });
  await render(<StopDetail />);
  expect(screen.getByText('Z této zastávky nic neodjíždí.')).toBeTruthy();
  expect(screen.queryByTestId('fav-star')).toBeNull();
});

it('the warning shows a running download', async () => {
  setup({ stale: true, updating: true });
  await render(<StopDetail />);
  expect(screen.getByText('Stahuji jízdní řád…')).toBeTruthy();
});
