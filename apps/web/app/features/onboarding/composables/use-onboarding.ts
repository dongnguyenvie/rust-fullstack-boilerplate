import { OnboardingStep } from '@repo/core';
import {
  completeOnboarding,
  confirmBirthday as confirmBirthdayRequest,
  me as fetchMe,
  updateLocation,
  updateOnboarding,
} from '~/core/api/__generated__/member/users/users';
import type { UpdateLocationInput, UpdateOnboardingInput } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { useSessionStore } from '~/core/session/session-store';
import { ONBOARDING_STEPS, type OnboardingStepKey } from '../onboarding-steps';
import { toOnboardingMe, type OnboardingMe } from '../onboarding-types';
import { computed, ref } from 'vue';

/**
 * Onboarding state for the web wizard (PRO-1, PRO-2): every step is saved when
 * submitted and the wizard resumes at `me.onboarding.nextStep`. Going back to
 * an earlier step is allowed for editing, except the birthday once confirmed.
 * Each action resolves its failure, `null` once saved (ENG-302).
 */
export function useOnboarding() {
  const store = useSessionStore();
  const me = ref<OnboardingMe | null>(null);
  const step = ref<OnboardingStepKey>(OnboardingStep.NAME);
  const failure = ref<ApiFailure | null>(null);
  /** Set once completeOnboarding succeeded; the page then leaves for the app. */
  const done = ref(false);

  const saving = ref(false);
  const loading = ref(false);
  const index = computed(() => ONBOARDING_STEPS.indexOf(step.value));
  const canGoBack = computed(() => previousStep() !== null);

  /** The birthday step is skipped once confirmed (P1.3). */
  const editable = (candidate: OnboardingStepKey) =>
    !(candidate === OnboardingStep.BIRTHDAY && me.value?.birthdayConfirmedAt);

  function previousStep(): OnboardingStepKey | null {
    for (let i = index.value - 1; i >= 0; i--) {
      if (editable(ONBOARDING_STEPS[i]!)) return ONBOARDING_STEPS[i]!;
    }
    return null;
  }

  function stepAfter(from: number): OnboardingStepKey | null {
    for (let i = from + 1; i < ONBOARDING_STEPS.length; i++) {
      if (editable(ONBOARDING_STEPS[i]!)) return ONBOARDING_STEPS[i]!;
    }
    return null;
  }

  /** Moves to the server's next step, or finishes when it says DONE. */
  async function advance(next: OnboardingMe): Promise<ApiFailure | null> {
    me.value = next;
    const nextStep = next.onboarding.nextStep;
    if (nextStep === OnboardingStep.DONE || next.onboarding.completed) return finish();
    // Editing an earlier step: go to the step after it rather than jumping ahead.
    const after = stepAfter(index.value);
    const resume = ONBOARDING_STEPS.indexOf(nextStep as OnboardingStepKey);
    step.value = after && ONBOARDING_STEPS.indexOf(after) < resume ? after : (nextStep as OnboardingStepKey);
    return null;
  }

  async function start(): Promise<ApiFailure | null> {
    failure.value = null;
    loading.value = true;
    let loaded: OnboardingMe;
    try {
      loaded = toOnboardingMe((await fetchMe()).me);
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      loading.value = false;
    }
    me.value = loaded;
    if (loaded.onboarding.completed) return finish();
    const nextStep = loaded.onboarding.nextStep;
    if (nextStep === OnboardingStep.DONE) return finish();
    step.value = nextStep as OnboardingStepKey;
    return null;
  }

  async function run(
    exec: () => Promise<{ me: Parameters<typeof toOnboardingMe>[0] }>,
  ): Promise<ApiFailure | null> {
    failure.value = null;
    saving.value = true;
    let next: OnboardingMe;
    try {
      next = toOnboardingMe((await exec()).me);
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      saving.value = false;
    }
    return advance(next);
  }

  const saveBasics = (input: UpdateOnboardingInput) => run(() => updateOnboarding(input));

  const confirmBirthday = (value: string) => run(() => confirmBirthdayRequest({ birthday: value }));

  const saveLocation = (input: UpdateLocationInput) => run(() => updateLocation(input));

  /** Rechecks the server state, e.g. after photos were uploaded. */
  const refresh = () => run(() => fetchMe());

  /** PRO-9: status becomes ACTIVE; the session store follows so the route guard lets /app through. */
  async function finish(): Promise<ApiFailure | null> {
    failure.value = null;
    saving.value = true;
    let completed: OnboardingMe;
    try {
      completed = toOnboardingMe((await completeOnboarding()).me);
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      saving.value = false;
    }
    me.value = completed;
    store.$patch({ memberStatus: completed.status });
    done.value = true;
    return null;
  }

  function back() {
    const previous = previousStep();
    if (previous) {
      failure.value = null;
      step.value = previous;
    }
  }

  return {
    me,
    step,
    index,
    failure,
    saving,
    loading,
    done,
    canGoBack,
    start,
    back,
    saveBasics,
    confirmBirthday,
    saveLocation,
    refresh,
  };
}

export type OnboardingState = ReturnType<typeof useOnboarding>;
