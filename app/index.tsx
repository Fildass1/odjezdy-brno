import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export default function Home() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Přidej oblíbenou zastávku ☆</Text>
      <Link href="/about" style={styles.link}>
        O aplikaci
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  text: { fontSize: 18 },
  link: { fontSize: 16, color: '#1a6fd1' },
});
