import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';

const BRAND = '#7444C0';

export default function SettingsLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('settings.title'), headerLeft: () => <StackRootBack /> }} />
      <Stack.Screen name="notifications" options={{ title: t('notifications.settings.title') }} />
      <Stack.Screen name="email" options={{ title: t('settings.email.title') }} />
      <Stack.Screen name="phone" options={{ title: t('settings.phone.title') }} />
      <Stack.Screen name="sign-in-methods" options={{ title: t('settings.methods.title') }} />
      <Stack.Screen name="subscription" options={{ title: t('subscriptions.settings.title') }} />
      <Stack.Screen name="invite" options={{ title: t('invite.title') }} />
      <Stack.Screen name="data-export" options={{ title: t('settings.dataExport.title') }} />
      <Stack.Screen name="delete-account" options={{ title: t('settings.delete.title') }} />
    </Stack>
  );
}
