import type { Bundle } from '../../../contracts/timetable';
import type { DelayMap } from '../../engine/rows';
import { StopCard } from '../StopCard';
import type { HomeItem } from './useHomeItems';

interface Props {
  item: Extract<HomeItem, { kind: 'fav' }>;
  bundle: Bundle;
  now: number;
  delays: DelayMap;
  flipped: ReadonlySet<string>;
  onToggle(key: string): void;
  onOpenStop(platformId: string): void;
  onEdit(): void;
}

/** A favourite on the main screen: collapsed when far away unless the user flipped it. */
export function FavouriteStopCard({ item, bundle, now, delays, flipped, onToggle, onOpenStop, onEdit }: Props) {
  const n = new Set(item.platforms.map((p) => bundle.platforms[p]!.group)).size;
  const count = n === 0 ? undefined : `${n} ${n === 1 ? 'zastávka' : n >= 2 && n <= 4 ? 'zastávky' : 'zastávek'}`;
  // The key includes the default, so a choice made while the card was far does not carry over to when it is near.
  const flipKey = `${item.key}:${item.far ? 'far' : 'near'}`;
  return (
    <StopCard
      collapsed={item.far !== flipped.has(flipKey)}
      onToggle={() => onToggle(flipKey)}
      bundle={bundle}
      now={now}
      delays={delays}
      platforms={item.platforms}
      title={item.card.name}
      star
      right={count}
      accessibilityTitle={`Oblíbené ${item.card.name}${count ? `, ${count}` : ''}`}
      onFix={item.changed ? onEdit : undefined}
      onOpenStop={onOpenStop}
    />
  );
}
