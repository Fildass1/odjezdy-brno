import { StyleSheet, View } from 'react-native';
import { cardStyles } from './cardStyles';
import { IconButton } from './editFavourites/IconButton';
import { NameInput } from './editFavourites/NameInput';
import { PlatformRow } from './editFavourites/PlatformRow';

interface Props {
  name: string;
  platforms: { id: string; label: string }[];
  isFirst: boolean;
  isLast: boolean;
  onRename(name: string): void;
  onMove(delta: -1 | 1): void;
  onDelete(): void;
  onRemovePlatform(platformId: string): void;
}

/** One favourite card on the edit screen: name, order, platforms, delete. */
export function FavouriteEditCard(props: Props) {
  const { name, platforms, isFirst, isLast, onRename, onMove, onDelete, onRemovePlatform } = props;
  return (
    <View style={[cardStyles.surface, cardStyles.card]}>
      <View style={styles.row}>
        <NameInput name={name} onRename={onRename} />
        <IconButton icon="↑" label={`Posunout ${name} nahoru`} onPress={() => onMove(-1)} disabled={isFirst} />
        <IconButton icon="↓" label={`Posunout ${name} dolů`} onPress={() => onMove(1)} disabled={isLast} />
        <IconButton icon="🗑" label={`Smazat ${name}`} onPress={onDelete} />
      </View>
      {platforms.map((p) => (
        <PlatformRow key={p.id} label={p.label} onRemove={() => onRemovePlatform(p.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
