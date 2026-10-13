<script setup lang="ts">
import { ErrorCode } from '@repo/core';
import { useMutation } from 'villus';
import { RequestPhoneOtpDocument } from '~/graphql';
import { apiFailure, operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import type { PhoneChallenge } from '../auth-types';
import { useAuthFailureMessage } from '../composables/use-auth-failure-message';

const emit = defineEmits<{ sent: [challenge: PhoneChallenge] }>();

const { locale } = useI18n();
const phone = ref('');
const country = ref('');
const failure = ref<ApiFailure | null>(null);
const message = useAuthFailureMessage(failure);
const { execute, isFetching } = useMutation(RequestPhoneOtpDocument);

async function submit() {
  const typed = phone.value.trim();
  const value = (typed.startsWith('+') ? '+' : '') + typed.replace(/\D/g, '');
  if (value.replace(/\D/g, '').length < 6) {
    failure.value = apiFailure(ErrorCode.INVALID_PHONE);
    return;
  }
  failure.value = null;
  const { data, error } = await execute({ input: { phone: value, country: country.value || undefined, locale: locale.value } });
  if (error || !data) {
    failure.value = operationFailure(error);
    return;
  }
  emit('sent', { phone: value, country: country.value, ...data.requestPhoneOtp.challenge });
}
</script>

<template>
  <form class="flex flex-col" novalidate @submit.prevent="submit">
    <Label for="sign-in-phone" class="mb-2 text-13 font-bold">{{ $t('auth.phone.label') }}</Label>
    <AuthPhoneField
      id="sign-in-phone"
      v-model:phone="phone"
      v-model:country="country"
      :invalid="!!message"
      describedby="sign-in-phone-error"
    />
    <SharedFormError id="sign-in-phone-error" class="mt-2" :message="message" />
    <Button type="submit" variant="primary" size="lg" class="mt-3.5 w-full" :disabled="isFetching">
      {{ isFetching ? $t('auth.phone.sending') : $t('auth.phone.submit') }}
    </Button>
  </form>
</template>
