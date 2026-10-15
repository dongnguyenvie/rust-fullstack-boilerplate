import { Stack } from 'expo-router';
import { StackRootBack } from '@/components/stack-root-back';
import { useStackScreenOptions } from '@/components/use-stack-screen-options';

export default function LegalLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="[document]" options={{ headerLeft: () => <StackRootBack /> }} />
    </Stack>
  );
}
