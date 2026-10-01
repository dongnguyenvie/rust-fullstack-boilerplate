import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { Conversation } from '../conversation/conversation.model';

@ObjectType()
export class ConversationMember {
  @Field(() => String, { nullable: false })
  conversationId!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: true })
  lastReadMessageId!: string | null;

  @Field(() => Date, { nullable: true })
  lastReadAt!: Date | null;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  videoCallsEnabled!: boolean;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Conversation, { nullable: false })
  conversation?: Conversation;
}
