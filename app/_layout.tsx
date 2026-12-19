import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Odjezdy Brno' }} />
      <Stack.Screen name="about" options={{ title: 'O aplikaci' }} />
    </Stack>
  );
}
