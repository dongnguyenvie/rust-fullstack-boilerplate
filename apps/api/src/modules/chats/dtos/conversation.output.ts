import { Field, ObjectType } from '@nestjs/graphql';
import { ChatConversation } from './chat.dto';

@ObjectType()
export class ConversationOutput {
  @Field(() => ChatConversation) conversation: ChatConversation;
}
