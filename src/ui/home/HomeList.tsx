import { useCallback } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import type { DelayMap } from '../../engine/rows';
import { Note } from '../Note';
import { useToggleSet } from '../useToggleSet';
import { FavouriteStopCard } from './FavouriteStopCard';
import { NearbyStopCard } from './NearbyStopCard';
import { SectionHeading } from './SectionHeading';
import type { HomeItem } from './useHomeItems';

interface Props {
  items: HomeItem[];
  bundle: Bundle | null;
  now: number;
  delays: DelayMap;
  canEdit: boolean; // there is a favourite to edit
  onEdit(): void;
  onOpenStop(platformId: string): void;
}

/** The scrollable list of the main screen: picks the component for each entry. */
export function HomeList({ items, bundle, now, delays, canEdit, onEdit, onOpenStop }: Props) {
  const [flipped, toggle] = useToggleSet(); // cards the user flipped from their default

  const renderItem = useCallback(
    ({ item }: { item: HomeItem }) => {
      if (item.kind === 'section') {
        return <SectionHeading title={item.title} onEdit={item.key === 's-fav' && canEdit ? onEdit : undefined} />;
      }
      if (item.kind === 'note') return <Note compact>{item.text}</Note>;
      if (!bundle) return null;
      const shared = { bundle, now, delays, flipped, onToggle: toggle, onOpenStop };
      if (item.kind === 'fav') return <FavouriteStopCard item={item} onEdit={onEdit} {...shared} />;
      return <NearbyStopCard item={item} {...shared} />;
    },
    [bundle, now, delays, onOpenStop, onEdit, canEdit, flipped, toggle],
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.key}
      renderItem={renderItem}
      extraData={now}
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24 },
});
