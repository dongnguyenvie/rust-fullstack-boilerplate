import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { Conversation } from '../conversation/conversation.model';

@ObjectType()
export class Message {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  conversationId!: string;

  @Field(() => String, { nullable: false })
  senderId!: string;

  /**
   * TEXT | PHOTO | GIF | VOICE | CALL
   */
  @Field(() => String, { description: 'TEXT | PHOTO | GIF | VOICE | CALL', nullable: false })
  kind!: string;

  @Field(() => String, { nullable: true })
  text!: string | null;

  @Field(() => String, { nullable: true })
  photoFileId!: string | null;

  @Field(() => String, { nullable: true })
  photoKey!: string | null;

  @Field(() => String, { nullable: true })
  photoBucket!: string | null;

  /**
   * PENDING | APPROVED | REJECTED
   */
  @Field(() => String, { description: 'PENDING | APPROVED | REJECTED', nullable: true })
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

  @Field(() => String, { nullable: true })
  voiceKey!: string | null;

  @Field(() => String, { nullable: true })
  voiceBucket!: string | null;

  @Field(() => Int, { nullable: true })
  voiceDurationMs!: number | null;

  @Field(() => [Int], { nullable: true })
  voiceWaveform!: Array<number>;

  @Field(() => String, { nullable: true })
  callId!: string | null;

  /**
   * ENDED | MISSED | DECLINED | CANCELLED
   */
  @Field(() => String, { description: 'ENDED | MISSED | DECLINED | CANCELLED', nullable: true })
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
