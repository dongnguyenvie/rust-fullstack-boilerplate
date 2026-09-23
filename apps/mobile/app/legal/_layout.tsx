import { Stack } from 'expo-router';

const BRAND = '#7444C0';

export default function LegalLayout() {
  return <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }} />;
}
