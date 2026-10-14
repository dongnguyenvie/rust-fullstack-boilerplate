import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useClient, useMutation, useQuery } from 'urql';
import { AppealStatus } from '@repo/core';
import { getClientInfo, sessionStore, useSession } from '@/features/session';
import { AnalyticsEvent, reportError, track } from '@/lib/observability';
import {
  AcceptConsentDocument,
  PhoneCountriesDocument,
  RequestEmailOtpDocument,
  RequestPhoneOtpDocument,
  RestoreAccountDocument,
  SignInWithAppleDocument,
  SignInWithFacebookDocument,
  SignInWithGoogleDocument,
  SubmitBanAppealDocument,
  VerifyEmailOtpDocument,
  VerifyPhoneOtpDocument,
} from '@/graphql';
import type { AuthPayloadFieldsFragment, DeviceInput } from '@/graphql';
import { getAppleCredential } from './apple';
import { fetchCurrentConsent } from './consent';
import { errorMessage, fail, ok, readApiError, type Result } from '@/lib/graphql';
import { type AuthError } from './errors';
import { getFacebookCredential } from './facebook';
import { getGoogleIdToken } from './google';
import { routes } from '@/lib/routes';

type AuthResult<T = void> = Result<T, AuthError>;

function deviceInput(): DeviceInput {
  const info = getClientInfo();
  return {
    deviceId: info.deviceId,
    platform: info.platform,
    appVersion: info.appVersion,
    deviceName: info.deviceName,
  };
}

/** Stores the new session; the root layout then routes on `user.status` / `needsConsent`. */
function useCompleteSignIn() {
  const { signIn } = useSession();
  return (payload: AuthPayloadFieldsFragment) => signIn(payload);
}

/**
 * ACC-62: a deleted account within its 30 days opens the restore screen instead of an error.
 * MOD-89: a banned or suspended one opens the banned screen with the appeal form.
 */
function useOpenRestore() {
  const router = useRouter();
  return (error: AuthError) => {
    if (error.code === 'ACCOUNT_BANNED' || error.code === 'ACCOUNT_SUSPENDED') {
      router.push(
        routes.banned({
          code: error.code,
          until: error.until ?? '',
          reasonCategory: error.reasonCategory ?? '',
          appealStatus: error.appealStatus ?? AppealStatus.UNAVAILABLE,
          appealToken: error.appealToken ?? '',
        }),
      );
      return true;
    }
    if (error.code !== 'ACCOUNT_PENDING_DELETION') return false;
    router.push(routes.restore({ purgeAt: error.purgeAt ?? '', restoreToken: error.restoreToken ?? '' }));
    return true;
  };
}

export function useRequestEmailOtp() {
  const { i18n } = useTranslation();
  const [{ fetching }, run] = useMutation(RequestEmailOtpDocument);
  async function requestEmailOtp(email: string): Promise<AuthResult<{ challengeId: string; resendAvailableAt: string }>> {
    const locale = i18n.language === 'vi' ? 'vi' : 'en';
    const { data, error } = await run({ input: { email, locale } });
    if (!data) return fail(readApiError<AuthError>(error));
    return ok(data.requestEmailOtp.challenge);
  }
  return { requestEmailOtp, fetching };
}

export function useVerifyEmailOtp() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(VerifyEmailOtpDocument);
  const complete = useCompleteSignIn();
  const openRestore = useOpenRestore();
  async function verifyEmailOtp(challengeId: string, code: string): Promise<AuthResult> {
    // Consent is always sent: the code is burned before the API knows the account is new (ACC-25).
    const consent = await fetchCurrentConsent(client);
    const { data, error } = await run({ input: { challengeId, code, consent, device: deviceInput() } });
    if (!data) {
      const authError = readApiError<AuthError>(error);
      openRestore(authError);
      return fail(authError);
    }
    await complete(data.verifyEmailOtp.session);
    return ok();
  }
  return { verifyEmailOtp, fetching };
}

/** ACC-151: the countries the picker offers; `VN` until the query answers. */
export function usePhoneCountries() {
  const [{ data }] = useQuery({ query: PhoneCountriesDocument });
  return data?.phoneCountries.countries ?? [{ code: 'VN', dialCode: '84' }];
}

/** ACC-152: `phone` is what the member typed, `country` the picked ISO code. */
export function useRequestPhoneOtp() {
  const { i18n } = useTranslation();
  const [{ fetching }, run] = useMutation(RequestPhoneOtpDocument);
  async function requestPhoneOtp(phone: string, country: string): Promise<AuthResult<{ challengeId: string; resendAvailableAt: string }>> {
    const locale = i18n.language === 'vi' ? 'vi' : 'en';
    const { data, error } = await run({ input: { phone, country, locale } });
    if (!data) return fail(readApiError<AuthError>(error));
    return ok(data.requestPhoneOtp.challenge);
  }
  return { requestPhoneOtp, fetching };
}

