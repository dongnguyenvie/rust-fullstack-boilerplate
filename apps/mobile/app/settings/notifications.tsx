import { BellOff, RefreshCw } from 'lucide-react-native';
import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { useMarketingEmailOptIn, useNotificationPreferences, usePushPermission, type PreferenceKey } from '@/features/notifications';
import { SettingsSection } from '@/features/settings';
import { useThemeColors } from '@/lib/theme';

const KEYS: PreferenceKey[] = ['newMatch', 'newMessage', 'superLike', 'accountUpdates'];

/** NTF-11, NTF-13: per-type push toggles, with a way to the OS settings when push is off there; MKT-4: marketing email. */
export default function NotificationSettingsScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { preferences, loading, loadError, failed, toggle, reload } = useNotificationPreferences();
  const { permission, request } = usePushPermission();
  const marketing = useMarketingEmailOptIn();

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-6 p-5 pb-12">
      {permission === 'denied' || permission === 'undetermined' ? (
        <View className="gap-3 rounded-lg border border-border bg-card p-4">
          <View className="flex-row items-center gap-3">
            <BellOff size={22} color={colors.primary} />
            <Text className="flex-1 font-semibold">{t('notifications.settings.offTitle')}</Text>
          </View>
          <Text className="text-sm text-muted-foreground">
            {permission === 'denied' ? t('notifications.settings.deniedBody') : t('notifications.settings.askBody')}
          </Text>
          <Button size="sm" onPress={() => (permission === 'denied' ? void Linking.openSettings() : void request())}>
            <Text>{permission === 'denied' ? t('common.openSettings') : t('notifications.settings.turnOn')}</Text>
          </Button>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : loadError ? (
        <View className="items-center gap-3">
          <Text className="text-center text-muted-foreground">{t('notifications.settings.loadError')}</Text>
          <Button variant="outline" size="sm" onPress={reload}>
            <RefreshCw size={16} color={colors.primary} />
            <Text>{t('common.retry')}</Text>
          </Button>
        </View>
      ) : (
        <SettingsSection title={t('notifications.settings.section')}>
          {KEYS.map((key, index) => (
            <View key={key}>
              {index > 0 ? <Separator /> : null}
              <View className="flex-row items-center gap-4 py-3">
                <View className="flex-1 gap-0.5">
                  <Text>{t(`notifications.settings.types.${key}.title`)}</Text>
                  <Text className="text-xs text-muted-foreground">{t(`notifications.settings.types.${key}.body`)}</Text>
                </View>
                <Switch
                  checked={preferences[key]}
                  onCheckedChange={(value) => void toggle(key, value)}
                  aria-label={t(`notifications.settings.types.${key}.title`)}
                />
              </View>
            </View>
          ))}
        </SettingsSection>
      )}

      {failed ? <Text className="text-center text-sm text-pass">{t('notifications.settings.saveFailed')}</Text> : null}
      <Text className="px-1 text-xs text-muted-foreground">{t('notifications.settings.hint')}</Text>

      <SettingsSection title={t('notifications.settings.email.section')}>
        <View className="flex-row items-center gap-4 py-3">
          <View className="flex-1 gap-0.5">
            <Text>{t('notifications.settings.email.title')}</Text>
            <Text className="text-xs text-muted-foreground">{t('notifications.settings.email.body')}</Text>
          </View>
          <Switch
            checked={marketing.optIn}
            disabled={!marketing.ready}
            onCheckedChange={(value) => void marketing.toggle(value)}
            aria-label={t('notifications.settings.email.title')}
          />
        </View>
      </SettingsSection>
      {marketing.failed ? <Text className="text-center text-sm text-pass">{t('notifications.settings.saveFailed')}</Text> : null}
    </ScrollView>
  );
}
