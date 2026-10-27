import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SubscriptionTier, EntitlementStatus, EntitlementSource } from '@repo/core';
import { LoadError } from '@/shared/components/load-error';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';
import { errorMessage } from '@/core/graphql';
import { SettingsRow, SettingsSection } from '@/features/settings';
import { routes } from '@/core/navigation/routes';
import { formatDate } from '@/shared/utils/format-date';
import { useMySubscription } from '../hooks/use-my-subscription';
import { useRedeemCode } from '../hooks/use-redeem-code';

/** Upgrade opens the paywall on the plan above the current one; Platinum has none (SUB-21). */
const NEXT_TIER = { FREE: undefined, PLUS: 'GOLD', GOLD: 'PLATINUM', PLATINUM: null } as const;

/** Settings → Subscription: plan, renewal date, store, manage and restore (SUB-10, SUB-16). */
export function SubscriptionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { subscription, status, pending: restoring, restore, manage, reload, error } = useMySubscription();
  const { pending: redeeming, openStoreSheet, redeemPromo } = useRedeemCode(() => void reload());
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [promo, setPromo] = useState('');
  const [note, setNote] = useState<string | null>(null);

  if (status === 'loading') return <ActivityIndicator className="mt-10" />;
  if (!subscription)
    return (
      <LoadError
        title={t('subscriptions.settings.error')}
        error={error}
        ns="subscriptions"
        onRetry={() => void reload()}
      />
    );

  const paid = subscription.plan !== SubscriptionTier.FREE;
  const date = subscription.expiresAt ? formatDate(subscription.expiresAt) : null;
  const payment = subscription.status === EntitlementStatus.GRACE;
  const next = NEXT_TIER[subscription.plan];

  const endsKey = subscription.isTrial
    ? 'trialEndsOn'
    : subscription.source === EntitlementSource.PROMO
      ? 'promoEndsOn'
      : subscription.source === EntitlementSource.REFERRAL
        ? 'referralEndsOn'
        : null;

  async function onRedeem() {
    setRedeemError(null);
    const result = await redeemPromo(promo.trim());
    if (!result.ok) return setRedeemError(errorMessage(t, 'subscriptions.redeem', result.error));
    setPromo('');
    setNote(t('subscriptions.redeem.success'));
  }

  async function onRestore() {
    const result = await restore();
    setNote(
      result.ok ? t(`subscriptions.restore.${result.value}`) : errorMessage(t, 'subscriptions', result.error),
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerClassName="gap-6 p-5 pb-12"
    >
      {payment ? (
        <View className="rounded-card bg-muted p-4">
          <Text className="font-semibold">{t('subscriptions.settings.paymentIssue')}</Text>
        </View>
      ) : null}
      <SettingsSection title={t('subscriptions.settings.current')}>
        <SettingsRow
          label={t('subscriptions.settings.plan')}
          value={t(`subscriptions.plans.${subscription.plan}`)}
        />
        {paid ? (
          <>
            <Separator />
            <SettingsRow
              label={
                endsKey
                  ? t(`subscriptions.settings.${endsKey}`)
                  : subscription.willRenew
                    ? t('subscriptions.settings.renews')
                    : t('subscriptions.settings.ends')
              }
              value={date}
            />
            {/* A promo or referral plan has no store behind it. */}
            {subscription.store ? (
              <>
                <Separator />
                <SettingsRow
                  label={t('subscriptions.settings.store')}
                  value={t(`subscriptions.stores.${subscription.store}`)}
                />
              </>
            ) : null}
          </>
        ) : null}
      </SettingsSection>
      {paid && subscription.store ? (
        <Button variant="outline" onPress={() => void manage()}>
          <Text>{t('subscriptions.settings.manage')}</Text>
        </Button>
      ) : next !== null ? (
        <Button onPress={() => router.push(routes.paywall('settings', next))}>
          <Text>{t('subscriptions.settings.upgrade')}</Text>
        </Button>
      ) : null}
      <Button variant="outline" onPress={() => router.push(routes.store())}>
        <Text>{t('subscriptions.store.getMore')}</Text>
      </Button>
      <View className="gap-3">
        <Text className="font-semibold">{t('subscriptions.redeem.title')}</Text>
        <Button variant="outline" onPress={() => void openStoreSheet()}>
          <Text>{t('subscriptions.redeem.storeSheet')}</Text>
        </Button>
        <Input
          value={promo}
          onChangeText={(v) => setPromo(v.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={t('subscriptions.redeem.placeholder')}
        />
        <Button variant="outline" disabled={redeeming || !promo.trim()} onPress={() => void onRedeem()}>
          {redeeming ? <ActivityIndicator /> : <Text>{t('subscriptions.redeem.action')}</Text>}
        </Button>
        {redeemError ? <Text className="text-sm text-pass">{redeemError}</Text> : null}
      </View>
      <Button variant="ghost" disabled={restoring} onPress={() => void onRestore()}>
        {restoring ? <ActivityIndicator /> : <Text>{t('subscriptions.restore.action')}</Text>}
      </Button>
      {note ? <Text className="text-center text-sm text-muted-foreground">{note}</Text> : null}
    </ScrollView>
  );
}
