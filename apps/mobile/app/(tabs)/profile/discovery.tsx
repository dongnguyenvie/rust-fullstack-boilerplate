import { DISCOVERY_LIMITS } from '@repo/core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import type { Gender, UpdateDiscoverySettingsInput } from '@/graphql/graphql';
import { ChoiceRow, GENDERS } from '@/features/onboarding';
import { RangeSlider, useDiscoverySettings } from '@/features/profile';

const BRAND = '#6A35F0';

/** PRO-50..56: every committed change is saved at once and applies to the next deck request. */
export default function DiscoverySettingsScreen() {
  const { t } = useTranslation();
  const { settings, loading, error, retry, save } = useDiscoverySettings();
  const [distance, setDistance] = useState<number>(DISCOVERY_LIMITS.maxDistanceDefaultKm);
  const [ages, setAges] = useState<number[]>([DISCOVERY_LIMITS.ageMin, DISCOVERY_LIMITS.ageMax]);
  const [genders, setGenders] = useState<Gender[]>([]);
  const [widen, setWiden] = useState<boolean>(DISCOVERY_LIMITS.widenWhenEmptyDefault);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setDistance(settings.maxDistanceKm);
    setAges([settings.ageMin, settings.ageMax]);
    setGenders(settings.showGenders);
    setWiden(settings.widenWhenEmpty);
  }, [settings]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={BRAND} />
      </View>
    );
  }
  if (error || !settings) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background p-6">
        <Text className="text-center text-muted-foreground">{t('profile.loadError')}</Text>
        <Button variant="outline" onPress={retry}>
          <Text>{t('profile.retry')}</Text>
        </Button>
      </View>
    );
  }

  async function commit(input: UpdateDiscoverySettingsInput) {
    setSaveError(null);
    const result = await save(input);
    if (!result.ok) {
      const code = ['INVALID_AGE_RANGE', 'INVALID_DISTANCE', 'NETWORK'].includes(result.error.code) ? result.error.code : 'UNKNOWN';
      setSaveError(t(`profile.discovery.errors.${code}`));
    }
  }

  function toggleGender(gender: Gender) {
    const next = genders.includes(gender) ? genders.filter((g) => g !== gender) : [...genders, gender];
    if (next.length === 0) return; // PRO-52: never empty
    setGenders(next);
    void commit({ showGenders: next });
  }

  const everyone = GENDERS.every((g) => genders.includes(g));
  const ageMaxLabel = ages[1]! >= DISCOVERY_LIMITS.ageMax ? `${DISCOVERY_LIMITS.ageMax}+` : String(ages[1]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5">
      <Card>
        <CardContent className="gap-4">
          <View className="flex-row justify-between">
            <Text className="font-semibold">{t('profile.discovery.distance')}</Text>
            <Text className="text-muted-foreground">{t('profile.discovery.distanceValue', { km: distance })}</Text>
          </View>
          <RangeSlider
            min={DISCOVERY_LIMITS.maxDistanceMinKm}
            max={DISCOVERY_LIMITS.maxDistanceMaxKm}
            values={[distance]}
            onChange={([km]) => setDistance(km!)}
            onCommit={([km]) => void commit({ maxDistanceKm: km })}
            label={t('profile.discovery.distance')}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="gap-4">
          <View className="flex-row justify-between">
            <Text className="font-semibold">{t('profile.discovery.age')}</Text>
            <Text className="text-muted-foreground">{`${ages[0]} – ${ageMaxLabel}`}</Text>
          </View>
          <RangeSlider
            min={DISCOVERY_LIMITS.ageMin}
            max={DISCOVERY_LIMITS.ageMax}
            values={ages}
            onChange={setAges}
            onCommit={([ageMin, ageMax]) => void commit({ ageMin, ageMax })}
            label={t('profile.discovery.age')}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="gap-3">
          <Text className="font-semibold">{t('profile.discovery.showMe')}</Text>
          {GENDERS.map((gender) => (
            <ChoiceRow key={gender} label={t(`onboarding.interestedIn.${gender}`)} selected={genders.includes(gender)} multi onPress={() => toggleGender(gender)} />
          ))}
          <ChoiceRow
            label={t('onboarding.interestedIn.everyone')}
            selected={everyone}
            multi
            onPress={() => {
              if (everyone) return;
              setGenders(GENDERS);
              void commit({ showGenders: GENDERS });
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex-row items-center justify-between gap-4">
          <Text className="flex-1">{t('profile.discovery.widen')}</Text>
          <Switch
            checked={widen}
            onCheckedChange={(next) => {
              setWiden(next);
              void commit({ widenWhenEmpty: next });
            }}
            aria-label={t('profile.discovery.widen')}
          />
        </CardContent>
      </Card>

      {saveError ? <Text className="text-center text-sm text-pass">{saveError}</Text> : null}
      <Text className="text-center text-xs text-muted-foreground">{t('profile.discovery.hint')}</Text>
    </ScrollView>
  );
}
