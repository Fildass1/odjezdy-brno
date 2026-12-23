import { TimetableBanner } from './TimetableBanner';

interface Props {
  timetable: {
    status: 'loading' | 'ready' | 'missing' | 'expired'; // 'expired': no longer covers today
    stale: boolean;
    updating: boolean;
    updateFailed: boolean;
    nothingNewer: boolean;
    appOutdated: boolean;
    refresh(): void;
  };
}

/** The warnings about an old timetable or app that a screen shows under its top bar. */
export function TimetableWarnings({ timetable }: Props) {
  const { status, stale, updating, updateFailed, nothingNewer, appOutdated, refresh } = timetable;
  const retry = appOutdated ? undefined : { running: updating, failed: updateFailed, nothingNewer, onPress: refresh };
  return (
    <>
      {appOutdated ? <TimetableBanner problem="appOutdated" /> : null}
      {status === 'expired' ? <TimetableBanner problem="expired" retry={retry} /> : null}
      {stale ? <TimetableBanner problem="stale" retry={retry} /> : null}
    </>
  );
}
