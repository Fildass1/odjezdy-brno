import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';

/** About screen: data attribution, app version and a placeholder for the timetable version. */
export default function About() {
  const appVersion = Constants.expoConfig?.version ?? '?';
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Data: KORDIS JMK (CC BY)</Text>
      <Text style={styles.text}>Verze aplikace: {appVersion}</Text>
      <Text style={styles.text}>Verze jízdního řádu: -</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12 },
  text: { fontSize: 16 },
});
