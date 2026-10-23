import { ErrorCode, MESSAGE_LIMITS } from '@repo/core';
import { useMutation, useSubscription, type CombinedError } from 'villus';
import {
  ConversationDocument,
  ConversationReadDocument,
  CreateChatPhotoUploadDocument,
  CreateChatVoiceUploadDocument,
  MarkConversationReadDocument,
  MessageKind,
  MessagesDocument,
  MessageStatus,
  SendMessageDocument,
  SetTypingDocument,
  TypingChangedDocument,
  UnsendMessageDocument,
  type ConversationReadSubscription,
  type TypingChangedSubscription,
} from '~/graphql';
import { useGraphQLClient } from '~/core/graphql/composables/use-graphql-client';
import { reportError } from '~/core/analytics/report-error';
import { apiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { putWithProgress } from '~/features/photos/put-with-progress';
import {
  CHAT_PHOTO_TYPE,
  CLOSED_CODES,
  MESSAGES_PAGE,
  SIGNED_URL_FRESH_MS,
  TYPING_SHOW_MS,
  TYPING_THROTTLE_MS,
  isAfter,
  newClientMessageId,
  type ChatBubble,
  type ChatConversationItem,
  type ChatGif,
  type ChatMessageItem,
  type VoiceNote,
} from '../chat-types';
import { ChatPhotoError, resizeChatPhoto } from '../resize-chat-photo';
import { useChatInbox } from './use-chat-inbox';
import { onChatEvent } from '../chat-events';
import { useItsAMatch } from '~/features/matches/composables/use-its-a-match';
import { computed, onBeforeUnmount, onMounted, ref, type Ref, watch } from 'vue';

/** One of my messages that the server has not confirmed yet (CHA-9). */
interface LocalMessage {
  clientMessageId: string;
  kind: MessageKind;
  text: string | null;
  /** Photo or voice: the file, kept for a retry, and its object URL for the bubble. */
  blob: Blob | null;
  previewUrl: string | null;
  /** Photo or voice: set once the PUT succeeded, so a retry only resends the message. */
  uploadId: string | null;
  /** GIF (CHA-73): shown as picked; the server looks it up again by id. */
  gif: ChatGif | null;
  /** Voice (CHA-81..83): the recording's type, length and waveform. */
  voice: Omit<VoiceNote, 'blob'> | null;
  createdAt: string;
  state: 'pending' | 'failed';
  /** Why a send failed (`chat.errors.<CODE>`, ENG-96). */
  failure: ApiFailure | null;
  /** CHA-60: "Send anyway" after `CONFIRM_REQUIRED`. */
  confirmed: boolean;
}

/** CHA-61: a text the server wants confirmed before it is sent. */
export interface ConfirmRequest {
  clientMessageId: string;
  text: string;
}

function isClosed(error: CombinedError | null | undefined): boolean {
  return !!error && CLOSED_CODES.includes(operationFailure(error).code);
}

/**
 * One open conversation (CHA-5..19, WEB-59..65): history paged back 50 at a
 * time, optimistic sends keyed by `clientMessageId` with retry, photo sends
 * (resize → `createChatPhotoUpload` → PUT → `sendMessage`), GIFs (CHA-73),
 * voice notes (`createChatVoiceUpload` → PUT → `sendMessage`, CHA-82),
 * unsend (CHA-90) and live placeholders (CHA-92), the other
 * member's typing and read position, and marking read while `canRead` (the
 * newest message is on screen and the tab has focus). A conversation that
 * turns out closed calls `onClosed` and leaves the inbox, without a reason
 * (CHA-29).
 */
export function useConversation(
  conversationId: string,
  options: { canRead: Ref<boolean>; onClosed: () => void },
) {
  // The client installed by the graphql plugin; also usable from event callbacks.
  const client = useGraphQLClient();
  const inbox = useChatInbox();
  const { version } = useItsAMatch();

  const conversation = ref<ChatConversationItem | null>(null);
  const status = ref<'loading' | 'ready' | 'error' | 'closed'>('loading');
  const messages = ref<ChatMessageItem[]>([]);
  const locals = ref<LocalMessage[]>([]);
  const hasOlder = ref(false);
  const loadingOlder = ref(false);
  /** ENG-100: an older page or a catch-up that failed; the messages on screen stay. */
  const loadMoreError = ref<ApiFailure | null>(null);
  const refreshError = ref<ApiFailure | null>(null);
  const otherTyping = ref(false);
  const otherLastReadId = ref<string | null>(null);
  const confirming = ref<ConfirmRequest | null>(null);

  const sendMutation = useMutation(SendMessageDocument);
  const uploadMutation = useMutation(CreateChatPhotoUploadDocument);
  const voiceUploadMutation = useMutation(CreateChatVoiceUploadDocument);
  const unsendMutation = useMutation(UnsendMessageDocument);
  const readMutation = useMutation(MarkConversationReadDocument);
  const typingMutation = useMutation(SetTypingDocument);

  function close() {
    if (status.value === 'closed') return;
    status.value = 'closed';
    inbox.remove(conversationId);
    options.onClosed();
  }

  function fetchMessages(variables: { before?: string; after?: string; first?: number }) {
    return client.executeQuery({
      query: MessagesDocument,
      variables: { input: { conversationId, first: MESSAGES_PAGE, ...variables } },
    });
  }

  /** Inserts or replaces server messages, oldest first. */
  function upsert(incoming: ChatMessageItem[]) {
    if (!incoming.length) return;
    const byId = new Map(messages.value.map((message) => [message.id, message]));
    for (const message of incoming) byId.set(message.id, message);
    messages.value = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const confirmed = new Set(
      incoming.filter((message) => message.mine).map((message) => message.clientMessageId),
    );
    if (confirmed.size) dropLocals((local) => confirmed.has(local.clientMessageId));
  }

  function dropLocals(match: (local: LocalMessage) => boolean) {
    for (const local of locals.value)
      if (match(local) && local.previewUrl) URL.revokeObjectURL(local.previewUrl);
    locals.value = locals.value.filter((local) => !match(local));
  }

  /** The conversation header; resolves to the failure when it could not be loaded. */
  async function loadConversation(): Promise<ApiFailure | null> {
    const { data, error } = await client.executeQuery({
      query: ConversationDocument,
      variables: { input: { conversationId } },
    });
    if (isClosed(error)) close();
    if (!data) return operationFailure(error);
    conversation.value = data.conversation.conversation;
    inbox.opened.value = data.conversation.conversation;
    const lastRead = data.conversation.conversation.otherLastReadMessageId ?? null;
    if (lastRead && isAfter(lastRead, otherLastReadId.value)) otherLastReadId.value = lastRead;
    return null;
  }

  /** Read through a function so TypeScript does not narrow it across awaits. */
  const gone = () => status.value === 'closed';

  async function refresh() {
    if (gone()) return;
    status.value = 'loading';
    const [failed, page] = await Promise.all([loadConversation(), fetchMessages({})]);
    if (gone()) return;
    if (isClosed(page.error)) return close();
    if (failed || !page.data) {
      status.value = 'error';
      return;
    }
    upsert([...page.data.messages.data].reverse());
    hasOlder.value = page.data.messages.pageInfo.hasNextPage;
    status.value = 'ready';
  }

  /** CHA-23: the page before the oldest message shown. */
  async function loadMore() {
    const oldest = messages.value[0];
    if (!oldest || !hasOlder.value || loadingOlder.value) return;
    loadingOlder.value = true;
    loadMoreError.value = null;
    const { data, error } = await fetchMessages({ before: oldest.id });
    loadingOlder.value = false;
    if (isClosed(error)) return close();
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    upsert([...data.messages.data].reverse());
    hasOlder.value = data.messages.pageInfo.hasNextPage;
  }

  /** CHA-15: after a reconnect or focus, everything newer than the last known message. */
  async function catchUp() {
    if (status.value === 'closed') return;
    if (status.value !== 'ready') return refresh();
    const failed = await loadConversation();
    if (gone()) return;
    refreshError.value = failed;
    if (failed) return;
    for (let round = 0; round < 20; round += 1) {
      const newest = messages.value.at(-1);
      const { data, error } = await fetchMessages(newest ? { after: newest.id } : {});
      if (isClosed(error)) return close();
      if (!data) {
        refreshError.value = operationFailure(error);
        return;
      }
      upsert(newest ? data.messages.data : [...data.messages.data].reverse());
      if (!newest || !data.messages.pageInfo.hasPreviousPage) return;
    }
  }

  // ── Sending ────────────────────────────────────────────────────────────

  function patchLocal(clientMessageId: string, patch: Partial<LocalMessage>) {
    locals.value = locals.value.map((local) =>
      local.clientMessageId === clientMessageId ? { ...local, ...patch } : local,
    );
  }

  function fail(clientMessageId: string, failure: ApiFailure) {
    patchLocal(clientMessageId, { state: 'failed', failure });
  }

  async function deliver(local: LocalMessage) {
    patchLocal(local.clientMessageId, { state: 'pending', failure: null });
    let uploadId = local.uploadId;
    if (local.kind === MessageKind.PHOTO && !uploadId) {
      const blob = local.blob!;
      const created = await uploadMutation.execute({
        input: { contentType: CHAT_PHOTO_TYPE, sizeBytes: blob.size },
      });
      if (isClosed(created.error)) return close();
      if (created.error || !created.data) return fail(local.clientMessageId, operationFailure(created.error));
      try {
        await putWithProgress(created.data.createChatPhotoUpload.uploadUrl, blob, CHAT_PHOTO_TYPE, () => {});
      } catch {
        // The PUT did not get through (offline, aborted): the bubble offers a retry.
        return fail(local.clientMessageId, apiFailure(WebErrorCode.NETWORK));
      }
      uploadId = created.data.createChatPhotoUpload.uploadId;
      patchLocal(local.clientMessageId, { uploadId });
    }
    if (local.kind === MessageKind.VOICE && !uploadId) {
      const blob = local.blob!;
      const contentType = local.voice!.contentType;
      const created = await voiceUploadMutation.execute({ input: { contentType, sizeBytes: blob.size } });
      if (isClosed(created.error)) return close();
      if (created.error || !created.data) return fail(local.clientMessageId, operationFailure(created.error));
      try {
        await putWithProgress(created.data.createChatVoiceUpload.uploadUrl, blob, contentType, () => {});
      } catch {
        // The PUT did not get through (offline, aborted): the bubble offers a retry.
        return fail(local.clientMessageId, apiFailure(WebErrorCode.NETWORK));
      }
      uploadId = created.data.createChatVoiceUpload.uploadId;
      patchLocal(local.clientMessageId, { uploadId });
    }
    const { data, error } = await sendMutation.execute({
      input: {
        conversationId,
        clientMessageId: local.clientMessageId,
        ...contentInput(local, uploadId),
      },
    });
    if (isClosed(error)) return close();
    if (error && operationFailure(error).code === ErrorCode.CONFIRM_REQUIRED && local.text) {
      // CHA-61: nothing was sent; the bubble goes and the dialog decides.
      dropLocals((item) => item.clientMessageId === local.clientMessageId);
      confirming.value = { clientMessageId: local.clientMessageId, text: local.text };
      return;
    }
    if (error || !data) return fail(local.clientMessageId, operationFailure(error));
    upsert([data.sendMessage.message]);
    inbox.applyMessage(data.sendMessage.message);
  }

  /** What `sendMessage` carries besides the ids, by kind (CHA-5). */
  function contentInput(local: LocalMessage, uploadId: string | null) {
    switch (local.kind) {
      case MessageKind.PHOTO:
        return { photoUploadId: uploadId };
      case MessageKind.GIF:
        return { gifId: local.gif!.id };
      case MessageKind.VOICE:
        return {
          voiceUploadId: uploadId,
          voiceDurationMs: local.voice!.durationMs,
          voiceWaveform: local.voice!.waveform,
        };
      default:
        return { text: local.text, confirmed: local.confirmed || null };
    }
  }

  function enqueue(
    partial: Pick<LocalMessage, 'kind'> &
      Partial<Pick<LocalMessage, 'text' | 'blob' | 'previewUrl' | 'gif' | 'voice'>>,
    confirm?: ConfirmRequest,
  ) {
    const message: LocalMessage = {
      text: null,
      blob: null,
      previewUrl: null,
      gif: null,
      voice: null,
      ...partial,
      clientMessageId: confirm?.clientMessageId ?? newClientMessageId(),
      createdAt: new Date().toISOString(),
      state: 'pending',
      failure: null,
      uploadId: null,
      confirmed: !!confirm,
    };
    locals.value = [...locals.value, message];
    void deliver(message);
  }

  /** CHA-6: 1–1000 characters after trimming; returns false when the text is not sendable. */
  function sendText(raw: string): boolean {
    const text = raw.trim();
    if (!text || text.length > MESSAGE_LIMITS.textMax || status.value !== 'ready') return false;
    stopTyping();
    enqueue({ kind: MessageKind.TEXT, text });
    return true;
  }

  /** Resolves to a failure when the file is refused before anything is sent. */
  async function sendPhoto(file: File): Promise<ApiFailure | null> {
    if (status.value !== 'ready') return null;
    let blob: Blob;
    try {
      blob = await resizeChatPhoto(file);
    } catch (error) {
      if (error instanceof ChatPhotoError) return apiFailure(error.code);
      reportError(error, 'chat.resizePhoto');
      return apiFailure(ErrorCode.PHOTO_UNSUPPORTED);
    }
    enqueue({ kind: MessageKind.PHOTO, blob, previewUrl: URL.createObjectURL(blob) });
    return null;
  }

  /** CHA-75: a picked GIF goes at once. */
  function sendGif(gif: ChatGif) {
    if (status.value !== 'ready') return;
    stopTyping();
    enqueue({ kind: MessageKind.GIF, gif });
  }

  /** CHA-80..83: a finished recording; the upload happens once, a retry only resends. */
  function sendVoice(note: VoiceNote) {
    if (status.value !== 'ready') return;
    stopTyping();
    const { blob, ...voice } = note;
    enqueue({ kind: MessageKind.VOICE, blob, previewUrl: URL.createObjectURL(blob), voice });
  }

  /** CHA-90: resolves to a failure when it did not work; anything but `UNSEND_EXPIRED` or a lost connection reads as `UNSEND_FAILED`. */
  async function unsend(messageId: string): Promise<ApiFailure | null> {
    const { data, error } = await unsendMutation.execute({ input: { messageId } });
    if (error) {
      const failure = operationFailure(error);
      if (failure.code === ErrorCode.UNSEND_EXPIRED || failure.code === WebErrorCode.NETWORK) return failure;
      // NOT_FOUND may mean the conversation is gone (CHA-29): check, and close if so.
      if (CLOSED_CODES.includes(failure.code)) void loadConversation();
      return apiFailure(WebErrorCode.UNSEND_FAILED);
    }
    if (!data) return apiFailure(WebErrorCode.UNSEND_FAILED);
    upsert([data.unsendMessage.message]);
    inbox.applyUnsent(data.unsendMessage.message);
    return null;
  }

  /** CHA-61 "Send anyway": the same `clientMessageId`, now with `confirmed`. */
  function sendAnyway() {
    const request = confirming.value;
    if (!request) return;
    confirming.value = null;
    enqueue({ kind: MessageKind.TEXT, text: request.text }, request);
  }

  /** CHA-61 "Edit": closes the dialog and hands the text back to the composer. */
  function editConfirming(): string | null {
    const text = confirming.value?.text ?? null;
    confirming.value = null;
    return text;
  }

  /** Same `clientMessageId`, so a send that did reach the server is not doubled (CHA-9). */
  function retry(clientMessageId: string) {
    const local = locals.value.find((item) => item.clientMessageId === clientMessageId);
    if (local?.state === 'failed') void deliver(local);
  }

  function discard(clientMessageId: string) {
    dropLocals((local) => local.clientMessageId === clientMessageId);
  }

  // ── Typing (CHA-19) ────────────────────────────────────────────────────

  let typingSentAt = 0;
  let typingOn = false;

  function typing() {
    if (status.value !== 'ready') return;
    const now = Date.now();
    if (now - typingSentAt < TYPING_THROTTLE_MS) return;
    typingSentAt = now;
    typingOn = true;
    void typingMutation.execute({ input: { conversationId, isTyping: true } });
  }

  function stopTyping() {
    if (!typingOn) return;
    typingOn = false;
    typingSentAt = 0;
    void typingMutation.execute({ input: { conversationId, isTyping: false } });
  }

  let typingTimer: ReturnType<typeof setTimeout> | null = null;
  function showTyping(active: boolean) {
    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = null;
    otherTyping.value = active;
    if (active) typingTimer = setTimeout(() => (otherTyping.value = false), TYPING_SHOW_MS);
  }

  const typingSub = useSubscription<TypingChangedSubscription, null>(
    { query: TypingChangedDocument, variables: { input: { conversationId } } },
    ({ data }) => {
      const event = data?.typingChanged;
      if (event && event.userId === conversation.value?.otherUserId) showTyping(event.isTyping);
      return null;
    },
  );

  // ── Read receipts (CHA-17, CHA-18) ─────────────────────────────────────

  /** The newest message I have marked read here or on another device. */
  let markedUpTo: string | null = null;

  const readSub = useSubscription<ConversationReadSubscription, null>(
    { query: ConversationReadDocument, variables: { input: { conversationId } } },
    ({ data }) => {
      const receipt = data?.conversationRead.receipt;
      if (!receipt?.lastReadMessageId) return null;
      if (receipt.userId === conversation.value?.otherUserId) {
        if (isAfter(receipt.lastReadMessageId, otherLastReadId.value))
          otherLastReadId.value = receipt.lastReadMessageId;
      } else {
        // Read on another of my devices.
        markedUpTo = isAfter(receipt.lastReadMessageId, markedUpTo) ? receipt.lastReadMessageId : markedUpTo;
        inbox.markedRead(conversationId);
      }
      return null;
    },
  );

  // A subscription refused or dropped: check whether the conversation is still there.
  watch([typingSub.error, readSub.error], ([typingError, readError]) => {
    if (typingError || readError) void loadConversation();
  });

  const newestFromOther = computed(() => messages.value.findLast((message) => !message.mine)?.id ?? null);

  async function markRead() {
    const target = newestFromOther.value;
    if (!target || !options.canRead.value || status.value !== 'ready' || !isAfter(target, markedUpTo)) return;
    markedUpTo = target;
    const { error } = await readMutation.execute({ input: { conversationId, messageId: target } });
    if (isClosed(error)) return close();
    if (error) {
      markedUpTo = null;
      return;
    }
    inbox.markedRead(conversationId);
  }

  watch([newestFromOther, options.canRead, status], () => void markRead());

  // ── Live events ────────────────────────────────────────────────────────

  const offEvent = onChatEvent((event) => {
    if (event.type === 'resync') return void catchUp();
    if (event.type === 'videoCalls') {
      if (event.conversationId === conversationId && conversation.value) {
        conversation.value = { ...conversation.value, videoCalls: event.videoCalls };
      }
      return;
    }
    if (event.message.conversationId !== conversationId) return;
    if (event.type === 'unsent') {
      // CHA-92: replace by id; one outside the loaded pages shows on its own when paged in.
      if (messages.value.some((message) => message.id === event.message.id)) upsert([event.message]);
      return;
    }
    if (!event.message.mine) showTyping(false);
    upsert([event.message]);
  });

  // MAT-31: a match change may have closed this conversation.
  watch(version, () => void loadConversation());

  /** A signed photo or voice URL lasts 5 minutes: the message just newer than an expired one pages back to exactly it. */
  const refreshedAt = new Map<string, number>();
  async function refreshPhoto(messageId: string) {
    // At most once per signed URL lifetime, so a URL that keeps failing does not loop.
    if (Date.now() - (refreshedAt.get(messageId) ?? 0) < SIGNED_URL_FRESH_MS) return;
    refreshedAt.set(messageId, Date.now());
    const index = messages.value.findIndex((message) => message.id === messageId);
    if (index < 0) return;
    const newer = messages.value[index + 1];
    const { data } = await fetchMessages(newer ? { before: newer.id, first: 1 } : { first: 1 });
    const fresh = data?.messages.data.find((message) => message.id === messageId);
    if (fresh) upsert([fresh]);
  }

  // ── What the screen shows ──────────────────────────────────────────────

  const bubbles = computed<ChatBubble[]>(() => {
    const lastRead = otherLastReadId.value;
    const server = messages.value.map<ChatBubble>((message) => ({
      key: message.clientMessageId || message.id,
      id: message.id,
      clientMessageId: message.clientMessageId,
      mine: message.mine,
      kind: message.kind,
      text: message.text ?? null,
      photoUrl: message.photoUrl ?? null,
      gif: message.gif ?? null,
      voiceUrl: message.voiceUrl ?? null,
      voiceDurationMs: message.voiceDurationMs ?? null,
      voiceWaveform: message.voiceWaveform,
      unsentAt: message.unsentAt ?? null,
      unsendableUntil: message.unsendableUntil ?? null,
      call: message.call ?? null,
      createdAt: message.createdAt,
      status:
        message.mine && message.status !== MessageStatus.SENDING && lastRead && lastRead >= message.id
          ? MessageStatus.READ
          : (message.status ?? null),
      local: null,
      failure: null,
    }));
    const pending = locals.value.map<ChatBubble>((local) => ({
      key: local.clientMessageId,
      id: null,
      clientMessageId: local.clientMessageId,
      mine: true,
      kind: local.kind,
      text: local.text,
      photoUrl: local.kind === MessageKind.PHOTO ? local.previewUrl : null,
      gif: local.gif,
      voiceUrl: local.kind === MessageKind.VOICE ? local.previewUrl : null,
      voiceDurationMs: local.voice?.durationMs ?? null,
      voiceWaveform: local.voice?.waveform ?? [],
      unsentAt: null,
      unsendableUntil: null,
      call: null,
      createdAt: local.createdAt,
      status: MessageStatus.SENDING,
      local: local.state,
      failure: local.failure,
    }));
    return [...server, ...pending];
  });

  onMounted(() => {
    inbox.activeId.value = conversationId;
    void refresh();
  });

  onBeforeUnmount(() => {
    offEvent();
    stopTyping();
    if (typingTimer) clearTimeout(typingTimer);
    if (inbox.activeId.value === conversationId) inbox.activeId.value = null;
    if (inbox.opened.value?.id === conversationId) inbox.opened.value = null;
    dropLocals(() => true);
  });

  return {
    conversation,
    status,
    bubbles,
    hasOlder,
    loadingOlder,
    loadMoreError,
    refreshError,
    otherTyping,
    refresh,
    loadMore,
    catchUp,
    sendText,
    sendPhoto,
    sendGif,
    sendVoice,
    unsend,
    retry,
    discard,
    confirming,
    sendAnyway,
    editConfirming,
    typing,
    stopTyping,
    refreshPhoto,
  };
}
