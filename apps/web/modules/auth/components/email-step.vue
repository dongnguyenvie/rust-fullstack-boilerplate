<script setup lang="ts">
import { useMutation } from 'villus';
import { RequestEmailOtpDocument } from '~/graphql/graphql';
import { apiFailure, operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import type { EmailChallenge } from '../auth-types';
import { useAuthFailureMessage } from '../composables/use-auth-failure-message';

const props = defineProps<{ initialEmail?: string }>();
const emit = defineEmits<{ sent: [challenge: EmailChallenge] }>();

/** Same bounds as the API (ACC-1); the API stays the judge of RFC 5322. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX = 254;

const { locale } = useI18n();
const email = ref(props.initialEmail ?? '');
const failure = ref<ApiFailure | null>(null);
const message = useAuthFailureMessage(failure);
const { execute, isFetching } = useMutation(RequestEmailOtpDocument);

async function submit() {
  const value = email.value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(value) || value.length > EMAIL_MAX) {
    failure.value = apiFailure('INVALID_EMAIL');
    return;
  }
  failure.value = null;
  const { data, error } = await execute({ input: { email: value, locale: locale.value } });
  if (error || !data) {
    failure.value = error ? operationFailure(error) : apiFailure('UNKNOWN');
    return;
  }
  emit('sent', { email: value, ...data.requestEmailOtp.challenge });
}
</script>

<template>
  <form class="flex flex-col" novalidate @submit.prevent="submit">
    <Label for="sign-in-email" class="mb-2 text-[0.8125rem] font-bold">{{ $t('auth.email.label') }}</Label>
    <Input
      id="sign-in-email"
      v-model="email"
      type="email"
      inputmode="email"
      autocomplete="email"
      :placeholder="$t('auth.email.placeholder')"
      :aria-invalid="!!message"
      aria-describedby="sign-in-email-error"
    />
    <p v-if="message" id="sign-in-email-error" class="mt-2 text-sm text-destructive" role="alert">{{ message }}</p>
    <Button type="submit" variant="primary" size="lg" class="mt-3.5 w-full" :disabled="isFetching">
      {{ isFetching ? $t('auth.email.sending') : $t('auth.email.submit') }}
    </Button>
  </form>
</template>
