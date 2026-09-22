<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next';
import { MessageKind } from '~/graphql/graphql';
import type { ChatBubble } from '../chat-types';

/** One message: text with line breaks kept, or a photo that opens the lightbox. */
const props = defineProps<{ bubble: ChatBubble }>();
const emit = defineEmits<{ open: [url: string]; expired: [id: string]; retry: []; discard: [] }>();

const { locale } = useI18n();
const time = computed(() =>
  new Intl.DateTimeFormat(locale.value, { hour: 'numeric', minute: '2-digit' }).format(new Date(props.bubble.createdAt)),
);

function onImageError() {
  if (props.bubble.id) emit('expired', props.bubble.id);
}
</script>

<template>
  <div class="flex flex-col" :class="bubble.mine ? 'items-end' : 'items-start'">
    <button
      v-if="bubble.kind === MessageKind.PHOTO"
      type="button"
      class="overflow-hidden rounded-3xl bg-muted"
      :class="{ 'opacity-60': bubble.local === 'pending' }"
      :title="time"
      :aria-label="$t('chat.openPhoto')"
      :disabled="!bubble.photoUrl"
      @click="bubble.photoUrl && emit('open', bubble.photoUrl)"
    >
      <img v-if="bubble.photoUrl" :src="bubble.photoUrl" alt="" class="max-h-80 max-w-64 object-cover" loading="lazy" @error="onImageError" />
      <span v-else class="block size-48" />
    </button>
    <p
      v-else
      class="max-w-[75%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[15px] leading-snug"
      :class="[
        bubble.mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        { 'opacity-60': bubble.local === 'pending' },
      ]"
      :title="time"
    >{{ bubble.text }}</p>

    <span v-if="bubble.local === 'failed'" class="mt-1 flex items-center gap-2 text-xs text-destructive">
      <AlertCircle class="size-3.5" />
      {{ $t(bubble.errorKey ?? 'chat.errors.generic') }}
      <button type="button" class="font-semibold underline" @click="emit('retry')">{{ $t('chat.retry') }}</button>
      <button type="button" class="text-muted-foreground underline" @click="emit('discard')">{{ $t('chat.discard') }}</button>
    </span>
  </div>
</template>
