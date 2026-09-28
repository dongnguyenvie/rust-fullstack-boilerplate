<script setup lang="ts">
import { isAppleCancel, signInWithAppleJs } from '../apple-sign-in';
import { isFacebookCancel, loadFacebookSdk, loginWithFacebookJs } from '../facebook-login';
import { renderGoogleButton } from '../google-identity';
import { useAuthFailureMessage } from '../composables/use-auth-failure-message';
import { useMemberSignIn } from '../composables/use-member-sign-in';

/**
 * Google (Google's own rendered button), Apple (popup) and Facebook (JS SDK popup). Either is hidden
 * when its client id is not configured, so a local setup without OAuth
 * credentials still offers the email code.
 */
const config = useRuntimeConfig().public;
const googleClientId = String(config.googleClientId || '');
const facebookAppId = String(config.facebookAppId || '');
const appleServicesId = String(config.appleServicesId || '');
const appleRedirectUri = String(config.appleRedirectUri || '') || (import.meta.client ? window.location.origin : '');

const { locale } = useI18n();
const { run, pending, failure } = useMemberSignIn();
const message = useAuthFailureMessage(failure);
const googleContainer = ref<HTMLElement | null>(null);
const googleUnavailable = ref(false);

async function mountGoogle() {
  if (!googleClientId || !googleContainer.value) return;
  try {
    await renderGoogleButton(googleContainer.value, {
      clientId: googleClientId,
      locale: locale.value,
      onIdToken: (idToken) => void run('google', { idToken }),
    });
    googleUnavailable.value = false;
  } catch {
    googleUnavailable.value = true;
  }
}

const facebookReady = ref(false);

onMounted(() => {
  void mountGoogle();
  if (facebookAppId) loadFacebookSdk(facebookAppId).then(() => (facebookReady.value = true), () => undefined);
});
watch(locale, mountGoogle);

async function signInWithApple() {
  failure.value = null;
  let result;
  try {
    result = await signInWithAppleJs({ servicesId: appleServicesId, redirectUri: appleRedirectUri });
  } catch (error) {
    if (!isAppleCancel(error)) failure.value = { code: 'PROVIDER_UNAVAILABLE', extras: {} };
    return;
  }
  await run('apple', { ...result });
}

async function signInWithFacebook() {
  failure.value = null;
  let token;
  try {
    token = await loginWithFacebookJs();
  } catch (error) {
    if (!isFacebookCancel(error)) failure.value = { code: 'PROVIDER_UNAVAILABLE', extras: {} };
    return;
  }
  await run('facebook', { token, kind: 'ACCESS_TOKEN' });
}
</script>

<template>
  <div v-if="googleClientId || appleServicesId || facebookAppId" class="flex flex-col items-stretch gap-3">
    <div v-if="googleClientId" class="flex min-h-11 justify-center" :class="{ 'pointer-events-none opacity-60': pending }">
      <div ref="googleContainer" class="flex w-full justify-center" />
      <p v-if="googleUnavailable" class="text-sm text-muted-foreground">{{ $t('auth.errors.PROVIDER_UNAVAILABLE') }}</p>
    </div>
    <Button
      v-if="appleServicesId"
      type="button"
      size="lg"
      class="h-11 rounded-full bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85"
      :disabled="pending"
      @click="signInWithApple"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" class="size-5 fill-current">
        <path
          d="M16.37 12.62c-.02-2.35 1.92-3.48 2.01-3.54-1.1-1.6-2.8-1.82-3.4-1.85-1.44-.15-2.82.85-3.55.85-.74 0-1.86-.83-3.06-.81-1.57.02-3.03.92-3.84 2.33-1.64 2.84-.42 7.04 1.18 9.34.78 1.13 1.71 2.4 2.93 2.35 1.18-.05 1.62-.76 3.04-.76 1.42 0 1.82.76 3.06.74 1.27-.02 2.07-1.15 2.84-2.28.9-1.31 1.27-2.58 1.29-2.65-.03-.01-2.47-.95-2.5-3.72ZM14.04 5.73c.65-.79 1.09-1.88.97-2.97-.94.04-2.07.62-2.74 1.41-.6.7-1.13 1.81-.99 2.88 1.05.08 2.12-.53 2.76-1.32Z"
        />
      </svg>
      {{ $t('auth.apple') }}
    </Button>
    <Button
      v-if="facebookAppId"
      type="button"
      size="lg"
      class="h-11 rounded-full bg-[#1877F2] text-white hover:bg-[#1877F2]/90"
      :disabled="pending || !facebookReady"
      @click="signInWithFacebook"
    >
      <span class="flex size-5 items-center justify-center text-lg font-extrabold leading-none">f</span>
      {{ $t('auth.facebook') }}
    </Button>
    <p v-if="message" class="text-center text-sm text-destructive" role="alert">{{ message }}</p>
  </div>
</template>
