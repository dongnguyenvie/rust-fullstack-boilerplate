<script setup lang="ts">
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-vue-next';
import { PROMPT_LIMITS, promptText } from '@repo/core';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { charCount, type ProfileErrorKey, type PromptAnswer } from '../profile-form';
import { computed, nextTick, ref } from 'vue';
import { useI18n } from '#imports';
import ProfileFieldError from '~/features/profile/components/field-error.vue';
import ProfilePromptPickerDialog from '~/features/profile/components/prompt-picker-dialog.vue';
import { Button } from '~/shared/ui/button';
import { Label } from '~/shared/ui/label';
import { Textarea } from '~/shared/ui/textarea';

/**
 * PRO-144: up to 3 answered prompts. Each row has the question in the current
 * locale, the answer with a `n / 150` counter and the contact-info warning; rows
 * can be removed and moved. Saved with the rest of the form.
 */
const props = defineProps<{ errors: Partial<Record<ProfileErrorKey, ApiFailure>> }>();
const prompts = defineModel<PromptAnswer[]>({ required: true });

const { locale } = useI18n();
const pickerOpen = ref(false);

const usedKeys = computed(() => prompts.value.map((prompt) => prompt.key));
const canAdd = computed(() => prompts.value.length < PROMPT_LIMITS.answersMax);

/** Local checks (length, contact info while typing) and API refusals for one row. */
function errorAt(index: number): ApiFailure | undefined {
  return props.errors[`prompts.${index}`];
}

function add(key: string) {
  if (!canAdd.value || usedKeys.value.includes(key)) return;
  prompts.value = [...prompts.value, { key, answer: '' }];
  void nextTick(() => document.getElementById(`profile-prompt-${prompts.value.length - 1}`)?.focus());
}

function remove(index: number) {
  prompts.value = prompts.value.filter((_, i) => i !== index);
}

function move(index: number, delta: number) {
  const to = index + delta;
  if (to < 0 || to >= prompts.value.length) return;
  const next = [...prompts.value];
  const [moved] = next.splice(index, 1);
  next.splice(to, 0, moved!);
  prompts.value = next;
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="text-xs text-muted-foreground">
      {{ $t('profile.prompts.hint', { max: PROMPT_LIMITS.answersMax }) }}
    </p>

    <div
      v-for="(prompt, index) in prompts"
      :key="prompt.key"
      class="flex flex-col gap-2 rounded-lg border border-border p-3"
    >
      <div class="flex items-start justify-between gap-2">
        <Label :for="`profile-prompt-${index}`" class="pt-2 font-semibold">{{
          promptText(prompt.key, locale)
        }}</Label>
        <div class="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="size-8"
            :disabled="index === 0"
            :aria-label="$t('profile.prompts.moveUp')"
            @click="move(index, -1)"
          >
            <ArrowUp class="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="size-8"
            :disabled="index === prompts.length - 1"
            :aria-label="$t('profile.prompts.moveDown')"
            @click="move(index, 1)"
          >
            <ArrowDown class="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="size-8 text-destructive"
            :aria-label="$t('profile.prompts.remove')"
            @click="remove(index)"
          >
            <Trash2 class="size-4" />
          </Button>
        </div>
      </div>
      <Textarea
        :id="`profile-prompt-${index}`"
        v-model="prompt.answer"
        rows="3"
        class="max-h-40"
        :placeholder="$t('profile.prompts.answerPlaceholder')"
        :aria-invalid="!!errorAt(index)"
        :aria-describedby="`profile-prompt-${index}-error`"
      />
      <div class="flex items-start justify-between gap-3">
        <ProfileFieldError :id="`profile-prompt-${index}-error`" :failure="errorAt(index)" />
        <span
          class="ml-auto shrink-0 text-xs"
          :class="
            charCount(prompt.answer) > PROMPT_LIMITS.answerMax ? 'text-destructive' : 'text-muted-foreground'
          "
          aria-live="polite"
        >
          {{ charCount(prompt.answer) }} / {{ PROMPT_LIMITS.answerMax }}
        </span>
      </div>
    </div>

    <ProfileFieldError :failure="errors.prompts" />

    <Button
      v-if="canAdd"
      type="button"
      variant="outline"
      class="self-start rounded-full"
      @click="pickerOpen = true"
    >
      <Plus class="size-4" />
      {{ $t('profile.prompts.add') }}
    </Button>

    <ProfilePromptPickerDialog v-model:open="pickerOpen" :used="usedKeys" @pick="add" />
  </div>
</template>
