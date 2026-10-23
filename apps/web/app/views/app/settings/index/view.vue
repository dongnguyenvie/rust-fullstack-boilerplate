<script setup lang="ts">
import { AuthProvider } from '~/graphql';
import { useSession } from '~/core/session/composables/use-session';
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useDiscoverySettings } from '~/features/profile/composables/use-discovery-settings';
import { useProfilePause } from '~/features/profile/composables/use-profile-pause';
import { useAccountSettings } from '~/features/settings/composables/use-account-settings';
import AccountColumn from './account-column.vue';
import DiscoveryColumn from './discovery-column.vue';
import { computed, onMounted, ref } from 'vue';
import { navigateTo, useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import SettingsDeleteAccountDialog from '~/features/settings/components/delete-account-dialog.vue';
import SettingsEmailChangeDialog from '~/features/settings/components/email-change-dialog.vue';
import SettingsPhoneChangeDialog from '~/features/settings/components/phone-change-dialog.vue';
import SettingsSignOutEverywhereDialog from '~/features/settings/components/sign-out-everywhere-dialog.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';

/**
 * Settings: discovery and pause on the left, language and account on the
 * right from `lg` up; one column on phones.
 */
const { t } = useI18n();
useHead({ title: () => t('settings.title') });

const { signOut } = useSession();
const discovery = useDiscoverySettings();
const pause = useProfilePause();
const account = useAccountSettings();
const emailOpen = ref(false);
const phoneOpen = ref(false);
const deleteOpen = ref(false);
const signOutEverywhereOpen = ref(false);
const signingOut = ref(false);

async function loadAll() {
  await Promise.all([discovery.refresh(), pause.refresh(), account.refresh()]);
}
onMounted(loadAll);

const failed = computed(() => !!discovery.loadFailure.value || !!account.loadFailure.value);
const hasEmailIdentity = computed(
  () => !!account.account.value?.myIdentities.identities.some((i) => i.provider === AuthProvider.EMAIL),
);

async function onEmailChanged() {
  pushAlert(t('settings.email.changed'), { status: 'success' });
  await account.refresh();
}

async function onPhoneChanged() {
  pushAlert(t('settings.phone.changed'), { status: 'success' });
  await account.refresh();
}

async function signOutHere() {
  signingOut.value = true;
  await signOut();
  await navigateTo(ROUTES.auth.signIn, { replace: true });
}

async function signOutEverywhere() {
  signingOut.value = true;
  const failure = await account.signOutEverywhere();
  signingOut.value = false;
  if (failure) return;
  signOutEverywhereOpen.value = false;
  await navigateTo(ROUTES.auth.signIn, { replace: true });
}
</script>

<template>
  <div class="flex flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.profile" :aria-label="$t('profile.title')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <h1 class="text-2xl font-extrabold">{{ $t('settings.title') }}</h1>
    </header>

    <SharedLoadError v-if="failed" @retry="loadAll" />

    <div v-else class="grid items-start gap-6 lg:grid-cols-2">
      <DiscoveryColumn :discovery="discovery" :pause="pause" />

      <!-- QA-20: account plus the device / communication preferences on the right, so the columns end at about the same height -->
      <AccountColumn
        :account="account"
        :has-email-identity="hasEmailIdentity"
        :signing-out="signingOut"
        @edit-email="emailOpen = true"
        @edit-phone="phoneOpen = true"
        @sign-out="signOutHere"
        @sign-out-everywhere="signOutEverywhereOpen = true"
        @delete-account="deleteOpen = true"
      />
    </div>

    <SettingsPhoneChangeDialog
      v-model:open="phoneOpen"
      :has-phone="!!account.account.value?.me.me.phone"
      @changed="onPhoneChanged"
    />

    <SettingsEmailChangeDialog
      v-model:open="emailOpen"
      :current-email="account.account.value?.me.me.email ?? null"
      :has-email-identity="hasEmailIdentity"
      @changed="onEmailChanged"
    />
    <SettingsSignOutEverywhereDialog
      v-model:open="signOutEverywhereOpen"
      :pending="signingOut"
      @confirm="signOutEverywhere"
    />
    <SettingsDeleteAccountDialog v-model:open="deleteOpen" :state="account" />
  </div>
</template>
