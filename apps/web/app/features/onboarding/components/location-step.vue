<script setup lang="ts">
import { MapPin } from 'lucide-vue-next';
import { MemberConsentSource } from '~/graphql';
import { useMarketingEmail } from '~/features/settings/composables/use-marketing-email';
import type { OnboardingState } from '../composables/use-onboarding';
import { deviceTimeZone } from '../onboarding-steps';
import { ref } from 'vue';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { Button } from '~/shared/ui/button';
import { Checkbox } from '~/shared/ui/checkbox';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-8: browser geolocation; without permission onboarding cannot finish. */
type LocationProblem = 'denied' | 'unavailable' | 'unsupported';
const problem = ref<LocationProblem | null>(null);
const locating = ref(false);
/** MKT-4: optional, unticked; saved with source ONBOARDING just before the last step completes. */
const marketing = ref(false);
const marketingEmail = useMarketingEmail();

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 15_000,
      maximumAge: 60_000,
    }),
  );
}

async function locate() {
  problem.value = null;
  if (!('geolocation' in navigator)) {
    problem.value = 'unsupported';
    return;
  }
  locating.value = true;
  try {
    const { coords } = await position();
    // Best effort: a failed opt-in must not block onboarding; Settings can turn it on later.
    if (marketing.value) await marketingEmail.choose(true, MemberConsentSource.ONBOARDING);
    await props.state.saveLocation({
      lat: coords.latitude,
      lng: coords.longitude,
      timeZone: deviceTimeZone(),
    });
  } catch (error) {
    const code = (error as GeolocationPositionError | undefined)?.code;
    problem.value = code === 1 ? 'denied' : 'unavailable';
  } finally {
    locating.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col items-center gap-4 text-center">
    <div class="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
      <MapPin class="size-8" aria-hidden="true" />
    </div>
    <p class="text-sm text-muted-foreground">{{ $t('onboarding.location.why') }}</p>
    <Alert v-if="problem" variant="destructive" class="text-left" role="alert">
      <AlertTitle>{{ $t(`onboarding.location.${problem}.title`) }}</AlertTitle>
      <AlertDescription>{{ $t(`onboarding.location.${problem}.body`) }}</AlertDescription>
    </Alert>
    <label class="flex items-start gap-2 text-left text-sm">
      <Checkbox v-model="marketing" class="mt-0.5" />
      <span>{{ $t('onboarding.location.marketingEmail') }}</span>
    </label>
    <Button
      variant="primary"
      size="lg"
      class="w-full"
      :disabled="locating || state.saving.value"
      @click="locate"
    >
      {{
        locating
          ? $t('onboarding.location.locating')
          : problem
            ? $t('onboarding.location.retry')
            : $t('onboarding.location.allow')
      }}
    </Button>
  </div>
</template>
