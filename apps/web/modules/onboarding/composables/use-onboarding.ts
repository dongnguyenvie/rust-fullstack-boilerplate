import type { CombinedError } from 'villus';
import { useMutation, useQuery } from 'villus';
import {
  CompleteOnboardingDocument,
  ConfirmBirthdayDocument,
  OnboardingMeDocument,
  OnboardingStep,
  UpdateLocationDocument,
  UpdateOnboardingDocument,
  type OnboardingMeFragment,
  type UpdateLocationInput,
  type UpdateOnboardingInput,
} from '~/graphql/graphql';
import { errorCode, type GraphQLErrorLike } from '~/modules/graphql/graphql-errors';
import { useSessionStore } from '~/modules/session/session-store';
import { ONBOARDING_STEPS, type OnboardingStepKey } from '../onboarding-steps';

export interface OnboardingFailure {
  code: string;
  extras: Record<string, unknown>;
}

function failureOf(error: CombinedError | null): OnboardingFailure {
  if (!error || !error.isGraphQLError) return { code: 'NETWORK', extras: {} };
  const first = error.graphqlErrors?.[0] as GraphQLErrorLike | undefined;
  return { code: errorCode(first) ?? 'generic', extras: first?.extensions?.originalError ?? {} };
}

/**
 * Onboarding state for the web wizard (PRO-1, PRO-2): every step is saved when
 * submitted and the wizard resumes at `me.onboarding.nextStep`. Going back to
 * an earlier step is allowed for editing, except the birthday once confirmed.
 */
export function useOnboarding() {
  const store = useSessionStore();
  const me = ref<OnboardingMeFragment | null>(null);
  const step = ref<OnboardingStepKey>(OnboardingStep.NAME);
  const failure = ref<OnboardingFailure | null>(null);
  /** Set once completeOnboarding succeeded; the page then leaves for the app. */
  const done = ref(false);

  const query = useQuery({ query: OnboardingMeDocument, fetchOnMount: false });
  const update = useMutation(UpdateOnboardingDocument);
  const birthday = useMutation(ConfirmBirthdayDocument);
  const location = useMutation(UpdateLocationDocument);
  const complete = useMutation(CompleteOnboardingDocument);

  const saving = computed(
    () => update.isFetching.value || birthday.isFetching.value || location.isFetching.value || complete.isFetching.value,
  );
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
  async function advance(next: OnboardingMeFragment): Promise<boolean> {
    me.value = next;
    const nextStep = next.onboarding.nextStep;
    if (nextStep === OnboardingStep.DONE || next.onboarding.completed) return finish();
    // Editing an earlier step: go to the step after it rather than jumping ahead.
    const after = stepAfter(index.value);
    const resume = ONBOARDING_STEPS.indexOf(nextStep as OnboardingStepKey);
    step.value = after && ONBOARDING_STEPS.indexOf(after) < resume ? after : (nextStep as OnboardingStepKey);
    return true;
  }

  async function load(): Promise<boolean> {
    failure.value = null;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      failure.value = failureOf(error);
      return false;
    }
    me.value = data.me;
    if (data.me.onboarding.completed) return finish();
    const nextStep = data.me.onboarding.nextStep;
    if (nextStep === OnboardingStep.DONE) return finish();
    step.value = nextStep as OnboardingStepKey;
    return true;
  }

  async function run<T>(
    exec: () => Promise<{ data: T | null; error: CombinedError | null }>,
    pick: (data: T) => OnboardingMeFragment,
  ): Promise<boolean> {
    failure.value = null;
    const { data, error } = await exec();
    if (error || !data) {
      failure.value = failureOf(error);
      return false;
    }
    return advance(pick(data));
  }

  const saveBasics = (input: UpdateOnboardingInput) =>
    run(() => update.execute({ input }), (data) => data.updateOnboarding);

  const confirmBirthday = (value: string) =>
    run(() => birthday.execute({ input: { birthday: value } }), (data) => data.confirmBirthday);

  const saveLocation = (input: UpdateLocationInput) =>
    run(() => location.execute({ input }), (data) => data.updateLocation);

  /** Rechecks the server state, e.g. after photos were uploaded. */
  const refresh = () => run(() => query.execute({ cachePolicy: 'network-only' }), (data) => data.me);

  /** PRO-9: status becomes ACTIVE; the session store follows so the route guard lets /app through. */
  async function finish(): Promise<boolean> {
    failure.value = null;
    const { data, error } = await complete.execute();
    if (error || !data) {
      failure.value = failureOf(error);
      return false;
    }
    me.value = data.completeOnboarding;
    store.$patch({ memberStatus: data.completeOnboarding.status });
    done.value = true;
    return true;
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
    loading: query.isFetching,
    done,
    canGoBack,
    load,
    back,
    saveBasics,
    confirmBirthday,
    saveLocation,
    refresh,
  };
}

export type OnboardingState = ReturnType<typeof useOnboarding>;
