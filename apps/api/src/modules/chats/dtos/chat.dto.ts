import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { createCursorOutput } from '@modules/@shared/dtos/cursor-output.factory';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { CHAT_LIMITS, CHAT_PHOTO_TYPES, MessageKind, MessageStatus } from '../chats.constants';

@ObjectType()
export class ChatMessage {
  @Field(() => ID) id: string;
  @Field(() => ID) conversationId: string;
  @Field(() => ID) senderId: string;
  @Field(() => MessageKind) kind: MessageKind;
  @Field(() => String, { nullable: true }) text: string | null;
  /** True when the viewer sent it. */
  @Field() mine: boolean;
  /** CHA-11, only on the viewer's own messages. */
  @Field(() => MessageStatus, { nullable: true }) status: MessageStatus | null;
  @Field() clientMessageId: string;
  @Field(() => Date) createdAt: Date;

  // Resolved by ChatsResolver.photoUrl as a short-lived signed URL; not exposed.
  photoKey: string | null;
  photoBucket: string | null;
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
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  conversationId: string;

  /** CHA-9: client-generated, the same on every retry. */
  @Field()
  @IsString()
  @Length(1, 64)
  clientMessageId: string;

  /** Text message; exactly one of `text` and `photoUploadId`. Length is checked after trimming (CHA-6). */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  text?: string | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  photoUploadId?: string | null;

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
