import { AnalyticsEvent } from '@repo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { openLegal } from '@/features/auth';
import { track } from '@/lib/observability';
import { purchaseStore, usePurchaseState } from './purchase-store';
import type { PaywallEntry } from './use-upsell-view';
import { usePaywall, type PaywallOption, type Tier } from './use-paywall';
import { useMySubscription } from './use-subscription';

const FEATURES: Record<Tier, string[]> = {
  PLUS: ['unlimitedLikes', 'superLikes', 'rewind', 'hideAgeDistance', 'incognito', 'boost', 'passport'],
  GOLD: ['unlimitedLikes', 'superLikes', 'rewind', 'hideAgeDistance', 'incognito', 'boost', 'passport', 'seeLikes', 'topPicks'],
  PLATINUM: ['priorityLikes', 'sentLikes', 'superLikesPlatinum', 'boostsPlatinum'],
};
const PLAN_NAME: Record<Tier, string> = { PLUS: 'Plus', GOLD: 'Gold', PLATINUM: 'Platinum' };
const BRAND = '#7444C0';

/** The paywall (modal): Plus / Gold tabs, period options, store disclosure. Params: `entry`, `tier`. */
export function PaywallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string; tier?: string }>();
  const entry = (params.entry ?? 'settings') as PaywallEntry;
  const [tier, setTier] = useState<Tier>(params.tier === 'PLATINUM' ? 'PLATINUM' : params.tier === 'GOLD' ? 'GOLD' : 'PLUS');
  const { options, status, reload, buy } = usePaywall();
  const purchase = usePurchaseState();
  const { restore, restoring } = useMySubscription();
  const [selected, setSelected] = useState<string | null>(null);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);

  useEffect(() => {
    purchaseStore.reset();
    track(AnalyticsEvent.PAYWALL_VIEWED, { entry_point: entry });
  }, [entry]);

  // After success the screens underneath refetch `mySubscription`, `swipeLimits` and `likesYou` on focus.
  useEffect(() => {
    if (purchase.status === 'success') router.back();
  }, [purchase.status, router]);

  const shown = options.filter((o) => o.plan === tier);
  const current: PaywallOption | undefined = shown.find((o) => o.productId === selected) ?? shown.find((o) => o.bestValue) ?? shown[0];
  const busy = purchase.status === 'purchasing' || purchase.status === 'verifying';

  async function onRestore() {
    const result = await restore();
    if (result === 'restored') return router.back();
    setRestoreNote(t(`subscriptions.restore.${result}`));
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row justify-end px-4 pt-2">
        <Pressable onPress={() => router.back()} hitSlop={12} aria-label={t('subscriptions.close')} className="size-9 items-center justify-center">
          <X size={24} color={BRAND} />
        </Pressable>
      </View>
      <ScrollView contentContainerClassName="gap-5 px-6 pb-6">
        <Text className="text-center text-3xl font-extrabold">{t(`subscriptions.entry.${entry}`)}</Text>
        <Tabs value={tier} onValueChange={(v) => setTier(v as Tier)}>
          <TabsList>
            <TabsTrigger value="PLUS">
              <Text>Plus</Text>
            </TabsTrigger>
            <TabsTrigger value="GOLD">
              <Text>Gold</Text>
            </TabsTrigger>
            <TabsTrigger value="PLATINUM">
              <Text>Platinum</Text>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <View className="gap-3">
          {FEATURES[tier].map((f) => (
            <View key={f} className="flex-row items-center gap-3">
              <Check size={20} color="#21D07C" />
              <Text className="flex-1">{t(`subscriptions.features.${f}`)}</Text>
            </View>
          ))}
          {tier !== 'PLUS' ? <Text className="text-sm text-muted-foreground">{t(tier === 'GOLD' ? 'subscriptions.includesPlus' : 'subscriptions.includesGold')}</Text> : null}
        </View>

        {status === 'loading' ? <ActivityIndicator color={BRAND} /> : null}
        {status === 'error' ? (
          <View className="items-center gap-2">
            <Text className="text-center text-muted-foreground">{t('subscriptions.pricesUnavailable')}</Text>
            <Button variant="outline" onPress={() => void reload()}>
              <Text>{t('subscriptions.retry')}</Text>
            </Button>
          </View>
        ) : null}
        <View className="gap-3">
          {shown.map((o) => {
            const active = o.productId === current?.productId;
            return (
              <Pressable
                key={o.productId}
                role="radio"
                aria-checked={active}
                onPress={() => setSelected(o.productId)}
                className={`flex-row items-center gap-3 rounded-card border-2 p-4 ${active ? 'border-brand' : 'border-border'}`}
              >
                <View className="flex-1 gap-0.5">
                  <Text className="font-semibold">{t('subscriptions.period', { count: o.periodMonths })}</Text>
                  {o.perMonth ? <Text className="text-sm text-muted-foreground">{t('subscriptions.perMonth', { price: o.perMonth })}</Text> : null}
                </View>
                {o.bestValue ? (
                  <View className="rounded-full bg-brand px-2 py-0.5">
                    <Text className="text-xs font-semibold text-white">{t('subscriptions.bestValue')}</Text>
                  </View>
                ) : null}
                <Text className="font-bold">{o.price}</Text>
              </Pressable>
            );
          })}
        </View>

        {purchase.notice ? (
          <Text className={`text-center text-sm ${purchase.notice.kind === 'error' ? 'text-pass' : 'text-muted-foreground'}`}>
            {t(`subscriptions.notice.${purchase.notice.key}`)}
          </Text>
        ) : null}

        <Button disabled={!current || busy} onPress={() => current && void buy(current)}>
          {busy ? <ActivityIndicator color="white" /> : <Text>
              {current?.trial
                ? t('subscriptions.trial.subscribe', {
                    count: current.trial.count,
                    unit: t(`subscriptions.trial.unit_${current.trial.unit}`, { count: current.trial.count }),
                  })
                : t('subscriptions.subscribe', { plan: PLAN_NAME[tier] })}
            </Text>}
        </Button>
        <Button variant="ghost" disabled={restoring || busy} onPress={() => void onRestore()}>
          <Text>{t('subscriptions.restore.action')}</Text>
        </Button>
        {restoreNote ? <Text className="text-center text-sm text-muted-foreground">{restoreNote}</Text> : null}

        <Text className="text-center text-xs text-muted-foreground">{t('subscriptions.disclosure')}</Text>
        <View className="flex-row justify-center gap-6">
          <Pressable onPress={() => void openLegal('terms')} hitSlop={8}>
            <Text className="text-xs text-brand underline">{t('subscriptions.terms')}</Text>
          </Pressable>
          <Pressable onPress={() => void openLegal('privacy')} hitSlop={8}>
            <Text className="text-xs text-brand underline">{t('subscriptions.privacy')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
