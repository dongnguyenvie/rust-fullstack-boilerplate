<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import type { AdminOperationError } from '~/modules/admin/admin-client';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import {
  adminSessionErrorCode,
  adminSignIn,
  adminTotpSetup,
  adminVerifyTotp,
} from '~/modules/admin/session/admin-session';
import type { AdminTotpSetup } from '~/modules/admin/session/admin-session-types';

/**
 * Admin sign-in (ACC-81, ACC-82): email + password, then an authenticator or
 * recovery code. The first sign-in enrols the authenticator from the
 * otpauth QR and shows the recovery codes once.
 */
definePageMeta({ layout: false });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const errorMessage = useAdminErrorMessage();

useTitleTemplate(() => t('admin.consoleName'));
useHead({
  title: () => t('admin.signIn.title'),
  htmlAttrs: { class: 'theme-admin' },
  meta: [{ name: 'robots', content: 'noindex' }],
});

type Step = 'credentials' | 'totp' | 'enrol' | 'recovery';
const step = ref<Step>('credentials');
const challengeId = ref<string | null>(null);
const setup = ref<AdminTotpSetup | null>(null);
const recoveryCodes = ref<string[]>([]);
const busy = ref(false);
const error = ref<AdminOperationError | null>(null);

const subtitle = computed(() => t(`admin.signIn.steps.${step.value}`));

/** Only console paths are honoured as `redirect`. */
function destination(): string {
  const redirect = route.query.redirect;
  return typeof redirect === 'string' && redirect.startsWith('/admin') && redirect !== ROUTES.admin.signIn
    ? redirect
    : ROUTES.admin.dashboard;
}

async function run(task: () => Promise<void>) {
  busy.value = true;
  error.value = null;
  try {
    await task();
  } catch (failure) {
    error.value = adminSessionErrorCode(failure);
    // The 5-minute challenge is gone: start over from the password.
    if (error.value.code === 'CHALLENGE_EXPIRED') restart(false);
  } finally {
    busy.value = false;
  }
}

function restart(clearError = true) {
  step.value = 'credentials';
  challengeId.value = null;
  setup.value = null;
  if (clearError) error.value = null;
}

const submitCredentials = (email: string, password: string) =>
  run(async () => {
    const challenge = await adminSignIn(email, password);
    challengeId.value = challenge.challengeId;
    if (challenge.totpSetupRequired) {
      setup.value = await adminTotpSetup(challenge.challengeId);
      step.value = 'enrol';
    } else {
      step.value = 'totp';
    }
  });

const submitCode = (code: string) =>
  run(async () => {
    const enrolling = step.value === 'enrol';
    const codes = await adminVerifyTotp(enrolling ? 'confirm' : 'verify', challengeId.value!, code);
    if (enrolling && codes?.length) {
      recoveryCodes.value = codes;
      step.value = 'recovery';
      return;
    }
    await router.replace(destination());
  });

const finish = () => router.replace(destination());
</script>

<template>
  <div class="theme-admin flex min-h-[100dvh] items-center justify-center bg-muted/30 px-4 py-10">
    <Card class="w-full max-w-sm">
      <CardHeader class="items-center text-center">
        <span class="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary p-2 text-primary-foreground">
          <SharedBrandMark class="size-full" />
        </span>
        <CardTitle class="text-lg">{{ $t('admin.consoleName') }}</CardTitle>
        <CardDescription>{{ subtitle }}</CardDescription>
      </CardHeader>
      <CardContent>
        <AdminSignInCredentialsStep
          v-if="step === 'credentials'"
          :busy="busy"
          :error="errorMessage(error)"
          @submit="submitCredentials"
        />
        <AdminSignInCodeForm
          v-else-if="step === 'totp'"
          allow-recovery
          :busy="busy"
          :error="errorMessage(error)"
          :submit-label="$t('admin.signIn.verify')"
          @submit="submitCode"
          @back="restart()"
        />
        <AdminSignInEnrolStep
          v-else-if="step === 'enrol' && setup"
          :setup="setup"
          :busy="busy"
          :error="errorMessage(error)"
          @submit="submitCode"
          @back="restart()"
        />
        <AdminSignInRecoveryCodes v-else-if="step === 'recovery'" :codes="recoveryCodes" @done="finish" />
      </CardContent>
      <CardFooter class="justify-center">
        <SharedLanguageSwitcher />
      </CardFooter>
    </Card>
  </div>
</template>
