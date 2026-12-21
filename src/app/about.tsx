import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { useBundle } from '@/data/BundleContext';
import { addDays } from '@/engine/time';
import { dateLabel } from '@/ui/format';

/** About screen: data attribution, app version, timetable version and validity. */
export default function About() {
  const { bundle } = useBundle();
  const appVersion = Constants.expoConfig?.version ?? '?';
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Data: KORDIS JMK (CC BY)</Text>
      <Text style={styles.text}>Verze aplikace: {appVersion}</Text>
      <Text style={styles.text}>Verze jízdního řádu: {bundle?.version ?? '-'}</Text>
      {bundle ? (
        <Text style={styles.text}>
          Platnost: {dateLabel(bundle.startDate)} - {dateLabel(addDays(bundle.startDate, bundle.days - 1))}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12 },
  text: { fontSize: 16 },
});
