import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

const BRAND = '#7444C0';

export default function SafetyLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('safety.center.title') }} />
      <Stack.Screen name="contacts" options={{ title: t('safety.contacts.title') }} />
    </Stack>
  );
}