export function useVerifyPhoneOtp() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(VerifyPhoneOtpDocument);
  const complete = useCompleteSignIn();
  const openRestore = useOpenRestore();
  async function verifyPhoneOtp(challengeId: string, code: string): Promise<AuthResult> {
    const consent = await fetchCurrentConsent(client);
    const { data, error } = await run({ input: { challengeId, code, consent, device: deviceInput() } });
    if (!data) {
      const authError = readApiError<AuthError>(error);
      openRestore(authError);
      return fail(authError);
    }
    await complete(data.verifyPhoneOtp.session);
    return ok();
  }
  return { verifyPhoneOtp, fetching };
}

/** Google, Apple and Facebook buttons on Welcome: native sheet → API; `error` is a translated message. */
export function useSocialSignIn() {
  const { t } = useTranslation();
  const [pending, setPending] = useState<'google' | 'apple' | 'facebook' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const client = useClient();
  const [, runGoogle] = useMutation(SignInWithGoogleDocument);
  const [, runApple] = useMutation(SignInWithAppleDocument);
  const [, runFacebook] = useMutation(SignInWithFacebookDocument);
  const complete = useCompleteSignIn();
  const openRestore = useOpenRestore();

  async function attempt(provider: 'google' | 'apple' | 'facebook', flow: () => Promise<AuthResult | null>) {
    track(AnalyticsEvent.SIGN_IN_STARTED, { method: provider });
    setPending(provider);
    setError(null);
    try {
      const result = await flow();
      if (result && !result.ok && !openRestore(result.error)) setError(errorMessage(t, 'auth', result.error));
    } catch (e) {
      reportError(e, `auth.social.${provider}`);
      setError(errorMessage(t, 'auth', { code: 'SOCIAL_FAILED' }));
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
      if (!data) return fail(readApiError<AuthError>(error));
      await complete(data.signInWithGoogle.session);
      return ok();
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
          // ACC-17: exchanged for a refresh token so deletion can revoke the Apple grant.
          authorizationCode: credential.authorizationCode,
          fullName: credential.firstName || credential.lastName ? { givenName: credential.firstName, familyName: credential.lastName } : null,
          consent,
          device: deviceInput(),
        },
      });
      if (!data) return fail(readApiError<AuthError>(error));
      await complete(data.signInWithApple.session);
      return ok();
    });

  const signInWithFacebook = () =>
    attempt('facebook', async () => {
      const credential = await getFacebookCredential();
      if (!credential) return null;
      const consent = await fetchCurrentConsent(client);
      const { data, error } = await runFacebook({
        input: { token: credential.token, kind: credential.kind, nonce: credential.nonce, consent, device: deviceInput() },
      });
      if (!data) return fail(readApiError<AuthError>(error));
      await complete(data.signInWithFacebook.session);
      return ok();
    });

  return { signInWithGoogle, signInWithApple, signInWithFacebook, pending, error };
}

export function useAcceptConsent() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(AcceptConsentDocument);
  async function acceptConsent(): Promise<AuthResult> {
    const { data, error } = await run({ input: await fetchCurrentConsent(client) });
    if (!data?.acceptConsent.ok) return fail(readApiError<AuthError>(error));
    await sessionStore.updateMember({ needsConsent: false });
    return ok();
  }
  return { acceptConsent, fetching };
}

/** ACC-62, ACC-103: `restoreAccount` with the token from the sign-in error, then signs in. */
export function useRestoreAccount() {
  const [{ fetching }, run] = useMutation(RestoreAccountDocument);
  const complete = useCompleteSignIn();
  async function restoreAccount(restoreToken: string): Promise<AuthResult> {
    const { data, error } = await run({ input: { restoreToken, device: deviceInput() } });
    if (!data) return fail(readApiError<AuthError>(error));
    await complete(data.restoreAccount.session);
    return ok();
  }
  return { restoreAccount, fetching };
}

/** MOD-82: appeal with the token from the refused sign-in; no session. */
export function useSubmitBanAppeal() {
  const { i18n } = useTranslation();
  const [{ fetching }, run] = useMutation(SubmitBanAppealDocument);
  async function submitBanAppeal(appealToken: string, message: string): Promise<AuthResult> {
    const locale = i18n.language === 'vi' ? 'vi' : 'en';
    const { data, error } = await run({ input: { appealToken, message, locale } });
    if (!data) return fail(readApiError<AuthError>(error));
    return ok();
  }
  return { submitBanAppeal, fetching };
}
