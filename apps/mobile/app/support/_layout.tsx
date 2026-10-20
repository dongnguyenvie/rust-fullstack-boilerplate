import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';
import { useStackScreenOptions } from '@/components/use-stack-screen-options';

export default function SupportLayout() {
  const screenOptions = useStackScreenOptions();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t('support.title'), headerLeft: () => <StackRootBack /> }}
      />
    </Stack>
  );
}
