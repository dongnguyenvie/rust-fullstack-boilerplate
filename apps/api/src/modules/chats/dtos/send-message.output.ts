import { Field, ObjectType } from '@nestjs/graphql';
import { ChatMessage } from './chat.dto';

@ObjectType()
export class SendMessageOutput {
  @Field(() => ChatMessage) message: ChatMessage;
}
