<script setup lang="ts">
import { useMutation } from 'villus';
import { ErrorCode, OTP } from '@repo/core';
import { ConfirmEmailChangeDocument, Locale, RequestEmailChangeDocument } from '~/graphql';
import { apiFailure, operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';

/**
 * ACC-47 / ACC-48 / ACC-101: new address → 6-digit code sent there →
 * `confirmEmailChange`. Also how a Google / Apple-only member adds an email.
 */
const props = defineProps<{ currentEmail: string | null; hasEmailIdentity: boolean }>();
const emit = defineEmits<{ changed: [] }>();
const open = defineModel<boolean>('open', { required: true });

const CODE_LENGTH = OTP.codeLength;
const { locale } = useI18n();
const settingsError = useErrorMessage('settings');
const email = ref('');
const digits = ref<number[]>([]);
const resendAt = ref<string | null>(null);
const step = ref<'email' | 'code'>('email');
const failure = ref<ApiFailure | null>(null);

const request = useMutation(RequestEmailChangeDocument);
const confirm = useMutation(ConfirmEmailChangeDocument);
const countdown = useCountdown(() => resendAt.value);
const busy = computed(() => request.isFetching.value || confirm.isFetching.value);
const message = computed(() => settingsError(failure.value));

watch(open, (isOpen) => {
  if (!isOpen) return;
  email.value = '';
  digits.value = [];
  step.value = 'email';
  failure.value = null;
});

async function sendCode() {
  const newEmail = email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    failure.value = apiFailure(ErrorCode.INVALID_EMAIL);
    return;
  }
  failure.value = null;
  const { data, error } = await request.execute({
    input: { newEmail, locale: locale.value === 'vi' ? Locale.VI : Locale.EN },
  });
  if (error || !data) {
    failure.value = operationFailure(error);
    return;
  }
  resendAt.value = data.requestEmailChange.request.resendAvailableAt;
  digits.value = [];
  step.value = 'code';
}

async function submitCode(value: number[] = digits.value) {
  const code = value.join('');
  if (code.length !== CODE_LENGTH || busy.value) return;
  failure.value = null;
  const { error } = await confirm.execute({ input: { code } });
  if (error) {
    failure.value = operationFailure(error);
    digits.value = [];
    return;
  }
  open.value = false;
  emit('changed');
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm rounded-xl">
      <DialogHeader>
        <DialogTitle>
          {{ props.hasEmailIdentity ? $t('settings.email.changeTitle') : $t('settings.email.addTitle') }}
        </DialogTitle>
        <DialogDescription>
          {{ step === 'email' ? $t('settings.email.enterNew') : $t('settings.email.codeSent', { email: email.trim() }) }}
        </DialogDescription>
      </DialogHeader>

      <form v-if="step === 'email'" class="flex flex-col gap-3" @submit.prevent="sendCode">
        <Label for="settings-new-email" class="sr-only">{{ $t('settings.email.newEmail') }}</Label>
        <Input
          id="settings-new-email"
          v-model="email"
          type="email"
          autocomplete="email"
          :placeholder="currentEmail ?? $t('settings.email.newEmail')"
          :aria-invalid="!!message"
        />
        <SharedFormError :message="message" />
        <DialogFooter>
          <Button type="submit" class="rounded-full" :disabled="busy || !email.trim()">
            {{ $t('settings.email.sendCode') }}
          </Button>
        </DialogFooter>
      </form>

      <form v-else class="flex flex-col items-center gap-3" @submit.prevent="submitCode()">
        <PinInput
          id="settings-email-code"
          v-model="digits"
          otp
          type="number"
          :disabled="busy"
          :aria-label="$t('auth.code.label')"
          @complete="submitCode"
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
        <SharedFormError center :message="message" />
        <div class="flex w-full items-center justify-between text-sm">
          <Button type="button" variant="link" class="px-0" @click="step = 'email'">
            {{ $t('settings.email.back') }}
          </Button>
          <Button type="button" variant="link" class="px-0" :disabled="countdown.running.value || busy" @click="sendCode">
            {{ !countdown.running.value ? $t('auth.code.resend') : $t('auth.code.resendIn', { time: countdown.label.value }) }}
          </Button>
        </div>
        <Button type="submit" class="w-full rounded-full" :disabled="busy || digits.join('').length !== CODE_LENGTH">
          {{ $t('settings.email.confirm') }}
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
