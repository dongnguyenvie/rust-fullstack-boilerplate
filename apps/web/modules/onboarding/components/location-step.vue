<script setup lang="ts">
import { MapPin } from 'lucide-vue-next';
import type { OnboardingState } from '../composables/use-onboarding';
import { deviceTimeZone } from '../onboarding-steps';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-8: browser geolocation; without permission onboarding cannot finish. */
type LocationProblem = 'denied' | 'unavailable' | 'unsupported';
const problem = ref<LocationProblem | null>(null);
const locating = ref(false);

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 }),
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
    await props.state.saveLocation({ lat: coords.latitude, lng: coords.longitude, timeZone: deviceTimeZone() });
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
    <Button size="lg" class="h-11 w-full rounded-full" :disabled="locating || state.saving.value" @click="locate">
      {{ locating ? $t('onboarding.location.locating') : problem ? $t('onboarding.location.retry') : $t('onboarding.location.allow') }}
    </Button>
  </div>
</template>
