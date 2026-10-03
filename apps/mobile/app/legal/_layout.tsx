import { Stack } from 'expo-router';
import { useThemeColors } from '@/lib/theme';
import { StackRootBack } from '@/components/stack-root-back';

export default function LegalLayout() {
  const colors = useThemeColors();
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="[document]" options={{ headerLeft: () => <StackRootBack /> }} />
    </Stack>
  );
}
