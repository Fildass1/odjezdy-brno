import type { Bundle } from '../../../contracts/timetable';
import type { DelayMap } from '../../engine/rows';
import { StopCard } from '../StopCard';
import type { HomeItem } from './useHomeItems';

interface Props {
  item: Extract<HomeItem, { kind: 'nearby' }>;
  bundle: Bundle;
  now: number;
  delays: DelayMap;
  flipped: ReadonlySet<string>;
  onToggle(key: string): void;
  onOpenStop(platformId: string): void;
}

/** A nearby stop on the main screen, with its distance. */
export function NearbyStopCard({ item, bundle, now, delays, flipped, onToggle, onOpenStop }: Props) {
  const name = bundle.groups[item.ng.group]!.name;
  const dist = `${Math.round(item.ng.distanceM)} m`;
  return (
    <StopCard
      collapsed={flipped.has(item.key)}
      onToggle={() => onToggle(item.key)}
      bundle={bundle}
      now={now}
      delays={delays}
      platforms={item.ng.platforms}
      title={name}
      right={dist}
      accessibilityTitle={`Zastávka ${name}, ${dist}`}
      onOpenStop={onOpenStop}
    />
  );
}
