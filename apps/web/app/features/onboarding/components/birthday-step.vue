<script setup lang="ts">
import { ageOn, isValidDateOnly, MAX_MEMBER_AGE } from '@repo/core';
import type { OnboardingState } from '../composables/use-onboarding';
import { computed, ref } from 'vue';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';
import { Input } from '~/shared/ui/input';
import { Label } from '~/shared/ui/label';

const props = defineProps<{ state: OnboardingState }>();

const birthday = ref<string>(props.state.me.value?.birthday ?? '');
const invalid = ref(false);
const confirming = ref(false);
const age = computed(() => (isValidDateOnly(birthday.value) ? ageOn(birthday.value) : null));
const today = new Date().toISOString().slice(0, 10);

/** PRO-4: the client shows the age and the member confirms before anything is saved. */
function review() {
  invalid.value = age.value === null || age.value < 0 || age.value > MAX_MEMBER_AGE;
  if (!invalid.value) confirming.value = true;
}

async function confirm() {
  confirming.value = false;
  await props.state.confirmBirthday(birthday.value);
}
</script>

<template>
  <form class="flex flex-col gap-3" novalidate @submit.prevent="review">
    <Label for="onboarding-birthday">{{ $t('onboarding.birthday.label') }}</Label>
    <Input
      id="onboarding-birthday"
      v-model="birthday"
      type="date"
      autocomplete="bday"
      :max="today"
      :aria-invalid="invalid"
    />
    <p
      class="text-sm"
      :class="invalid ? 'text-destructive' : 'text-muted-foreground'"
      :role="invalid ? 'alert' : undefined"
    >
      {{ invalid ? $t('onboarding.errors.INVALID_BIRTHDAY') : $t('onboarding.birthday.hint') }}
    </p>
    <Button type="submit" variant="primary" size="lg" :disabled="state.saving.value || !birthday">
      {{ $t('onboarding.continue') }}
    </Button>

    <Dialog v-model:open="confirming">
      <DialogContent class="max-w-sm">
        <DialogHeader>
          <DialogTitle>{{ $t('onboarding.birthday.confirmTitle', { age: age ?? 0 }) }}</DialogTitle>
          <DialogDescription>{{ $t('onboarding.birthday.confirmBody') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" @click="confirming = false">
            {{ $t('onboarding.birthday.edit') }}
          </Button>
          <Button variant="primary" @click="confirm">{{ $t('onboarding.birthday.confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </form>
</template>
