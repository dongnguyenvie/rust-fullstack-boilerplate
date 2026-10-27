import { useRouter } from 'expo-router';
import { Clock, LocateFixed, Plane, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Text } from '@/shared/ui/text';
import { errorMessage } from '@/core/graphql';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { usePassport } from '../hooks/use-passport';
import { usePlaceSearch } from '../hooks/use-place-search';
import { type Place } from '../types';
import { COLORS } from '@/shared/theme/colors';

/**
 * DIS-116: the Passport picker (modal over Discover). Search a city, or pick a
 * recent one, confirm, and the deck reloads from there; "Back to my location" clears it.
 */
export function PassportScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const { passport, pending: saving, save } = usePassport();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { places, loading: searching } = usePlaceSearch(query);

  const searchingText = query.trim().length >= 2;
  const rows = searchingText ? places : (passport?.recent ?? []);

  async function apply(placeId: string | null) {
    setError(null);
    const result = await save(placeId);
    setPicked(null);
    if (result.ok) return router.back();
    if (result.error.code === 'ENTITLEMENT_REQUIRED') {
      router.back();
      return router.push(routes.paywall('passport', 'PLUS'));
    }
    setError(errorMessage(t, 'discover.passport', result.error));
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
        <Text className="text-2xl font-extrabold">{t('discover.passport.title')}</Text>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          aria-label={t('common.close')}
          className="size-9 items-center justify-center"
        >
          <X size={24} color={colors.primary} />
        </Pressable>
      </View>
      <Text className="px-5 pb-3 text-muted-foreground">{t('discover.passport.body')}</Text>
      <View className="px-5 pb-3">
        <View className="justify-center">
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t('discover.passport.searchPlaceholder')}
            autoCorrect={false}
            autoCapitalize="words"
            returnKeyType="search"
            className="pl-11"
          />
          <View className="absolute left-4" pointerEvents="none">
            <Search size={18} color={colors.muted} />
          </View>
        </View>
      </View>

      {passport?.active ? (
        <Pressable
          onPress={() => void apply(null)}
          disabled={saving}
          className="mx-5 mb-3 flex-row items-center gap-3 rounded-card border border-border px-4 py-3"
        >
          <LocateFixed size={20} color={colors.primary} />
          <View className="flex-1">
            <Text className="font-semibold text-primary">{t('discover.passport.backHome')}</Text>
            <Text className="text-sm text-muted-foreground">
              {t('discover.passport.currently', { city: passport.active.name })}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {error ? <Text className="px-5 pb-2 text-sm text-pass">{error}</Text> : null}

      {!searchingText && rows.length ? (
        <Text className="px-5 pb-1 text-xs font-semibold uppercase text-muted-foreground">
          {t('discover.passport.recent')}
        </Text>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-8"
        renderItem={({ item }) => {
          const current = item.id === passport?.active?.id;
          return (
            <Pressable
              onPress={() => (current ? router.back() : setPicked(item))}
              className="flex-row items-center gap-3 border-b border-border py-3"
            >
              {searchingText ? (
                <Plane size={18} color={colors.muted} />
              ) : (
                <Clock size={18} color={colors.muted} />
              )}
              <View className="flex-1">
                <Text className="font-semibold">{item.name}</Text>
                <Text className="text-sm text-muted-foreground">{item.countryName}</Text>
              </View>
              {current ? (
                <Text className="text-sm text-primary">{t('discover.passport.current')}</Text>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          searchingText ? (
            searching ? (
              <ActivityIndicator color={colors.primary} className="pt-6" />
            ) : (
              <Text className="pt-6 text-center text-muted-foreground">
                {t('discover.passport.noResults')}
              </Text>
            )
          ) : (
            <Text className="pt-6 text-center text-muted-foreground">{t('discover.passport.hint')}</Text>
          )
        }
      />

      <BottomSheet open={!!picked} onClose={() => setPicked(null)}>
        <View className="items-center gap-3 pb-2">
          <Plane size={32} color={colors.primary} />
          <Text className="text-center text-xl font-extrabold">
            {t('discover.passport.confirm.title', { city: picked?.name ?? '' })}
          </Text>
          <Text className="text-center text-muted-foreground">
            {t('discover.passport.confirm.body', { city: picked?.name ?? '' })}
          </Text>
          <Button className="w-full" disabled={saving} onPress={() => picked && void apply(picked.id)}>
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text>{t('discover.passport.confirm.go')}</Text>
            )}
          </Button>
          <Button variant="ghost" className="w-full" onPress={() => setPicked(null)}>
            <Text>{t('common.cancel')}</Text>
          </Button>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}
