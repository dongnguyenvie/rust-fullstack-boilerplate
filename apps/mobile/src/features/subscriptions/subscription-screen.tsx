import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { SettingsRow, SettingsSection } from '@/features/settings';
import { useMySubscription } from './use-subscription';

/** Settings → Subscription: plan, renewal date, store, manage and restore (SUB-10, SUB-16). */
export function SubscriptionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { subscription, status, restoring, restore, manage } = useMySubscription();
  const [note, setNote] = useState<string | null>(null);

  if (status === 'loading') return <ActivityIndicator className="mt-10" />;
  if (!subscription) return <Text className="p-6 text-center text-muted-foreground">{t('subscriptions.settings.error')}</Text>;

  const paid = subscription.plan !== 'FREE';
  const date = subscription.expiresAt ? new Date(subscription.expiresAt).toLocaleDateString() : null;
  const payment = subscription.status === 'GRACE';

  async function onRestore() {
    setNote(t(`subscriptions.restore.${await restore()}`));
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-6 p-5 pb-12">
      {payment ? (
        <View className="rounded-card bg-muted p-4">
          <Text className="font-semibold">{t('subscriptions.settings.paymentIssue')}</Text>
        </View>
      ) : null}
      <SettingsSection title={t('subscriptions.settings.current')}>
        <SettingsRow label={t('subscriptions.settings.plan')} value={t(`subscriptions.plans.${subscription.plan}`)} />
        {paid ? (
          <>
            <Separator />
            <SettingsRow
              label={subscription.willRenew ? t('subscriptions.settings.renews') : t('subscriptions.settings.ends')}
              value={date}
            />
            <Separator />
            <SettingsRow label={t('subscriptions.settings.store')} value={subscription.store ? t(`subscriptions.stores.${subscription.store}`) : null} />
          </>
        ) : null}
      </SettingsSection>
      {paid ? (
        <Button variant="outline" onPress={() => void manage()}>
          <Text>{t('subscriptions.settings.manage')}</Text>
        </Button>
      ) : (
        <Button onPress={() => router.push({ pathname: '/paywall', params: { entry: 'settings' } })}>
          <Text>{t('subscriptions.settings.upgrade')}</Text>
        </Button>
      )}
      <Button variant="ghost" disabled={restoring} onPress={() => void onRestore()}>
        {restoring ? <ActivityIndicator /> : <Text>{t('subscriptions.restore.action')}</Text>}
      </Button>
      {note ? <Text className="text-center text-sm text-muted-foreground">{note}</Text> : null}
    </ScrollView>
  );
}
