import { DISCOVERY_LIMITS, Gender } from '@repo/core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/shared/ui/card';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import type { UpdateDiscoverySettingsInput } from '@/core/api';
import { ChoiceRow, GENDERS } from '@/features/onboarding';
import { RangeSlider } from '../components/range-slider';
import { useDiscoverySettings } from '../hooks/use-discovery-settings';
import { errorMessage } from '@/core/api';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { LoadError } from '@/shared/components/load-error';

/** PRO-50..56: every committed change is saved at once and applies to the next deck request. */
export function DiscoverySettingsScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { settings, loading, error, reload, save } = useDiscoverySettings();
  const [distance, setDistance] = useState<number>(DISCOVERY_LIMITS.maxDistanceDefaultKm);
  const [ages, setAges] = useState<number[]>([DISCOVERY_LIMITS.ageMin, DISCOVERY_LIMITS.ageMax]);
  const [genders, setGenders] = useState<Gender[]>([]);
  const [widen, setWiden] = useState<boolean>(DISCOVERY_LIMITS.widenWhenEmptyDefault);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setDistance(settings.maxDistanceKm);
    setAges([settings.ageMin, settings.ageMax]);
    setGenders((settings.showGenders ?? []) as Gender[]);
    setWiden(settings.widenWhenEmpty);
  }, [settings]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error || !settings) {
    return (
      <LoadError
        className="flex-1 bg-background"
        title={t('profile.loadError')}
        error={error}
        ns="profile"
        onRetry={reload}
      />
    );
  }

  async function commit(input: UpdateDiscoverySettingsInput) {
    setSaveError(null);
    const result = await save(input);
    if (!result.ok) {
      setSaveError(errorMessage(t, 'profile.discovery', result.error));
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
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerClassName="gap-4 p-5"
    >
      <Card>
        <CardContent className="gap-4">
          <View className="flex-row justify-between">
            <Text className="font-semibold">{t('profile.discovery.distance')}</Text>
            <Text className="text-muted-foreground">
              {t('profile.discovery.distanceValue', { km: distance })}
            </Text>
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
            <ChoiceRow
              key={gender}
              label={t(`onboarding.interestedIn.${gender}`)}
              selected={genders.includes(gender)}
              multi
              onPress={() => toggleGender(gender)}
            />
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
