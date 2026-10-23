<script setup lang="ts">
import { AuthProvider } from '~/graphql';
import { useSession } from '~/core/session/composables/use-session';
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useDiscoverySettings } from '~/features/profile/composables/use-discovery-settings';
import { useProfilePause } from '~/features/profile/composables/use-profile-pause';
import { useAccountSettings } from '~/features/settings/composables/use-account-settings';

definePageMeta({ layout: 'app', wide: true });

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
      <div class="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{{ $t('profile.discoverySettings.title') }}</CardTitle>
            <CardDescription>{{ $t('profile.discoverySettings.subtitle') }}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileDiscoverySettingsForm v-if="discovery.settings.value" :state="discovery" />
            <Skeleton v-else class="h-48 w-full" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('profile.pause.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfilePauseSwitch :state="pause" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('subscriptions.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="outline" class="rounded-full" as-child>
              <NuxtLink :to="ROUTES.app.settingsSubscription">{{ $t('subscriptions.viewPlan') }}</NuxtLink>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('subscriptions.invite.title') }}</CardTitle>
            <CardDescription>{{ $t('subscriptions.invite.hint', { days: 7 }) }}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" class="rounded-full" as-child>
              <NuxtLink :to="ROUTES.app.invite">{{ $t('subscriptions.invite.open') }}</NuxtLink>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('safety.center.title') }}</CardTitle>
            <CardDescription>{{ $t('safety.center.settingsHint') }}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" class="rounded-full" as-child>
              <NuxtLink :to="ROUTES.app.safety">{{ $t('safety.center.open') }}</NuxtLink>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.dataExport.title') }}</CardTitle>
            <CardDescription>{{ $t('settings.dataExport.hint') }}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" class="rounded-full" as-child>
              <NuxtLink :to="ROUTES.app.settingsData">{{ $t('settings.dataExport.open') }}</NuxtLink>
            </Button>
          </CardContent>
        </Card>
      </div>

      <!-- QA-20: account plus the device / communication preferences on the right, so the columns end at about the same height -->
      <div class="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.account.title') }}</CardTitle>
          </CardHeader>
          <CardContent v-if="account.account.value" class="flex flex-col gap-6">
            <section class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-sm font-medium">{{ $t('settings.email.title') }}</p>
                <p class="truncate text-sm text-muted-foreground">
                  {{ account.account.value.me.me.email ?? '—' }}
                </p>
              </div>
              <Button variant="outline" size="sm" class="rounded-full" @click="emailOpen = true">
                {{ hasEmailIdentity ? $t('settings.email.change') : $t('settings.methods.addEmail') }}
              </Button>
            </section>

            <section class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-sm font-medium">{{ $t('settings.phone.title') }}</p>
                <p class="truncate text-sm text-muted-foreground">
                  {{ account.account.value.me.me.phone ?? '—' }}
                </p>
              </div>
              <Button variant="outline" size="sm" class="rounded-full" @click="phoneOpen = true">
                {{
                  account.account.value.me.me.phone
                    ? $t('settings.phone.change')
                    : $t('settings.methods.addPhone')
                }}
              </Button>
            </section>

            <section class="flex flex-col gap-2">
              <h3 class="text-sm font-medium">{{ $t('settings.methods.title') }}</h3>
              <SettingsSignInMethods
                :state="account"
                @add-email="emailOpen = true"
                @add-phone="phoneOpen = true"
              />
            </section>

            <section class="flex flex-col gap-2">
              <h3 class="text-sm font-medium">{{ $t('settings.sessions.title') }}</h3>
              <SettingsSessionsList :state="account" />
            </section>
          </CardContent>
          <CardContent v-else>
            <Skeleton class="h-40 w-full" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.language.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsLanguageSetting />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.appearance.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsAppearanceSetting />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.notifications.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsNotificationPreferencesSetting />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.marketingEmail.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsMarketingEmailSetting />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{{ $t('settings.analytics.title') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsAnalyticsSetting />
          </CardContent>
        </Card>

        <Card>
          <CardContent class="flex flex-col gap-2">
            <Button variant="outline" class="rounded-full" :disabled="signingOut" @click="signOutHere">
              {{ $t('settings.signOut') }}
            </Button>
            <Button
              variant="outline"
              class="rounded-full"
              :disabled="signingOut"
              @click="signOutEverywhereOpen = true"
            >
              {{ $t('settings.signOutEverywhere') }}
            </Button>
            <p class="text-xs text-muted-foreground">{{ $t('settings.signOutEverywhereHint') }}</p>
            <Separator class="my-2" />
            <Button
              variant="ghost"
              class="rounded-full text-destructive hover:text-destructive"
              @click="deleteOpen = true"
            >
              {{ $t('settings.delete.button') }}
            </Button>
          </CardContent>
        </Card>
      </div>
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
