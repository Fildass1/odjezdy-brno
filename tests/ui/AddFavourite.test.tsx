import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Home from '@/app/index';
import StopDetail from '@/app/stop/[platformId]';
import { useBundle } from '@/data/BundleContext';
import { FavouritesProvider } from '@/data/favourites';
import { useLocation } from '@/ui/useLocation';
import { useNow } from '@/ui/useNow';
import { memoryIo, storedCards } from '../data/memoryIo';
import { at, makeBundle } from '../engine/fixture';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ platformId: 'U1Z1' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/data/BundleContext');
jest.mock('@/ui/useLocation');
jest.mock('@/ui/useNow');

beforeEach(() => {
  jest.mocked(useBundle).mockReturnValue({
    bundle: makeBundle(),
    status: 'ready',
    updateFailed: false,
    stale: false,
    appOutdated: false,
    updating: false,
    refresh: jest.fn(),
  });
  jest.mocked(useLocation).mockReturnValue({ status: 'denied', coords: null });
  jest.mocked(useNow).mockReturnValue(at('2026-12-16', '07:58'));
});

const stored = (cards: unknown[]) => memoryIo({ 'favourites.a.json': JSON.stringify({ seq: 1, version: 1, cards }) });
const app = (io: ReturnType<typeof memoryIo>, child: React.ReactNode) => (
  <FavouritesProvider io={io}>{child}</FavouritesProvider>
);

it('☆ -> pick platform -> "Nový…" named "Do školy" -> card appears on main screen and survives a restart (AC9)', async () => {
  const io = memoryIo();
  const view = await render(app(io, <StopDetail />));
  await fireEvent.press(screen.getByTestId('fav-star'));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Směr Modřice' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Nový…' }));
  await fireEvent.changeText(screen.getByLabelText('Název karty'), 'Do školy');
  await fireEvent.press(screen.getByRole('button', { name: 'Vytvořit' }));
  expect(screen.queryByRole('checkbox')).toBeNull(); // sheet closed
  expect(screen.getByText('★')).toBeTruthy();
  await view.rerender(app(io, <Home />));
  expect(screen.getByText(/Do školy/)).toBeTruthy();
  expect(screen.getByText('→ Modřice')).toBeTruthy();
  expect(screen.queryByText('→ Lesná')).toBeNull();

  await waitFor(() => expect(storedCards(io)).toHaveLength(1));
  await view.unmount();
  await render(app(io, <Home />));
  await waitFor(() => expect(screen.getByText(/Do školy/)).toBeTruthy());
});

it('☆ -> pick platform -> existing card adds it', async () => {
  const io = stored([{ id: 'a', name: 'Domů', platformIds: ['U2Z2'] }]);
  await render(app(io, <StopDetail />));
  await fireEvent.press(screen.getByTestId('fav-star'));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Směr Modřice' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Přidat do „Domů“' }));
  await waitFor(() => expect(storedCards(io)[0]!.platformIds).toEqual(['U2Z2', 'U1Z2']));
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('nothing can be saved without a chosen direction or a name; closing changes nothing', async () => {
  const io = stored([{ id: 'a', name: 'Domů', platformIds: ['U2Z2'] }]);
  await render(app(io, <StopDetail />));
  await fireEvent.press(screen.getByTestId('fav-star'));
  await fireEvent.press(screen.getByRole('button', { name: 'Přidat do „Domů“' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Nový…' }));
  await fireEvent.changeText(screen.getByLabelText('Název karty'), 'X');
  await fireEvent.press(screen.getByRole('button', { name: 'Vytvořit' }));
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Směr Modřice' }));
  await fireEvent.changeText(screen.getByLabelText('Název karty'), '  ');
  await fireEvent.press(screen.getByRole('button', { name: 'Vytvořit' }));
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  await fireEvent.press(screen.getByRole('button', { name: 'Zrušit' }));
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(storedCards(io)).toHaveLength(1);
});

it('a card that already holds the chosen direction is marked and cannot be picked', async () => {
  const io = stored([{ id: 'a', name: 'Domů', platformIds: ['U1Z2'] }]);
  await render(app(io, <StopDetail />));
  await fireEvent.press(screen.getByTestId('fav-star'));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Směr Modřice' }));
  expect(screen.getByRole('button', { name: 'Přidat do „Domů“ (už tam je)' }).props.accessibilityState.disabled).toBe(
    true,
  );
  // With a second direction ticked there is something to add again.
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Směr Králové Pole / Lesná' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Přidat do „Domů“' }));
  await waitFor(() => expect(storedCards(io)[0]!.platformIds).toEqual(['U1Z2', 'U1Z1']));
});
