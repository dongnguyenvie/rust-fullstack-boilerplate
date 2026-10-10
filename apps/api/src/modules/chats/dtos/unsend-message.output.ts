import { Field, ObjectType } from '@nestjs/graphql';
import { ChatMessage } from './chat.dto';

@ObjectType()
export class UnsendMessageOutput {
  @Field(() => ChatMessage) message: ChatMessage;
}
