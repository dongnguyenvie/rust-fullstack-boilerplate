import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ConfirmEmailChangeOutput {
  @Field(() => String) email: string;
}
