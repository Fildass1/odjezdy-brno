import { TimetableBanner } from './TimetableBanner';

interface Props {
  expired: boolean;
  stale: boolean;
  onRetry(): void;
}

/** The warnings about an old timetable that a screen shows under its top bar. */
export function TimetableWarnings({ expired, stale, onRetry }: Props) {
  return (
    <>
      {expired ? <TimetableBanner problem="expired" onRetry={onRetry} /> : null}
      {stale ? <TimetableBanner problem="stale" onRetry={onRetry} /> : null}
    </>
  );
}
