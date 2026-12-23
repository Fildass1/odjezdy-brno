import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import { AppState } from 'react-native';
import {
  type FavAction,
  type FavouritesFile,
  favouritesReducer,
  FavouritesProvider,
  openFavourites,
  useFavourites,
} from '@/data/favourites';
import { captureAppState, restoreAppState } from '../helpers/appState';
import { memoryIo } from './memoryIo';

const empty: FavouritesFile = { version: 1, cards: [] };
const card = (id: string, name: string, platformIds = ['U1Z1']) => ({ id, name, platformIds });
const two: FavouritesFile = { version: 1, cards: [card('a', 'A'), card('b', 'B', ['U1Z2', 'U2Z1'])] };
const run = (s: FavouritesFile, ...actions: FavAction[]) => actions.reduce(favouritesReducer, s);

it('create appends a named card; add merges without duplicate platform ids', () => {
  const s = run(empty, { type: 'create', id: 'a', name: ' Do školy ', platformIds: ['U1Z1', 'U1Z1'] });
  expect(s.cards).toEqual([card('a', 'Do školy')]);
  const merged = run(s, { type: 'add', cardId: 'a', platformIds: ['U1Z1', 'U2Z1'] });
  expect(merged.cards[0]!.platformIds).toEqual(['U1Z1', 'U2Z1']);
});

it('ignores actions that would change nothing or leave a card without a name or platform', () => {
  expect(run(two, { type: 'create', id: 'c', name: '  ', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'create', id: 'c', name: 'C', platformIds: [] })).toBe(two);
  expect(run(two, { type: 'add', cardId: 'zzz', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'add', cardId: 'a', platformIds: ['U1Z1'] })).toBe(two);
  expect(run(two, { type: 'rename', cardId: 'a', name: ' ' })).toBe(two);
});

it('renames a card', () => {
  expect(run(two, { type: 'rename', cardId: 'b', name: ' Domů ' }).cards[1]!.name).toBe('Domů');
});

it('move -1 on the first card is a no-op; delete removes; removing the last platform deletes the card', () => {
  expect(run(two, { type: 'move', cardId: 'a', delta: -1 })).toBe(two);
  expect(run(two, { type: 'move', cardId: 'b', delta: 1 })).toBe(two);
  expect(run(two, { type: 'move', cardId: 'b', delta: -1 }).cards.map((c) => c.id)).toEqual(['b', 'a']);
  expect(run(two, { type: 'delete', cardId: 'a' }).cards.map((c) => c.id)).toEqual(['b']);
  expect(run(two, { type: 'removePlatform', cardId: 'b', platformId: 'U1Z2' }).cards[1]!.platformIds).toEqual(['U2Z1']);
  expect(run(two, { type: 'removePlatform', cardId: 'a', platformId: 'U1Z1' }).cards.map((c) => c.id)).toEqual(['b']);
});

afterEach(() => {
  jest.restoreAllMocks();
  restoreAppState(); // some tests capture the AppState listeners
});
const addEventListener = jest.mocked(AppState.addEventListener);
const presetListener = addEventListener.getMockImplementation();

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

const A = 'favourites.a.json';
const B = 'favourites.b.json';
const slot = (seq: number, ...cards: unknown[]) => JSON.stringify({ seq, version: 1, cards });
const load = async (io: ReturnType<typeof memoryIo>) => (await openFavourites(io)).file.cards;
const create = (id: string, name: string): FavAction => ({ type: 'create', id, name, platformIds: ['U1Z1'] });

/** What a kill inside the real adapter leaves: the old target is deleted, the rename never happens. */
function interrupted(io: ReturnType<typeof memoryIo>) {
  io.write = async (name) => {
    io.files.delete(name);
    throw new Error('killed');
  };
}

it('persists every change and loads it back after a restart (AC9)', async () => {
  const io = memoryIo();
  const first = await start(io);
  await act(async () => {
    first.result.current.dispatch(create('a', 'Do školy'));
    first.result.current.dispatch({ type: 'add', cardId: 'a', platformIds: ['U2Z1'] });
  });
  const again = await start(io);
  expect(again.result.current.cards).toEqual([card('a', 'Do školy', ['U1Z1', 'U2Z1'])]);
  expect([...again.result.current.favouritedIds]).toEqual(['U1Z1', 'U2Z1']);
});

