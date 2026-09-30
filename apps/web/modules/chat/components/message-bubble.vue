<script setup lang="ts">
import { AlertCircle, MoreHorizontal, Undo2 } from 'lucide-vue-next';
import { MessageKind } from '~/graphql/graphql';
import type { ChatBubble } from '../chat-types';

/**
 * One message: text with line breaks kept, a photo that opens the lightbox,
 * a GIF (CHA-73), a voice note (CHA-83), or the "Message unsent" placeholder
 * on both sides (CHA-91). My own messages still `unsendable` get a hover
 * menu with Unsend (CHA-94).
 */
const props = defineProps<{ bubble: ChatBubble; unsendable?: boolean }>();
const emit = defineEmits<{ open: [url: string]; expired: [id: string]; retry: []; discard: []; unsend: [] }>();

const { locale } = useI18n();
const time = computed(() =>
  new Intl.DateTimeFormat(locale.value, { hour: 'numeric', minute: '2-digit' }).format(new Date(props.bubble.createdAt)),
);

function onExpired() {
  if (props.bubble.id) emit('expired', props.bubble.id);
}
</script>

<template>
  <div class="group flex flex-col" :class="bubble.mine ? 'items-end' : 'items-start'">
    <div class="flex max-w-[80%] items-center gap-1">
      <DropdownMenu v-if="unsendable">
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="size-8 shrink-0 rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
            :aria-label="$t('chat.unsend.menu')"
          >
            <MoreHorizontal class="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="min-w-36">
          <DropdownMenuItem @select="emit('unsend')">
            <Undo2 class="size-4" />
            {{ $t('chat.unsend.action') }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <p
        v-if="bubble.unsentAt"
        class="rounded-3xl border border-border px-4 py-2 text-[15px] italic text-muted-foreground"
        :title="time"
      >
        {{ $t('chat.unsentMessage') }}
      </p>
      <button
        v-else-if="bubble.kind === MessageKind.PHOTO"
        type="button"
        class="overflow-hidden rounded-3xl bg-muted"
        :class="{ 'opacity-60': bubble.local === 'pending' }"
        :title="time"
        :aria-label="$t('chat.openPhoto')"
        :disabled="!bubble.photoUrl"
        @click="bubble.photoUrl && emit('open', bubble.photoUrl)"
      >
        <img v-if="bubble.photoUrl" :src="bubble.photoUrl" alt="" class="max-h-80 max-w-64 object-cover" loading="lazy" @error="onExpired" />
        <span v-else class="block size-48" />
      </button>
      <div
        v-else-if="bubble.kind === MessageKind.GIF"
        class="w-56 overflow-hidden rounded-3xl bg-muted"
        :class="{ 'opacity-60': bubble.local === 'pending' }"
        :title="bubble.gif?.title || time"
        :style="bubble.gif ? { aspectRatio: `${bubble.gif.width} / ${bubble.gif.height}` } : undefined"
      >
        <img v-if="bubble.gif" :src="bubble.gif.url" :alt="bubble.gif.title" class="size-full object-cover" loading="lazy" />
      </div>
      <ChatVoiceBubble
        v-else-if="bubble.kind === MessageKind.VOICE"
        :class="{ 'opacity-60': bubble.local === 'pending' }"
        :title="time"
        :url="bubble.voiceUrl"
        :duration-ms="bubble.voiceDurationMs"
        :waveform="bubble.voiceWaveform"
        :mine="bubble.mine"
        @expired="onExpired"
      />
      <p
        v-else
        class="min-w-0 whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[15px] leading-snug"
        :class="[
          bubble.mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
          { 'opacity-60': bubble.local === 'pending' },
        ]"
        :title="time"
      >{{ bubble.text }}</p>
    </div>

    <span v-if="bubble.local === 'failed'" class="mt-1 flex items-center gap-2 text-xs text-destructive">
      <AlertCircle class="size-3.5" />
      {{ $t(bubble.errorKey ?? 'chat.errors.generic') }}
      <button type="button" class="font-semibold underline" @click="emit('retry')">{{ $t('chat.retry') }}</button>
      <button type="button" class="text-muted-foreground underline" @click="emit('discard')">{{ $t('chat.discard') }}</button>
    </span>
  </div>
</template>
