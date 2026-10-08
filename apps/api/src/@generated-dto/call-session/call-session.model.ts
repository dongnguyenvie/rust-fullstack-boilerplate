import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { CallStatus } from '@modules/chats/calls.constants';
import { CallEndReason } from '@modules/chats/calls.constants';
import { Conversation } from '../conversation/conversation.model';

@ObjectType()
export class CallSession {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  conversationId!: string;

  @Field(() => String, { nullable: false })
  callerId!: string;

  @Field(() => String, { nullable: false })
  calleeId!: string;

  @Field(() => CallStatus, { nullable: false })
  status!: string;

  /**
   * Null for a hang-up.
   */
  @Field(() => CallEndReason, { description: 'Null for a hang-up.', nullable: true })
  endReason!: string | null;

  @Field(() => String, { nullable: false })
  provider!: string;

  @Field(() => String, { nullable: false })
  room!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: true })
  answeredAt!: Date | null;

  @Field(() => Date, { nullable: true })
  endedAt!: Date | null;

  @Field(() => Date, { nullable: true })
  lastAliveAt!: Date | null;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Conversation, { nullable: false })
  conversation?: Conversation;
}
