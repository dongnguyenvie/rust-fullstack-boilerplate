import { Field, ObjectType } from '@nestjs/graphql';
import { ChatMessage } from './chat.dto';

@ObjectType()
export class MessageAddedOutput {
  @Field(() => ChatMessage) message: ChatMessage;
}
