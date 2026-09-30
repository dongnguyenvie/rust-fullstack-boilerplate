<script setup lang="ts">
import { useDocumentVisibility, useIntersectionObserver, useNow, useWindowFocus } from '@vueuse/core';
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { MessageStatus, ReportContext } from '~/graphql/graphql';
import { pushAlert } from '~/stores/alerts-store';
import { mainPhoto, type ChatBubble } from '../chat-types';

/**
 * The chat screen (WEB-59..65): header with the match, messages with day
 * separators, older pages loaded on scrolling up, "Seen" under my last
 * message once read, the typing dots, the composer, photos by picker, paste
 * or drop, GIFs and voice notes, Unsend with its confirmation (CHA-94), and
 * the lightbox. Keyed by conversation id in the page.
 */
const props = defineProps<{ conversationId: string }>();

const { t, locale } = useI18n();
const router = useRouter();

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

useHead({ title: () => `${chat.conversation.value ? name.value : t('pages.app.conversation.title')} · ${t('brand.name')}` });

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
  await chat.loadOlder();
  await nextTick();
  if (el) el.scrollTop += el.scrollHeight - before;
}

// ── Day separators and receipts ────────────────────────────────────────

interface Row {
  bubble: ChatBubble;
  day: string | null;
}

const rows = computed<Row[]>(() => {
  const format = new Intl.DateTimeFormat(locale.value, { weekday: 'long', day: 'numeric', month: 'long' });
  let lastDay = '';
  return chat.bubbles.value.map((bubble) => {
    const day = format.format(new Date(bubble.createdAt));
    const row = { bubble, day: day === lastDay ? null : day };
    lastDay = day;
    return row;
  });
});

/** CHA-11: the state of my last message — Sending, Sent or Seen; a failure shows on the bubble. */
const lastMine = computed(() => chat.bubbles.value.findLast((bubble) => bubble.mine) ?? null);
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
    const errorKey = await chat.sendPhoto(file);
    if (errorKey) pushAlert(t(errorKey), { status: 'error' });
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
  const errorKey = await chat.unsend(messageId);
  unsendBusy.value = false;
  unsending.value = null;
  if (errorKey) pushAlert(t(errorKey), { status: 'error' });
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
    <header class="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
      <Button as-child variant="ghost" size="icon" class="rounded-full md:hidden">
        <NuxtLink :to="ROUTES.app.chats" :aria-label="$t('chat.back')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <template v-if="chat.conversation.value">
        <NuxtLink :to="ROUTES.app.match(chat.conversation.value.matchId)" class="flex min-w-0 items-center gap-3 rounded-full pr-3 hover:bg-muted">
          <Avatar class="size-10 shrink-0">
            <AvatarImage v-if="mainPhoto(other)" :src="mainPhoto(other)!" :alt="name" />
            <AvatarFallback>{{ name[0] }}</AvatarFallback>
          </Avatar>
          <span class="truncate font-semibold">{{ name }}</span>
        </NuxtLink>
        <SafetyActionsMenu
          class="ml-auto shrink-0"
          :target="{
            userId: chat.conversation.value.otherUserId,
            name: other?.firstName ?? null,
            context: ReportContext.CHAT,
            conversationId,
            leaveTo: ROUTES.app.chats,
          }"
        />
      </template>
      <Skeleton v-else class="h-10 w-40 rounded-full" />
    </header>

    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-4 py-4" @scroll.passive="onScroll">
      <div v-if="chat.status.value === 'loading'" class="flex flex-col gap-3">
        <Skeleton v-for="n in 6" :key="n" class="h-9 rounded-3xl" :class="n % 2 ? 'w-1/2' : 'ml-auto w-2/5'" />
      </div>
      <SharedLoadError v-else-if="chat.status.value === 'error'" @retry="chat.load" />
      <template v-else-if="chat.status.value === 'ready'">
        <div ref="topSentinel" class="h-px" />
        <div v-if="chat.loadingOlder.value" class="flex justify-center py-2"><SharedLogoSpinner size="sm" /></div>
        <div v-if="!rows.length" class="flex flex-col gap-6 py-16">
          <p class="text-center text-sm text-muted-foreground">{{ $t('chat.emptyConversation', { name }) }}</p>
          <ChatIcebreakers :conversation-id="conversationId" @pick="pickOpener" />
        </div>
        <ol class="flex flex-col gap-1.5">
          <li v-for="row in rows" :key="row.bubble.key" class="flex flex-col gap-1.5">
            <p v-if="row.day" class="py-2 text-center text-xs font-medium text-muted-foreground">{{ row.day }}</p>
            <ChatMessageBubble
              :bubble="row.bubble"
              :unsendable="canUnsend(row.bubble)"
              @unsend="unsending = row.bubble.id"
              @open="lightbox = $event"
              @expired="chat.refreshPhoto"
              @retry="chat.retry(row.bubble.clientMessageId)"
              @discard="chat.discard(row.bubble.clientMessageId)"
            />
            <span v-if="row.bubble === lastMine && receipt" class="text-right text-xs text-muted-foreground">{{ receipt }}</span>
          </li>
        </ol>
        <div v-if="chat.otherTyping.value" class="mt-2 flex" role="status" :aria-label="$t('chat.typing', { name })">
          <span class="flex items-center gap-1 rounded-3xl bg-muted px-4 py-3">
            <span v-for="n in 3" :key="n" class="size-2 animate-bounce rounded-full bg-muted-foreground" :style="{ animationDelay: `${n * 150}ms` }" />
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
      class="pointer-events-none absolute inset-2 flex items-center justify-center rounded-3xl border-2 border-dashed border-primary bg-background/80 text-sm font-semibold text-primary"
    >
      {{ $t('chat.dropPhoto') }}
    </div>

    <ChatPhotoLightbox v-model:url="lightbox" />

    <Dialog v-model:open="confirmOpen">
      <DialogContent class="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('chat.confirm.title') }}</DialogTitle>
          <DialogDescription>{{ $t('chat.confirm.body', { name }) }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" @click="editMessage">{{ $t('chat.confirm.edit') }}</Button>
          <Button variant="destructive" class="rounded-full" @click="chat.sendAnyway">{{ $t('chat.confirm.send') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="unsendOpen">
      <DialogContent class="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('chat.unsend.title') }}</DialogTitle>
          <DialogDescription>{{ $t('chat.unsend.body') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" :disabled="unsendBusy" @click="unsending = null">{{ $t('chat.unsend.cancel') }}</Button>
          <Button variant="destructive" class="rounded-full" :disabled="unsendBusy" @click="confirmUnsend">{{ $t('chat.unsend.confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