it('each save writes only the slot that does not hold the newest data', async () => {
  const io = memoryIo();
  const writes: string[] = [];
  const write = io.write;
  io.write = async (name, text) => {
    writes.push(name);
    await write(name, text);
  };
  const { save } = await openFavourites(io);
  for (const name of ['1', '2', '3']) await save!({ version: 1, cards: [card('a', name)] });
  expect(writes).toEqual([A, B, A]);
  const reopened = await openFavourites(io);
  expect(reopened.file.cards).toEqual([card('a', '3')]);
  await reopened.save!({ version: 1, cards: [card('a', '4')] });
  expect(writes[3]).toBe(B);
});

it.each([
  ['empty', ''],
  ['truncated', slot(9, card('a', 'new')).slice(0, 20)],
  ['malformed', '{"seq":9,"version":1,"cards":[{"id":"a"}]}'],
  ['without a sequence number', '{"version":1,"cards":[]}'],
])('a newest slot that is %s loads the other one and is the one rewritten', async (_, text) => {
  const good = slot(8, card('a', 'good'));
  for (const [bad, ok] of [
    [A, B],
    [B, A],
  ] as const) {
    const io = memoryIo({ [bad]: text, [ok]: good });
    const opened = await openFavourites(io);
    expect(opened.file.cards).toEqual([card('a', 'good')]);
    expect(opened.damaged).toBe('latest');
    expect(io.files.get('favourites.bad.json')).toBe(text);
    await opened.save!({ version: 1, cards: [card('a', 'next')] });
    expect(io.files.get(ok)).toBe(good);
    expect(await load(io)).toEqual([card('a', 'next')]);
  }
});

it('a damaged slot next to a good one is said to the user, also after the next change', async () => {
  const io = memoryIo({ [A]: slot(1, card('a', 'old')), [B]: '{"seq":2,' });
  const { result } = await start(io);
  expect(result.current.cards).toEqual([card('a', 'old')]);
  expect(result.current.error).toBe('outdated');
  await act(async () => result.current.dispatch(create('b', 'B')));
  await waitFor(async () => expect(await load(io)).toHaveLength(2));
  expect(result.current.error).toBe('outdated');
  expect(io.files.get('favourites.bad.json')).toBe('{"seq":2,');
  const again = await start(io); // the slot has been rewritten, nothing left to report
  expect(again.result.current.error).toBeNull();
});

it('when the damaged slot cannot be copied aside, the good cards show and nothing is written', async () => {
  const files = { [A]: slot(1, card('a', 'old')), [B]: '{' };
  const io = memoryIo(files);
  io.write = jest.fn(async () => Promise.reject(new Error('full')));
  const { result } = await start(io);
  expect(result.current.cards).toEqual([card('a', 'old')]);
  expect(result.current.error).toBe('load');
  await act(async () => result.current.dispatch(create('b', 'B')));
  expect(io.write).toHaveBeenCalledTimes(1); // only the attempted copy
});

it('two saves in a row killed between delete and rename lose nothing', async () => {
  const io = memoryIo({ [A]: slot(1, card('a', 'old')), [B]: slot(2, card('a', 'kept')) });
  const { save } = await openFavourites(io);
  const write = io.write;
  interrupted(io);
  await expect(save!({ version: 1, cards: [] })).rejects.toThrow();
  await expect(save!({ version: 1, cards: [] })).rejects.toThrow();
  expect(await load(io)).toEqual([card('a', 'kept')]);
  // and the same with a restart in between
  io.write = write;
  for (let i = 0; i < 2; i++) {
    const again = await openFavourites(io);
    interrupted(io);
    await expect(again.save!({ version: 1, cards: [] })).rejects.toThrow();
    io.write = write;
  }
  expect(await load(io)).toEqual([card('a', 'kept')]);
});

it.each([
  ['alone', {}],
  ['next to an older readable slot', { [B]: slot(1, card('a', 'old')) }],
])('a file of a newer app version (%s) is never overwritten', async (_, other) => {
  const files = { [A]: '{"seq":5,"version":2,"groups":[]}', ...other };
  const io = memoryIo(files);
  const { result } = await start(io);
  expect(result.current.error).toBe('load');
  await act(async () => result.current.dispatch(create('n', 'N')));
  expect(Object.fromEntries(io.files)).toEqual(files);
});

it('with no good copy the damaged text is kept aside, said so, and earlier bad copies stay', async () => {
  const io = memoryIo({ [A]: '{"vers', 'favourites.bad.json': 'earlier' });
  const { result } = await start(io);
  expect(result.current.cards).toEqual([]);
  expect(result.current.error).toBe('damaged');
  expect(io.files.get('favourites.bad.json')).toBe('earlier');
  expect(io.files.get('favourites.bad-2.json')).toBe('{"vers');
  await start(io); // the same text is not copied again on the next start
  expect([...io.files.keys()].filter((n) => n.includes('.bad'))).toHaveLength(2);
  await act(async () => result.current.dispatch(create('a', 'A')));
  expect(result.current.error).toBe('damaged');
  expect(await load(io)).toEqual([card('a', 'A')]);
});

