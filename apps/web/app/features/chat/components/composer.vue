<script setup lang="ts">
import { useVoiceRecorder } from '../composables/use-voice-recorder';
import { MESSAGE_LIMITS } from '@repo/core';
import { ImagePlus, Mic, SendHorizontal, X } from 'lucide-vue-next';
import type { ChatGif, VoiceNote } from '../chat-types';
import { computed, nextTick, ref } from 'vue';
import { useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import ChatGifPicker from '~/features/chat/components/gif-picker.vue';
import { Button } from '~/shared/ui/button';
import { formatDuration } from '~/shared/utils/format-duration';

/**
 * The message box (WEB-62): `Enter` sends, `Shift+Enter` breaks the line
 * (not while an IME is composing). A pasted image or the photo button sends a
 * photo; the GIF button opens the picker (CHA-75). With the box empty the
 * send button is a microphone: a click records a voice note, shown with its
 * elapsed time, Cancel and Send; it sends itself at 60 s (CHA-80, CHA-85).
 * Typing is reported to the conversation, which throttles it (CHA-19).
 */
const props = defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{
  send: [text: string];
  photos: [files: File[]];
  gif: [gif: ChatGif];
  voice: [note: VoiceNote];
  typing: [];
  idle: [];
}>();
const text = defineModel<string>({ required: true });
const { t } = useI18n();

const gifOpen = ref(false);
const recorder = useVoiceRecorder({ onAutoStop: (note) => deliverVoice(note) });

const fileInput = ref<HTMLInputElement | null>(null);
const box = ref<HTMLTextAreaElement | null>(null);

const length = computed(() => text.value.trim().length);
const tooLong = computed(() => length.value > MESSAGE_LIMITS.textMax);
const canSend = computed(() => !props.disabled && length.value > 0 && !tooLong.value);

function submit() {
  if (recorder.recording.value) return void stopRecording();
  if (canSend.value) emit('send', text.value);
}

async function startRecording() {
  emit('idle');
  const error = await recorder.start();
  if (error)
    pushAlert(t(error === 'permission' ? 'chat.voice.permission' : 'chat.voice.unsupported'), {
      status: 'error',
    });
}

async function stopRecording() {
  const short = recorder.elapsedMs.value < MESSAGE_LIMITS.voiceMinMs;
  const note = await recorder.finish();
  if (!note && short) pushAlert(t('chat.voice.tooShort'), { status: 'info' });
  deliverVoice(note);
}

function deliverVoice(note: VoiceNote | null) {
  if (note) emit('voice', note);
  void nextTick(() => box.value?.focus());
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
  <form
    v-if="recorder.recording.value"
    class="flex items-center gap-2 border-t border-border bg-card px-3 py-2.5"
    @submit.prevent="submit"
  >
    <Button
      type="button"
      variant="outline"
      size="icon"
      class="size-10.5 shrink-0"
      :aria-label="$t('chat.voice.cancel')"
      @click="recorder.cancel()"
    >
      <X class="size-5" />
    </Button>
    <div
      class="flex min-h-10.5 flex-1 items-center gap-2 rounded-full border border-border bg-secondary px-4"
      role="status"
    >
      <span class="size-2.5 animate-pulse rounded-full bg-destructive" />
      <span class="text-sm font-medium tabular-nums">{{ formatDuration(recorder.elapsedMs.value) }}</span>
      <span class="truncate text-sm text-muted-foreground">{{ $t('chat.voice.recording') }}</span>
    </div>
    <Button
      type="submit"
      variant="primary"
      size="icon"
      class="size-10.5 shrink-0"
      :aria-label="$t('chat.voice.send')"
    >
      <SendHorizontal class="size-5" />
    </Button>
  </form>
  <form
    v-else
    class="flex items-end gap-2 border-t border-border bg-card px-3 py-2.5"
    @submit.prevent="submit"
  >
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="size-10.5 shrink-0 text-soft-foreground"
      :disabled="disabled"
      :aria-label="$t('chat.composer.photo')"
      @click="fileInput?.click()"
    >
      <ImagePlus class="size-5" />
    </Button>
    <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onFiles" />
    <Button
      type="button"
      variant="outline"
      size="icon"
      class="size-10.5 shrink-0 text-xs font-extrabold text-soft-foreground"
      :disabled="disabled"
      :aria-label="$t('chat.composer.gif')"
      @click="gifOpen = true"
    >
      {{ $t('chat.gif.button') }}
    </Button>
    <ChatGifPicker v-model:open="gifOpen" @pick="emit('gif', $event)" />
    <div class="flex min-w-0 flex-1 flex-col">
      <textarea
        ref="box"
        v-model="text"
        rows="1"
        class="field-sizing-content max-h-40 min-h-10.5 w-full resize-none rounded-[1.3125rem] border border-border bg-secondary px-4 py-2.5 text-15 leading-snug outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20"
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
      <span
        v-if="length > MESSAGE_LIMITS.textMax - 100"
        class="px-4 pt-1 text-right text-xs"
        :class="tooLong ? 'text-destructive' : 'text-muted-foreground'"
      >
        {{ $t('chat.composer.counter', { count: length, max: MESSAGE_LIMITS.textMax }) }}
      </span>
    </div>
    <Button
      v-if="!length"
      type="button"
      variant="primary"
      size="icon"
      class="size-10.5 shrink-0"
      :disabled="disabled"
      :aria-label="$t('chat.voice.record')"
      @click="startRecording"
    >
      <Mic class="size-5" />
    </Button>
    <Button
      v-else
      type="submit"
      variant="primary"
      size="icon"
      class="size-10.5 shrink-0"
      :disabled="!canSend"
      :aria-label="$t('chat.composer.send')"
    >
      <SendHorizontal class="size-5" />
    </Button>
  </form>
</template>
