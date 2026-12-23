import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { Bundle } from '../../contracts/timetable';
import type { DelayMap } from '../engine/rows';
import { estimateDelays } from './delay';
import { tripIndexOf, useRealtime } from './useRealtime';

const NO_DELAYS: DelayMap = new Map();

const RealtimeContext = createContext({ live: false, updatedAt: null as number | null, delays: NO_DELAYS });

interface Props {
  bundle: Bundle | null;
  refreshBundle: () => void;
  now: number; // drives the ageing of vehicle reports
  children: ReactNode;
}

/**
 * Runs the one real-time poll of the app, so that stacked screens do not each download the feed, and estimates
 * the delays once for all of them.
 */
export function RealtimeProvider({ bundle, refreshBundle, now, children }: Props) {
  const { snapshot, state, updatedAt } = useRealtime(bundle, refreshBundle);
  const delays = useMemo(
    () => (bundle && snapshot ? estimateDelays(bundle, snapshot, tripIndexOf(bundle), now) : NO_DELAYS),
    [bundle, snapshot, now],
  );
  const value = useMemo(() => ({ live: state === 'live', updatedAt, delays }), [state, updatedAt, delays]);
  return <RealtimeContext value={value}>{children}</RealtimeContext>;
}

/** Whether real-time data is coming in, and when the last received feed was made. */
export function useLiveStatus(): { live: boolean; updatedAt: number | null } {
  const { live, updatedAt } = useContext(RealtimeContext);
  return { live, updatedAt };
}

/** The delays known right now, by trip; empty unless the data is live. */
export function useDelays(): DelayMap {
  return useContext(RealtimeContext).delays;
}
