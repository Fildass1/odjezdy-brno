import { fireEvent, render, screen } from '@testing-library/react-native';
import Home from '@/app/index';
import { useBundle } from '@/data/BundleContext';
import { useFavourites } from '@/data/favourites';
import { cityBundle } from '../fixtures/cityBundle';
import { at as prague } from '../engine/fixture';
import { buildRows } from '@/engine/rows';
import { localDate } from '@/engine/time';
import { minutesLabel } from '@/ui/format';
import { useLiveStatus } from '@/realtime/RealtimeContext';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';
import { bundleState, favouritesState } from '../data/hookStates';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/data/BundleContext');
jest.mock('@/data/favourites');
jest.mock('@/realtime/RealtimeContext');
jest.mock('@/ui/useLocation');
jest.mock('@/ui/useNow');

/** Today h:mm in Prague. */
const at = (h: number, m = 0) => prague(localDate(Date.now()), `${h}:${m}`);
const SCHOOL = { id: 'c1', name: 'Do školy', platformIds: ['U1073Z1', 'U1121Z1'] };

function setup(opts: {
  cards?: (typeof SCHOOL)[];
  now?: number;
  loc?: ReturnType<typeof useLocation>;
  status?: 'ready' | 'expired';
  stale?: boolean;
  favError?: 'load' | 'save' | 'damaged' | 'outdated';
  refresh?: () => void;
  updating?: boolean;
  updateFailed?: boolean;
  nothingNewer?: boolean;
  appOutdated?: boolean;
  live?: boolean;
}) {
  const { cards = [], now, loc, favError, live = false, ...timetable } = opts;
  jest.mocked(useLiveStatus).mockReturnValue({ live, updatedAt: live ? (now ?? at(8)) : null });
  jest.mocked(useBundle).mockReturnValue(bundleState({ ...timetable, bundle: cityBundle }));
  jest
    .mocked(useFavourites)
    .mockReturnValue(
      favouritesState({ cards, favouritedIds: new Set(cards.flatMap((c) => c.platformIds)), error: favError ?? null }),
    );
  jest.mocked(useLocation).mockReturnValue(loc ?? { status: 'denied', coords: null });
  jest.mocked(useNow).mockReturnValue(now ?? at(8));
}

beforeEach(() => mockPush.mockClear());

it('renders favourite card "Do školy" with only the favourited platforms, one row per line+direction (AC2)', async () => {
  setup({ cards: [SCHOOL] });
  await render(<Home />);
  expect(screen.getByText(/Do školy/)).toBeTruthy();
  expect(screen.getAllByText(/Komárov/)).toHaveLength(2); // line 12 at Česká Z1 and Grohova Z1
  expect(screen.getAllByText(/Osová/)).toHaveLength(2);
  expect(screen.queryByText(/Technologický park/)).toBeNull(); // other direction not favourited
  expect(screen.queryByText(/Novolíšeňská/)).toBeNull();
});

it('multi-stop favourite card lists one stop after the other, soonest first within each (AC2)', async () => {
  const now = at(8, 1);
  setup({ cards: [SCHOOL], now });
  await render(<Home />);
  // Expected rows come from the engine per platform, independent of how the card groups them.
  const expected = [
    ['Česká', 'U1073Z1'],
    ['Grohova', 'U1121Z1'],
  ].map(([stop, id]) => {
    const rows = buildRows(cityBundle, [cityBundle.platforms.findIndex((p) => p.id === id)], now);
    return [
      stop,
      ...rows.flatMap((r) => [
        cityBundle.routes[r.route]!.name,
        `→ ${r.headsign}`,
        minutesLabel(r.first!.expectedMs, now),
      ]),
    ];
  });
  expect(expected[0]!.slice(1)).not.toEqual(expected[1]!.slice(1)); // the two stops must differ for this to prove anything
  const shown = screen
    .getAllByText(/^(Česká|Grohova)$|^→ |^\d+$|^\d+ min$|^teď$/)
    .map((n) => [n.props.children].flat().join(''));
  expect(shown).toEqual(expected.flat());
});

it('stops follow the order saved in the favourite card, not the soonest departure', async () => {
  setup({ cards: [{ ...SCHOOL, platformIds: ['U1121Z1', 'U1073Z1'] }], now: at(8, 1) });
  await render(<Home />);
  const names = screen.getAllByText(/^(Česká|Grohova)$/).map((n) => n.props.children);
  expect(names).toEqual(['Grohova', 'Česká']);
});

