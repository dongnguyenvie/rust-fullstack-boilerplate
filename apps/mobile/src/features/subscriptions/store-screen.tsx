import { ConsumableKind } from '@repo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { purchaseStore, usePurchaseState } from './purchase-store';
import { usePacks, type PackOption } from './use-packs';

const BRAND = '#7444C0';

/** "Get more" (SUB-46): Super Like and Boost packs at store prices. Param: `kind`. */
export function StoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<ConsumableKind>(params.kind === ConsumableKind.BOOSTS ? ConsumableKind.BOOSTS : ConsumableKind.SUPER_LIKES);
  const { options, balances, status, reload, refreshBalances, buy } = usePacks();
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

  function PackRow({ o }: { o: PackOption }) {
    return (
      <Pressable
        disabled={busy}
        onPress={() => void buy(o)}
        className="flex-row items-center gap-3 rounded-card border-2 border-border p-4"
      >
        <Text className="flex-1 font-semibold">{t(`store.${key}.pack`, { count: o.quantity })}</Text>
        <Text className="font-bold">{o.price}</Text>
      </Pressable>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row justify-end px-4 pt-2">
        <Pressable onPress={() => router.back()} hitSlop={12} aria-label={t('subscriptions.close')} className="size-9 items-center justify-center">
          <X size={24} color={BRAND} />
        </Pressable>
      </View>
      <ScrollView contentContainerClassName="gap-5 px-6 pb-6">
        <Text className="text-center text-3xl font-extrabold">{t('store.title')}</Text>
        <Tabs value={kind} onValueChange={(v) => setKind(v as ConsumableKind)}>
          <TabsList>
            <TabsTrigger value={ConsumableKind.SUPER_LIKES}>
              <Text>{t('store.superLikes.tab')}</Text>
            </TabsTrigger>
            <TabsTrigger value={ConsumableKind.BOOSTS}>
              <Text>{t('store.boosts.tab')}</Text>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Text className="text-center text-muted-foreground">{t(`store.${key}.body`)}</Text>
        {owned != null ? <Text className="text-center font-semibold text-brand">{t(`store.${key}.owned`, { count: owned })}</Text> : null}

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
          {shown.map((o) => (
            <PackRow key={o.productId} o={o} />
          ))}
        </View>
        {busy ? <ActivityIndicator color={BRAND} /> : null}
        {purchase.notice ? (
          <Text className={`text-center text-sm ${purchase.notice.kind === 'error' ? 'text-pass' : 'text-muted-foreground'}`}>
            {t(`subscriptions.notice.${purchase.notice.key}`)}
          </Text>
        ) : null}
        <Text className="text-center text-xs text-muted-foreground">{t('store.disclosure')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
