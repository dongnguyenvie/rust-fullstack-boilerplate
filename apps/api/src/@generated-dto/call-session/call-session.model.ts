import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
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

  /**
   * RINGING | ONGOING | ENDED | DECLINED | CANCELLED | MISSED
   */
  @Field(() => String, {
    description: 'RINGING | ONGOING | ENDED | DECLINED | CANCELLED | MISSED',
    nullable: false,
  })
  status!: string;

  /**
   * LOCKED | UNAVAILABLE | DROPPED | TIME_LIMIT, or null for a hang-up
   */
  @Field(() => String, {
    description: 'LOCKED | UNAVAILABLE | DROPPED | TIME_LIMIT, or null for a hang-up',
    nullable: true,
  })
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

  @Field(() => Conversation, { nullable: false })
  conversation?: Conversation;
}
