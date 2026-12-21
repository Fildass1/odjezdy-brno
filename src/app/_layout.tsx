import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="stop/[group]" options={{ title: 'Zastávka' }} />
      <Stack.Screen name="about" options={{ title: 'O aplikaci' }} />
    </Stack>
  );
}
