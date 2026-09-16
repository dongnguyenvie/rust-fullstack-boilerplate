import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="name" />
      <Stack.Screen name="birthday" />
      <Stack.Screen name="gender" />
      <Stack.Screen name="interested-in" />
      <Stack.Screen name="photos" />
      <Stack.Screen name="location" />
      {/* No way back once the account is deleted (P1.2). */}
      <Stack.Screen name="underage" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
