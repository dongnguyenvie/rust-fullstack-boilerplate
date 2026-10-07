<script setup lang="ts">
import { useMutation } from 'villus';
import { OTP } from '@repo/core';
import { ConfirmPhoneChangeDocument, Locale, RequestPhoneChangeDocument } from '~/graphql/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { useErrorMessage } from '~/modules/graphql/use-error-message';

/**
 * ACC-156: new number → 6-digit SMS code sent there → `confirmPhoneChange`.
 * Also how a member without a phone adds one.
 */
const props = defineProps<{ hasPhone: boolean }>();
const emit = defineEmits<{ changed: [] }>();
const open = defineModel<boolean>('open', { required: true });

const CODE_LENGTH = OTP.codeLength;
const { locale } = useI18n();
const settingsError = useErrorMessage('settings');
const phone = ref('');
const country = ref('');
const digits = ref<number[]>([]);
const resendAt = ref<string | null>(null);
const step = ref<'phone' | 'code'>('phone');
const errorCode = ref<string | null>(null);

const request = useMutation(RequestPhoneChangeDocument);
const confirm = useMutation(ConfirmPhoneChangeDocument);
const countdown = useCountdown(() => resendAt.value);
const busy = computed(() => request.isFetching.value || confirm.isFetching.value);
const message = computed(() => settingsError(errorCode.value));

watch(open, (isOpen) => {
  if (!isOpen) return;
  phone.value = '';
  digits.value = [];
  step.value = 'phone';
  errorCode.value = null;
});

function cleaned() {
  const typed = phone.value.trim();
  return (typed.startsWith('+') ? '+' : '') + typed.replace(/\D/g, '');
}

async function sendCode() {
  const newPhone = cleaned();
  if (newPhone.replace(/\D/g, '').length < 6) {
    errorCode.value = 'INVALID_PHONE';
    return;
  }
  errorCode.value = null;
  const { data, error } = await request.execute({
    input: { newPhone, country: country.value || undefined, locale: locale.value === 'vi' ? Locale.VI : Locale.EN },
  });
  if (error || !data) {
    errorCode.value = error ? operationFailure(error).code : 'UNKNOWN';
    return;
  }
  resendAt.value = data.requestPhoneChange.resendAvailableAt;
  digits.value = [];
  step.value = 'code';
}

async function submitCode(value: number[] = digits.value) {
  const code = value.join('');
  if (code.length !== CODE_LENGTH || busy.value) return;
  errorCode.value = null;
  const { error } = await confirm.execute({ input: { code } });
  if (error) {
    errorCode.value = operationFailure(error).code;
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
        <DialogTitle>{{ props.hasPhone ? $t('settings.phone.changeTitle') : $t('settings.phone.addTitle') }}</DialogTitle>
        <DialogDescription>
          {{ step === 'phone' ? $t('settings.phone.enterNew') : $t('settings.phone.codeSent', { phone: cleaned() }) }}
        </DialogDescription>
      </DialogHeader>

      <form v-if="step === 'phone'" class="flex flex-col gap-3" novalidate @submit.prevent="sendCode">
        <Label for="settings-new-phone" class="sr-only">{{ $t('settings.phone.newPhone') }}</Label>
        <AuthPhoneField id="settings-new-phone" v-model:phone="phone" v-model:country="country" :invalid="!!message" />
        <p v-if="message" class="text-sm text-destructive" role="alert">{{ message }}</p>
        <DialogFooter>
          <Button type="submit" class="rounded-full" :disabled="busy || !phone.trim()">
            {{ $t('settings.phone.sendCode') }}
          </Button>
        </DialogFooter>
      </form>

      <form v-else class="flex flex-col items-center gap-3" @submit.prevent="submitCode()">
        <PinInput
          id="settings-phone-code"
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
        <p v-if="message" class="text-center text-sm text-destructive" role="alert">{{ message }}</p>
        <div class="flex w-full items-center justify-between text-sm">
          <Button type="button" variant="link" class="px-0" @click="step = 'phone'">
            {{ $t('settings.phone.back') }}
          </Button>
          <Button type="button" variant="link" class="px-0" :disabled="!countdown.expired.value || busy" @click="sendCode">
            {{ countdown.expired.value ? $t('auth.code.resend') : $t('auth.code.resendIn', { time: countdown.label.value }) }}
          </Button>
        </div>
        <Button type="submit" class="w-full rounded-full" :disabled="busy || digits.join('').length !== CODE_LENGTH">
          {{ $t('settings.phone.confirm') }}
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
