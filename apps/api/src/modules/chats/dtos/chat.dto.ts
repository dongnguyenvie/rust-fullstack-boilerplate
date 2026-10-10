import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { MessageKind, MessageStatus } from '../chats.constants';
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

@ObjectType()
export class ConversationReadReceipt {
  @Field(() => ID) conversationId: string;
  @Field(() => ID) userId: string;
  @Field(() => ID, { nullable: true }) lastReadMessageId: string | null;
  @Field(() => Date, { nullable: true }) lastReadAt: Date | null;
}

/** CHA-50: a suggested opener for an empty conversation. */
@ObjectType()
export class Icebreaker {
  /** Template key, e.g. `interest.coffee`, `detail.job`, `generic.week`. */
  @Field() key: string;
  @Field() text: string;
}