it('single-stop favourite card has no stop heading inside the card', async () => {
  setup({ cards: [{ ...SCHOOL, name: 'Domů', platformIds: ['U1073Z1', 'U1073Z2'] }] });
  await render(<Home />);
  expect(screen.queryByText('Česká')).toBeNull();
});

it('later-state row shows "další spoj v HH:MM" (AC7)', async () => {
  setup({ cards: [SCHOOL], now: at(3) });
  await render(<Home />);
  expect(screen.getAllByText('další spoj v 5:00').length).toBeGreaterThan(0);
});

it('soon row shows minutes and +N, with a Czech accessibility label', async () => {
  setup({ cards: [SCHOOL], now: at(8, 1) });
  await render(<Home />);
  expect(screen.getAllByText(/^\d+ min$|^teď$/).length).toBeGreaterThan(0);
  expect(screen.getAllByLabelText(/^Tramvaj 12 směr Komárov, Česká, (za \d+ min|odjíždí teď)/).length).toBe(1);
});

it('Nearby lists groups with "178 m" distance (AC3) and hides favourited platforms', async () => {
  setup({ cards: [SCHOOL], loc: { status: 'granted', coords: { lat: 49.2041 + 0.0018, lon: 16.5946 } } });
  await render(<Home />);
  expect(screen.getByText('Konečného nám.')).toBeTruthy();
  expect(screen.getByText('178 m')).toBeTruthy();
  // Česká is nearby via platform Z2 only; Z1 departures (line 4 to Náměstí Míru) stay in the favourite card
  expect(screen.getAllByText(/Náměstí Míru/)).toHaveLength(2);
});

it('location denied: favourites render and Nearby shows an explanation (AC4)', async () => {
  setup({ cards: [SCHOOL] });
  await render(<Home />);
  expect(screen.getByText(/Do školy/)).toBeTruthy();
  expect(screen.getByText('Poloha není povolená - zobrazuji jen oblíbené.')).toBeTruthy();
});

it('shows other location messages', async () => {
  setup({ loc: { status: 'unavailable', coords: null } });
  await render(<Home />);
  expect(screen.getByText('Polohu se nepodařilo zjistit.')).toBeTruthy();
});

it('shows pending location message', async () => {
  setup({ loc: { status: 'pending', coords: null } });
  await render(<Home />);
  expect(screen.getByText('Zjišťuji polohu…')).toBeTruthy();
});

it('granted but nothing within 800 m', async () => {
  setup({ loc: { status: 'granted', coords: { lat: 50, lon: 14 } } });
  await render(<Home />);
  expect(screen.getByText('V okolí 800 m není žádná zastávka.')).toBeTruthy();
});

it('no favourites: shows "Přidej oblíbenou zastávku ☆" above Nearby', async () => {
  setup({ cards: [], loc: { status: 'granted', coords: { lat: 49.2041, lon: 16.5946 } } });
  await render(<Home />);
  expect(screen.getByText('Přidej oblíbenou zastávku ☆')).toBeTruthy();
});

it('info button navigates to /about (AC12)', async () => {
  setup({});
  await render(<Home />);
  await fireEvent.press(screen.getByLabelText('O aplikaci'));
  expect(mockPush).toHaveBeenCalledWith('/about');
});

it('tapping a nearby card opens /stop/<platform id>', async () => {
  setup({ loc: { status: 'granted', coords: { lat: 49.2041, lon: 16.5946 } } });
  await render(<Home />);
  await fireEvent.press(screen.getByLabelText(/^Zastávka Konečného nám\./));
  expect(mockPush).toHaveBeenCalledWith('/stop/U1262Z1');
});

it('in a card with several stops, tapping a stop opens that stop', async () => {
  setup({ cards: [SCHOOL], now: at(8, 1) });
  await render(<Home />);
  await fireEvent.press(screen.getByText('Grohova'));
  expect(mockPush).toHaveBeenLastCalledWith('/stop/U1121Z1');
  const rows = screen.getAllByText('→ Osová'); // Česká first, then Grohova
  await fireEvent.press(rows[1]!);
  expect(mockPush).toHaveBeenLastCalledWith('/stop/U1121Z1');
  await fireEvent.press(rows[0]!);
  expect(mockPush).toHaveBeenLastCalledWith('/stop/U1073Z1');
  await fireEvent.press(screen.getByLabelText('Grohova. Otevřít detail'));
  expect(mockPush).toHaveBeenLastCalledWith('/stop/U1121Z1');
});

it('the header says whether real-time data is coming in (AC6)', async () => {
  setup({ live: true });
  const view = await render(<Home />);
  expect(screen.getByText('aktualizováno teď')).toBeTruthy();
  setup({});
  await view.rerender(<Home />);
  expect(screen.getByText('bez živých dat')).toBeTruthy();
});

