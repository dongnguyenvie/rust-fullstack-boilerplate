<script setup lang="ts">
import { useMutation } from 'villus';
import { ROUTES } from '~/config/routes';
import { SubmitBanAppealDocument } from '~/graphql/graphql';
import { operationFailure } from '~/modules/auth/auth-errors';
import { usePendingAppeal } from '~/modules/auth/composables/use-pending-appeal';
import { useSessionStore } from '~/modules/session/session-store';

/**
 * MOD-89: sign-in was refused with `ACCOUNT_BANNED` or `ACCOUNT_SUSPENDED`.
 * Shows the reason, the Community Guidelines and, by `appealStatus`, the
 * appeal form or where the appeal stands. The state lives in memory only;
 * opened directly it asks the member to sign in first.
 */
definePageMeta({ layout: 'auth' });

/** MOD-82: the API's bounds for the appeal message. */
const MESSAGE_MIN = 20;
const MESSAGE_MAX = 2000;
/** Sanction reason keys with a label (admin's SANCTION_REASONS); anything else reads "Other". */
const REASONS = [
  'fake_profile',
  'harassment',
  'inappropriate_messages',
  'inappropriate_photos',
  'offline_behavior',
  'spam_scam',
  'underage',
  'other',
];
const APPEAL_ERRORS = ['APPEAL_TOKEN_INVALID', 'ALREADY_APPEALED', 'NOT_ELIGIBLE', 'MESSAGE_LENGTH', 'RATE_LIMITED'];

const { t, locale } = useI18n();
const pendingAppeal = usePendingAppeal();
const session = useSessionStore();
useHead({ title: () => `${t('auth.appeal.pageTitle')} · ${t('brand.name')}` });

const submit = useMutation(SubmitBanAppealDocument);
const message = ref('');
const sent = ref(false);
const errorKey = ref<string | null>(null);

const suspended = computed(() => pendingAppeal.value?.code === 'ACCOUNT_SUSPENDED');
const until = computed(() => {
  const iso = pendingAppeal.value?.until;
  return iso ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'long' }).format(new Date(iso)) : '';
});
const reason = computed(() => {
  const key = pendingAppeal.value?.reasonCategory;
  return key && REASONS.includes(key) ? key : 'other';
});
const canAppeal = computed(
  () => pendingAppeal.value?.appealStatus === 'NONE' && !!pendingAppeal.value.appealToken && !sent.value,
);
const statusKey = computed(() => {
  if (sent.value) return 'auth.appeal.sent';
  switch (pendingAppeal.value?.appealStatus) {
    case 'PENDING':
      return 'auth.appeal.pending';
    case 'UPHELD':
      return 'auth.appeal.upheld';
    case 'NONE':
    case 'OVERTURNED':
      return null;
    default:
      return 'auth.appeal.unavailable';
  }
});

async function send() {
  const appealToken = pendingAppeal.value?.appealToken;
  if (!appealToken || submit.isFetching.value) return;
  errorKey.value = null;
  if (message.value.trim().length < MESSAGE_MIN) {
    errorKey.value = 'auth.appeal.errors.MESSAGE_LENGTH';
    return;
  }
  const { error } = await submit.execute({
    input: { appealToken, message: message.value.trim(), locale: locale.value === 'vi' ? 'vi' : 'en' },
  });
  if (!error) {
    sent.value = true;
    // The token is burned either way; drop it so a reload cannot resend.
    if (pendingAppeal.value) pendingAppeal.value = { ...pendingAppeal.value, appealToken: null, appealStatus: 'PENDING' };
    return;
  }
  const { code } = operationFailure(error);
  errorKey.value = APPEAL_ERRORS.includes(code) ? `auth.appeal.errors.${code}` : 'auth.appeal.errors.generic';
}
</script>

<template>
  <Card class="w-full max-w-md rounded-2xl">
    <template v-if="pendingAppeal">
      <CardHeader class="text-center">
        <CardTitle class="font-display text-[1.625rem] leading-tight font-bold">
          {{ suspended ? $t('auth.appeal.suspendedTitle', { date: until }) : $t('auth.appeal.title') }}
        </CardTitle>
        <CardDescription>
          {{ $t('auth.appeal.reason', { reason: $t(`auth.appeal.reasons.${reason}`) }) }}
        </CardDescription>
        <NuxtLink
          :to="ROUTES.public.communityGuidelines"
          target="_blank"
          class="text-sm font-semibold text-primary underline"
        >
          {{ $t('auth.appeal.guidelines') }}
        </NuxtLink>
      </CardHeader>
      <CardContent class="flex flex-col gap-3">
        <p v-if="statusKey" class="text-center text-sm" role="status">{{ $t(statusKey) }}</p>
        <NuxtLink
          v-if="!sent && statusKey === 'auth.appeal.unavailable'"
          :to="ROUTES.public.support"
          class="text-center text-sm font-semibold text-primary underline"
        >
          {{ $t('auth.appeal.contactSupport') }}
        </NuxtLink>

        <form v-if="canAppeal" class="flex flex-col gap-2" novalidate @submit.prevent="send">
          <Label for="appeal-message" class="font-semibold">{{ $t('auth.appeal.formTitle') }}</Label>
          <p class="text-sm text-muted-foreground">{{ $t('auth.appeal.hint') }}</p>
          <Textarea
            id="appeal-message"
            v-model="message"
            rows="6"
            :maxlength="MESSAGE_MAX"
            :placeholder="$t('auth.appeal.placeholder', { min: MESSAGE_MIN })"
            :aria-invalid="!!errorKey"
          />
          <span class="self-end text-xs text-muted-foreground">{{ message.length }} / {{ MESSAGE_MAX }}</span>
          <p v-if="errorKey" class="text-sm text-destructive" role="alert">{{ $t(errorKey, { min: MESSAGE_MIN }) }}</p>
          <Button type="submit" variant="primary" size="lg" :disabled="submit.isFetching.value">
            {{ submit.isFetching.value ? $t('auth.appeal.sending') : $t('auth.appeal.submit') }}
          </Button>
        </form>

        <Button as-child variant="outline">
          <NuxtLink :to="ROUTES.auth.signIn" @click="pendingAppeal = null">{{ $t('auth.appeal.close') }}</NuxtLink>
        </Button>
      </CardContent>
    </template>

    <!-- WEB-12h: a signed-in member is in good standing (a ban ends the session). -->
    <template v-else-if="session.status === 'signedIn'">
      <CardHeader class="text-center">
        <CardTitle class="font-display text-[1.625rem] leading-tight font-bold">{{ $t('auth.appeal.nothingTitle') }}</CardTitle>
        <CardDescription>{{ $t('auth.appeal.nothingBody') }}</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col">
        <Button as-child variant="primary" size="lg">
          <NuxtLink :to="ROUTES.app.discover">{{ $t('auth.openApp') }}</NuxtLink>
        </Button>
      </CardContent>
    </template>

    <template v-else>
      <CardHeader class="text-center">
        <CardTitle class="font-display text-[1.625rem] leading-tight font-bold">{{ $t('auth.appeal.pageTitle') }}</CardTitle>
        <CardDescription>{{ $t('auth.appeal.signInFirst') }}</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col">
        <Button as-child variant="primary" size="lg">
          <NuxtLink :to="ROUTES.auth.signIn">{{ $t('auth.appeal.signIn') }}</NuxtLink>
        </Button>
      </CardContent>
    </template>
  </Card>
</template>
