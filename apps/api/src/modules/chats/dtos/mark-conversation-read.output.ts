import { Field, ObjectType } from '@nestjs/graphql';
import { ConversationReadReceipt } from './chat.dto';

@ObjectType()
export class MarkConversationReadOutput {
  @Field(() => ConversationReadReceipt) receipt: ConversationReadReceipt;
}
