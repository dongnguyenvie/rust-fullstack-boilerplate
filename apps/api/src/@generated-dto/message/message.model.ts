import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { MessageKind } from '@modules/chats/chats.constants';
import { PhotoModerationStatus } from '@repo/core';
import { Int } from '@nestjs/graphql';
import { CallStatus } from '@modules/chats/calls.constants';
import { Conversation } from '../conversation/conversation.model';

@ObjectType()
export class Message {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  conversationId!: string;

  @Field(() => String, { nullable: false })
  senderId!: string;

  @Field(() => MessageKind, { nullable: false })
  kind!: string;

  @Field(() => String, { nullable: true })
  text!: string | null;

  @Field(() => String, { nullable: true })
  photoFileId!: string | null;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it). Copied from the File, like the bucket.
   */
  @Field(() => String, {
    description:
      'Logical object key (no S3_KEY_PREFIX; S3Service adds it). Copied from the File, like the bucket.',
    nullable: true,
  })
  photoKey!: string | null;

  @Field(() => String, { nullable: true })
  photoBucket!: string | null;

  @Field(() => PhotoModerationStatus, { nullable: true })
  photoStatus!: string | null;

  @Field(() => String, { nullable: true })
  gifProvider!: string | null;

  @Field(() => String, { nullable: true })
  gifId!: string | null;

  @Field(() => String, { nullable: true })
  gifUrl!: string | null;

  @Field(() => String, { nullable: true })
  gifStillUrl!: string | null;

  @Field(() => Int, { nullable: true })
  gifWidth!: number | null;

  @Field(() => Int, { nullable: true })
  gifHeight!: number | null;

  @Field(() => String, { nullable: true })
  voiceFileId!: string | null;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it).
   */
  @Field(() => String, {
    description: 'Logical object key (no S3_KEY_PREFIX; S3Service adds it).',
    nullable: true,
  })
  voiceKey!: string | null;

  @Field(() => String, { nullable: true })
  voiceBucket!: string | null;

  @Field(() => Int, { nullable: true })
  voiceDurationMs!: number | null;

  @Field(() => [Int], { nullable: true })
  voiceWaveform!: Array<number>;

  @Field(() => String, { nullable: true })
  callId!: string | null;

  @Field(() => CallStatus, { nullable: true })
  callStatus!: string | null;

  @Field(() => Int, { nullable: true })
  callDurationS!: number | null;

  @Field(() => String, { nullable: false })
  clientMessageId!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: true })
  deletedAt!: Date | null;

  @Field(() => Date, { nullable: true })
  unsentAt!: Date | null;

  /**
   * CHA-93: set once the unsent content has been scrubbed after 180 days.
   */
  @Field(() => Date, {
    description: 'CHA-93: set once the unsent content has been scrubbed after 180 days.',
    nullable: true,
  })
  scrubbedAt!: Date | null;

  @Field(() => Conversation, { nullable: false })
  conversation?: Conversation;
}
