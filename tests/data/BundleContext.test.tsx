import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { type AppStateStatus, Text } from 'react-native';
import { BundleProvider, useBundle } from '@/data/BundleContext';
import type { FileIo } from '@/data/bundleStore';
import { addDays, localDate } from '@/engine/time';
import { captureAppState, restoreAppState } from '../helpers/appState';
import { bundle, fakeFetch, memoryIo, serving } from './memoryIo';

const today = () => localDate(Date.now());
function Probe() {
  const { status, bundle: b, updateFailed, refresh } = useBundle();
  return <Text onPress={refresh}>{`${status}|${b?.version ?? '-'}|${updateFailed}`}</Text>;
}
const mount = (io: FileIo, fetchFn: typeof fetch) =>
  render(
    <BundleProvider io={io} fetchFn={fetchFn}>
      <Probe />
    </BundleProvider>,
  );
const shows = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const storedIo = (b: ReturnType<typeof bundle>) =>
  memoryIo({ [`bundle-${b.version}.json`]: JSON.stringify(b), 'current.json': JSON.stringify({ version: b.version }) });
function StaleProbe() {
  const { status, stale } = useBundle();
  return <Text>{`${status}|${stale}`}</Text>;
}
/** A request that stays unanswered for the whole test; ended afterwards so that its timeout timer is cleared. */
const hanging: ((e: Error) => void)[] = [];
const never = (() => new Promise((_, reject) => hanging.push(reject))) as unknown as typeof fetch;
afterEach(() => hanging.splice(0).forEach((reject) => reject(new Error('test over'))));

it('serves the stored bundle without waiting for the network (AC1)', async () => {
  await mount(storedIo(bundle('aaa', today())), never);
  await shows('ready|aaa|false');
});

it('switches to a newer bundle downloaded in the background', async () => {
  await mount(storedIo(bundle('aaa', today())), serving(bundle('bbb', today())));
  await shows('ready|bbb|false');
});

it('with nothing stored it starts the first download by itself', async () => {
  await mount(memoryIo(), serving(bundle('aaa', today())));
  await shows('ready|aaa|false');
});

it('reports a failed first download and recovers on refresh()', async () => {
  let online = false;
  const up = serving(bundle('aaa', today()));
  const down = fakeFetch({});
  await mount(memoryIo(), ((url: string) => (online ? up : down)(url)) as typeof fetch);
  await shows('missing|-|true');
  online = true;
  await fireEvent.press(screen.getByText('missing|-|true'));
  await shows('ready|aaa|false');
});

