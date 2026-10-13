import { Stack } from 'expo-router';

/** A deep link or push straight to a nested screen still gets `index` underneath for Back (ENG-344). */
export const unstable_settings = { initialRouteName: 'index' };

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
