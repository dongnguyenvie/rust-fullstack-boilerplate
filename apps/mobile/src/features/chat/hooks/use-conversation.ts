import * as Crypto from 'expo-crypto';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { CombinedError, useClient, useQuery } from 'urql';
import { type CallStatus, MessageKind, MessageStatus } from '@repo/core';
import {
  fail,
  fireAndForget,
  ok,
  readApiError,
  useSubscriptionEvent,
  type ApiError,
  type Result,
} from '@/core/graphql';
import { IMAGE_CONTENT_TYPE, type LocalImage } from '@/shared/utils/image';
import { putMedia } from '@/core/upload';
import {
  ConversationDocument,
  ConversationReadDocument,
  CreateChatPhotoUploadDocument,
  CreateChatVoiceUploadDocument,
  MarkConversationReadDocument,
  MessagesDocument,
  SendMessageDocument,
  SetTypingDocument,
  TypingChangedDocument,
  UnsendMessageDocument,
} from '@/graphql';
import { onChatEvents } from '../chat-events';
import {
  applyMessage,
  applyUnsent,
  findConversation,
  markReadLocally,
  onConversationClosed,
  setActiveConversation,
} from '../conversations-store';
import type { ChatMessage } from '../types';
import { prepareChatPhoto } from '../photo';
import type { RecordedVoice } from './use-voice-recorder';
import type { Gif } from '../types';

/** CHA-23: messages per page. */
const PAGE_SIZE = 50;
/** CHA-19: at most one `setTyping(true)` per 3 s. */
const TYPING_THROTTLE_MS = 3000;
/** The server expires typing after 5 s without a refresh and sends nothing; the indicator follows. */
const TYPING_SHOW_MS = 6000;
/** Catch-up pages after a reconnect before giving up and reloading (CHA-15). */
const CATCH_UP_PAGES = 5;
/** CHA-81: AAC in MP4 (.m4a). */
const VOICE_TYPE = 'audio/mp4';
/** Photo and voice URLs are signed for 5 minutes (CHA-82); older than this, refetch before playing. */
const SIGNED_URL_FRESH_MS = 4 * 60 * 1000;

/** A send not yet acknowledged by the API (optimistic bubble). */
type Pending = {
  clientMessageId: string;
  kind: MessageKind;
  text: string | null;
  image: LocalImage | null;
  gif: Gif | null;
  voice: RecordedVoice | null;
  /** Kept once the photo or voice note is uploaded, so a retry only resends the message. */
  uploadId: string | null;
  /** 0–1 of the photo PUT while it uploads; null otherwise. */
  progress: number | null;
  createdAt: string;
  failed: boolean;
  /** CHA-60: "Send anyway" after `CONFIRM_REQUIRED`. */
  confirmed: boolean;
};

/** CHA-61: a text the server wants confirmed before it is sent. */
export type ConfirmRequest = { clientMessageId: string; text: string };

type BubbleState = 'pending' | 'failed' | 'sending' | 'sent' | 'read' | null;

/** One bubble: a server message or a pending send. `key` stays the same when a pending send lands. */
export type ChatItem = {
  key: string;
  id: string | null;
  mine: boolean;
  kind: MessageKind;
  text: string | null;
  photoUrl: string | null;
  /** CHA-7: 0–1 while my photo uploads; null otherwise. */
  uploadProgress: number | null;
  gif: Gif | null;
  /** Signed URL from the API, or the local file while a voice note is pending. */
  voiceUrl: string | null;
  voiceDurationMs: number | null;
  voiceWaveform: number[];
  /** CHA-114: the call a `CALL` message logs. */
  call: { status: CallStatus; durationS: number | null } | null;
  /** CHA-91: shown as the "Message unsent" placeholder on both sides. */
  unsent: boolean;
  /** CHA-94: own messages only; Unsend is offered while now is before it. */
  unsendableUntil: string | null;
  createdAt: string;
  state: BubbleState;
};

