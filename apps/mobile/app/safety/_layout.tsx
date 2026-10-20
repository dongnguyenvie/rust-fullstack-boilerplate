import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';
import { useStackScreenOptions } from '@/components/use-stack-screen-options';

/** A deep link or push straight to a nested screen still gets `index` underneath for Back (ENG-344). */
export const unstable_settings = { initialRouteName: 'index' };

export default function SafetyLayout() {
  const screenOptions = useStackScreenOptions();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t('safety.center.title'), headerLeft: () => <StackRootBack /> }}
      />
      <Stack.Screen name="contacts" options={{ title: t('safety.contacts.title') }} />
    </Stack>
  );
}
