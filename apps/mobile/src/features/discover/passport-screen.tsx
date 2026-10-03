import { useRouter } from 'expo-router';
import { Clock, LocateFixed, Plane, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { BottomSheet } from './bottom-sheet';
import { usePassport, usePlaceSearch, type Place } from './use-passport';

const BRAND = '#7C4DFF';
const ICON = '#7A718B';
const PASSPORT_ERRORS = new Set(['ENTITLEMENT_REQUIRED', 'PLACE_NOT_FOUND', 'ONBOARDING_REQUIRED', 'RATE_LIMITED', 'NETWORK']);

/**
 * DIS-116: the Passport picker (modal over Discover). Search a city, or pick a
 * recent one, confirm, and the deck reloads from there; "Back to my location" clears it.
 */
export function PassportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { passport, saving, save } = usePassport();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { places, searching } = usePlaceSearch(query);

  const searchingText = query.trim().length >= 2;
  const rows = searchingText ? places : (passport?.recent ?? []);

  async function apply(placeId: string | null) {
    setError(null);
    const failure = await save(placeId);
    setPicked(null);
    if (!failure) return router.back();
    if (failure.code === 'ENTITLEMENT_REQUIRED') {
      router.back();
      return router.push({ pathname: '/paywall', params: { entry: 'passport', tier: 'PLUS' } });
    }
    setError(t(`discover.passport.errors.${PASSPORT_ERRORS.has(failure.code) ? failure.code : 'UNKNOWN'}`));
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
        <Text className="text-2xl font-extrabold">{t('discover.passport.title')}</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} aria-label={t('discover.close')} className="size-9 items-center justify-center">
          <X size={24} color={BRAND} />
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
            <Search size={18} color={ICON} />
          </View>
        </View>
      </View>

      {passport?.active ? (
        <Pressable
          onPress={() => void apply(null)}
          disabled={saving}
          className="mx-5 mb-3 flex-row items-center gap-3 rounded-card border border-border px-4 py-3"
        >
          <LocateFixed size={20} color={BRAND} />
          <View className="flex-1">
            <Text className="font-semibold text-primary">{t('discover.passport.backHome')}</Text>
            <Text className="text-sm text-muted-foreground">{t('discover.passport.currently', { city: passport.active.name })}</Text>
          </View>
        </Pressable>
      ) : null}

      {error ? <Text className="px-5 pb-2 text-sm text-pass">{error}</Text> : null}

      {!searchingText && rows.length ? (
        <Text className="px-5 pb-1 text-xs font-semibold uppercase text-muted-foreground">{t('discover.passport.recent')}</Text>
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
              {searchingText ? <Plane size={18} color={ICON} /> : <Clock size={18} color={ICON} />}
              <View className="flex-1">
                <Text className="font-semibold">{item.name}</Text>
                <Text className="text-sm text-muted-foreground">{item.countryName}</Text>
              </View>
              {current ? <Text className="text-sm text-primary">{t('discover.passport.current')}</Text> : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          searchingText ? (
            searching ? (
              <ActivityIndicator color={BRAND} className="pt-6" />
            ) : (
              <Text className="pt-6 text-center text-muted-foreground">{t('discover.passport.noResults')}</Text>
            )
          ) : (
            <Text className="pt-6 text-center text-muted-foreground">{t('discover.passport.hint')}</Text>
          )
        }
      />

      <BottomSheet open={!!picked} onClose={() => setPicked(null)}>
        <View className="items-center gap-3 pb-2">
          <Plane size={32} color={BRAND} />
          <Text className="text-center text-xl font-extrabold">{t('discover.passport.confirm.title', { city: picked?.name ?? '' })}</Text>
          <Text className="text-center text-muted-foreground">{t('discover.passport.confirm.body', { city: picked?.name ?? '' })}</Text>
          <Button className="w-full" disabled={saving} onPress={() => picked && void apply(picked.id)}>
            {saving ? <ActivityIndicator color="white" /> : <Text>{t('discover.passport.confirm.go')}</Text>}
          </Button>
          <Button variant="ghost" className="w-full" onPress={() => setPicked(null)}>
            <Text>{t('discover.passport.confirm.cancel')}</Text>
          </Button>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}
