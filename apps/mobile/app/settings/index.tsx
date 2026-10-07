import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import type { Locale } from '@/features/i18n';
import { openLegal } from '@/features/legal';
import { useSession } from '@/features/session';
import {
  appVersionLabel,
  SettingsRow,
  SettingsSection,
  useChangeLanguage,
  useSettingsMe,
  useSignOutEverywhere,
} from '@/features/settings';
import { getAnalyticsConsent, setAnalyticsConsent } from '@/lib/observability';
import { errorMessage } from '@/lib/graphql';

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { email, phone, identities } = useSettingsMe();
  const changeLanguage = useChangeLanguage();
  const { signOut } = useSession();
  const { signOutEverywhere } = useSignOutEverywhere();
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    void getAnalyticsConsent().then(setAnalytics);
  }, []);

  function toggleAnalytics(next: boolean) {
    setAnalytics(next);
    void setAnalyticsConsent(next);
  }

  function confirmSignOut() {
    Alert.alert(t('settings.signOut.title'), t('settings.signOut.body'), [
      { text: t('settings.cancel'), style: 'cancel' },
      { text: t('settings.signOut.confirm'), style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  function confirmSignOutEverywhere() {
    Alert.alert(t('settings.signOutEverywhere.title'), t('settings.signOutEverywhere.body'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.signOutEverywhere.confirm'),
        style: 'destructive',
        onPress: async () => {
          const result = await signOutEverywhere();
          if (!result.ok) Alert.alert(errorMessage(t, ['settings', 'auth'], result.error));
        },
      },
    ]);
  }

  const methods = identities.map((i) => t(`settings.methods.providers.${i.provider}`)).join(', ');

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-6 p-5 pb-12">
      <SettingsSection title={t('settings.sections.account')}>
        <SettingsRow label={t('settings.email.row')} value={email} onPress={() => router.push('/settings/email')} />
        <Separator />
        <SettingsRow label={t('settings.phone.row')} value={phone ?? t('settings.phone.add')} onPress={() => router.push('/settings/phone')} />
        <Separator />
        <SettingsRow label={t('settings.methods.title')} value={methods} onPress={() => router.push('/settings/sign-in-methods')} />
      </SettingsSection>

      <SettingsSection title={t('settings.sections.app')}>
        <SettingsRow label={t('subscriptions.settings.row')} onPress={() => router.push('/settings/subscription')} />
        <Separator />
        <SettingsRow label={t('invite.title')} onPress={() => router.push('/settings/invite')} />
        <Separator />
        <SettingsRow label={t('notifications.settings.title')} onPress={() => router.push('/settings/notifications')} />
        <Separator />
        <SettingsRow label={t('safety.center.title')} onPress={() => router.push('/safety')} />
        <Separator />
        <View className="gap-2 py-3">
          <Text>{t('common.language')}</Text>
          <Tabs value={i18n.language} onValueChange={(v) => void changeLanguage(v as Locale)}>
            <TabsList>
              <TabsTrigger value="en">
                <Text>{t('common.english')}</Text>
              </TabsTrigger>
              <TabsTrigger value="vi">
                <Text>{t('common.vietnamese')}</Text>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </View>
        <Separator />
        <View className="flex-row items-center gap-4 py-3">
          <View className="flex-1 gap-0.5">
            <Text>{t('settings.analytics.title')}</Text>
            <Text className="text-xs text-muted-foreground">{t('settings.analytics.body')}</Text>
          </View>
          <Switch checked={analytics} onCheckedChange={toggleAnalytics} aria-label={t('settings.analytics.title')} />
        </View>
      </SettingsSection>

      <SettingsSection title={t('settings.sections.help')}>
        <SettingsRow label={t('support.contactRow')} onPress={() => router.push('/support')} />
        <Separator />
        <SettingsRow label={t('support.feedbackRow')} onPress={() => router.push({ pathname: '/support', params: { category: 'FEEDBACK' } })} />
      </SettingsSection>

      <SettingsSection title={t('settings.sections.legal')}>
        <SettingsRow label={t('legal.titles.terms')} onPress={() => openLegal('terms')} />
        <Separator />
        <SettingsRow label={t('legal.titles.privacy')} onPress={() => openLegal('privacy')} />
        <Separator />
        <SettingsRow label={t('legal.titles.community-guidelines')} onPress={() => openLegal('community-guidelines')} />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow label={t('settings.signOut.row')} onPress={confirmSignOut} />
        <Separator />
        <SettingsRow label={t('settings.signOutEverywhere.row')} onPress={confirmSignOutEverywhere} />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow label={t('settings.dataExport.row')} onPress={() => router.push('/settings/data-export')} />
        <Separator />
        <SettingsRow label={t('settings.delete.row')} destructive onPress={() => router.push('/settings/delete-account')} />
      </SettingsSection>

      <Text className="text-center text-xs text-muted-foreground">{t('settings.version', { version: appVersionLabel() })}</Text>
    </ScrollView>
  );
}