it('expired timetable shows the banner and the clock', async () => {
  setup({ status: 'expired', now: at(7, 41) });
  await render(<Home />);
  expect(screen.getByText('Jízdní řád je zastaralý - připoj se k internetu')).toBeTruthy();
  expect(screen.getByText('7:41')).toBeTruthy();
});

const STALE = 'Jízdní řád se dlouho neaktualizoval - časy mohou být neplatné';

it('a stale timetable shows a warning, a fresh one does not', async () => {
  setup({ stale: true });
  const view = await render(<Home />);
  expect(screen.getByText(STALE)).toBeTruthy();
  setup({});
  await view.rerender(<Home />);
  expect(screen.queryByText(STALE)).toBeNull();
});

it.each([
  ['expired', { status: 'expired' }, 'Jízdní řád je zastaralý - připoj se k internetu'],
  ['stale', { stale: true }, STALE],
] as const)('tapping the %s banner checks for a new timetable', async (_, opts, text) => {
  const refresh = jest.fn();
  setup({ ...opts, refresh });
  await render(<Home />);
  await fireEvent.press(screen.getByText(text));
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('a collapsed nearby card stays with its stop when a new timetable renumbers the groups', async () => {
  const loc = { status: 'granted' as const, coords: { lat: 49.2041, lon: 16.5946 } };
  setup({ loc });
  const view = await render(<Home />);
  await fireEvent.press(screen.getByLabelText('Sbalit Konečného nám.'));
  const swapped = structuredClone(cityBundle);
  swapped.groups.reverse();
  swapped.platforms.forEach((p) => (p.group = swapped.groups.length - 1 - p.group));
  jest.mocked(useBundle).mockReturnValue(bundleState({ bundle: swapped }));
  await view.rerender(<Home />);
  expect(screen.getByLabelText('Rozbalit Konečného nám.')).toBeTruthy();
});

it('a favourite platform id missing from the bundle shows "zastávka se změnila - uprav oblíbenou"', async () => {
  setup({ cards: [{ ...SCHOOL, platformIds: ['U1073Z1', 'U999Z1'] }] });
  await render(<Home />);
  expect(screen.getAllByText(/^→ /).length).toBeGreaterThan(0); // the platform that still exists is shown
  await fireEvent.press(screen.getByText('zastávka se změnila - uprav oblíbenou'));
  expect(mockPush).toHaveBeenCalledWith('/favourites');
});

it('a platform that became arrivals-only counts as changed, also on a collapsed card', async () => {
  const bundle = structuredClone(cityBundle);
  bundle.platforms.find((p) => p.id === 'U1073Z1')!.stops = [];
  setup({ cards: [{ ...SCHOOL, platformIds: ['U1073Z1'] }] });
  jest.mocked(useBundle).mockReturnValue(bundleState({ bundle }));
  await render(<Home />);
  expect(screen.getByText('zastávka se změnila - uprav oblíbenou')).toBeTruthy();
  expect(screen.queryByText(/0 zastávek/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Sbalit Do školy'));
  expect(screen.getByText('zastávka se změnila - uprav oblíbenou')).toBeTruthy();
});

it('an unchanged card shows no such notice', async () => {
  setup({ cards: [SCHOOL] });
  await render(<Home />);
  expect(screen.queryByText('zastávka se změnila - uprav oblíbenou')).toBeNull();
});

it('"Upravit" opens the favourites editor, only when there is something to edit', async () => {
  setup({ cards: [SCHOOL] });
  const view = await render(<Home />);
  await fireEvent.press(screen.getByRole('button', { name: 'Upravit oblíbené' }));
  expect(mockPush).toHaveBeenCalledWith('/favourites');
  setup({ cards: [] });
  await view.rerender(<Home />);
  expect(screen.queryByRole('button', { name: 'Upravit oblíbené' })).toBeNull();
});

it.each([
  ['load', 'Oblíbené se nepodařilo načíst - změny se neuloží.'],
  ['save', 'Oblíbené se nepodařilo uložit.'],
  ['damaged', 'Uložené oblíbené byly poškozené a nešly načíst.'],
  ['outdated', 'Část uložených oblíbených byla poškozená - poslední změna může chybět.'],
] as const)('says when something is wrong with the favourites (%s)', async (favError, text) => {
  setup({ favError });
  await render(<Home />);
  expect(screen.getByText(text)).toBeTruthy();
});

describe('favourites follow location (AC13)', () => {
  const TO = { id: 'to', name: 'Do školy', platformIds: ['U1262Z1'] };
  const FROM = { id: 'from', name: 'Ze školy', platformIds: ['U1073Z2'] };
  const granted = (lat: number, lon: number) => ({ status: 'granted' as const, coords: { lat, lon } });
  const headers = () =>
    screen.getAllByLabelText(/^Oblíbené /).map((n) => String(n.props.accessibilityLabel).slice(9, 17));

  it('near card is first and open; the far one is a single line that opens and closes on tap', async () => {
    setup({ cards: [FROM, TO], loc: granted(49.206, 16.593) });
    await render(<Home />);
    expect(headers()).toEqual(['Do školy', 'Ze školy']);
    const rowCount = () => screen.getAllByText(/^→ /).length;
    const closed = rowCount(); // rows of "Do školy" and of the nearby section
    const farRows = buildRows(cityBundle, [cityBundle.platforms.findIndex((p) => p.id === 'U1073Z2')], at(8)).length;
    expect(farRows).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText(/^Oblíbené Ze školy/));
    expect(rowCount()).toBe(closed + farRows);
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Sbalit Ze školy'));
    expect(rowCount()).toBe(closed);
  });

  it('near and nearby-section cards can be collapsed too (AC14)', async () => {
    setup({ cards: [TO], loc: granted(49.206, 16.593) });
    await render(<Home />);
    const before = screen.getAllByText(/^→ /).length;
    await fireEvent.press(screen.getByLabelText('Sbalit Do školy'));
    const favHidden = screen.queryAllByText(/^→ /).length;
    expect(favHidden).toBeLessThan(before);
    await fireEvent.press(screen.getByLabelText('Sbalit Konečného nám.'));
    expect(screen.queryAllByText(/^→ /).length).toBeLessThan(favHidden);
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Rozbalit Konečného nám.'));
    await fireEvent.press(screen.getByLabelText('Rozbalit Do školy'));
    expect(screen.getAllByText(/^→ /)).toHaveLength(before);
  });

  it('location unknown: both open in saved order', async () => {
    setup({ cards: [FROM, TO] });
    await render(<Home />);
    expect(headers()).toEqual(['Ze školy', 'Do školy']);
    expect(screen.getByLabelText('Sbalit Ze školy')).toBeTruthy();
    expect(screen.getByLabelText('Sbalit Do školy')).toBeTruthy();
  });
});

const OUTDATED = 'Aplikace je zastaralá - nainstaluj novou verzi, jinak se jízdní řád nebude aktualizovat';

it('an outdated app is said to the user while the timetable stays in use', async () => {
  setup({ cards: [SCHOOL], appOutdated: true });
  await render(<Home />);
  expect(screen.getByText(OUTDATED)).toBeTruthy();
  expect(screen.getAllByText(/Komárov/)).not.toHaveLength(0);
});

it('with an outdated app an expired timetable does not blame the connection or offer a retry', async () => {
  setup({ status: 'expired', appOutdated: true });
  await render(<Home />);
  expect(screen.getByText(OUTDATED)).toBeTruthy();
  expect(screen.getByText('Jízdní řád je zastaralý')).toBeTruthy();
  expect(screen.queryByText(/internetu|Klepnutím/)).toBeNull();
});

it('a warning says that a download is running and ignores taps meanwhile', async () => {
  const refresh = jest.fn();
  setup({ stale: true, updating: true, updateFailed: false, refresh });
  await render(<Home />);
  expect(screen.getByText('Stahuji jízdní řád…')).toBeTruthy();
  expect(screen.queryByText(/Klepnutím/)).toBeNull();
  await fireEvent.press(screen.getByText(STALE));
  expect(refresh).not.toHaveBeenCalled();
});

it('a warning says that the download failed and offers another try', async () => {
  const refresh = jest.fn();
  setup({ status: 'expired', updateFailed: true, refresh });
  await render(<Home />);
  await fireEvent.press(screen.getByText('Aktualizace se nepodařila. Klepnutím ji zkusíš znovu'));
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('a warning says that there is nothing newer and still lets the user check again', async () => {
  const refresh = jest.fn();
  setup({ stale: true, nothingNewer: true, refresh });
  await render(<Home />);
  await fireEvent.press(screen.getByText('Novější jízdní řád zatím není. Klepnutím to zkusíš znovu'));
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('after a check that found nothing newer an expired timetable does not ask to connect', async () => {
  setup({ status: 'expired', nothingNewer: true });
  await render(<Home />);
  expect(screen.getByText('Jízdní řád je zastaralý')).toBeTruthy();
  expect(screen.queryByText(/internetu/)).toBeNull();
});
