import { Stack } from 'expo-router';
import { StackRootBack } from '@/components/stack-root-back';

const BRAND = '#7444C0';

export default function LegalLayout() {
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="[document]" options={{ headerLeft: () => <StackRootBack /> }} />
    </Stack>
  );
}