it('a damaged file that cannot be copied aside is not overwritten', async () => {
  const io = memoryIo({ [A]: '', [B]: '{' });
  io.write = async () => Promise.reject(new Error('full'));
  const { result } = await start(io);
  expect(result.current.error).toBe('load');
});

it('a failing read reports it and never writes', async () => {
  const io = memoryIo({ [A]: slot(1, card('a', 'A')) });
  io.read = async () => Promise.reject(new Error('io'));
  const { result } = await start(io);
  expect(result.current.error).toBe('load');
  await act(async () => result.current.dispatch(create('c', 'C')));
  expect(result.current.cards).toHaveLength(1);
  expect([...io.files]).toEqual([[A, slot(1, card('a', 'A'))]]);
});

it('a failing write is reported and the next successful one clears it', async () => {
  const io = memoryIo();
  const write = io.write;
  const { result } = await start(io);
  const warn = jest.spyOn(console, 'warn');
  io.write = async () => Promise.reject(new Error('disk full'));
  await act(async () => result.current.dispatch(create('a', 'A')));
  await waitFor(() => expect(result.current.error).toBe('save'));
  expect(warn).toHaveBeenCalledWith('[odjezdy] saving favourites failed', expect.any(Error));
  warn.mockRestore();
  io.write = write;
  await act(async () => result.current.dispatch({ type: 'move', cardId: 'a', delta: 1 }));
  await act(async () => result.current.dispatch(create('b', 'B')));
  await waitFor(() => expect(result.current.error).toBeNull());
});

describe('renaming', () => {
  async function typing() {
    const io = memoryIo({ [A]: slot(1, card('a', 'A')) });
    const hook = await start(io);
    const write = jest.spyOn(io, 'write');
    jest.useFakeTimers();
    for (const name of ['D', 'Do', 'Dom']) {
      await act(async () => hook.result.current.dispatch({ type: 'rename', cardId: 'a', name }));
    }
    expect(write).not.toHaveBeenCalled();
    return { io, hook, write };
  }
  const settle = () => act(async () => jest.advanceTimersByTimeAsync(0));
  afterEach(() => {
    jest.useRealTimers();
  });

  it('is saved once, after a pause in typing', async () => {
    const { io, write } = await typing();
    await act(async () => jest.advanceTimersByTimeAsync(500));
    expect(write).toHaveBeenCalledTimes(1);
    expect(await load(io)).toEqual([card('a', 'Dom')]);
  });

  it('is saved at once on flush, and only once', async () => {
    const { io, hook, write } = await typing();
    await act(async () => hook.result.current.flush());
    await settle();
    await act(async () => jest.advanceTimersByTimeAsync(500));
    expect(write).toHaveBeenCalledTimes(1);
    expect(await load(io)).toEqual([card('a', 'Dom')]);
  });

  it('is saved when the app goes to the background', async () => {
    const appState = captureAppState();
    const { io } = await typing();
    await act(async () => appState('background'));
    await settle();
    expect(await load(io)).toEqual([card('a', 'Dom')]);
  });

  it('goes out with the next other change', async () => {
    const { io, hook, write } = await typing();
    await act(async () => hook.result.current.dispatch(create('b', 'B')));
    await settle();
    await act(async () => jest.advanceTimersByTimeAsync(500));
    expect(write).toHaveBeenCalledTimes(1);
    expect((await load(io)).map((c) => c.name)).toEqual(['Dom', 'B']);
  });
});

it.each(['background', 'flush'])('a change whose save failed is saved again on %s', async (how) => {
  const appState = captureAppState();
  const io = memoryIo();
  const write = io.write;
  const { result } = await start(io);
  io.write = async () => Promise.reject(new Error('disk full'));
  await act(async () => result.current.dispatch(create('a', 'A')));
  await waitFor(() => expect(result.current.error).toBe('save'));
  io.write = write;
  await act(async () => (how === 'flush' ? result.current.flush() : appState('background')));
  await waitFor(() => expect(result.current.error).toBeNull());
  expect(await load(io)).toEqual([card('a', 'A')]);
});

// Keep this last: it checks what the tests above leave behind.
it('the tests that replace the AppState listener leave the original one behind', () => {
  expect(AppState.addEventListener).toBe(addEventListener);
  expect(addEventListener.getMockImplementation()).toBe(presetListener);
});
