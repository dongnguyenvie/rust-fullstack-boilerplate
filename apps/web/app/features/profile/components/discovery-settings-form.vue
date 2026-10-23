<script setup lang="ts">
import { DISCOVERY_LIMITS } from '@repo/core';
import { Gender } from '~/graphql';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import type { useDiscoverySettings } from '../composables/use-discovery-settings';
import { computed, ref, watch } from 'vue';
import { useI18n } from '#imports';
import SharedFormError from '~/shared/components/form-error.vue';
import { Label } from '~/shared/ui/label';
import { Slider } from '~/shared/ui/slider';
import { Switch } from '~/shared/ui/switch';

/**
 * Discovery settings (PRO-50..53): distance and age range sliders that save
 * when released, the genders shown (never empty, PRO-52) and "widen when
 * empty". `80` on the age slider reads "80+" (PRO-51).
 */
const props = defineProps<{ state: ReturnType<typeof useDiscoverySettings> }>();

const { t } = useI18n();
const settingsError = useErrorMessage('profile.discoverySettings');
const settings = computed(() => props.state.settings.value!);
const GENDERS = [Gender.WOMAN, Gender.MAN, Gender.NONBINARY] as const;

// Sliders move locally while dragged and save on commit.
const distance = ref([settings.value.maxDistanceKm]);
const ages = ref([settings.value.ageMin, settings.value.ageMax]);
watch(settings, (next) => {
  distance.value = [next.maxDistanceKm];
  ages.value = [next.ageMin, next.ageMax];
});

const ageLabel = computed(() => {
  const [min, max] = ages.value as [number, number];
  return max >= DISCOVERY_LIMITS.ageMax
    ? t('profile.discoverySettings.ageRangeOpen', { min })
    : t('profile.discoverySettings.ageRange', { min, max });
});

const errorMessage = computed(() => settingsError(props.state.failure.value));

function commitDistance(value: number[] | undefined) {
  if (value?.[0] !== undefined && value[0] !== settings.value.maxDistanceKm) {
    void props.state.save({ maxDistanceKm: value[0] });
  }
}

function commitAges(value: number[] | undefined) {
  const [ageMin, ageMax] = value ?? [];
  if (ageMin === undefined || ageMax === undefined) return;
  if (ageMin !== settings.value.ageMin || ageMax !== settings.value.ageMax)
    void props.state.save({ ageMin, ageMax });
}

function toggleGender(gender: Gender) {
  const current = settings.value.showGenders;
  const next = current.includes(gender) ? current.filter((g) => g !== gender) : [...current, gender];
  if (next.length) void props.state.save({ showGenders: next });
}

const everyone = computed(() => GENDERS.every((g) => settings.value.showGenders.includes(g)));
</script>

<template>
  <div class="flex flex-col gap-6">
    <section class="flex flex-col gap-3">
      <div class="flex items-baseline justify-between">
        <Label>{{ $t('profile.discoverySettings.distance') }}</Label>
        <span class="text-sm font-semibold">{{
          $t('profile.discoverySettings.distanceValue', { km: distance[0] })
        }}</span>
      </div>
      <Slider
        v-model="distance"
        :min="DISCOVERY_LIMITS.maxDistanceMinKm"
        :max="DISCOVERY_LIMITS.maxDistanceMaxKm"
        :step="1"
        :thumb-labels="[$t('profile.discoverySettings.distance')]"
        @value-commit="commitDistance"
      />
    </section>

    <section class="flex flex-col gap-3">
      <div class="flex items-baseline justify-between">
        <Label>{{ $t('profile.discoverySettings.age') }}</Label>
        <span class="text-sm font-semibold">{{ ageLabel }}</span>
      </div>
      <Slider
        v-model="ages"
        :min="DISCOVERY_LIMITS.ageMin"
        :max="DISCOVERY_LIMITS.ageMax"
        :step="1"
        :min-steps-between-thumbs="0"
        :thumb-labels="[$t('profile.discoverySettings.ageMin'), $t('profile.discoverySettings.ageMax')]"
        @value-commit="commitAges"
      />
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.discoverySettings.showMe') }}</Label>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="gender in GENDERS"
          :key="gender"
          type="button"
          class="rounded-full border px-3 py-1.5 text-sm transition-colors"
          :class="
            settings.showGenders.includes(gender)
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:border-primary'
          "
          :aria-pressed="settings.showGenders.includes(gender)"
          @click="toggleGender(gender)"
        >
          {{ $t(`onboarding.interestedIn.options.${gender}`) }}
        </button>
        <button
          type="button"
          class="rounded-full border px-3 py-1.5 text-sm transition-colors"
          :class="
            everyone
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:border-primary'
          "
          :aria-pressed="everyone"
          @click="state.save({ showGenders: [...GENDERS] })"
        >
          {{ $t('onboarding.interestedIn.everyone') }}
        </button>
      </div>
      <p class="text-xs text-muted-foreground">{{ $t('profile.discoverySettings.showMeHint') }}</p>
    </section>

    <label class="flex items-center justify-between gap-4 text-sm">
      <span>
        <span class="block font-medium">{{ $t('profile.discoverySettings.widen') }}</span>
        <span class="block text-xs text-muted-foreground">{{
          $t('profile.discoverySettings.widenHint')
        }}</span>
      </span>
      <Switch
        :model-value="settings.widenWhenEmpty"
        @update:model-value="(value: boolean) => state.save({ widenWhenEmpty: value })"
      />
    </label>

    <SharedFormError :message="errorMessage" />
  </div>
</template>
