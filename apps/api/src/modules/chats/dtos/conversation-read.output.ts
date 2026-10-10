import { Field, ObjectType } from '@nestjs/graphql';
import { ConversationReadReceipt } from './chat.dto';

@ObjectType()
export class ConversationReadOutput {
  @Field(() => ConversationReadReceipt) receipt: ConversationReadReceipt;
}
