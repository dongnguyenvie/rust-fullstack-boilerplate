import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class SetTypingOutput {
  @Field() ok: boolean;
}
