import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { createCursorOutput } from '@modules/@shared/dtos/cursor-output.factory';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { CHAT_LIMITS, CHAT_PHOTO_TYPES, CHAT_VOICE_TYPES, MessageKind, MessageStatus } from '../chats.constants';
import { CallLog, VideoCallSettings } from './call.dto';

/** CHA-72, CHA-73: a provider GIF, in search results and on a GIF message. */
@ObjectType()
export class Gif {
  /** Provider id; pass to `sendMessage` as `gifId`. */
  @Field() id: string;
  /** Animated GIF. */
  @Field() url: string;
  @Field() stillUrl: string;
  @Field(() => Int) width: number;
  @Field(() => Int) height: number;
  @Field() title: string;
}

@ObjectType()
export class GifPage {
  @Field(() => [Gif]) data: Gif[];
  /** Pass as `offset` for the next page; null at the end. */
  @Field(() => Int, { nullable: true }) nextOffset: number | null;
}

@ObjectType()
export class ChatMessage {
  @Field(() => ID) id: string;
  @Field(() => ID) conversationId: string;
  @Field(() => ID) senderId: string;
  @Field(() => MessageKind) kind: MessageKind;
  /** Null on other kinds and once unsent (CHA-91). */
  @Field(() => String, { nullable: true }) text: string | null;
  /** CHA-73, null once unsent. */
  @Field(() => Gif, { nullable: true }) gif: Gif | null;
  /** CHA-80, null once unsent. */
  @Field(() => Int, { nullable: true }) voiceDurationMs: number | null;
  /** CHA-83: amplitudes 0–100, empty once unsent. */
  @Field(() => [Int]) voiceWaveform: number[];
  /** CHA-114: set on `CALL` messages. */
  @Field(() => CallLog, { nullable: true }) call: CallLog | null;
  /** CHA-91: set when the sender unsent it; the content fields are then empty. */
  @Field(() => Date, { nullable: true }) unsentAt: Date | null;
  /** CHA-90, CHA-94: own messages only, until when `unsendMessage` is accepted. */
  @Field(() => Date, { nullable: true }) unsendableUntil: Date | null;
  /** True when the viewer sent it. */
  @Field() mine: boolean;
  /** CHA-11, only on the viewer's own messages. */
  @Field(() => MessageStatus, { nullable: true }) status: MessageStatus | null;
  @Field() clientMessageId: string;
  @Field(() => Date) createdAt: Date;

  // Resolved by ChatsResolver.photoUrl / voiceUrl as short-lived signed URLs; not exposed.
  photoKey: string | null;
  photoBucket: string | null;
  voiceKey: string | null;
  voiceBucket: string | null;
}

@ObjectType()
export class ChatConversation {
  @Field(() => ID) id: string;
  @Field(() => ID) matchId: string;
  @Field(() => ID) otherUserId: string;
  /** Null when the other member is not visible right now (MAT-23). */
  @Field(() => PublicProfile, { nullable: true }) other: PublicProfile | null;
  @Field(() => ChatMessage, { nullable: true }) lastMessage: ChatMessage | null;
  @Field(() => Date, { nullable: true }) lastMessageAt: Date | null;
  /** CHA-20. */
  @Field(() => Int) unreadCount: number;
  /** The other member's read position, for "read" ticks (CHA-17). */
  @Field(() => ID, { nullable: true }) otherLastReadMessageId: string | null;
  /** CHA-101: the two video call switches. */
  @Field(() => VideoCallSettings) videoCalls: VideoCallSettings;
  @Field(() => Date) createdAt: Date;
}

export const ConversationPage = createCursorOutput(ChatConversation, 'ConversationPage');
export type ConversationPage = InstanceType<typeof ConversationPage>;

export const MessagePage = createCursorOutput(ChatMessage, 'MessagePage');
export type MessagePage = InstanceType<typeof MessagePage>;

@ObjectType()
export class UnreadSummary {
  /** Open conversations with at least one unread message. */
  @Field(() => Int) conversations: number;
  /** Unread messages across open conversations (CHA-20; the client shows `99+`). */
  @Field(() => Int) messages: number;
}

@ObjectType()
export class ConversationReadReceipt {
  @Field(() => ID) conversationId: string;
  @Field(() => ID) userId: string;
  @Field(() => ID, { nullable: true }) lastReadMessageId: string | null;
  @Field(() => Date, { nullable: true }) lastReadAt: Date | null;
}

@ObjectType()
export class ChatPhotoUpload {
  /** Pass to `sendMessage` as `photoUploadId` after the PUT succeeds. */
  @Field(() => ID) uploadId: string;
  /** Presigned PUT URL; send the same Content-Type and Content-Length. */
  @Field() uploadUrl: string;
  @Field(() => Date) expiresAt: Date;
}

@InputType()
export class CreateChatPhotoUploadInput {
  @Field()
  @IsIn(CHAT_PHOTO_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(CHAT_LIMITS.photoMaxBytes)
  sizeBytes: number;
}

@InputType()
export class CreateChatVoiceUploadInput {
  @Field()
  @IsIn(CHAT_VOICE_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(CHAT_LIMITS.voiceMaxBytes)
  sizeBytes: number;
}

@InputType()
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  conversationId: string;

  /** CHA-9: client-generated, the same on every retry. */
  @Field()
  @IsString()
  @Length(1, 64)
  clientMessageId: string;

  /** Text message; exactly one of `text`, `photoUploadId`, `gifId` and `voiceUploadId`. Length is checked after trimming (CHA-6). */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  text?: string | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  photoUploadId?: string | null;

  /** CHA-73: provider GIF id from `trendingGifs` / `searchGifs`. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  gifId?: string | null;

  /** CHA-82: confirmed `createChatVoiceUpload` id. */
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  voiceUploadId?: string | null;

  /** CHA-80: required with `voiceUploadId`. */
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  voiceDurationMs?: number | null;

  /** CHA-83: up to 48 samples 0–100; clamped and trimmed by the server. */
  @Field(() => [Int], { nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  voiceWaveform?: number[] | null;

  /** CHA-60: "Send anyway" after `CONFIRM_REQUIRED`. */
  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  confirmed?: boolean | null;
}

/** CHA-50: a suggested opener for an empty conversation. */
@ObjectType()
export class Icebreaker {
  /** Template key, e.g. `interest.coffee`, `detail.job`, `generic.week`. */
  @Field() key: string;
  @Field() text: string;
}

/** CHA-19: the other member started or stopped typing. */
@ObjectType()
export class TypingEvent {
  @Field(() => ID) conversationId: string;
  @Field(() => ID) userId: string;
  @Field() isTyping: boolean;
}
