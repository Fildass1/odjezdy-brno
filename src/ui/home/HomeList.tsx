import { useCallback } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import type { Bundle } from '../../../contracts/timetable';
import { FavouriteStopCard } from './FavouriteStopCard';
import { NearbyStopCard } from './NearbyStopCard';
import { SectionHeading } from './SectionHeading';
import { useFlipped } from './useFlipped';
import type { HomeItem } from './useHomeItems';

interface Props {
  items: HomeItem[];
  bundle: Bundle | null;
  now: number;
  canEdit: boolean; // there is a favourite to edit
  onEdit(): void;
  onOpenStop(platformId: string): void;
}

/** The scrollable list of the main screen: picks the component for each entry. */
export function HomeList({ items, bundle, now, canEdit, onEdit, onOpenStop }: Props) {
  const { flipped, toggle } = useFlipped();

  const renderItem = useCallback(
    ({ item }: { item: HomeItem }) => {
      if (item.kind === 'section') {
        return <SectionHeading title={item.title} onEdit={item.key === 's-fav' && canEdit ? onEdit : undefined} />;
      }
      if (item.kind === 'note') return <Text style={styles.note}>{item.text}</Text>;
      if (!bundle) return null;
      const shared = { bundle, now, flipped, onToggle: toggle, onOpenStop };
      if (item.kind === 'fav') return <FavouriteStopCard item={item} onEdit={onEdit} {...shared} />;
      return <NearbyStopCard item={item} {...shared} />;
    },
    [bundle, now, onOpenStop, onEdit, canEdit, flipped, toggle],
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
  note: { fontSize: 14, color: '#555', paddingHorizontal: 14, paddingVertical: 8 },
});
