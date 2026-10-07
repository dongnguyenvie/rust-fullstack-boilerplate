<script setup lang="ts">
import { Apple, Mail, Phone } from 'lucide-vue-next';
import { useMutation } from 'villus';
import { AuthProvider, FacebookTokenKind, LinkAppleIdentityDocument, LinkFacebookIdentityDocument, LinkGoogleIdentityDocument } from '~/graphql/graphql';
import { isAppleCancel, signInWithAppleJs } from '~/modules/auth/apple-sign-in';
import { isFacebookCancel, loadFacebookSdk, loginWithFacebookJs } from '~/modules/auth/facebook-login';
import { renderGoogleButton } from '~/modules/auth/google-identity';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { useErrorMessage } from '~/modules/graphql/use-error-message';
import type { AccountSettingsState } from '../composables/use-account-settings';

/**
 * ACC-20..22, ACC-106: the linked identities with Unlink (refused for the last
 * one), and Link for Google / Apple / Facebook when not linked yet. Email is added or
 * changed through the email dialog (ACC-48).
 */
const props = defineProps<{ state: AccountSettingsState }>();
const emit = defineEmits<{ addEmail: []; addPhone: [] }>();

const { t, locale } = useI18n();
const settingsError = useErrorMessage('settings');
const config = useRuntimeConfig().public;
const googleClientId = String(config.googleClientId || '');
const facebookAppId = String(config.facebookAppId || '');
const appleServicesId = String(config.appleServicesId || '');
const appleRedirectUri = String(config.appleRedirectUri || '') || (import.meta.client ? window.location.origin : '');

const identities = computed(() => props.state.account.value?.myIdentities ?? []);
const linked = (provider: AuthProvider) => identities.value.find((identity) => identity.provider === provider);
const linkError = ref<string | null>(null);
const message = computed(() => {
  const code = linkError.value ?? props.state.errorCode.value;
  return settingsError(code);
});

const linkGoogle = useMutation(LinkGoogleIdentityDocument);
const linkApple = useMutation(LinkAppleIdentityDocument);
const linkFacebook = useMutation(LinkFacebookIdentityDocument);
const facebookReady = ref(false);

onMounted(() => {
  if (facebookAppId) loadFacebookSdk(facebookAppId).then(() => (facebookReady.value = true), () => undefined);
});
const googleContainer = ref<HTMLElement | null>(null);

async function afterLink(error: Parameters<typeof operationFailure>[0] | null) {
  linkError.value = error ? operationFailure(error).code : null;
  if (!error) await props.state.load();
}

watch(
  [googleContainer, () => !!linked(AuthProvider.GOOGLE)],
  async ([container, isLinked]) => {
    if (!container || isLinked || !googleClientId) return;
    try {
      await renderGoogleButton(container, {
        clientId: googleClientId,
        locale: locale.value,
        onIdToken: async (idToken) => afterLink((await linkGoogle.execute({ input: { idToken } })).error),
      });
    } catch {
      linkError.value = 'PROVIDER_UNAVAILABLE';
    }
  },
  { flush: 'post' },
);

async function startApple() {
  linkError.value = null;
  try {
    const { identityToken, rawNonce, authorizationCode } = await signInWithAppleJs({
      servicesId: appleServicesId,
      redirectUri: appleRedirectUri,
    });
    await afterLink((await linkApple.execute({ input: { identityToken, rawNonce, authorizationCode } })).error);
  } catch (error) {
    if (!isAppleCancel(error)) linkError.value = 'PROVIDER_UNAVAILABLE';
  }
}

async function startFacebook() {
  linkError.value = null;
  try {
    const token = await loginWithFacebookJs();
    await afterLink((await linkFacebook.execute({ input: { token, kind: FacebookTokenKind.ACCESS_TOKEN } })).error);
  } catch (error) {
    if (!isFacebookCancel(error)) linkError.value = 'PROVIDER_UNAVAILABLE';
  }
}

function label(provider: AuthProvider) {
  return t(`settings.methods.providers.${provider}`);
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <ul class="flex flex-col divide-y divide-border rounded-lg border border-border">
      <li v-for="identity in identities" :key="identity.id" class="flex items-center justify-between gap-3 p-3">
        <div class="min-w-0">
          <p class="flex items-center gap-2 text-sm font-medium">
            <Mail v-if="identity.provider === AuthProvider.EMAIL" class="size-4" />
            <Phone v-else-if="identity.provider === AuthProvider.PHONE" class="size-4" />
            <Apple v-else-if="identity.provider === AuthProvider.APPLE" class="size-4" />
            <span v-else-if="identity.provider === AuthProvider.FACEBOOK" class="flex size-4 items-center justify-center text-xs font-bold">f</span>
            <span v-else class="flex size-4 items-center justify-center text-xs font-bold">G</span>
            {{ label(identity.provider) }}
          </p>
          <p v-if="identity.email" class="truncate text-xs text-muted-foreground">{{ identity.email }}</p>
          <p v-else-if="identity.phone" class="truncate text-xs text-muted-foreground">{{ identity.phone }}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          :disabled="identities.length <= 1"
          :title="identities.length <= 1 ? $t('settings.errors.LAST_IDENTITY') : undefined"
          @click="state.unlinkIdentity(identity.id)"
        >
          {{ $t('settings.methods.unlink') }}
        </Button>
      </li>
    </ul>

    <div class="flex flex-col gap-2">
      <Button v-if="!linked(AuthProvider.EMAIL)" variant="outline" class="rounded-full" @click="emit('addEmail')">
        <Mail class="size-4" />
        {{ $t('settings.methods.addEmail') }}
      </Button>
      <Button v-if="!linked(AuthProvider.PHONE)" variant="outline" class="rounded-full" @click="emit('addPhone')">
        <Phone class="size-4" />
        {{ $t('settings.methods.addPhone') }}
      </Button>
      <div v-if="googleClientId && !linked(AuthProvider.GOOGLE)" class="flex min-h-11 justify-center">
        <div ref="googleContainer" class="flex w-full justify-center" :aria-label="$t('settings.methods.linkGoogle')" />
      </div>
      <Button
        v-if="appleServicesId && !linked(AuthProvider.APPLE)"
        variant="outline"
        class="rounded-full"
        :disabled="linkApple.isFetching.value"
        @click="startApple"
      >
        <Apple class="size-4" />
        {{ $t('settings.methods.linkApple') }}
      </Button>
      <Button
        v-if="facebookAppId && !linked(AuthProvider.FACEBOOK)"
        variant="outline"
        class="rounded-full"
        :disabled="linkFacebook.isFetching.value || !facebookReady"
        @click="startFacebook"
      >
        <span class="flex size-4 items-center justify-center text-sm font-bold">f</span>
        {{ $t('settings.methods.linkFacebook') }}
      </Button>
    </div>

    <p v-if="message" class="text-sm text-destructive" role="alert">{{ message }}</p>
  </div>
</template>
