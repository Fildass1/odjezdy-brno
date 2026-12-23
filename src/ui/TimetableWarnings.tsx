import { TimetableBanner } from './TimetableBanner';

interface Props {
  expired: boolean;
  stale: boolean;
  appOutdated: boolean;
  onRetry(): void;
}

/** The warnings about an old timetable or app that a screen shows under its top bar. */
export function TimetableWarnings({ expired, stale, appOutdated, onRetry }: Props) {
  const retry = appOutdated ? undefined : onRetry;
  return (
    <>
      {appOutdated ? <TimetableBanner problem="appOutdated" /> : null}
      {expired ? <TimetableBanner problem="expired" onRetry={retry} /> : null}
      {stale ? <TimetableBanner problem="stale" onRetry={retry} /> : null}
    </>
  );
}
