import { act, render, renderHook, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { RealtimeProvider, useDelays, useLiveStatus } from '@/realtime/RealtimeContext';
import { FEED_URL, useRealtime } from '@/realtime/useRealtime';
import type { Bundle } from '../../contracts/timetable';
import { at, makeBundle } from '../engine/fixture';
import { captureAppState, restoreAppState } from '../helpers/appState';
import { entity, header, text, trip, uint } from '../helpers/protobuf';

const NOW_S = 1_800_000_000;

const vehicles = (tripIds: string[], at: number) => tripIds.flatMap((id) => entity([...trip(id), ...uint(5, at)]));

/** A feed stamped `ageS` seconds ago with one fresh vehicle per trip id. */
function feed(tripIds: string[], ageS = 0): ArrayBuffer {
  const at = Math.floor(Date.now() / 1000) - ageS;
  return Uint8Array.from([...header(at), ...vehicles(tripIds, at)]).buffer;
}

const response = (body: () => ArrayBuffer, status = 200) =>
  ({ ok: status < 300, status, arrayBuffer: async () => body() }) as Response;

const serving = (...tripIds: string[]): jest.Mock => jest.fn(async () => response(() => feed(tripIds)));

/** A request that only ends when it is aborted. */
const hanging = () =>
  jest.fn(
    (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

let appState: ReturnType<typeof captureAppState>;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW_S * 1000 });
  appState = captureAppState();
});

afterEach(() => {
  restoreAppState();
  jest.useRealTimers();
});

async function start(fetchFn: jest.Mock, bundle: Bundle | null = makeBundle(), refresh = jest.fn()) {
  const view = await renderHook((b: Bundle | null) => useRealtime(b, refresh, fetchFn as typeof fetch), {
    initialProps: bundle,
  });
  await advance(0);
  return { ...view, refresh };
}

it('a matching feed is live, with the snapshot and the time of the feed', async () => {
  const fetchFn = jest.fn(async () => response(() => feed(['t0', 't1'], 5)));
  const { result } = await start(fetchFn);
  expect(fetchFn).toHaveBeenCalledWith(FEED_URL, expect.anything());
  expect(result.current.state).toBe('live');
  expect(result.current.updatedAt).toBe((NOW_S - 5) * 1000);
  expect(result.current.snapshot?.vehicles.map((v) => v.tripId)).toEqual(['t0', 't1']);
});

it.each([
  ['a rejected request', () => Promise.reject(new Error('no network'))],
  ['a non-OK status', async () => response(() => feed(['t0']), 503)],
  ['a body that is not a feed', async () => response(() => new TextEncoder().encode('<html>').buffer)],
  ['a failing body', async () => response(() => ({}) as never)],
])('%s means offline without data (AC6)', async (_, answer) => {
  const { result } = await start(jest.fn(answer));
  expect(result.current).toEqual({ state: 'offline', snapshot: null, updatedAt: null });
});

it('a failure after a good poll drops the snapshot but keeps the last update time, and recovers', async () => {
  const fetchFn = serving('t0');
  const { result } = await start(fetchFn);
  fetchFn.mockRejectedValueOnce(new Error('no network'));
  await advance(30_000);
  expect(result.current).toEqual({ state: 'offline', snapshot: null, updatedAt: NOW_S * 1000 });
  await advance(30_000);
  expect(result.current.state).toBe('live');
});

