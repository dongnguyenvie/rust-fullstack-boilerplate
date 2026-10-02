import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

const BRAND = '#7444C0';

/** A deep link straight to `verification` (NTF-27) still gets the profile underneath for Back. */
export const unstable_settings = { initialRouteName: 'index' };

export default function ProfileLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="edit" options={{ title: t('profile.edit.title') }} />
      <Stack.Screen name="preview" options={{ title: t('profile.preview.title') }} />
      <Stack.Screen name="verification" options={{ title: t('verification.title') }} />
      <Stack.Screen name="discovery" options={{ title: t('profile.discovery.title') }} />
    </Stack>
  );
}
