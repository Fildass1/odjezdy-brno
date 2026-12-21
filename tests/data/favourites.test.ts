import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import {
  type FavAction, type FavouritesFile, favouritesReducer, FavouritesProvider, loadFavourites, useFavourites,
} from '@/data/favourites';
import { memoryIo } from './memoryIo';

const empty: FavouritesFile = { version: 1, cards: [] };
const card = (id: string, name: string, platformIds = ['U1Z1']) => ({ id, name, platformIds });
const two: FavouritesFile = { version: 1, cards: [card('a', 'A'), card('b', 'B', ['U1Z2', 'U2Z1'])] };
const run = (s: FavouritesFile, ...actions: FavAction[]) => actions.reduce(favouritesReducer, s);

it('create appends a named card; add merges without duplicate platform ids', () => {
  const s = run(empty, { type: 'create', id: 'a', name: ' Do školy ', platformIds: ['U1Z1', 'U1Z1'] });
  expect(s.cards).toEqual([card('a', 'Do školy')]);
  const merged = run(s, { type: 'add', cardId: 'a', platformIds: ['U1Z1', 'U2Z1'] });
  expect(merged.cards[0].platformIds).toEqual(['U1Z1', 'U2Z1']);
});

it('ignores actions that would change nothing or leave a card without a name or platform', () => {
  expect(run(two, { type: 'create', id: 'c', name: '  ', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'create', id: 'c', name: 'C', platformIds: [] })).toBe(two);
  expect(run(two, { type: 'add', cardId: 'zzz', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'add', cardId: 'a', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'rename', cardId: 'a', name: ' ' })).toBe(two);
});

it('renames a card', () => {
  expect(run(two, { type: 'rename', cardId: 'b', name: ' Domů ' }).cards[1].name).toBe('Domů');
});

it('move -1 on the first card is a no-op; delete removes; removing the last platform deletes the card', () => {
  expect(run(two, { type: 'move', cardId: 'a', delta: -1 })).toBe(two);
  expect(run(two, { type: 'move', cardId: 'b', delta: 1 })).toBe(two);
  expect(run(two, { type: 'move', cardId: 'b', delta: -1 }).cards.map((c) => c.id)).toEqual(['b', 'a']);
  expect(run(two, { type: 'delete', cardId: 'a' }).cards.map((c) => c.id)).toEqual(['b']);
  expect(run(two, { type: 'removePlatform', cardId: 'b', platformId: 'U1Z2' }).cards[1].platformIds).toEqual(['U2Z1']);
  expect(run(two, { type: 'removePlatform', cardId: 'a', platformId: 'U1Z1' }).cards.map((c) => c.id)).toEqual(['b']);
});

const provider = (io: ReturnType<typeof memoryIo>) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(FavouritesProvider, { io }, children);
  };

async function start(io: ReturnType<typeof memoryIo>) {
  const hook = await renderHook(() => useFavourites(), { wrapper: provider(io) });
  await waitFor(() => expect(hook.result.current.loaded).toBe(true));
  return hook;
}

it('a fresh install has no favourites', async () => {
  const { result } = await start(memoryIo());
  expect(result.current.cards).toEqual([]);
  expect(result.current.favouritedIds.size).toBe(0);
  expect(result.current.error).toBeNull();
});

it('persists to favourites.json and loads it back (restart, AC9)', async () => {
  const io = memoryIo();
  const first = await start(io);
  await act(async () => {
    first.result.current.dispatch({ type: 'create', id: 'a', name: 'Do školy', platformIds: ['U1Z1'] });
    first.result.current.dispatch({ type: 'add', cardId: 'a', platformIds: ['U2Z1'] });
  });
  expect(JSON.parse(io.files.get('favourites.json')!).cards).toEqual([card('a', 'Do školy', ['U1Z1', 'U2Z1'])]);
  const again = await start(io);
  expect(again.result.current.cards).toEqual([card('a', 'Do školy', ['U1Z1', 'U2Z1'])]);
  expect([...again.result.current.favouritedIds]).toEqual(['U1Z1', 'U2Z1']);
});

it('a write cut off after the old file was deleted falls back to the backup', async () => {
  const io = memoryIo();
  const { result } = await start(io);
  await act(async () => result.current.dispatch({ type: 'create', id: 'a', name: 'A', platformIds: ['U1Z1'] }));
  io.files.delete('favourites.json');
  expect((await loadFavourites(io)).cards).toEqual([card('a', 'A')]);
});

it.each([
  ['broken JSON', '{"vers'],
  ['of an unknown version', '{"version":2,"cards":[]}'],
  ['with a malformed card', '{"version":1,"cards":[{"id":"a","name":"A"}]}'],
])('unreadable favourites.json (%s) -> empty list, file kept as favourites.bad.json', async (_, text) => {
  const io = memoryIo({ 'favourites.json': text });
  expect(await loadFavourites(io)).toEqual(empty);
  expect(io.files.get('favourites.bad.json')).toBe(text);
});

it('a failing read reports it and never overwrites the stored file', async () => {
  const io = memoryIo({ 'favourites.json': JSON.stringify(two) });
  io.read = async () => Promise.reject(new Error('io'));
  const { result } = await start(io);
  expect(result.current.error).toBe('load');
  await act(async () => result.current.dispatch({ type: 'create', id: 'c', name: 'C', platformIds: ['U1Z1'] }));
  expect(result.current.cards).toHaveLength(1);
  expect(io.files.get('favourites.json')).toBe(JSON.stringify(two));
});

it('a failing write is reported and the next successful one clears it', async () => {
  const io = memoryIo();
  const write = io.write;
  const { result } = await start(io);
  io.write = async () => Promise.reject(new Error('disk full'));
  await act(async () => result.current.dispatch({ type: 'create', id: 'a', name: 'A', platformIds: ['U1Z1'] }));
  await waitFor(() => expect(result.current.error).toBe('save'));
  io.write = write;
  await act(async () => result.current.dispatch({ type: 'rename', cardId: 'a', name: 'B' }));
  await waitFor(() => expect(result.current.error).toBeNull());
});
