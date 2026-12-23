import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BRAND } from '../colors';

interface Props {
  title: string;
  distance: string | null;
  status: ReactNode; // how fresh the real-time data is
  favourited: boolean;
  onBack(): void;
  onStar?: (() => void) | undefined; // no star button when there is nothing to save
}

/** Top bar of the stop detail: back, stop name, favourite star, the distance to the stop and the real-time status. */
export function StopHeader({ title, distance, status, favourited, onBack, onStar }: Props) {
  return (
    <>
      <View style={styles.bar}>
        <Pressable style={styles.button} onPress={onBack} accessibilityRole="button" accessibilityLabel="Zpět">
          <Text style={styles.icon}>‹</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {onStar ? (
          <Pressable
            testID="fav-star"
            style={styles.button}
            onPress={onStar}
            accessibilityRole="button"
            accessibilityLabel="Přidat do oblíbených"
          >
            <Text style={styles.icon}>{favourited ? '★' : '☆'}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.subBar}>
        {distance ? <Text style={styles.sub}>{distance}</Text> : null}
        <Text style={styles.sub}>
          {distance ? ' · ' : ''}
          {status}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: BRAND, flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 4 },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  icon: { color: '#fff', fontSize: 24 },
  title: { flex: 1, color: '#fff', fontWeight: '700', fontSize: 18 },
  subBar: { backgroundColor: BRAND, flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 10 },
  sub: { color: '#fff', fontSize: 13 },
});
