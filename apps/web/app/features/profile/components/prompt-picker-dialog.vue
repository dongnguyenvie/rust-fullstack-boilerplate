<script setup lang="ts">
import { Check, Search } from 'lucide-vue-next';
import { PROFILE_PROMPTS, promptText } from '@repo/core';
import { computed, ref, watch } from 'vue';
import { useI18n } from '#imports';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/shared/ui/dialog';
import { Input } from '~/shared/ui/input';

/** PRO-144: the active prompts from the core catalog; ones already answered are disabled. */
const props = defineProps<{ used: readonly string[] }>();
const emit = defineEmits<{ pick: [key: string] }>();
const open = defineModel<boolean>('open', { required: true });

const { locale } = useI18n();
const filter = ref('');

watch(open, (isOpen) => {
  if (isOpen) filter.value = '';
});

const options = computed(() => {
  const q = filter.value.trim().toLocaleLowerCase();
  return PROFILE_PROMPTS.filter((prompt) => !prompt.retired)
    .map((prompt) => ({
      key: prompt.key,
      text: promptText(prompt.key, locale.value),
      used: props.used.includes(prompt.key),
    }))
    .filter((option) => !q || option.text.toLocaleLowerCase().includes(q));
});

function choose(key: string) {
  open.value = false;
  emit('pick', key);
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[85dvh] max-w-md flex-col">
      <DialogHeader>
        <DialogTitle>{{ $t('profile.prompts.pickerTitle') }}</DialogTitle>
        <DialogDescription>{{ $t('profile.prompts.pickerIntro') }}</DialogDescription>
      </DialogHeader>
      <div class="relative">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          v-model="filter"
          class="pl-9"
          :placeholder="$t('profile.prompts.pickerSearch')"
          :aria-label="$t('profile.prompts.pickerSearch')"
        />
      </div>
      <ul class="-mx-2 min-h-0 flex-1 overflow-y-auto">
        <li v-for="option in options" :key="option.key">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
            :disabled="option.used"
            @click="choose(option.key)"
          >
            <span>{{ option.text }}</span>
            <Check
              v-if="option.used"
              class="size-4 shrink-0 text-muted-foreground"
              :aria-label="$t('profile.prompts.used')"
            />
          </button>
        </li>
        <li v-if="options.length === 0" class="px-3 py-6 text-center text-sm text-muted-foreground">
          {{ $t('profile.prompts.pickerEmpty') }}
        </li>
      </ul>
    </DialogContent>
  </Dialog>
</template>
