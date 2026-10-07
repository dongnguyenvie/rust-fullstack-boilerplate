<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import { signInFailure } from '~/modules/auth/auth-errors';
import { nextMemberRoute } from '~/modules/auth/auth-redirect';
import { useAuthFailureMessage } from '~/modules/auth/composables/use-auth-failure-message';
import { usePendingRestore } from '~/modules/auth/composables/use-pending-restore';
import { isApiFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import { useSessionStore } from '~/modules/session/session-store';

/**
 * ACC-62 / ACC-125 / WEB-30: "Restore your account?" with the purge date.
 * Restore signs in with the error's `restoreToken`; "Not now" goes back to
 * sign-in. Without a token (purge date passed) only the message is shown.
 */
definePageMeta({ layout: 'auth' });

const { t, locale } = useI18n();
useHead({ title: () => `${t('auth.restore.title')} · ${t('brand.name')}` });

const pendingRestore = usePendingRestore();
const { signIn } = useSession();
const pending = ref(false);
const failure = ref<ApiFailure | null>(null);
const message = useAuthFailureMessage(failure);

const purgeDate = computed(() => {
  const purgeAt = pendingRestore.value?.purgeAt;
  return purgeAt ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'long' }).format(new Date(purgeAt)) : '';
});

onMounted(() => {
  if (!pendingRestore.value) void navigateTo(ROUTES.auth.signIn, { replace: true });
});

async function restore() {
  const restoreToken = pendingRestore.value?.restoreToken;
  if (!restoreToken) return;
  pending.value = true;
  failure.value = null;
  try {
    await signIn('restore', { restoreToken });
  } catch (error) {
    failure.value = isApiFailure(error) ? error : signInFailure(error);
    return;
  } finally {
    pending.value = false;
  }
  const redirect = pendingRestore.value?.redirect ?? null;
  pendingRestore.value = null;
  const store = useSessionStore();
  await navigateTo(
    nextMemberRoute({ memberStatus: store.memberStatus ?? '', needsConsent: store.needsConsent }, redirect),
    { replace: true },
  );
}

async function notNow() {
  pendingRestore.value = null;
  await navigateTo(ROUTES.auth.signIn, { replace: true });
}
</script>

<template>
  <AuthCard
    :title="$t('auth.restore.title')"
    :subtitle="pendingRestore?.restoreToken ? $t('auth.restore.body', { date: purgeDate }) : $t('auth.restore.unavailable')"
  >
    <div class="flex flex-col gap-3">
      <p v-if="message" class="text-sm text-destructive" role="alert">{{ message }}</p>
      <Button v-if="pendingRestore?.restoreToken" variant="primary" size="lg" class="w-full" :disabled="pending" @click="restore">
        {{ pending ? $t('auth.restore.restoring') : $t('auth.restore.restore') }}
      </Button>
      <Button variant="outline" class="w-full" :disabled="pending" @click="notNow">
        {{ $t('auth.restore.notNow') }}
      </Button>
    </div>
  </AuthCard>
</template>
