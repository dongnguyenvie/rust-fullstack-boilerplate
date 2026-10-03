import { AnalyticsEvent } from '@repo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Crown, Flame, Gem, type LucideIcon, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { openLegal } from '@/features/auth';
import { usePalette } from '@/features/profile-card';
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
/** Each plan's accent: plum Plus, gold Gold, a cool silver Platinum; the gradient fills the selected card's icon. */
const TIER_STYLE: Record<Tier, { icon: LucideIcon; colors: readonly [string, string]; accent: string }> = {
  PLUS: { icon: Flame, colors: ['#6A35F0', '#9B5CFF'], accent: '#7C4DFF' },
  GOLD: { icon: Crown, colors: ['#F5B83D', '#FF8A3D'], accent: '#F5B83D' },
  PLATINUM: { icon: Gem, colors: ['#9A90AD', '#4B4360'], accent: '#9A90AD' },
};
const TIERS: Tier[] = ['PLUS', 'GOLD', 'PLATINUM'];

/** One plan card in the top row (mockup: Plus / Gold / Platinum with gold accents). */
function TierCard({ tier, selected, onPress }: { tier: Tier; selected: boolean; onPress: () => void }) {
  const style = TIER_STYLE[tier];
  const Icon = style.icon;
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      onPress={onPress}
      className={`flex-1 items-center gap-2 rounded-lg border-2 bg-card px-2 py-3.5 ${selected ? '' : 'border-border'}`}
      style={selected ? { borderColor: style.accent } : undefined}
    >
      <LinearGradient colors={style.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', opacity: selected ? 1 : 0.55 }}>
        <Icon size={20} color="#FFFFFF" fill={tier === 'PLUS' ? '#FFFFFF' : 'transparent'} />
      </LinearGradient>
      <Text className={`text-sm font-extrabold ${selected ? 'text-foreground' : 'text-muted-foreground'}`}>{PLAN_NAME[tier]}</Text>
    </Pressable>
  );
}

/** The paywall (modal): Plus / Gold tabs, period options, store disclosure. Params: `entry`, `tier`. */
export function PaywallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const palette = usePalette();
  const BRAND = palette.accent;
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
        <Text className="text-center font-display text-3xl">{t(`subscriptions.entry.${entry}`)}</Text>
        <View className="flex-row gap-2.5" role="radiogroup">
          {TIERS.map((value) => (
            <TierCard key={value} tier={value} selected={value === tier} onPress={() => setTier(value)} />
          ))}
        </View>
        <View className="gap-3 rounded-card border border-border bg-card p-4">
          {FEATURES[tier].map((f) => (
            <View key={f} className="flex-row items-center gap-3">
              <View className="size-6 items-center justify-center rounded-full" style={{ backgroundColor: `${TIER_STYLE[tier].accent}26` }}>
                <Check size={14} color={TIER_STYLE[tier].accent} strokeWidth={3} />
              </View>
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
                className={`flex-row items-center gap-3 rounded-lg border-2 p-4 ${active ? 'bg-card' : 'border-border bg-card'}`}
                style={active ? { borderColor: TIER_STYLE[tier].accent } : undefined}
              >
                <View className="flex-1 gap-0.5">
                  <Text className="font-semibold">{t('subscriptions.period', { count: o.periodMonths })}</Text>
                  {o.perMonth ? <Text className="text-sm text-muted-foreground">{t('subscriptions.perMonth', { price: o.perMonth })}</Text> : null}
                </View>
                {o.bestValue ? (
                  <View className="rounded-full bg-gold px-2 py-0.5">
                    <Text className="text-xs font-extrabold text-ink">{t('subscriptions.bestValue')}</Text>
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

        <Button variant="primary" size="lg" disabled={!current || busy} onPress={() => current && void buy(current)}>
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
            <Text className="text-xs text-primary underline">{t('subscriptions.terms')}</Text>
          </Pressable>
          <Pressable onPress={() => void openLegal('privacy')} hitSlop={8}>
            <Text className="text-xs text-primary underline">{t('subscriptions.privacy')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