it('refresh() while an update is running does not start a second one', async () => {
  const fetchFn = jest.fn(never);
  await mount(memoryIo(), fetchFn);
  await shows('missing|-|false');
  await fireEvent.press(screen.getByText('missing|-|false'));
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it('unreadable storage counts as missing', async () => {
  const io = memoryIo();
  io.list = async () => Promise.reject(new Error('io'));
  await mount(io, never);
  await shows('missing|-|false');
});

it('a bundle that no longer covers today is expired but still served', async () => {
  await mount(storedIo(bundle('aaa', addDays(today(), -30))), fakeFetch({}));
  await shows('expired|aaa|true');
});

it.each([
  [-21, 400, 'ready|false'],
  [-22, 400, 'ready|true'],
  [-30, 14, 'expired|false'], // the expired notice already says it
])('a stored bundle starting %i days from today, %i days long: %s', async (start, days, text) => {
  const base = bundle('aaa', addDays(today(), start));
  const old = { ...base, days, services: base.services.map(() => '1'.repeat(days)) };
  await render(
    <BundleProvider io={storedIo(old)} fetchFn={never}>
      <StaleProbe />
    </BundleProvider>,
  );
  await shows(text);
});

describe('checking again when the app returns to the foreground', () => {
  const MINUTE = 60_000;
  let now = 0;
  let send: (s: AppStateStatus) => void;
  beforeEach(() => {
    now = Date.now();
    send = captureAppState();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    restoreAppState();
  });

  const appState = (s: AppStateStatus) => act(async () => send(s));
  const after = async (ms: number) => {
    now += ms;
    await appState('active');
  };

  it('at most once per hour after a successful check, and takes what it finds', async () => {
    let served = serving(bundle('aaa', today()));
    const fetchFn = jest.fn((url: string) => served(url));
    await mount(storedIo(bundle('aaa', today())), fetchFn as unknown as typeof fetch);
    await shows('ready|aaa|false');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    served = serving(bundle('bbb', today()));
    await after(59 * MINUTE);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await after(MINUTE);
    await shows('ready|bbb|false');
  });

  it('retries a failed check after a minute', async () => {
    const fetchFn = fakeFetch({});
    await mount(storedIo(bundle('aaa', today())), fetchFn);
    await shows('ready|aaa|true');
    await after(MINUTE - 1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await after(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('never runs two checks at once, and going to the background does not check', async () => {
    const fetchFn = jest.fn(never);
    await mount(storedIo(bundle('aaa', today())), fetchFn);
    await shows('ready|aaa|false');
    await after(120 * MINUTE);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const failing = fakeFetch({});
    await screen.unmount();
    await mount(storedIo(bundle('aaa', today())), failing);
    await shows('ready|aaa|true');
    now += 120 * MINUTE;
    await appState('background');
    expect(failing).toHaveBeenCalledTimes(1);
  });
});

function OutdatedProbe() {
  const { status, bundle: b, appOutdated, refresh } = useBundle();
  return <Text onPress={refresh}>{`${status}|${b?.version ?? '-'}|${appOutdated}`}</Text>;
}

it.each([
  ['a stored timetable, which keeps working', () => storedIo(bundle('aaa', today())), 'ready|aaa'],
  ['nothing stored', () => memoryIo(), 'missing|-'],
])('a newer published format with %s reports an outdated app until a check succeeds', async (_, io, state) => {
  let served = serving(bundle('bbb', today()), { formatVersion: 2 as 1 });
  await render(
    <BundleProvider io={io()} fetchFn={((url: string) => served(url)) as typeof fetch}>
      <OutdatedProbe />
    </BundleProvider>,
  );
  await shows(`${state}|true`);
  served = fakeFetch({}); // a network failure does not take the knowledge back
  await fireEvent.press(screen.getByText(`${state}|true`));
  await shows(`${state}|true`);
  served = serving(bundle('ccc', today()));
  await fireEvent.press(screen.getByText(`${state}|true`));
  await shows('ready|ccc|false');
});

function UpdatingProbe() {
  const { updating, updateFailed, refresh } = useBundle();
  return <Text onPress={refresh}>{`updating ${updating}, failed ${updateFailed}`}</Text>;
}

it('says that an update is running until it ends', async () => {
  const fetchFn = jest.fn(never);
  await render(
    <BundleProvider io={storedIo(bundle('aaa', today()))} fetchFn={fetchFn}>
      <UpdatingProbe />
    </BundleProvider>,
  );
  await shows('updating true, failed false');
  await act(async () => hanging.splice(0).forEach((reject) => reject(new Error('offline'))));
  await shows('updating false, failed true');
  await fireEvent.press(screen.getByText('updating false, failed true'));
  await shows('updating true, failed false');
});

function NewerProbe() {
  const { bundle: b, nothingNewer, refresh } = useBundle();
  return <Text onPress={refresh}>{`${b?.version ?? '-'}, nothing newer ${nothingNewer}`}</Text>;
}

it('remembers that the last check found nothing newer, until the next one', async () => {
  let served: typeof fetch = serving(bundle('aaa', today()));
  await render(
    <BundleProvider io={storedIo(bundle('aaa', today()))} fetchFn={((url: string) => served(url)) as typeof fetch}>
      <NewerProbe />
    </BundleProvider>,
  );
  await shows('aaa, nothing newer true');
  served = never;
  await fireEvent.press(screen.getByText('aaa, nothing newer true'));
  await shows('aaa, nothing newer false');
  await act(async () => hanging.splice(0).forEach((reject) => reject(new Error('offline'))));
  await shows('aaa, nothing newer false');
  served = serving(bundle('bbb', today()));
  await fireEvent.press(screen.getByText('aaa, nothing newer false'));
  await shows('bbb, nothing newer false');
});
