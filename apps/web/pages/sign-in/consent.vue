<script setup lang="ts">
import { useMutation } from 'villus';
import { ROUTES } from '~/config/routes';
import { AcceptConsentDocument } from '~/graphql/graphql';
import { isAuthFailure, operationFailure, type AuthFailure } from '~/modules/auth/auth-errors';
import { nextMemberRoute, safeRedirect } from '~/modules/auth/auth-redirect';
import { useAuthFailureMessage } from '~/modules/auth/composables/use-auth-failure-message';
import { useCurrentConsent } from '~/modules/auth/consent';
import { useSessionStore } from '~/modules/session/session-store';

/** ACC-27: an existing member accepts new Terms / Privacy versions before anything else. */
definePageMeta({ layout: 'auth' });

const { t } = useI18n();
useHead({ title: () => `${t('auth.consent.title')} · ${t('brand.name')}` });

const route = useRoute();
const store = useSessionStore();
const { signOut } = useSession();
const consent = useCurrentConsent();
const { execute, isFetching } = useMutation(AcceptConsentDocument);

const terms = ref(false);
const privacy = ref(false);
const failure = ref<AuthFailure | null>(null);
const message = useAuthFailureMessage(failure);

async function accept() {
  failure.value = null;
  try {
    const input = await consent.fetch().catch((error) => {
      throw operationFailure(error);
    });
    const { error } = await execute({ input });
    if (error) throw operationFailure(error);
  } catch (error) {
    failure.value = isAuthFailure(error) ? error : { code: 'generic', extras: {} };
    return;
  }
  store.$patch({ needsConsent: false });
  await navigateTo(
    nextMemberRoute({ memberStatus: store.memberStatus ?? '', needsConsent: false }, safeRedirect(route.query.redirect)),
    { replace: true },
  );
}

async function leave() {
  await signOut();
  await navigateTo(ROUTES.auth.signIn, { replace: true });
}
</script>

<template>
  <Card class="w-full max-w-sm rounded-2xl">
    <CardHeader class="text-center">
      <CardTitle class="text-2xl font-extrabold tracking-tight">{{ $t('auth.consent.title') }}</CardTitle>
      <CardDescription>{{ $t('auth.consent.subtitle') }}</CardDescription>
    </CardHeader>
    <CardContent class="flex flex-col gap-4">
      <label class="flex items-start gap-3 text-sm">
        <Checkbox v-model="terms" class="mt-0.5" />
        <i18n-t keypath="auth.consent.acceptTerms" tag="span">
          <template #link>
            <NuxtLink :to="ROUTES.public.terms" target="_blank" class="font-semibold text-primary underline">
              {{ $t('nav.public.terms') }}
            </NuxtLink>
          </template>
        </i18n-t>
      </label>
      <label class="flex items-start gap-3 text-sm">
        <Checkbox v-model="privacy" class="mt-0.5" />
        <i18n-t keypath="auth.consent.acceptPrivacy" tag="span">
          <template #link>
            <NuxtLink :to="ROUTES.public.privacy" target="_blank" class="font-semibold text-primary underline">
              {{ $t('nav.public.privacy') }}
            </NuxtLink>
          </template>
        </i18n-t>
      </label>
      <p v-if="message" class="text-sm text-destructive" role="alert">{{ message }}</p>
    </CardContent>
    <CardFooter class="flex flex-col gap-2">
      <Button size="lg" class="h-11 w-full rounded-full" :disabled="!terms || !privacy || isFetching" @click="accept">
        {{ $t('auth.consent.accept') }}
      </Button>
      <Button variant="ghost" class="w-full" @click="leave">{{ $t('auth.signOut') }}</Button>
    </CardFooter>
  </Card>
</template>
