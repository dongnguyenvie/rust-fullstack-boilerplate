<script setup lang="ts">
import { useCalls } from '~/features/calls/composables/use-calls';
import { useConversation } from '../composables/use-conversation';
import { useDocumentVisibility, useIntersectionObserver, useNow, useWindowFocus } from '@vueuse/core';
import { ArrowLeft, Video, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { MessageKind, MessageStatus, ReportContext } from '~/graphql';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { mainPhoto, type ChatBubble } from '../chat-types';
import { computed, nextTick, ref, watch } from 'vue';
import { useHead, useI18n, useRouter } from '#imports';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import ChatComposer from '~/features/chat/components/composer.vue';
import ChatIcebreakers from '~/features/chat/components/icebreakers.vue';
import ChatMessageBubble from '~/features/chat/components/message-bubble.vue';
import ChatPhotoLightbox from '~/features/chat/components/photo-lightbox.vue';
import SafetyActionsMenu from '~/features/safety/components/actions-menu.vue';
import SharedInlineError from '~/shared/components/inline-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
import { useFormat } from '~/shared/composables/use-format';
import { Avatar, AvatarFallback, AvatarImage } from '~/shared/ui/avatar';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';
import { DropdownMenuItem } from '~/shared/ui/dropdown-menu';
import { Skeleton } from '~/shared/ui/skeleton';
import { Switch } from '~/shared/ui/switch';

/**
 * The chat screen (WEB-59..65): header with the match, messages with day
 * separators, older pages loaded on scrolling up, "Seen" under my last
 * message once read, the typing dots, the composer, photos by picker, paste
 * or drop, GIFs and voice notes, Unsend with its confirmation (CHA-94), and
 * the lightbox, and video calls (CHA-100, CHA-101): the call button while
 * unlocked, the switch in the menu and the "would like to video chat"
 * banner. Keyed by conversation id in the page.
 */
const props = defineProps<{ conversationId: string }>();

const { t } = useI18n();
const fmt = useFormat();
const router = useRouter();
const chatError = useErrorMessage('chat');
const callError = useErrorMessage('calls');

const scroller = ref<HTMLElement | null>(null);
const topSentinel = ref<HTMLElement | null>(null);
const composer = ref<{ focus: () => void } | null>(null);
const atBottom = ref(true);
const draft = ref('');
const lightbox = ref<string | null>(null);
const dragging = ref(false);

// CHA-18: read only what is on screen, in a focused, visible tab.
const visibility = useDocumentVisibility();
const focused = useWindowFocus();
const canRead = computed(() => visibility.value === 'visible' && focused.value && atBottom.value);

const chat = useConversation(props.conversationId, {
  canRead,
  // CHA-29: closed, foreign or blocked — leave without saying why.
  onClosed: () => void router.replace(ROUTES.app.chats),
});

const other = computed(() => chat.conversation.value?.other ?? null);
const name = computed(() => other.value?.firstName ?? t('chat.someone'));

useHead({ title: () => (chat.conversation.value ? name.value : t('chat.conversation.title')) });

// ── Video calls (CHA-100, CHA-101, CHA-109) ───────────────────────────

const calls = useCalls();
const videoCalls = computed(() => chat.conversation.value?.videoCalls ?? null);
const switching = ref(false);
const starting = ref(false);

async function setVideoCalls(enabled: boolean) {
  if (switching.value) return;
  switching.value = true;
  const failure = await calls.setVideoCalls(props.conversationId, enabled);
  switching.value = false;
  if (failure) pushAlert(callError(failure), { status: 'error' });
}

async function startCall() {
  if (starting.value) return;
  starting.value = true;
  const failure = await calls.start(props.conversationId);
  starting.value = false;
  if (failure) pushAlert(callError(failure), { status: 'error' });
}

/** CHA-101: the banner's dismiss is remembered per conversation on this device. */
const BANNER_KEY = `hf_video_banner_dismissed:${props.conversationId}`;
function readDismissed(): boolean {
  try {
    return localStorage.getItem(BANNER_KEY) === '1';
  } catch {
    // Private mode or storage blocked: the banner shows again.
    return false;
  }
}
const bannerDismissed = ref(readDismissed());
function dismissBanner() {
  bannerDismissed.value = true;
  try {
    localStorage.setItem(BANNER_KEY, '1');
  } catch {
    // Private mode or storage blocked: dismissed for this visit only.
  }
}
const showBanner = computed(
  () => !!videoCalls.value?.theirs && !videoCalls.value.mine && !bannerDismissed.value,
);

// ── Scrolling ──────────────────────────────────────────────────────────

function onScroll() {
  const el = scroller.value;
  if (el) atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}

function scrollToBottom() {
  void nextTick(() => {
    const el = scroller.value;
    if (el) el.scrollTop = el.scrollHeight;
    atBottom.value = true;
  });
}

watch(chat.status, (status) => {
  if (status === 'ready') {
    scrollToBottom();
    composer.value?.focus();
  }
});

// A new message keeps the view pinned to the bottom when it was there, or when it is mine.
watch(
  () => chat.bubbles.value.at(-1)?.key,
  (key, previous) => {
    if (!key || key === previous) return;
    if (atBottom.value || chat.bubbles.value.at(-1)?.mine) scrollToBottom();
  },
);
watch(chat.otherTyping, (typing) => {
  if (typing && atBottom.value) scrollToBottom();
});

// CHA-23: older pages as the top comes into view, keeping the reading position.
useIntersectionObserver(topSentinel, ([entry]) => {
  if (entry?.isIntersecting && chat.hasOlder.value && !chat.loadingOlder.value) void loadOlder();
});

async function loadOlder() {
  const el = scroller.value;
  const before = el?.scrollHeight ?? 0;
  await chat.loadMore();
  await nextTick();
  if (el) el.scrollTop += el.scrollHeight - before;
}

// ── Day separators and receipts ────────────────────────────────────────

interface Row {
  bubble: ChatBubble;
  day: string | null;
}

const rows = computed<Row[]>(() => {
  const dayFormat: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
  let lastDay = '';
  return chat.bubbles.value.map((bubble) => {
    const day = fmt.custom(bubble.createdAt, dayFormat);
    const row = { bubble, day: day === lastDay ? null : day };
    lastDay = day;
    return row;
  });
});

/** CHA-11: the state of my last message — Sending, Sent or Seen; a failure shows on the bubble. A call log row has none. */
const lastMine = computed(
  () => chat.bubbles.value.findLast((bubble) => bubble.mine && bubble.kind !== MessageKind.CALL) ?? null,
);
const receipt = computed(() => {
  const bubble = lastMine.value;
  if (!bubble || bubble.local === 'failed') return null;
  if (bubble.local || bubble.status === MessageStatus.SENDING) return t('chat.status.sending');
  return bubble.status === MessageStatus.READ ? t('chat.status.seen') : t('chat.status.sent');
});

// ── Sending ────────────────────────────────────────────────────────────

function send(text: string) {
  if (chat.sendText(text)) draft.value = '';
}

/** CHA-50: an icebreaker goes into the box; nothing is sent until the member sends it. */
function pickOpener(text: string) {
  draft.value = text;
  chat.typing();
  composer.value?.focus();
}

// CHA-61: closing the dialog any way but "Send anyway" is "Edit".
const confirmOpen = computed({
  get: () => !!chat.confirming.value,
  set: (open) => {
    if (!open) editMessage();
  },
});

function editMessage() {
  const text = chat.editConfirming();
  if (text) draft.value = text;
  void nextTick(() => composer.value?.focus());
}

async function sendPhotos(files: File[]) {
  for (const file of files) {
    const failure = await chat.sendPhoto(file);
    if (failure) pushAlert(chatError(failure), { status: 'error' });
  }
}

// ── Unsend (CHA-90, CHA-94) ────────────────────────────────────────────

/** One clock for every bubble: Unsend disappears once `unsendableUntil` passes. */
const now = useNow({ interval: 15_000 });
const unsending = ref<string | null>(null);
const unsendBusy = ref(false);

function canUnsend(bubble: ChatBubble): boolean {
  return (
    bubble.mine &&
    bubble.kind !== MessageKind.CALL &&
    !!bubble.id &&
    !bubble.unsentAt &&
    !!bubble.unsendableUntil &&
    new Date(bubble.unsendableUntil).getTime() > now.value.getTime()
  );
}

const unsendOpen = computed({
  get: () => !!unsending.value,
  set: (open) => {
    if (!open && !unsendBusy.value) unsending.value = null;
  },
});

async function confirmUnsend() {
  const messageId = unsending.value;
  if (!messageId || unsendBusy.value) return;
  unsendBusy.value = true;
  const failure = await chat.unsend(messageId);
  unsendBusy.value = false;
  unsending.value = null;
  if (failure) pushAlert(chatError(failure), { status: 'error' });
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  const files = [...(event.dataTransfer?.files ?? [])].filter((file) => file.type.startsWith('image/'));
  if (files.length) void sendPhotos(files);
}

function onDragOver(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  dragging.value = true;
}
</script>

<template>
  <section
    class="relative flex min-h-0 flex-1 flex-col"
    @dragover="onDragOver"
    @dragleave.self="dragging = false"
    @drop.prevent="onDrop"
  >
    <header class="flex items-center gap-2.5 border-b border-border bg-card px-3.5 py-2.5">
      <Button as-child variant="ghost" size="icon" class="rounded-full md:hidden">
        <NuxtLink :to="ROUTES.app.chats" :aria-label="$t('chat.back')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <template v-if="chat.conversation.value">
        <NuxtLink
          :to="ROUTES.app.matchDetail(chat.conversation.value.matchId)"
          class="flex min-w-0 items-center gap-2.5 rounded-full pr-3 hover:bg-muted"
        >
          <Avatar class="size-9.5 shrink-0">
            <AvatarImage v-if="mainPhoto(other)" :src="mainPhoto(other)!" :alt="name" />
            <AvatarFallback>{{ name[0] }}</AvatarFallback>
          </Avatar>
          <span class="truncate text-15 font-bold">{{ name }}</span>
        </NuxtLink>
        <!-- A wrapper carries ml-auto: SafetyActionsMenu renders no element of its own, so a class on it is dropped. -->
        <div class="ml-auto flex shrink-0 items-center gap-2.5">
          <Button
            v-if="videoCalls?.unlocked"
            variant="outline"
            size="icon"
            class="size-9.5 shrink-0 text-soft-foreground"
            :disabled="starting || !!calls.session.value"
            :aria-label="$t('calls.start', { name })"
            :title="$t('calls.start', { name })"
            @click="startCall"
          >
            <Video class="size-[1.125rem]" />
          </Button>
          <SafetyActionsMenu
            class="shrink-0"
            :target="{
              userId: chat.conversation.value.otherUserId,
              name: other?.firstName ?? null,
              context: ReportContext.CHAT,
              conversationId,
              leaveTo: ROUTES.app.chats,
            }"
          >
            <DropdownMenuItem :disabled="switching" @select.prevent="setVideoCalls(!videoCalls?.mine)">
              <Video class="size-4" />
              <span class="flex-1">{{ $t('calls.switch') }}</span>
              <Switch
                :model-value="!!videoCalls?.mine"
                class="pointer-events-none"
                tabindex="-1"
                aria-hidden="true"
              />
            </DropdownMenuItem>
          </SafetyActionsMenu>
        </div>
      </template>
      <Skeleton v-else class="h-10 w-40 rounded-full" />
    </header>

    <div
      v-if="showBanner"
      class="flex items-center gap-3 border-b border-plum-100 bg-plum-50 px-4 py-2.5 text-sm"
      role="status"
    >
      <Video class="size-4 shrink-0 text-primary" />
      <span class="min-w-0 flex-1">{{ $t('calls.banner.body', { name }) }}</span>
      <Button size="sm" variant="plum" :disabled="switching" @click="setVideoCalls(true)">{{
        $t('calls.banner.turnOn')
      }}</Button>
      <Button
        variant="ghost"
        size="icon"
        class="size-8 rounded-full"
        :aria-label="$t('calls.banner.dismiss')"
        @click="dismissBanner"
      >
        <X class="size-4" />
      </Button>
    </div>

    <div
      ref="scroller"
      class="min-h-0 flex-1 overflow-y-auto bg-background px-4 py-4"
      @scroll.passive="onScroll"
    >
      <div v-if="chat.status.value === 'loading'" class="flex flex-col gap-3">
        <Skeleton
          v-for="n in 6"
          :key="n"
          class="h-10 rounded-[1.25rem]"
          :class="n % 2 ? 'w-1/2' : 'ml-auto w-2/5'"
        />
      </div>
      <SharedLoadError v-else-if="chat.status.value === 'error'" @retry="chat.refresh" />
      <template v-else-if="chat.status.value === 'ready'">
        <div ref="topSentinel" class="h-px" />
        <div
          v-if="chat.loadingOlder.value"
          class="flex justify-center py-2"
          role="status"
          :aria-label="$t('common.loading')"
        >
          <SharedSpinner size="md" class="text-muted-foreground" />
        </div>
        <SharedInlineError
          v-else-if="chat.loadMoreError.value"
          :failure="chat.loadMoreError.value"
          @retry="loadOlder"
        />
        <div v-if="!rows.length" class="flex flex-col gap-6 py-16">
          <p class="text-center text-sm text-muted-foreground">
            {{ $t('chat.emptyConversation', { name }) }}
          </p>
          <ChatIcebreakers :conversation-id="conversationId" @pick="pickOpener" />
        </div>
        <ol class="flex flex-col gap-2">
          <li v-for="row in rows" :key="row.bubble.key" class="flex flex-col gap-2">
            <p
              v-if="row.day"
              class="my-2 self-center rounded-full bg-secondary px-2.5 py-1 text-2xs font-bold text-muted-foreground"
            >
              {{ row.day }}
            </p>
            <ChatMessageBubble
              :bubble="row.bubble"
              :unsendable="canUnsend(row.bubble)"
              @unsend="unsending = row.bubble.id"
              @open="lightbox = $event"
              @expired="chat.refreshPhoto"
              @retry="chat.retry(row.bubble.clientMessageId)"
              @discard="chat.discard(row.bubble.clientMessageId)"
            />
            <span
              v-if="row.bubble === lastMine && receipt"
              class="-mt-1 text-right text-2xs font-medium text-muted-foreground"
              >{{ receipt }}</span
            >
          </li>
        </ol>
        <SharedInlineError
          v-if="chat.refreshError.value"
          :failure="chat.refreshError.value"
          @retry="chat.catchUp"
        />
        <div
          v-if="chat.otherTyping.value"
          class="mt-2 flex"
          role="status"
          :aria-label="$t('chat.typing', { name })"
        >
          <span
            class="flex items-center gap-1 rounded-[1.25rem] rounded-bl-md border border-border bg-card px-3.5 py-3"
          >
            <span
              v-for="n in 3"
              :key="n"
              class="typing-dot size-[7px] rounded-full bg-muted-foreground"
              :style="{ animationDelay: `${(n - 1) * 200}ms` }"
            />
          </span>
        </div>
      </template>
    </div>

    <ChatComposer
      ref="composer"
      v-model="draft"
      :disabled="chat.status.value !== 'ready'"
      @send="send"
      @photos="sendPhotos"
      @gif="chat.sendGif"
      @voice="chat.sendVoice"
      @typing="chat.typing"
      @idle="chat.stopTyping"
    />

    <div
      v-if="dragging"
      class="pointer-events-none absolute inset-2 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-background/80 text-sm font-semibold text-primary"
    >
      {{ $t('chat.dropPhoto') }}
    </div>

    <ChatPhotoLightbox v-model:url="lightbox" />

    <Dialog v-model:open="confirmOpen">
      <DialogContent class="max-w-sm rounded-xl">
        <DialogHeader>
          <DialogTitle>{{ $t('chat.confirm.title') }}</DialogTitle>
          <DialogDescription>{{ $t('chat.confirm.body', { name }) }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" @click="editMessage">{{
            $t('chat.confirm.edit')
          }}</Button>
          <Button variant="destructive" class="rounded-full" @click="chat.sendAnyway">{{
            $t('chat.confirm.send')
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="unsendOpen">
      <DialogContent class="max-w-sm rounded-xl">
        <DialogHeader>
          <DialogTitle>{{ $t('chat.unsend.title') }}</DialogTitle>
          <DialogDescription>{{ $t('chat.unsend.body') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" :disabled="unsendBusy" @click="unsending = null">{{
            $t('chat.unsend.cancel')
          }}</Button>
          <Button variant="destructive" class="rounded-full" :disabled="unsendBusy" @click="confirmUnsend">{{
            $t('chat.unsend.confirm')
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>

<style scoped>
/* Typing dots (mockup section 05): a soft blink, staggered. */
.typing-dot {
  animation: typing-blink 1.2s infinite;
}

@keyframes typing-blink {
  0%,
  80%,
  100% {
    opacity: 0.3;
  }
  40% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .typing-dot {
    animation: none;
    opacity: 0.6;
  }
}
</style>
