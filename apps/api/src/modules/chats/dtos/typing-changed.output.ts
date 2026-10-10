import { Field, ID, ObjectType } from '@nestjs/graphql';

/** CHA-19: the other member started or stopped typing. */
@ObjectType()
export class TypingChangedOutput {
  @Field(() => ID) conversationId: string;
  @Field(() => ID) userId: string;
  @Field() isTyping: boolean;
}
