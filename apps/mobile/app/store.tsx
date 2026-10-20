import { ConsumableKind } from '@repo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Star, X, Zap } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadError } from '@/components/load-error';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GradientFill } from '@/components/ui/gradient';
import { Text } from '@/components/ui/text';

import { useThemeColors } from '@/lib/use-theme-colors';
import { COLORS } from '@/lib/colors';
import { purchaseStore, usePacks, usePurchaseState, type PackOption } from '@/features/subscriptions';

/** "Get more" (SUB-46): Super Like and Boost packs at store prices. Param: `kind`. */
export default function StoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<ConsumableKind>(
    params.kind === ConsumableKind.BOOSTS ? ConsumableKind.BOOSTS : ConsumableKind.SUPER_LIKES,
  );
  const { options, balances, status, error, reload, refreshBalances, buy } = usePacks();
  const purchase = usePurchaseState();
  const busy = purchase.status === 'purchasing' || purchase.status === 'verifying';

  useEffect(() => {
    purchaseStore.reset();
  }, []);

  // The listener credited the balance; the screens underneath refetch their limits on focus.
  useEffect(() => {
    if (purchase.status === 'success') {
      void refreshBalances();
      purchaseStore.reset();
    }
  }, [purchase.status, refreshBalances]);

  const shown = options.filter((o) => o.kind === kind);
  const owned = kind === ConsumableKind.SUPER_LIKES ? balances?.superLikes : balances?.boosts;
  const key = kind === ConsumableKind.SUPER_LIKES ? 'superLikes' : 'boosts';

  const Icon = kind === ConsumableKind.SUPER_LIKES ? Star : Zap;
  const color = kind === ConsumableKind.SUPER_LIKES ? COLORS.superlike : COLORS.boost;

  function PackRow({ o }: { o: PackOption }) {
    return (
      <Pressable
        disabled={busy}
        onPress={() => void buy(o)}
        className="flex-row items-center gap-3 rounded-lg border border-border bg-card p-4 active:opacity-80"
      >
        <View
          className="size-10 items-center justify-center rounded-full"
          style={{ backgroundColor: `${color}1F` }}
        >
          <Icon size={20} color={color} fill={color} />
        </View>
        <Text className="flex-1 font-bold">
          {t(`subscriptions.store.${key}.pack`, { count: o.quantity })}
        </Text>
        <View className="h-[38px] items-center justify-center overflow-hidden rounded-full px-4">
          <GradientFill />
          <Text className="text-[13px] font-bold text-white">{o.price}</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row justify-end px-4 pt-2">
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          aria-label={t('common.close')}
          className="size-9 items-center justify-center"
        >
          <X size={24} color={colors.primary} />
        </Pressable>
      </View>
      <ScrollView contentContainerClassName="gap-5 px-6 pb-6">
        <Text className="text-center font-display text-3xl">{t('subscriptions.store.title')}</Text>
        <Tabs value={kind} onValueChange={(v) => setKind(v as ConsumableKind)}>
          <TabsList>
            <TabsTrigger value={ConsumableKind.SUPER_LIKES}>
              <Text>{t('subscriptions.store.superLikes.tab')}</Text>
            </TabsTrigger>
            <TabsTrigger value={ConsumableKind.BOOSTS}>
              <Text>{t('subscriptions.store.boosts.tab')}</Text>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Text className="text-center text-muted-foreground">{t(`subscriptions.store.${key}.body`)}</Text>
        {owned != null ? (
          <View className="self-center rounded-full bg-gold/20 px-3 py-1">
            <Text className="text-sm font-bold text-foreground">
              {t(`subscriptions.store.${key}.owned`, { count: owned })}
            </Text>
          </View>
        ) : null}

        {status === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
        {status === 'error' ? (
          <LoadError
            title={t('subscriptions.pricesUnavailable')}
            error={error}
            ns="subscriptions"
            onRetry={() => void reload()}
          />
        ) : null}
        <View className="gap-3">
          {shown.map((o) => (
            <PackRow key={o.productId} o={o} />
          ))}
        </View>
        {busy ? <ActivityIndicator color={colors.primary} /> : null}
        {purchase.notice ? (
          <Text
            className={`text-center text-sm ${purchase.notice.kind === 'error' ? 'text-pass' : 'text-muted-foreground'}`}
          >
            {t(`subscriptions.notice.${purchase.notice.key}`)}
          </Text>
        ) : null}
        <Text className="text-center text-xs text-muted-foreground">
          {t('subscriptions.store.disclosure')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
