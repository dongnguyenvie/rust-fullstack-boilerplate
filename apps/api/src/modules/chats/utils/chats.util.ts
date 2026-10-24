import { MemberStatus, PhotoModerationStatus, MessageKind, MessageStatus, type CallStatus } from '@repo/core';
import type { ConversationMember, Message, Prisma } from '@core/prisma/generated';
import { CHAT_LIMITS } from '../chats.constants';
import type { ChatMessage } from '../dtos/chat.dto';
import type { VideoCallSettings } from '../dtos/call.dto';

/** CHA-28: hidden and paused members keep their chats; suspended ones are out of sight until restored (MAT-23). */
export const OPEN_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN];

/** What the recipient may see: text, and photos once approved (CHA-8). The sender sees everything not removed. */
export const VISIBLE_TO_RECIPIENT: Prisma.MessageWhereInput = {
  OR: [{ photoStatus: null }, { photoStatus: PhotoModerationStatus.APPROVED }],
};

export function toChatMessage(
  message: Message,
  viewerId: string,
  otherLastReadId: string | null,
): ChatMessage {
  const mine = message.senderId === viewerId;
  let status: MessageStatus | null = null;
  if (mine) {
    if (message.photoStatus === PhotoModerationStatus.PENDING) status = MessageStatus.SENDING;
    else status = otherLastReadId && otherLastReadId >= message.id ? MessageStatus.READ : MessageStatus.SENT;
  }
  // CHA-91: an unsent message keeps its kind and nothing else, for both members.
  const unsent = !!message.unsentAt;
  const unsendableUntil = new Date(message.createdAt.getTime() + CHAT_LIMITS.unsendWindowMs);
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    kind: message.kind as MessageKind,
    text: unsent ? null : message.text,
    gif:
      !unsent && message.gifId && message.gifUrl && message.gifStillUrl
        ? {
            id: message.gifId,
            url: message.gifUrl,
            stillUrl: message.gifStillUrl,
            width: message.gifWidth ?? 200,
            height: message.gifHeight ?? 200,
            title: '',
          }
        : null,
    voiceDurationMs: unsent ? null : message.voiceDurationMs,
    voiceWaveform: unsent ? [] : (message.voiceWaveform ?? []),
    call:
      message.callId && message.callStatus
        ? { id: message.callId, status: message.callStatus as CallStatus, durationS: message.callDurationS }
        : null,
    unsentAt: message.unsentAt,
    unsendableUntil: mine && !unsent && message.kind !== MessageKind.CALL ? unsendableUntil : null,
    mine,
    status,
    clientMessageId: message.clientMessageId,
    createdAt: message.createdAt,
    photoKey: unsent ? null : message.photoKey,
    photoBucket: unsent ? null : message.photoBucket,
    voiceKey: unsent ? null : message.voiceKey,
    voiceBucket: unsent ? null : message.voiceBucket,
  };
}

/** CHA-100, CHA-101. */
export function videoCallSettings(
  me: Pick<ConversationMember, 'videoCallsEnabled'>,
  other: Pick<ConversationMember, 'videoCallsEnabled'>,
): VideoCallSettings {
  return {
    mine: me.videoCallsEnabled,
    theirs: other.videoCallsEnabled,
    unlocked: me.videoCallsEnabled && other.videoCallsEnabled,
  };
}
