<script setup lang="ts">
import { ADMIN_PASSWORD_MIN_LENGTH } from '@repo/core';
import { ROUTES } from '~/config/routes';
import { AdminChangePasswordDocument, AdminMeDocument } from '~/graphql';
import { adminRequest } from '~/modules/admin/admin-client';
import { useAdminErrorMessage } from '~/modules/admin/composables/use-admin-error-message';
import { useAdminSessionStore } from '~/modules/admin/session/admin-session-store';
import type { ApiFailure } from '~/core/graphql/graphql-errors';

/**
 * Your admin account: who you are and a password change. An invited admin
 * with `mustChangePassword` is held here by the guard until they change it;
 * other sessions of this admin end, this one stays (ADM-15).
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();

useHead({ title: () => t('admin.account.title') });

const current = ref('');
const next = ref('');
const confirmation = ref('');
const saving = ref(false);
const failure = ref<ApiFailure | null>(null);

const forced = computed(() => store.admin?.mustChangePassword ?? false);
const tooShort = computed(() => next.value.length > 0 && next.value.length < ADMIN_PASSWORD_MIN_LENGTH);
const mismatch = computed(() => confirmation.value.length > 0 && confirmation.value !== next.value);
const sameAsCurrent = computed(() => next.value.length > 0 && next.value === current.value);
const valid = computed(
  () => current.value.length > 0 && next.value.length >= ADMIN_PASSWORD_MIN_LENGTH && next.value === confirmation.value && !sameAsCurrent.value,
);

async function submit() {
  if (!valid.value) return;
  saving.value = true;
  const wasForced = forced.value;
  const result = await adminRequest(AdminChangePasswordDocument, {
    input: { currentPassword: current.value, newPassword: next.value },
  });
  if (result.failure) {
    saving.value = false;
    failure.value = result.failure;
    return;
  }
  const me = await adminRequest(AdminMeDocument, {});
  saving.value = false;
  failure.value = null;
  if (!me.failure) store.setAdmin(me.data.adminMe.admin);
  else if (store.admin) store.setAdmin({ ...store.admin, mustChangePassword: false });
  current.value = next.value = confirmation.value = '';
  pushAlert(t('admin.account.changed'), { status: 'success' });
  // The guard held a forced change here; now the console opens.
  if (wasForced && !forced.value) await navigateTo(ROUTES.admin.dashboard);
}
</script>

<template>
  <section class="w-full max-w-xl space-y-6">
    <h1 class="text-2xl font-extrabold">{{ $t('admin.account.title') }}</h1>

    <Alert v-if="forced" class="border-warning/50">
      <AlertTitle>{{ $t('admin.account.mustChangeTitle') }}</AlertTitle>
      <AlertDescription>{{ $t('admin.account.mustChangeBody') }}</AlertDescription>
    </Alert>

    <Card v-if="store.admin">
      <CardContent>
        <dl class="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-muted-foreground">{{ $t('admin.account.email') }}</dt>
          <dd>{{ store.admin.email }}</dd>
          <dt class="text-muted-foreground">{{ $t('admin.account.role') }}</dt>
          <dd>{{ $t(`admin.roles.${store.admin.role.toLowerCase()}`) }}</dd>
          <dt class="text-muted-foreground">{{ $t('admin.account.totp') }}</dt>
          <dd>{{ store.admin.totpEnabled ? $t('admin.admins.totpOn') : $t('admin.admins.totpOff') }}</dd>
        </dl>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="text-base">{{ $t('admin.account.changePassword') }}</CardTitle>
        <CardDescription>{{ $t('admin.account.changePasswordHint', { min: ADMIN_PASSWORD_MIN_LENGTH }) }}</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="submit">
          <div class="grid gap-2">
            <Label for="admin-current-password">{{ $t('admin.account.currentPassword') }}</Label>
            <Input id="admin-current-password" v-model="current" type="password" autocomplete="current-password" required />
          </div>
          <div class="grid gap-2">
            <Label for="admin-new-password">{{ $t('admin.account.newPassword') }}</Label>
            <Input id="admin-new-password" v-model="next" type="password" autocomplete="new-password" required />
            <SharedFormError v-if="tooShort" :message="$t('admin.account.tooShort', { min: ADMIN_PASSWORD_MIN_LENGTH })" />
            <SharedFormError v-else-if="sameAsCurrent" :message="$t('admin.account.sameAsCurrent')" />
          </div>
          <div class="grid gap-2">
            <Label for="admin-confirm-password">{{ $t('admin.account.confirmPassword') }}</Label>
            <Input id="admin-confirm-password" v-model="confirmation" type="password" autocomplete="new-password" required />
            <SharedFormError v-if="mismatch" :message="$t('admin.account.mismatch')" />
          </div>
          <SharedFormError v-if="failure" :message="errorMessage(failure)" />
          <Button type="submit" :disabled="!valid || saving">{{ $t('admin.account.submit') }}</Button>
        </form>
      </CardContent>
    </Card>
  </section>
</template>
