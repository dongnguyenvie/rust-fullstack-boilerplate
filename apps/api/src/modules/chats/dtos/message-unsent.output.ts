import { Field, ObjectType } from '@nestjs/graphql';
import { ChatMessage } from './chat.dto';

@ObjectType()
export class MessageUnsentOutput {
  @Field(() => ChatMessage) message: ChatMessage;
}
