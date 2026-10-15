<script setup lang="ts">
import { useIcebreakers } from '../composables/use-icebreakers';

/** CHA-50: three suggested openers in an empty conversation; a click fills the composer. */
const props = defineProps<{ conversationId: string }>();
const emit = defineEmits<{ pick: [text: string] }>();

const { items } = useIcebreakers(() => props.conversationId);
</script>

<template>
  <div v-if="items.length" class="mx-auto flex w-full max-w-md flex-col gap-2">
    <p class="text-center text-sm text-muted-foreground">{{ $t('chat.icebreakers') }}</p>
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="rounded-lg border border-plum-100 bg-plum-50 px-4 py-3 text-left text-15 font-medium transition-colors hover:border-plum-300 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      @click="emit('pick', item.text)"
    >
      {{ item.text }}
    </button>
  </div>
</template>
