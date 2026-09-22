<script setup lang="ts">
import { ImagePlus, SendHorizontal } from 'lucide-vue-next';
import { TEXT_MAX } from '../chat-types';

/**
 * The message box (WEB-62): `Enter` sends, `Shift+Enter` breaks the line
 * (not while an IME is composing). A pasted image or the photo button sends a
 * photo. Typing is reported to the conversation, which throttles it (CHA-19).
 */
const props = defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ send: [text: string]; photos: [files: File[]]; typing: []; idle: [] }>();
const text = defineModel<string>({ required: true });

const fileInput = ref<HTMLInputElement | null>(null);
const box = ref<HTMLTextAreaElement | null>(null);

const length = computed(() => text.value.trim().length);
const tooLong = computed(() => length.value > TEXT_MAX);
const canSend = computed(() => !props.disabled && length.value > 0 && !tooLong.value);

function submit() {
  if (canSend.value) emit('send', text.value);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  submit();
}

function onInput() {
  if (text.value.trim()) emit('typing');
  else emit('idle');
}

function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'));
  if (!files.length) return;
  event.preventDefault();
  emit('photos', files);
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  if (files.length) emit('photos', files);
}

defineExpose({ focus: () => box.value?.focus() });
</script>

<template>
  <form class="flex items-end gap-2 border-t border-border bg-card px-3 py-3" @submit.prevent="submit">
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="shrink-0 rounded-full"
      :disabled="disabled"
      :aria-label="$t('chat.composer.photo')"
      @click="fileInput?.click()"
    >
      <ImagePlus class="size-5" />
    </Button>
    <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onFiles" />
    <div class="flex min-w-0 flex-1 flex-col">
      <textarea
        ref="box"
        v-model="text"
        rows="1"
        class="field-sizing-content max-h-40 min-h-10 w-full resize-none rounded-3xl border border-input bg-background px-4 py-2 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        :placeholder="$t('chat.composer.placeholder')"
        :aria-label="$t('chat.composer.placeholder')"
        :aria-invalid="tooLong || undefined"
        :disabled="disabled"
        enterkeyhint="send"
        @keydown="onKeydown"
        @input="onInput"
        @blur="emit('idle')"
        @paste="onPaste"
      />
      <span v-if="length > TEXT_MAX - 100" class="px-4 pt-1 text-right text-xs" :class="tooLong ? 'text-destructive' : 'text-muted-foreground'">
        {{ $t('chat.composer.counter', { count: length, max: TEXT_MAX }) }}
      </span>
    </div>
    <Button type="submit" size="icon" class="shrink-0 rounded-full" :disabled="!canSend" :aria-label="$t('chat.composer.send')">
      <SendHorizontal class="size-5" />
    </Button>
  </form>
</template>
