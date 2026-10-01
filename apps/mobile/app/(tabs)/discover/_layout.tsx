import { Stack } from 'expo-router';

export default function DiscoverLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      {/* DIS-116: the Passport city picker. */}
      <Stack.Screen name="passport" options={{ presentation: 'modal' }} />
      {/* DIS-133: one Explore theme deck. */}
      <Stack.Screen name="explore/[theme]" />
    </Stack>
  );
}
