import type { CombinedError } from 'villus';
import { AnalyticsEvent, track } from '~/modules/analytics/analytics';
import { useSessionStore } from '~/modules/session/session-store';
import type { SignInMethod } from '~/modules/session/session-types';
import { nextMemberRoute, safeRedirect } from '../auth-redirect';
import { isAuthFailure, operationFailure, signInFailure, type AuthFailure } from '../auth-errors';
import { useCurrentConsent } from '../consent';

/**
 * One sign-in, whatever the method: sends the current consent (ACC-120: the
 * small print on the sign-in screen is the acceptance; the API ignores it for
 * an existing account), then routes on to consent, onboarding or the
 * requested page.
 */
export function useMemberSignIn() {
  const { signIn } = useSession();
  const consent = useCurrentConsent();
  const route = useRoute();
  const pending = ref(false);
  const failure = ref<AuthFailure | null>(null);

  async function run(method: SignInMethod, input: Record<string, unknown>): Promise<boolean> {
    pending.value = true;
    failure.value = null;
    track(AnalyticsEvent.SIGN_IN_STARTED, { method: method === 'emailOtp' ? 'email' : method });
    try {
      const current = await consent.fetch().catch((error: CombinedError) => {
        throw operationFailure(error);
      });
      await signIn(method, { ...input, consent: current });
    } catch (error) {
      failure.value = isAuthFailure(error) ? error : signInFailure(error);
      return false;
    } finally {
      pending.value = false;
    }
    const store = useSessionStore();
    await navigateTo(
      nextMemberRoute(
        { memberStatus: store.memberStatus ?? '', needsConsent: store.needsConsent },
        safeRedirect(route.query.redirect),
      ),
      { replace: true },
    );
    return true;
  }

  return { run, pending, failure };
}
