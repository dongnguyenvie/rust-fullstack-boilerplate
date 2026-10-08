import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ConversationMember } from '../conversation-member/conversation-member.model';
import { Message } from '../message/message.model';
import { CallSession } from '../call-session/call-session.model';
import { ConversationCount } from './conversation-count.output';

@ObjectType()
export class Conversation {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  matchId!: string;

  @Field(() => Date, { nullable: true })
  lastMessageAt!: Date | null;

  @Field(() => String, { nullable: true })
  lastMessageId!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: true })
  closedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => [ConversationMember], { nullable: true })
  members?: Array<ConversationMember>;

  @Field(() => [Message], { nullable: true })
  messages?: Array<Message>;

  @Field(() => [CallSession], { nullable: true })
  calls?: Array<CallSession>;

  @Field(() => ConversationCount, { nullable: false })
  _count?: ConversationCount;
}
