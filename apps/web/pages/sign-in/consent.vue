<script setup lang="ts">
import { useSession } from '~/core/session/composables/use-session';
import { useMutation } from 'villus';
import { ROUTES } from '~/config/routes';
import { AcceptConsentDocument } from '~/graphql';
import { nextMemberRoute, safeRedirect } from '~/modules/auth/auth-redirect';
import { useAuthFailureMessage } from '~/modules/auth/composables/use-auth-failure-message';
import { reportError } from '~/core/analytics/report-error';
import { useCurrentConsent } from '~/modules/auth/composables/use-current-consent';
import { apiFailure, isApiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useSessionStore } from '~/core/session/session-store';

/** ACC-27: an existing member accepts new Terms / Privacy versions before anything else. */
definePageMeta({ layout: 'auth' });

const { t } = useI18n();
useHead({ title: () => t('auth.consent.title') });

const route = useRoute();
const store = useSessionStore();
const { signOut } = useSession();
const consent = useCurrentConsent();
const { execute, isFetching } = useMutation(AcceptConsentDocument);

const terms = ref(false);
const privacy = ref(false);
const failure = ref<ApiFailure | null>(null);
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
    if (isApiFailure(error)) failure.value = error;
    else {
      reportError(error, 'auth.consent');
      failure.value = apiFailure(WebErrorCode.UNKNOWN);
    }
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
  <AuthCard :title="$t('auth.consent.title')" :subtitle="$t('auth.consent.subtitle')" mark="plum">
    <div class="flex flex-col gap-3">
      <label class="flex items-start gap-3 rounded-lg border border-border bg-secondary px-4 py-3.5 text-sm">
        <Checkbox v-model="terms" class="mt-0.5" />
        <i18n-t keypath="auth.consent.acceptTerms" tag="span">
          <template #link>
            <NuxtLink :to="ROUTES.public.terms" target="_blank" class="font-bold text-primary underline underline-offset-2">
              {{ $t('nav.public.terms') }}
            </NuxtLink>
          </template>
        </i18n-t>
      </label>
      <label class="flex items-start gap-3 rounded-lg border border-border bg-secondary px-4 py-3.5 text-sm">
        <Checkbox v-model="privacy" class="mt-0.5" />
        <i18n-t keypath="auth.consent.acceptPrivacy" tag="span">
          <template #link>
            <NuxtLink :to="ROUTES.public.privacy" target="_blank" class="font-bold text-primary underline underline-offset-2">
              {{ $t('nav.public.privacy') }}
            </NuxtLink>
          </template>
        </i18n-t>
      </label>
      <SharedFormError :message="message" />
      <Button variant="primary" size="lg" class="mt-2 w-full" :disabled="!terms || !privacy || isFetching" @click="accept">
        {{ $t('auth.consent.accept') }}
      </Button>
      <Button variant="ghost" class="w-full" @click="leave">{{ $t('auth.signOut') }}</Button>
    </div>
  </AuthCard>
</template>
