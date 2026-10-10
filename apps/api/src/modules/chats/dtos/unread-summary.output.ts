import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UnreadSummaryOutput {
  /** Open conversations with at least one unread message. */
  @Field(() => Int) conversations: number;
  /** Unread messages across open conversations (CHA-20; the client shows `99+`). */
  @Field(() => Int) messages: number;
}
