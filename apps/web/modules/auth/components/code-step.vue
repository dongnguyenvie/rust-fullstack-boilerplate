<script setup lang="ts">
import { useMutation } from 'villus';
import { OTP } from '@repo/core';
import { RequestEmailOtpDocument, RequestPhoneOtpDocument } from '~/graphql/graphql';
import { apiFailure, operationFailure } from '~/modules/graphql/graphql-errors';
import { useAuthFailureMessage } from '../composables/use-auth-failure-message';
import { useMemberSignIn } from '../composables/use-member-sign-in';
import type { CodeChallenge, PhoneChallenge } from '../auth-types';

const CODE_LENGTH = OTP.codeLength;
/** After these the challenge is dead; only a new code helps (ACC-4, ACC-6). */
const DEAD_CHALLENGE = ['OTP_LOCKED', 'OTP_EXPIRED'];

const props = defineProps<{ challenge: CodeChallenge }>();
const emit = defineEmits<{ back: []; resent: [challenge: CodeChallenge] }>();

const { locale } = useI18n();
const digits = ref<number[]>([]);
const { run, pending, failure } = useMemberSignIn();
const message = useAuthFailureMessage(failure);
const resend = useMutation(RequestEmailOtpDocument);
const resendSms = useMutation(RequestPhoneOtpDocument);
const phoneChallenge = computed<PhoneChallenge | null>(() => ('phone' in props.challenge ? props.challenge : null));
const resending = computed(() => resend.isFetching.value || resendSms.isFetching.value);
const countdown = useCountdown(() => props.challenge.resendAvailableAt);
const challengeDead = computed(() => !!failure.value && DEAD_CHALLENGE.includes(failure.value.code));
const form = useTemplateRef<HTMLFormElement>('form');

/** QA-11: the first slot takes focus so the member can type or paste the code right away. */
function focusFirstSlot() {
  nextTick(() => form.value?.querySelector<HTMLInputElement>('input')?.focus());
}
onMounted(focusFirstSlot);

async function submit(value: number[] = digits.value) {
  const code = value.join('');
  if (code.length !== CODE_LENGTH || pending.value || challengeDead.value) return;
  const ok = await run(phoneChallenge.value ? 'phoneOtp' : 'emailOtp', { challengeId: props.challenge.challengeId, code });
  if (!ok) {
    digits.value = [];
    focusFirstSlot();
  }
}

async function requestNewCode() {
  const sms = phoneChallenge.value;
  const email = 'email' in props.challenge ? props.challenge.email : '';
  const { data, error } = sms
    ? await resendSms.execute({ input: { phone: sms.phone, country: sms.country, locale: locale.value } })
    : await resend.execute({ input: { email, locale: locale.value } });
  const next = data && ('requestPhoneOtp' in data ? data.requestPhoneOtp.challenge : data.requestEmailOtp.challenge);
  if (error || !next) {
    failure.value = error ? operationFailure(error) : apiFailure('UNKNOWN');
    return;
  }
  failure.value = null;
  digits.value = [];
  focusFirstSlot();
  emit('resent', sms ? { ...sms, ...next } : { email, ...next });
}
</script>

<template>
  <form ref="form" class="flex flex-col items-center gap-4" @submit.prevent="submit()">
    <p class="-mt-3 text-center text-[0.9375rem] text-soft-foreground">
      <i18n-t :keypath="phoneChallenge ? 'auth.code.sentToPhone' : 'auth.code.sentTo'" tag="span">
        <template #email>
          <span class="font-semibold text-foreground">{{ 'email' in challenge ? challenge.email : '' }}</span>
        </template>
        <template #phone>
          <span class="font-semibold text-foreground">{{ phoneChallenge?.phone }}</span>
        </template>
      </i18n-t>
    </p>

    <PinInput
      id="sign-in-code"
      v-model="digits"
      otp
      type="number"
      :disabled="pending || challengeDead"
      :aria-label="$t('auth.code.label')"
      @complete="submit"
    >
      <PinInputGroup>
        <PinInputSlot
          v-for="(_, index) in CODE_LENGTH"
          :key="index"
          :index="index"
          :aria-invalid="!!message"
          autocomplete="one-time-code"
        />
      </PinInputGroup>
    </PinInput>

    <p v-if="message" class="text-center text-sm text-destructive" role="alert">{{ message }}</p>

    <Button
      type="submit"
      variant="primary"
      size="lg"
      class="mt-2 w-full"
      :disabled="pending || challengeDead || digits.join('').length !== CODE_LENGTH"
    >
      {{ pending ? $t('auth.code.verifying') : $t('auth.code.submit') }}
    </Button>

    <div class="flex w-full items-center justify-between text-sm">
      <Button type="button" variant="link" class="h-auto px-0 font-bold" @click="emit('back')">{{ phoneChallenge ? $t('auth.code.changePhone') : $t('auth.code.changeEmail') }}</Button>
      <Button
        type="button"
        variant="link"
        class="h-auto px-0 font-bold disabled:text-muted-foreground disabled:opacity-100"
        :disabled="!countdown.expired.value || resending"
        @click="requestNewCode"
      >
        {{
          countdown.expired.value
            ? $t('auth.code.resend')
            : $t('auth.code.resendIn', { time: countdown.label.value })
        }}
      </Button>
    </div>
  </form>
</template>
