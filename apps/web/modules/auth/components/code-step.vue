<script setup lang="ts">
import { useMutation } from 'villus';
import { RequestEmailOtpDocument } from '~/graphql/graphql';
import { operationFailure } from '../auth-errors';
import { useAuthFailureMessage } from '../composables/use-auth-failure-message';
import { useMemberSignIn } from '../composables/use-member-sign-in';
import type { EmailChallenge } from '../auth-types';

const CODE_LENGTH = 6;
/** After these the challenge is dead; only a new code helps (ACC-4, ACC-6). */
const DEAD_CHALLENGE = ['OTP_LOCKED', 'OTP_EXPIRED'];

const props = defineProps<{ challenge: EmailChallenge }>();
const emit = defineEmits<{ back: []; resent: [challenge: EmailChallenge] }>();

const { locale } = useI18n();
const digits = ref<number[]>([]);
const { run, pending, failure } = useMemberSignIn();
const message = useAuthFailureMessage(failure);
const resend = useMutation(RequestEmailOtpDocument);
const countdown = useCountdown(() => props.challenge.resendAvailableAt);
const challengeDead = computed(() => !!failure.value && DEAD_CHALLENGE.includes(failure.value.code));

async function submit(value: number[] = digits.value) {
  const code = value.join('');
  if (code.length !== CODE_LENGTH || pending.value || challengeDead.value) return;
  const ok = await run('emailOtp', { challengeId: props.challenge.challengeId, code });
  if (!ok) digits.value = [];
}

async function requestNewCode() {
  const { data, error } = await resend.execute({ input: { email: props.challenge.email, locale: locale.value } });
  if (error || !data) {
    failure.value = error ? operationFailure(error) : { code: 'generic', extras: {} };
    return;
  }
  failure.value = null;
  digits.value = [];
  emit('resent', { email: props.challenge.email, ...data.requestEmailOtp });
}
</script>

<template>
  <form class="flex flex-col items-center gap-4" @submit.prevent="submit()">
    <p class="text-center text-sm text-muted-foreground">
      <i18n-t keypath="auth.code.sentTo" tag="span">
        <template #email>
          <span class="font-semibold text-foreground">{{ challenge.email }}</span>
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
      size="lg"
      class="h-11 w-full rounded-full"
      :disabled="pending || challengeDead || digits.join('').length !== CODE_LENGTH"
    >
      {{ pending ? $t('auth.code.verifying') : $t('auth.code.submit') }}
    </Button>

    <div class="flex w-full items-center justify-between text-sm">
      <Button type="button" variant="link" class="px-0" @click="emit('back')">{{ $t('auth.code.changeEmail') }}</Button>
      <Button
        type="button"
        variant="link"
        class="px-0"
        :disabled="!countdown.expired.value || resend.isFetching.value"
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
