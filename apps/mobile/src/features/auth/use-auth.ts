import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useClient, useMutation } from 'urql';
import { getClientInfo, sessionStore, useSession } from '@/features/session';
import type { AuthPayloadFieldsFragment, DeviceInput } from '@/graphql/graphql';
import { getAppleCredential } from './apple';
import {
  AcceptConsentMutation,
  RequestEmailOtpMutation,
  SignInWithAppleMutation,
  SignInWithGoogleMutation,
  VerifyEmailOtpMutation,
} from './auth.graphql';
import { fetchCurrentConsent } from './consent';
import { authErrorMessage, readAuthError, type AuthError } from './errors';
import { getGoogleIdToken } from './google';

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: AuthError };

function deviceInput(): DeviceInput {
  const info = getClientInfo();
  return {
    deviceId: info.deviceId,
    platform: info.platform === 'android' ? 'ANDROID' : 'IOS',
    appVersion: info.appVersion,
    deviceName: info.deviceName,
  };
}

/** Stores the new session; the root layout then routes on `user.status` / `needsConsent`. */
function useCompleteSignIn() {
  const { signIn } = useSession();
  return (payload: AuthPayloadFieldsFragment) => signIn(payload);
}

export function useRequestEmailOtp() {
  const { i18n } = useTranslation();
  const [{ fetching }, run] = useMutation(RequestEmailOtpMutation);
  async function requestEmailOtp(email: string): Promise<Result<{ challengeId: string; resendAvailableAt: string }>> {
    const locale = i18n.language === 'vi' ? 'vi' : 'en';
    const { data, error } = await run({ input: { email, locale } });
    if (!data) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
    return { ok: true, ...data.requestEmailOtp };
  }
  return { requestEmailOtp, fetching };
}

export function useVerifyEmailOtp() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(VerifyEmailOtpMutation);
  const complete = useCompleteSignIn();
  async function verifyEmailOtp(challengeId: string, code: string): Promise<Result> {
    // Consent is always sent: the code is burned before the API knows the account is new (ACC-25).
    const consent = await fetchCurrentConsent(client);
    const { data, error } = await run({ input: { challengeId, code, consent, device: deviceInput() } });
    if (!data) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
    await complete(data.verifyEmailOtp);
    return { ok: true };
  }
  return { verifyEmailOtp, fetching };
}

/** Google and Apple buttons on Welcome: native sheet → API; `error` is a translated message. */
export function useSocialSignIn() {
  const { t } = useTranslation();
  const [pending, setPending] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const client = useClient();
  const [, runGoogle] = useMutation(SignInWithGoogleMutation);
  const [, runApple] = useMutation(SignInWithAppleMutation);
  const complete = useCompleteSignIn();

  async function attempt(provider: 'google' | 'apple', flow: () => Promise<Result | null>) {
    setPending(provider);
    setError(null);
    try {
      const result = await flow();
      if (result && !result.ok) setError(authErrorMessage(t, result.error));
    } catch {
      setError(t('auth.errors.SOCIAL_FAILED'));
    } finally {
      setPending(null);
    }
  }

  const signInWithGoogle = () =>
    attempt('google', async () => {
      const idToken = await getGoogleIdToken();
      if (!idToken) return null;
      const consent = await fetchCurrentConsent(client);
      const { data, error } = await runGoogle({ input: { idToken, consent, device: deviceInput() } });
      if (!data) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
      await complete(data.signInWithGoogle);
      return { ok: true };
    });

  const signInWithApple = () =>
    attempt('apple', async () => {
      const credential = await getAppleCredential();
      if (!credential) return null;
      const consent = await fetchCurrentConsent(client);
      const { data, error } = await runApple({
        input: {
          identityToken: credential.idToken,
          rawNonce: credential.rawNonce,
          fullName: credential.firstName || credential.lastName ? { givenName: credential.firstName, familyName: credential.lastName } : null,
          consent,
          device: deviceInput(),
        },
      });
      if (!data) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
      await complete(data.signInWithApple);
      return { ok: true };
    });

  return { signInWithGoogle, signInWithApple, pending, error };
}

export function useAcceptConsent() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(AcceptConsentMutation);
  async function acceptConsent(): Promise<Result> {
    const { data, error } = await run({ input: await fetchCurrentConsent(client) });
    if (!data?.acceptConsent) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
    await sessionStore.updateMember({ needsConsent: false });
    return { ok: true };
  }
  return { acceptConsent, fetching };
}
