<script setup lang="ts">
import type { OnboardingState } from '../composables/use-onboarding';
import { AGE_MAX, ageOn } from '../onboarding-steps';

const props = defineProps<{ state: OnboardingState }>();

const birthday = ref<string>(props.state.me.value?.birthday ?? '');
const invalid = ref(false);
const confirming = ref(false);
const age = computed(() => (birthday.value ? ageOn(birthday.value) : null));
const today = new Date().toISOString().slice(0, 10);

/** PRO-4: the client shows the age and the member confirms before anything is saved. */
function review() {
  invalid.value = age.value === null || age.value < 0 || age.value > AGE_MAX;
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
      class="h-11"
    />
    <p class="text-sm" :class="invalid ? 'text-destructive' : 'text-muted-foreground'" :role="invalid ? 'alert' : undefined">
      {{ invalid ? $t('onboarding.errors.INVALID_BIRTHDAY') : $t('onboarding.birthday.hint') }}
    </p>
    <Button type="submit" size="lg" class="h-11 rounded-full" :disabled="state.saving.value || !birthday">
      {{ $t('onboarding.continue') }}
    </Button>

    <Dialog v-model:open="confirming">
      <DialogContent class="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('onboarding.birthday.confirmTitle', { age: age ?? 0 }) }}</DialogTitle>
          <DialogDescription>{{ $t('onboarding.birthday.confirmBody') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" @click="confirming = false">
            {{ $t('onboarding.birthday.edit') }}
          </Button>
          <Button class="rounded-full" @click="confirm">{{ $t('onboarding.birthday.confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </form>
</template>