function fromMessage(m: ChatMessage): ChatItem {
  return {
    key: m.mine ? m.clientMessageId : m.id,
    id: m.id,
    mine: m.mine,
    kind: m.kind,
    text: m.text ?? null,
    photoUrl: m.photoUrl ?? null,
    uploadProgress: null,
    gif: m.gif ?? null,
    voiceUrl: m.voiceUrl ?? null,
    voiceDurationMs: m.voiceDurationMs ?? null,
    voiceWaveform: m.voiceWaveform,
    call: m.call ? { status: m.call.status, durationS: m.call.durationS ?? null } : null,
    unsent: !!m.unsentAt,
    unsendableUntil: m.unsendableUntil ?? null,
    createdAt: m.createdAt,
    state:
      m.status === MessageStatus.SENDING
        ? 'sending'
        : m.status === MessageStatus.READ
          ? 'read'
          : m.status === MessageStatus.SENT
            ? 'sent'
            : null,
  };
}

function fromPending(p: Pending): ChatItem {
  return {
    key: p.clientMessageId,
    id: null,
    mine: true,
    kind: p.kind,
    text: p.text,
    photoUrl: p.image?.uri ?? null,
    uploadProgress: p.progress,
    gif: p.gif,
    voiceUrl: p.voice?.uri ?? null,
    voiceDurationMs: p.voice?.durationMs ?? null,
    voiceWaveform: p.voice?.waveform ?? [],
    call: null,
    unsent: false,
    unsendableUntil: null,
    createdAt: p.createdAt,
    state: p.failed ? 'failed' : 'pending',
  };
}

function errorCode(error: unknown): string {
  return error instanceof CombinedError ? readApiError(error).code : 'NETWORK';
}

/** Newest first; ids are UUIDv7, so they sort by time. */
function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/**
 * One conversation (CHA-5..19): history with paging, realtime messages, optimistic
 * sends with retry, photo upload, typing both ways and read receipts. `closed` turns
 * true when the conversation is unreachable (CHA-29); the screen leaves without a reason.
 * A send, a retry and an unsend resolve a `Result` (ENG-368); `NOT_FOUND` is the closed
 * conversation, which `closed` already reports.
 */
