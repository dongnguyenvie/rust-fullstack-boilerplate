import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class SignOutEverywhereOutput {
  @Field() ok: boolean;
}
