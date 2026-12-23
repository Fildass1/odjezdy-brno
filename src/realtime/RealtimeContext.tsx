import { createContext, type ReactNode, useContext } from 'react';
import type { Bundle } from '../../contracts/timetable';
import { NO_REALTIME, useRealtime } from './useRealtime';

const RealtimeContext = createContext(NO_REALTIME);

interface Props {
  bundle: Bundle | null;
  refreshBundle: () => void;
  children: ReactNode;
}

/** Runs the one real-time poll of the app, so that stacked screens do not each download the feed. */
export function RealtimeProvider({ bundle, refreshBundle, children }: Props) {
  return <RealtimeContext value={useRealtime(bundle, refreshBundle)}>{children}</RealtimeContext>;
}

/** Whether real-time data is coming in, and when the last received feed was made. */
export function useLiveStatus(): { live: boolean; updatedAt: number | null } {
  const { state, updatedAt } = useContext(RealtimeContext);
  return { live: state === 'live', updatedAt };
}
