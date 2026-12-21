import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import Favourites from '@/app/favourites';
import { useBundle } from '@/data/BundleContext';
import { FavouritesProvider } from '@/data/favourites';
import { memoryIo, storedCards } from '../data/memoryIo';
import { makeBundle } from '../engine/fixture';

jest.mock('@/data/BundleContext');

const CARDS = [
  { id: 'a', name: 'Do školy', platformIds: ['U1Z1', 'U2Z2'] },
  { id: 'b', name: 'Domů', platformIds: ['U9Z9'] },
];

async function setup() {
  jest.mocked(useBundle).mockReturnValue({ bundle: makeBundle(), status: 'ready', updateFailed: false, stale: false, refresh: jest.fn() });
  const io = memoryIo({ 'favourites.a.json': JSON.stringify({ seq: 1, version: 1, cards: CARDS }) });
  await render(
    <FavouritesProvider io={io}>
      <Favourites />
    </FavouritesProvider>,
  );
  await screen.findByDisplayValue('Do školy');
  return () => storedCards(io) as typeof CARDS;
}

/** Answers the confirmation dialog with its destructive button. */
const confirm = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) =>
    buttons?.find((b) => b.style === 'destructive')?.onPress?.(),
  );

afterEach(() => jest.restoreAllMocks());

it('lists platforms by stop and direction, telling apart equal directions and missing platforms', async () => {
  await setup();
  expect(screen.getByText('Hlavní · Směr Králové Pole / Lesná')).toBeTruthy();
  expect(screen.getByText('Kruh · Směr Bystrc (nástupiště 2)')).toBeTruthy();
  expect(screen.getByText('U9Z9 - v jízdním řádu už není')).toBeTruthy();
});

it('renames while typing; an emptied name is not saved and comes back on blur', async () => {
  const cards = await setup();
  const input = screen.getByDisplayValue('Do školy');
  await fireEvent.changeText(input, 'Škola');
  await waitFor(() => expect(cards()[0].name).toBe('Škola'));
  await fireEvent.changeText(input, '');
  await fireEvent(input, 'blur');
  expect(screen.getByDisplayValue('Škola')).toBeTruthy();
});

it('moves cards up and down', async () => {
  const cards = await setup();
  await fireEvent.press(screen.getByRole('button', { name: 'Posunout Domů nahoru' }));
  await waitFor(() => expect(cards().map((c) => c.id)).toEqual(['b', 'a']));
  await fireEvent.press(screen.getByRole('button', { name: 'Posunout Domů dolů' }));
  await waitFor(() => expect(cards().map((c) => c.id)).toEqual(['a', 'b']));
});

it('removes a platform, and deleting a card asks first', async () => {
  const cards = await setup();
  await fireEvent.press(screen.getByRole('button', { name: 'Odebrat Kruh · Směr Bystrc (nástupiště 2)' }));
  await waitFor(() => expect(cards()[0].platformIds).toEqual(['U1Z1']));
  const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await fireEvent.press(screen.getByRole('button', { name: 'Smazat Do školy' }));
  expect(ask).toHaveBeenCalled();
  expect(cards()).toHaveLength(2);
  confirm();
  await fireEvent.press(screen.getByRole('button', { name: 'Smazat Do školy' }));
  await waitFor(() => expect(cards().map((c) => c.id)).toEqual(['b']));
});

it('removing the last platform of a card asks first, then deletes the card', async () => {
  const cards = await setup();
  confirm();
  await fireEvent.press(screen.getByRole('button', { name: 'Odebrat U9Z9 - v jízdním řádu už není' }));
  await waitFor(() => expect(cards().map((c) => c.id)).toEqual(['a']));
});

it('saves a rename that is still waiting when the screen is left', async () => {
  const io = memoryIo({ 'favourites.a.json': JSON.stringify({ seq: 1, version: 1, cards: CARDS }) });
  jest.mocked(useBundle).mockReturnValue({ bundle: makeBundle(), status: 'ready', updateFailed: false, stale: false, refresh: jest.fn() });
  const screenIn = (child: React.ReactNode) => <FavouritesProvider io={io}>{child}</FavouritesProvider>;
  const editor = await render(screenIn(<Favourites />));
  await fireEvent.changeText(await screen.findByDisplayValue('Do školy'), 'Škola');
  expect(storedCards(io)[0].name).toBe('Do školy');
  jest.useFakeTimers();
  try {
    await editor.rerender(screenIn(null));
    await act(async () => jest.advanceTimersByTimeAsync(0));
    expect(storedCards(io)[0].name).toBe('Škola');
  } finally {
    jest.useRealTimers();
  }
});

it.each([
  ['{"seq":1,"version":2}', 'Oblíbené se nepodařilo načíst - změny se neuloží.'],
  ['{', 'Uložené oblíbené byly poškozené a nešly načíst.'],
])('says why the list is empty (%s)', async (text, note) => {
  jest.mocked(useBundle).mockReturnValue({ bundle: makeBundle(), status: 'ready', updateFailed: false, stale: false, refresh: jest.fn() });
  await render(
    <FavouritesProvider io={memoryIo({ 'favourites.a.json': text })}>
      <Favourites />
    </FavouritesProvider>,
  );
  expect(await screen.findByText(note)).toBeTruthy();
});