it('gives up a request after 10 s and polls again, never two at once', async () => {
  const fetchFn = hanging();
  const { result } = await start(fetchFn);
  await advance(9_999);
  expect(fetchFn.mock.calls[0]![1]!.signal!.aborted).toBe(false);
  await advance(1);
  expect(fetchFn.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  expect(result.current.state).toBe('offline');
  await advance(20_000);
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

it('does not start a request while the previous one is still running', async () => {
  const fetchFn = jest.fn(() => new Promise<Response>(() => {}));
  await start(fetchFn);
  await advance(120_000);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it('polls every 30 s while active, stops on background, polls at once on return', async () => {
  const fetchFn = serving('t0');
  await start(fetchFn);
  await advance(60_000);
  expect(fetchFn).toHaveBeenCalledTimes(3);
  await act(async () => appState('background'));
  await advance(120_000);
  expect(fetchFn).toHaveBeenCalledTimes(3);
  await act(async () => appState('active'));
  expect(fetchFn).toHaveBeenCalledTimes(4);
  await act(async () => appState('active'));
  expect(fetchFn).toHaveBeenCalledTimes(5);
  await advance(30_000);
  expect(fetchFn).toHaveBeenCalledTimes(6); // one timer, not two
});

it('going to the background aborts the running request without reporting offline', async () => {
  const fetchFn = serving('t0');
  const { result } = await start(fetchFn);
  const slow = hanging();
  fetchFn.mockImplementationOnce(slow);
  await advance(30_000);
  await act(async () => appState('background'));
  expect(slow.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  expect(result.current.state).toBe('live');
  await act(async () => appState('active'));
  expect(fetchFn).toHaveBeenCalledTimes(3); // the aborted request does not block the new one
});

it('stops polling and aborts when unmounted', async () => {
  const fetchFn = hanging();
  const { unmount } = await start(fetchFn);
  await unmount();
  expect(fetchFn.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  expect(appState.count()).toBe(0);
  await advance(60_000);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it('does not poll without a timetable', async () => {
  const fetchFn = serving('t0');
  const { result } = await start(fetchFn, null);
  await advance(60_000);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(result.current.state).toBe('offline');
});

it.each([
  ['a frozen feed', () => feed(['t0'], 121)],
  ['a feed stamped in the future', () => feed(['t0'], -31)],
  ['a feed stamped in milliseconds', () => Uint8Array.from([...header(Date.now()), ...vehicles(['t0'], NOW_S)]).buffer],
  ['an empty feed', () => feed([])],
  ['a feed with old vehicles only', () => Uint8Array.from([...header(NOW_S), ...vehicles(['t0'], NOW_S - 121)]).buffer],
])('%s is offline, not live, and asks for no timetable', async (_, body) => {
  const { result, refresh } = await start(jest.fn(async () => response(body)));
  expect(result.current).toEqual({ state: 'offline', snapshot: null, updatedAt: null });
  expect(refresh).not.toHaveBeenCalled();
});

it('a feed 120 s old is still live', async () => {
  const { result } = await start(jest.fn(async () => response(() => feed(['t0'], 120))));
  expect(result.current.state).toBe('live');
});

it.each([
  [90_000, 'live'], // the feed is 120 s old then, still inside the window
  [91_000, 'offline'],
])('after %i ms in the background the last answer is %s until the next one', async (away, state) => {
  const fetchFn = jest.fn(async () => response(() => feed(['t0'], 30)));
  const { result } = await start(fetchFn);
  await act(async () => appState('background'));
  await advance(away);
  fetchFn.mockImplementation(() => new Promise<Response>(() => {}));
  await act(async () => appState('active'));
  expect(result.current.state).toBe(state);
  expect(result.current.snapshot === null).toBe(state === 'offline');
  expect(result.current.updatedAt).toBe((NOW_S - 30) * 1000);
});

it('a new timetable never gets the answer matched against the old one', async () => {
  const fetchFn = serving('t0');
  const { result, rerender } = await start(fetchFn);
  fetchFn.mockImplementation(() => new Promise<Response>(() => {}));
  await rerender(makeBundle());
  expect(result.current).toEqual({ state: 'offline', snapshot: null, updatedAt: NOW_S * 1000 });
});

it('matchRatio < 0.5 is a mismatch without data and asks for a new timetable once', async () => {
  const bundle = makeBundle();
  const fetchFn = serving('t0', 'x', 'y');
  const first = await start(fetchFn, bundle);
  expect(first.result.current).toEqual({ state: 'mismatch', snapshot: null, updatedAt: NOW_S * 1000 });
  await advance(60_000);
  await act(async () => appState('background'));
  await act(async () => appState('active'));
  expect(first.refresh).toHaveBeenCalledTimes(1);

  await first.unmount();
  const again = await start(fetchFn, bundle);
  expect(again.result.current.state).toBe('mismatch');
  expect(again.refresh).not.toHaveBeenCalled();
});

it('exactly half matching is still live', async () => {
  const { result, refresh } = await start(serving('t0', 'x'));
  expect(result.current.state).toBe('live');
  expect(refresh).not.toHaveBeenCalled();
});

it('a new timetable is matched at once, and asked about again if it does not fit either', async () => {
  const fetchFn = serving('new');
  const { result, refresh, rerender } = await start(fetchFn);
  const next = makeBundle();
  next.trips.id[0] = 'new';
  await rerender(next);
  await advance(0);
  expect(result.current.state).toBe('live');
  await rerender(makeBundle());
  await advance(0);
  expect(result.current.state).toBe('mismatch');
  expect(refresh).toHaveBeenCalledTimes(2);
});

function Status() {
  const { live } = useLiveStatus();
  return <Text>{live ? 'live' : 'not live'}</Text>;
}

it('the provider polls once however many screens read the status', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(serving('t0'));
  await render(
    <RealtimeProvider bundle={makeBundle()} refreshBundle={jest.fn()} now={Date.now()}>
      <Status />
      <Status />
    </RealtimeProvider>,
  );
  await advance(0);
  expect(screen.getAllByText('live')).toHaveLength(2);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  fetchMock.mockRestore();
});

it.each([
  ['a mismatched', serving('x', 'y')],
  ['a failing', jest.fn(() => Promise.reject(new Error('no network')))],
])('useLiveStatus is not live for %s feed', async (_, answer) => {
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(answer);
  await render(
    <RealtimeProvider bundle={makeBundle()} refreshBundle={jest.fn()} now={Date.now()}>
      <Status />
    </RealtimeProvider>,
  );
  await advance(0);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByText('not live')).toBeTruthy();
  fetchMock.mockRestore();
});

it('the provider hands out the delays of a live feed and drops them once the reports age', async () => {
  // t0 stands at U2Z1 (scheduled 8:10) at 8:12.
  const reported = at('2026-12-16', '08:12') / 1000;
  jest.setSystemTime(reported * 1000);
  const body = Uint8Array.from([
    ...header(reported),
    ...entity([...trip('t0'), ...uint(4, 1), ...uint(5, reported), ...text(7, 'U02Z01')]),
  ]).buffer;
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(jest.fn(async () => response(() => body)));
  const bundle = makeBundle();
  const refresh = jest.fn();
  function Delays() {
    return <Text>{`delay ${useDelays().get(0)?.delaySec ?? 'none'}`}</Text>;
  }
  const tree = (now: number) => (
    <RealtimeProvider bundle={bundle} refreshBundle={refresh} now={now}>
      <Delays />
    </RealtimeProvider>
  );
  const view = await render(tree(reported * 1000));
  await advance(0);
  expect(screen.getByText('delay 120')).toBeTruthy();
  await view.rerender(tree((reported + 121) * 1000));
  expect(screen.getByText('delay none')).toBeTruthy();
  fetchMock.mockRestore();
});
