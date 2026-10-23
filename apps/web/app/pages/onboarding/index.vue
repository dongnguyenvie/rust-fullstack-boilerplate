<script setup lang="ts">
import { useSession } from '~/core/session/composables/use-session';
import { ErrorCode } from '@repo/core';
import { ChevronLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { OnboardingStep } from '~/graphql';
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import { safeRedirect } from '~/features/auth/auth-redirect';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useOnboarding } from '~/features/onboarding/composables/use-onboarding';
import { ONBOARDING_STEPS } from '~/features/onboarding/onboarding-steps';

/** PRO-1: the six steps, resumed at the server's next step (PRO-2). */
definePageMeta({ layout: 'auth' });

const { t } = useI18n();
const route = useRoute();
const { signOut } = useSession();
const state = useOnboarding();
const errorMessage = useErrorMessage('onboarding');
const message = computed(() => errorMessage(state.failure.value));

const STEP_KEYS = {
  [OnboardingStep.NAME]: 'name',
  [OnboardingStep.BIRTHDAY]: 'birthday',
  [OnboardingStep.GENDER]: 'gender',
  [OnboardingStep.INTERESTED_IN]: 'interestedIn',
  [OnboardingStep.PHOTOS]: 'photos',
  [OnboardingStep.LOCATION]: 'location',
} as const;

const stepKey = computed(() => STEP_KEYS[state.step.value]);
const loaded = ref(false);
/** PRO-4 / P1.2: an under-18 birthday deletes the account; the API has already revoked the session. */
const underage = computed(() => state.failure.value?.code === ErrorCode.UNDERAGE);
const progress = computed(() => Math.round(((state.index.value + 1) / ONBOARDING_STEPS.length) * 100));

useHead({ title: () => t('onboarding.title') });

onMounted(async () => {
  await state.start();
  loaded.value = true;
});

// One view per step shown, including the step the member resumes at (PRO-2).
watch(
  () => (loaded.value ? stepKey.value : null),
  (step) => {
    if (step) track(AnalyticsEvent.ONBOARDING_STEP_VIEWED, { step });
  },
  { immediate: true },
);

watch(underage, (value) => {
  if (value) void signOut();
});

watch(state.done, (value) => {
  if (value) void navigateTo(safeRedirect(route.query.redirect) ?? ROUTES.app.discover, { replace: true });
});

watch(
  () => state.failure.value,
  (failure) => {
    // completeOnboarding refuses until the current Terms / Privacy are accepted (ACC-27).
    if (failure?.code === ErrorCode.ONBOARDING_INCOMPLETE && failure.extras.consentRequired) {
      void navigateTo({ path: ROUTES.auth.consent, query: route.query }, { replace: true });
    }
  },
);

async function leave() {
  await signOut();
  await navigateTo(ROUTES.auth.signIn, { replace: true });
}
</script>

<template>
  <Card class="w-full max-w-sm">
    <template v-if="underage">
      <CardHeader class="text-center">
        <CardTitle class="font-display text-26 leading-tight font-bold">{{
          $t('onboarding.underage.title')
        }}</CardTitle>
        <CardDescription>{{ $t('onboarding.underage.body') }}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Button as-child variant="primary" size="lg" class="w-full">
          <NuxtLink :to="ROUTES.public.home">{{ $t('onboarding.underage.home') }}</NuxtLink>
        </Button>
      </CardFooter>
    </template>

    <template v-else-if="!loaded || state.done.value">
      <CardContent class="flex flex-col gap-4 py-4">
        <Skeleton class="h-6 w-2/3" />
        <Skeleton class="h-(--control-h-lg) w-full" />
        <Skeleton class="h-(--control-h-lg) w-full" />
      </CardContent>
    </template>

    <template v-else-if="!state.me.value">
      <CardHeader class="text-center">
        <CardTitle>{{ $t('onboarding.loadFailed') }}</CardTitle>
        <CardDescription v-if="message">{{ message }}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Button variant="primary" size="lg" class="w-full" @click="state.start()">{{
          $t('onboarding.retry')
        }}</Button>
      </CardFooter>
    </template>

    <template v-else>
      <CardHeader class="gap-3">
        <div class="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            class="-ml-2 rounded-full"
            :class="{ invisible: !state.canGoBack.value }"
            :aria-label="$t('onboarding.back')"
            @click="state.back()"
          >
            <ChevronLeft class="size-5" />
          </Button>
          <div
            class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            :aria-valuenow="state.index.value + 1"
            aria-valuemin="1"
            :aria-valuemax="ONBOARDING_STEPS.length"
            :aria-label="
              $t('onboarding.progress', { step: state.index.value + 1, total: ONBOARDING_STEPS.length })
            "
          >
            <div class="bg-brand h-full rounded-full transition-all" :style="{ width: `${progress}%` }" />
          </div>
        </div>
        <CardTitle class="font-display text-26 leading-tight font-bold">{{
          $t(`onboarding.${stepKey}.title`)
        }}</CardTitle>
        <CardDescription>{{ $t(`onboarding.${stepKey}.subtitle`) }}</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-4">
        <!-- Keyed by step so each form starts from the saved values. -->
        <OnboardingNameStep v-if="state.step.value === OnboardingStep.NAME" :key="stepKey" :state="state" />
        <OnboardingBirthdayStep
          v-else-if="state.step.value === OnboardingStep.BIRTHDAY"
          :key="stepKey"
          :state="state"
        />
        <OnboardingGenderStep
          v-else-if="state.step.value === OnboardingStep.GENDER"
          :key="stepKey"
          :state="state"
        />
        <OnboardingInterestedInStep
          v-else-if="state.step.value === OnboardingStep.INTERESTED_IN"
          :key="stepKey"
          :state="state"
        />
        <OnboardingPhotosStep
          v-else-if="state.step.value === OnboardingStep.PHOTOS"
          :key="stepKey"
          :state="state"
        />
        <OnboardingLocationStep v-else :key="stepKey" :state="state" />
        <SharedFormError :message="message" />
      </CardContent>
      <CardFooter class="justify-center">
        <Button variant="link" size="sm" class="text-muted-foreground" @click="leave">{{
          $t('auth.signOut')
        }}</Button>
      </CardFooter>
    </template>
  </Card>
</template>