export function useConversation(conversationId: string) {
  const client = useClient();
  const focused = useIsFocused();
  const listed = findConversation(conversationId);
  const [fetched] = useQuery({
    query: ConversationDocument,
    variables: { input: { conversationId } },
    requestPolicy: 'cache-and-network',
  });
  const conversation = fetched.data?.conversation.conversation ?? listed;
  const otherUserId = conversation?.otherUserId;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [closed, setClosed] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherReadId, setOtherReadId] = useState<string | null>(null);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingSentAt = useRef(0);
  const lastMarked = useRef<string | null>(null);
  /** When each message (and so its signed URLs) was last fetched. */
  const fetchedAt = useRef(new Map<string, number>());

  const closedCodes = (code: string) => {
    if (code !== 'NOT_FOUND') return false;
    setClosed(true);
    return true;
  };

  const receive = useCallback((incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    const now = Date.now();
    incoming.forEach((m) => fetchedAt.current.set(m.id, now));
    setMessages((current) => mergeMessages(current, incoming));
    const landed = new Set(incoming.filter((m) => m.mine).map((m) => m.clientMessageId));
    if (landed.size) setPending((current) => current.filter((p) => !landed.has(p.clientMessageId)));
  }, []);

  useEffect(() => {
    if (fetched.error) closedCodes(errorCode(fetched.error));
  }, [fetched.error]);

  useEffect(() => {
    const read = conversation?.otherLastReadMessageId;
    if (read) setOtherReadId((current) => (current && current >= read ? current : read));
  }, [conversation?.otherLastReadMessageId]);

  const loadLatest = useCallback(async () => {
    const { data, error } = await client
      .query(
        MessagesDocument,
        { input: { conversationId, first: PAGE_SIZE } },
        { requestPolicy: 'network-only' },
      )
      .toPromise();
    if (error) {
      if (!closedCodes(errorCode(error))) setStatus((s) => (s === 'ready' ? s : 'error'));
      return;
    }
    if (!data) return;
    receive(data.messages.data);
    setHasOlder(data.messages.pageInfo.hasNextPage);
    setStatus('ready');
  }, [client, conversationId, receive]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const loadOlder = useCallback(async () => {
    const oldest = messagesRef.current[messagesRef.current.length - 1];
    if (!hasOlder || loadingOlder || !oldest) return;
    setLoadingOlder(true);
    const { data, error } = await client
      .query(
        MessagesDocument,
        { input: { conversationId, first: PAGE_SIZE, before: oldest.id } },
        { requestPolicy: 'network-only' },
      )
      .toPromise();
    setLoadingOlder(false);
    if (error) return void closedCodes(errorCode(error));
    if (!data) return;
    receive(data.messages.data);
    setHasOlder(data.messages.pageInfo.hasNextPage);
  }, [client, conversationId, hasOlder, loadingOlder, receive]);

  /** CHA-15: after a reconnect or the app returning, fetch what came after the newest known message. */
  const catchUp = useCallback(async () => {
    let after = messagesRef.current[0]?.id;
    if (!after) return loadLatest();
    for (let page = 0; page < CATCH_UP_PAGES; page++) {
      const { data, error } = await client
        .query(
          MessagesDocument,
          { input: { conversationId, first: PAGE_SIZE, after } },
          { requestPolicy: 'network-only' },
        )
        .toPromise();
      if (error) return void closedCodes(errorCode(error));
      if (!data) return;
      receive(data.messages.data);
      if (!data.messages.pageInfo.hasPreviousPage || !data.messages.data[0]) return;
      after = data.messages.data[0].id;
    }
    // Far behind: start over from the newest page.
    setMessages([]);
    void loadLatest();
  }, [client, conversationId, loadLatest, receive]);

  useEffect(
    () =>
      onChatEvents({
        message: (message) => {
          if (message.conversationId !== conversationId) return;
          receive([message]);
          if (!message.mine) setOtherTyping(false);
        },
        // CHA-92: the placeholder replaces the bubble by id.
        unsent: (message) => {
          if (message.conversationId === conversationId) receive([message]);
        },
        resync: () => void catchUp(),
      }),
    [conversationId, receive, catchUp],
  );

  useEffect(
    () =>
      onConversationClosed((closedId, matchId) => {
        if (closedId === conversationId || (matchId && matchId === conversation?.matchId)) setClosed(true);
      }),
    [conversationId, conversation?.matchId],
  );

  // Subscribed only while the app is in front: the server counts it as viewing and skips the push (CHA-16).
  useSubscriptionEvent(
    {
      query: TypingChangedDocument,
      variables: { input: { conversationId } },
      pause: closed || !otherUserId || !appActive,
    },
    (data) => {
      if (data.typingChanged.userId === otherUserId) {
        if (typingTimer.current) clearTimeout(typingTimer.current);
        setOtherTyping(data.typingChanged.isTyping);
        if (data.typingChanged.isTyping)
          typingTimer.current = setTimeout(() => setOtherTyping(false), TYPING_SHOW_MS);
      }
    },
  );

  useSubscriptionEvent(
    {
      query: ConversationReadDocument,
      variables: { input: { conversationId } },
      pause: closed || !otherUserId,
    },
    (data) => {
      const read = data.conversationRead.receipt.lastReadMessageId;
      if (data.conversationRead.receipt.userId === otherUserId && read)
        setOtherReadId((current) => (current && current >= read ? current : read));
    },
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setAppActive(next === 'active'));
    return () => {
      sub.remove();
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, []);

  // Incoming messages on screen never count as unread (CHA-18).
  useEffect(() => {
    if (!focused) return;
    setActiveConversation(conversationId);
    return () => setActiveConversation(null);
  }, [focused, conversationId]);

  // CHA-17, CHA-18: read up to the newest incoming message while the screen is focused.
  const newestIncoming = useMemo(() => messages.find((m) => !m.mine)?.id ?? null, [messages]);
  useEffect(() => {
    if (!focused || !appActive || closed || !newestIncoming) return;
    if (lastMarked.current && lastMarked.current >= newestIncoming) return;
    lastMarked.current = newestIncoming;
    markReadLocally(conversationId);
    void client
      .mutation(MarkConversationReadDocument, { input: { conversationId, messageId: newestIncoming } })
      .toPromise()
      .then(({ error }) => {
        if (error && !closedCodes(errorCode(error))) lastMarked.current = null;
      });
  }, [focused, appActive, closed, newestIncoming, conversationId, client]);

  const sendTyping = useCallback(
    (isTyping: boolean) => {
      if (closed) return;
      fireAndForget(
        client.mutation(SetTypingDocument, { input: { conversationId, isTyping } }).toPromise(),
        'typing indicator: the next keystroke sends it again',
      );
    },
    [client, conversationId, closed],
  );

  /** Composer text changed: `setTyping(true)` at most every 3 s, `false` once it is cleared (CHA-19). */
  const notifyTyping = useCallback(
    (text: string) => {
      const now = Date.now();
      if (text.trim()) {
        if (now - typingSentAt.current < TYPING_THROTTLE_MS) return;
        typingSentAt.current = now;
        sendTyping(true);
      } else if (typingSentAt.current) {
        typingSentAt.current = 0;
        sendTyping(false);
      }
    },
    [sendTyping],
  );

  const stopTypingRef = useRef(() => {});
  stopTypingRef.current = () => notifyTyping('');
  useEffect(() => () => stopTypingRef.current(), []);

  const patchPending = (clientMessageId: string, patch: Partial<Pending>) =>
    setPending((current) =>
      current.map((p) => (p.clientMessageId === clientMessageId ? { ...p, ...patch } : p)),
    );

  const deliver = useCallback(
    async (p: Pending): Promise<Result> => {
      patchPending(p.clientMessageId, { failed: false });
      const failed = (error: ApiError) => {
        if (!closedCodes(error.code)) patchPending(p.clientMessageId, { failed: true, progress: null });
        return fail(error);
      };
      try {
        let uploadId = p.uploadId;
        if (p.kind === MessageKind.PHOTO && !uploadId && p.image) {
          const prepared = await prepareChatPhoto(p.image);
          patchPending(p.clientMessageId, { progress: 0 });
          let shown = 0;
          const put = await putMedia({
            file: { uri: prepared.uri, contentType: IMAGE_CONTENT_TYPE },
            create: async (sizeBytes) => {
              const { data, error } = await client
                .mutation(CreateChatPhotoUploadDocument, {
                  input: { contentType: IMAGE_CONTENT_TYPE, sizeBytes },
                })
                .toPromise();
              return data ? ok(data.createChatPhotoUpload) : fail(readApiError(error));
            },
            onProgress: (progress) => {
              // A re-render per 5 %, not per progress event.
              if (progress - shown < 0.05 && progress < 1) return;
              shown = progress;
              patchPending(p.clientMessageId, { progress });
            },
          });
          if (!put.ok) return failed(put.error);
          uploadId = put.value.uploadId;
          patchPending(p.clientMessageId, { uploadId, progress: null });
        }
        if (p.kind === MessageKind.VOICE && !uploadId && p.voice) {
          const put = await putMedia({
            file: { uri: p.voice.uri, contentType: VOICE_TYPE },
            create: async (sizeBytes) => {
              const { data, error } = await client
                .mutation(CreateChatVoiceUploadDocument, { input: { contentType: VOICE_TYPE, sizeBytes } })
                .toPromise();
              return data ? ok(data.createChatVoiceUpload) : fail(readApiError(error));
            },
          });
          if (!put.ok) return failed(put.error);
          uploadId = put.value.uploadId;
          patchPending(p.clientMessageId, { uploadId });
        }
        const { data, error } = await client
          .mutation(SendMessageDocument, {
            input: {
              conversationId,
              clientMessageId: p.clientMessageId,
              text: p.text,
              photoUploadId: p.kind === MessageKind.PHOTO ? uploadId : null,
              gifId: p.gif?.id ?? null,
              voiceUploadId: p.kind === MessageKind.VOICE ? uploadId : null,
              voiceDurationMs: p.voice?.durationMs ?? null,
              voiceWaveform: p.voice?.waveform ?? null,
              confirmed: p.confirmed || null,
            },
          })
          .toPromise();
        if (!data) throw error ?? new Error('Send failed');
        receive([data.sendMessage.message]);
        applyMessage(data.sendMessage.message);
        return ok();
      } catch (error) {
        const apiError: ApiError = error instanceof CombinedError ? readApiError(error) : { code: 'NETWORK' };
        if (apiError.code === 'CONFIRM_REQUIRED' && p.text) {
          // CHA-61: nothing was sent and nothing failed; the bubble goes and the dialog decides.
          setPending((current) => current.filter((x) => x.clientMessageId !== p.clientMessageId));
          setConfirming({ clientMessageId: p.clientMessageId, text: p.text });
          return ok();
        }
        return failed(apiError);
      }
    },
    [client, conversationId, receive],
  );

  const enqueue = (
    p: Pick<Pending, 'kind'> & Partial<Pick<Pending, 'text' | 'image' | 'gif' | 'voice'>>,
    confirm?: ConfirmRequest,
  ): Promise<Result> => {
    const item: Pending = {
      text: null,
      image: null,
      gif: null,
      voice: null,
      ...p,
      clientMessageId: confirm?.clientMessageId ?? Crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      failed: false,
      uploadId: null,
      progress: null,
      confirmed: !!confirm,
    };
    setPending((current) => [item, ...current]);
    return deliver(item);
  };

  /** CHA-6: the caller trims and keeps it to 1–1000 characters. */
  const sendText = (text: string) => {
    notifyTyping('');
    return enqueue({ kind: MessageKind.TEXT, text });
  };

  const sendPhoto = (image: LocalImage) => enqueue({ kind: MessageKind.PHOTO, image });

  /** CHA-73: a tap in the picker sends at once. */
  const sendGif = (gif: Gif) => enqueue({ kind: MessageKind.GIF, gif });

  /** CHA-80..82: a finished recording (already 1–60 s). */
  const sendVoice = (voice: RecordedVoice) => enqueue({ kind: MessageKind.VOICE, voice });

  /** CHA-90: unsend my message; the placeholder replaces it here and in the list preview. */
  const unsend = async (messageId: string): Promise<Result> => {
    const { data, error } = await client
      .mutation(UnsendMessageDocument, { input: { messageId } })
      .toPromise();
    if (data) {
      receive([data.unsendMessage.message]);
      applyUnsent(data.unsendMessage.message);
      return ok();
    }
    const code = errorCode(error);
    if (closedCodes(code)) return fail({ code });
    return fail({ code: code === 'UNSEND_EXPIRED' ? code : 'UNSEND_FAILED' });
  };

  /** CHA-61 "Send anyway": the same `clientMessageId`, now with `confirmed`. */
  const sendAnyway = (): Promise<Result> => {
    if (!confirming) return Promise.resolve(ok());
    setConfirming(null);
    return enqueue({ kind: MessageKind.TEXT, text: confirming.text }, confirming);
  };

  /** CHA-61 "Edit": closes the dialog and hands the text back to the composer. */
  const editConfirming = (): string | null => {
    const text = confirming?.text ?? null;
    setConfirming(null);
    return text;
  };

  const retry = (key: string): Promise<Result> => {
    const p = pending.find((x) => x.clientMessageId === key);
    return p?.failed ? deliver(p) : Promise.resolve(ok());
  };

  /**
   * NOL-78: the URL to play a voice note with. A signed URL older than its 5 minutes is
   * refetched first (the message alone: one message just older than its newer neighbour).
   * A pending note plays its local file.
   */
  const voiceUrl = useCallback(
    async (key: string): Promise<string | null> => {
      const pendingVoice = pending.find((p) => p.clientMessageId === key)?.voice;
      if (pendingVoice) return pendingVoice.uri;
      const list = messagesRef.current;
      const index = list.findIndex((m) => fromMessage(m).key === key);
      const message = list[index];
      if (!message) return null;
      if (Date.now() - (fetchedAt.current.get(message.id) ?? 0) < SIGNED_URL_FRESH_MS)
        return message.voiceUrl ?? null;
      const newer = list[index - 1];
      const { data } = await client
        .query(
          MessagesDocument,
          { input: { conversationId, first: 1, before: newer?.id } },
          { requestPolicy: 'network-only' },
        )
        .toPromise();
      const fresh = data?.messages.data.find((m) => m.id === message.id);
      if (!fresh) return message.voiceUrl ?? null;
      receive([fresh]);
      return fresh.voiceUrl ?? null;
    },
    [client, conversationId, pending, receive],
  );

  const items = useMemo(
    () => [...pending.map(fromPending), ...messages.map(fromMessage)],
    [pending, messages],
  );

  /** "Seen" sits under my newest sent message once the other member read it. */
  const seenKey = useMemo(() => {
    if (pending.length) return null;
    const mine = messages.find(
      (m) => m.mine && m.kind !== MessageKind.CALL && m.status !== MessageStatus.SENDING,
    );
    if (!mine) return null;
    const read = mine.status === MessageStatus.READ || (otherReadId != null && otherReadId >= mine.id);
    return read ? fromMessage(mine).key : null;
  }, [messages, pending.length, otherReadId]);

  return {
    conversation,
    status,
    items,
    hasOlder,
    loadingOlder,
    loadOlder,
    reload: loadLatest,
    closed,
    otherTyping,
    seenKey,
    notifyTyping,
    sendText,
    sendPhoto,
    sendGif,
    sendVoice,
    voiceUrl,
    unsend,
    retry,
    confirming,
    sendAnyway,
    editConfirming,
  };
}
